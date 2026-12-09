// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, euint64, ebool, externalEuint8, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {PermutationLib} from "./PermutationLib.sol";
import {Snowcoin} from "./Snowcoin.sol";
import {Almanac} from "./Almanac.sol";

/// @title SantaRoom (v2)
/// @notice One match of Find Your Santa. The gift loop is generated, stored and computed on as FHE
///         ciphertexts, so nobody (host and deployer included) can read it before the reveal.
contract SantaRoom {
    using PermutationLib for euint8[];

    enum Phase { Joining, Assigning, Gifting, Guessing, Revealing, Revealed, Cancelled }
    enum Mode { Footprints, KnockKnock, RedThread }

    struct Config {
        uint8 minPlayers; // >= 4
        uint8 maxPlayers; // <= 32
        uint64 joinDeadline;
        uint64 assignDeadline;
        uint64 giftDeadline;
        uint64 guessDeadline;
        uint64 revealDeadline;
        uint256 stake;
        Mode mode;
        uint8 customAttempts; // 0 = use the mode formula (RedThread requires > 0)
        bool goldenClue;
    }

    uint8 public constant MAX_PLAYERS = 32;
    uint256 public constant FIND_POINTS = 100; // x (attempts allowed - attempt used + 1)
    uint256 public constant HIDDEN_POINTS = 150;

    // ------------------------------------------------------------------ public state
    Phase public phase;
    Config public cfg;
    address public host;
    Snowcoin public token;
    Almanac public almanac;
    bool private _initialized;
    bool private _lock;

    address[] private _players;
    mapping(address => uint8) public seatOf; // seat + 1

    uint8 public attemptsAllowed;
    uint8 public assignCursor;
    mapping(uint8 => uint8) public attemptsUsed;
    uint8 public exhausted;

    mapping(uint8 => bool) public hasSent;
    uint8 public sentCount;
    mapping(uint8 => uint8) public deliveredUpTo; // per giver: seats already served
    uint8 public deliveredCount; // givers fully delivered
    uint8 public allowCursor; // closeGifting progress
    mapping(uint8 => bool) public coinsClaimed;

    // ------------------------------------------------------------------ encrypted state
    euint8[] private perm;
    mapping(uint8 => euint8) private recipientOf;
    mapping(uint8 => euint8) private santaOf;
    mapping(uint8 => euint8) private cyclePos; // RedThread only
    mapping(uint8 => euint64) private parcelCoins; // what seat receives
    mapping(uint8 => mapping(uint8 => euint8)) private parcelCards; // seat => card slot (0..2)
    mapping(uint8 => euint64) private outCoins; // what seat sends (waiting to be routed)
    mapping(uint8 => mapping(uint8 => euint8)) private outCards;
    mapping(uint8 => euint8) private golden; // parity of Santa's seat (certified)
    mapping(uint8 => euint8) private foundAt; // 0 = not found, otherwise the attempt number
    mapping(uint8 => mapping(uint8 => euint8)) private results; // seat => attempt => feedback

    // ------------------------------------------------------------------ revealed (plaintext)
    uint8[] public revealedSanta;
    uint8[] public revealedFoundAt;
    uint256[] public points;
    uint256 public totalPrizePot;
    mapping(address => uint256) public prizeOf;
    mapping(address => uint256) public deposit;

    // ------------------------------------------------------------------ events (no recipient, no guessed seat)
    event Joined(uint8 seat, address indexed player);
    event AssignmentProgress(uint8 cursor, uint8 total);
    event AssignmentDone(uint8 attemptsAllowed);
    event ParcelSent(uint8 giverSeat);
    event ParcelDelivered(uint8 giverSeat, uint8 servedUpTo);
    event GiftingClosed();
    event Guessed(uint8 seat, uint8 attempt);
    event RevealRequested();
    event Revealed();
    event PrizeClaimed(address indexed player, uint256 amount);
    event Cancelled(Phase from);

    error WrongPhase(Phase have);
    error AlreadyInitialized();
    error BadConfig();
    error NotPlayer();
    error AlreadyJoined();
    error RoomFull();
    error JoinClosed();
    error WrongStake();
    error TooEarly();
    error TooLate();
    error AlreadyDone();
    error NoAttemptsLeft();
    error NothingToClaim();
    error TransferFailed();
    error BadReveal();
    error NotSent();
    error Reentrancy();

    modifier onlyPhase(Phase p) {
        if (phase != p) revert WrongPhase(phase);
        _;
    }
    modifier nonReentrant() {
        if (_lock) revert Reentrancy();
        _lock = true;
        _;
        _lock = false;
    }

    // ================================================================== init (clones)
    function initialize(address host_, Config calldata c, address token_, address almanac_) external {
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        if (
            c.minPlayers < 4 || c.maxPlayers > MAX_PLAYERS || c.minPlayers > c.maxPlayers ||
            c.joinDeadline <= block.timestamp || c.assignDeadline <= c.joinDeadline ||
            c.giftDeadline <= c.assignDeadline || c.guessDeadline <= c.giftDeadline ||
            c.revealDeadline <= c.guessDeadline ||
            (c.mode == Mode.RedThread && c.customAttempts == 0)
        ) revert BadConfig();
        // clones have their own storage: the FHE coprocessor config must be set per instance
        FHE.setCoprocessor(ZamaConfig.getEthereumCoprocessorConfig());
        host = host_;
        cfg = c;
        token = Snowcoin(token_);
        almanac = Almanac(almanac_);
        phase = Phase.Joining;
    }

    // ================================================================== 1. GATHER
    function join() external payable onlyPhase(Phase.Joining) {
        if (block.timestamp >= cfg.joinDeadline) revert JoinClosed();
        if (seatOf[msg.sender] != 0) revert AlreadyJoined();
        if (_players.length >= cfg.maxPlayers) revert RoomFull();
        if (msg.value != cfg.stake) revert WrongStake();
        _players.push(msg.sender);
        seatOf[msg.sender] = uint8(_players.length);
        deposit[msg.sender] = msg.value;
        emit Joined(uint8(_players.length - 1), msg.sender);
    }

    function closeJoining() external onlyPhase(Phase.Joining) {
        uint8 n = uint8(_players.length);
        if (block.timestamp < cfg.joinDeadline && n < cfg.maxPlayers) revert TooEarly();
        if (n < cfg.minPlayers) {
            phase = Phase.Cancelled;
            emit Cancelled(Phase.Joining);
            return;
        }
        attemptsAllowed = _attempts(n);
        perm.init(n);
        phase = Phase.Assigning;
        emit AssignmentProgress(0, _totalUnits(n));
    }

    // ================================================================== 2. THE GREAT SHUFFLE
    function totalAssignUnits() public view returns (uint8) { return _totalUnits(uint8(_players.length)); }

    /// @notice Anyone can crank: units 0..n-3 are shuffle swaps, then one lookup per seat.
    function assignStep(uint8 maxUnits) external onlyPhase(Phase.Assigning) {
        if (block.timestamp > cfg.assignDeadline) revert TooLate();
        uint8 n = uint8(_players.length);
        uint8 total = _totalUnits(n);
        uint8 cur = assignCursor;
        uint8 end = uint16(cur) + maxUnits > total ? total : cur + maxUnits;
        while (cur < end) {
            if (cur < n - 2) perm.swapStep(n - 1 - cur); // i = n-1 .. 2
            else _seatLookup(n, cur - (n - 2));
            cur++;
        }
        assignCursor = cur;
        emit AssignmentProgress(cur, total);
        if (cur == total) {
            phase = Phase.Gifting;
            emit AssignmentDone(attemptsAllowed);
        }
    }

    function _seatLookup(uint8 n, uint8 s) private {
        (euint8 rec, euint8 san, euint8 pos) = perm.lookup(n, s, cfg.mode == Mode.RedThread);
        recipientOf[s] = rec;
        santaOf[s] = san;
        FHE.allowThis(rec);
        FHE.allowThis(san);
        FHE.allow(rec, _players[s]); // only the giver can unseal who they gift
        if (cfg.mode == Mode.RedThread) { cyclePos[s] = pos; FHE.allowThis(pos); }

        // every parcel starts pre-filled with random hint cards and zero coins, so a skipper is not detectable
        for (uint8 i = 0; i < 3; i++) {
            euint8 c = FHE.randEuint8(32);
            parcelCards[s][i] = c;
            FHE.allowThis(c);
        }
        euint64 z = FHE.asEuint64(0);
        parcelCoins[s] = z;
        FHE.allowThis(z);
        euint8 f = FHE.asEuint8(0);
        foundAt[s] = f;
        FHE.allowThis(f);
    }

    // ================================================================== 3. POST NIGHT
    /// @notice One parcel per player: a hidden amount of Snowcoin and three hint cards (0..31).
    function sendParcel(
        externalEuint64 encCoins,
        externalEuint8 c0,
        externalEuint8 c1,
        externalEuint8 c2,
        bytes calldata proof
    ) external onlyPhase(Phase.Gifting) {
        uint8 s = _seat(msg.sender);
        if (block.timestamp >= cfg.giftDeadline) revert TooLate();
        if (hasSent[s]) revert AlreadyDone();
        hasSent[s] = true;
        sentCount++;

        euint64 amt = FHE.fromExternal(encCoins, proof);
        FHE.allowTransient(amt, address(token));
        euint64 got = token.confidentialTransferFrom(msg.sender, address(this), amt); // actual (clamped) amount
        outCoins[s] = got;
        FHE.allowThis(got);

        externalEuint8[3] memory ext = [c0, c1, c2];
        for (uint8 i = 0; i < 3; i++) {
            euint8 c = FHE.rem(FHE.fromExternal(ext[i], proof), 32);
            outCards[s][i] = c;
            FHE.allowThis(c);
        }
        emit ParcelSent(s);
    }

    /// @notice Anyone routes up to `n` more seats of `giver`'s parcel. Every seat is touched with the
    ///         same operations, so nothing visible depends on the recipient.
    function deliver(uint8 giver, uint8 n) external onlyPhase(Phase.Gifting) {
        if (!hasSent[giver]) revert NotSent();
        uint8 total = uint8(_players.length);
        uint8 from = deliveredUpTo[giver];
        if (from >= total) revert AlreadyDone();
        uint8 to = uint16(from) + n > total ? total : from + n;
        euint8 rec = recipientOf[giver];
        for (uint8 t = from; t < to; t++) {
            ebool isT = FHE.eq(rec, t);
            euint64 pc = FHE.select(isT, outCoins[giver], parcelCoins[t]);
            parcelCoins[t] = pc;
            FHE.allowThis(pc);
            for (uint8 i = 0; i < 3; i++) {
                euint8 c = FHE.select(isT, outCards[giver][i], parcelCards[t][i]);
                parcelCards[t][i] = c;
                FHE.allowThis(c);
            }
        }
        deliveredUpTo[giver] = to;
        if (to == total) deliveredCount++;
        emit ParcelDelivered(giver, to);
    }

    /// @notice After the gift window (or when everybody sent) and once all parcels are delivered,
    ///         unlock each parcel for its owner, `n` seats at a time. Then the hunt begins.
    function closeGifting(uint8 n) external onlyPhase(Phase.Gifting) {
        uint8 total = uint8(_players.length);
        if (block.timestamp < cfg.giftDeadline && sentCount < total) revert TooEarly();
        if (deliveredCount < sentCount) revert TooEarly();
        uint8 from = allowCursor;
        uint8 to = uint16(from) + n > total ? total : from + n;
        for (uint8 s = from; s < to; s++) {
            address p = _players[s];
            FHE.allow(parcelCoins[s], p);
            for (uint8 i = 0; i < 3; i++) FHE.allow(parcelCards[s][i], p);
            if (cfg.goldenClue) {
                euint8 g = FHE.rem(santaOf[s], 2);
                golden[s] = g;
                FHE.allowThis(g);
                FHE.allow(g, p);
            }
        }
        allowCursor = to;
        if (to == total) {
            phase = Phase.Guessing;
            emit GiftingClosed();
        }
    }

    function claimCoins() external {
        if (phase < Phase.Guessing || phase == Phase.Cancelled) revert WrongPhase(phase);
        uint8 s = _seat(msg.sender);
        if (coinsClaimed[s]) revert NothingToClaim();
        coinsClaimed[s] = true;
        euint64 amt = parcelCoins[s];
        FHE.allowTransient(amt, address(token));
        token.confidentialTransfer(msg.sender, amt);
    }

    // ================================================================== 4. LANTERN HUNT
    function guess(externalEuint8 encSeat, bytes calldata proof) external onlyPhase(Phase.Guessing) {
        uint8 s = _seat(msg.sender);
        if (block.timestamp >= cfg.guessDeadline) revert TooLate();
        uint8 used = attemptsUsed[s];
        if (used >= attemptsAllowed) revert NoAttemptsLeft();
        used++;
        attemptsUsed[s] = used;
        if (used == attemptsAllowed) exhausted++;

        euint8 g = FHE.fromExternal(encSeat, proof);
        euint8 santa = santaOf[s];
        ebool hit = FHE.eq(g, santa);
        euint8 res = _feedback(s, g, santa, hit);
        results[s][used - 1] = res;
        FHE.allowThis(res);
        FHE.allow(res, msg.sender);

        ebool first = FHE.and(hit, FHE.eq(foundAt[s], 0));
        euint8 fa = FHE.select(first, FHE.asEuint8(used), foundAt[s]);
        foundAt[s] = fa;
        FHE.allowThis(fa);
        emit Guessed(s, used - 1);
    }

    function _feedback(uint8 s, euint8 g, euint8 santa, ebool hit) private returns (euint8) {
        Mode m = cfg.mode;
        euint8 zero = FHE.asEuint8(0);
        if (m == Mode.KnockKnock) return FHE.select(hit, zero, FHE.asEuint8(1));
        if (m == Mode.Footprints) {
            // 0 found, 1 = Santa lives in a lower-numbered house, 2 = higher
            return FHE.select(hit, zero, FHE.select(FHE.lt(santa, g), FHE.asEuint8(1), FHE.asEuint8(2)));
        }
        // RedThread: steps along the loop from the guessed house to your Santa
        uint8 n = uint8(_players.length);
        euint8 posG = zero;
        for (uint8 t = 0; t < n; t++) posG = FHE.select(FHE.eq(g, t), cyclePos[t], posG);
        return FHE.rem(FHE.sub(FHE.add(cyclePos[s], n - 1), posG), n);
    }

    // ================================================================== 5. RIBBON REVEAL
    function finalize() external onlyPhase(Phase.Guessing) {
        uint8 n = uint8(_players.length);
        if (block.timestamp < cfg.guessDeadline && exhausted < n) revert TooEarly();
        for (uint8 s = 0; s < n; s++) {
            FHE.makePubliclyDecryptable(santaOf[s]);
            FHE.makePubliclyDecryptable(foundAt[s]);
        }
        phase = Phase.Revealing;
        emit RevealRequested();
    }

    /// @notice Unique handles (first-occurrence order) for the relayer's public decryption.
    function revealHandles() public view returns (bytes32[] memory uniq) { (uniq, ) = _revealLayout(); }

    function _revealLayout() private view returns (bytes32[] memory uniq, uint8[] memory idx) {
        uint8 n = uint8(_players.length);
        uint256 total = uint256(n) * 2;
        bytes32[] memory full = new bytes32[](total);
        for (uint8 s = 0; s < n; s++) {
            full[s] = euint8.unwrap(santaOf[s]);
            full[n + s] = euint8.unwrap(foundAt[s]);
        }
        idx = new uint8[](total);
        bytes32[] memory tmp = new bytes32[](total);
        uint256 u;
        for (uint256 i = 0; i < total; i++) {
            bool seen;
            for (uint256 j = 0; j < u; j++) {
                if (tmp[j] == full[i]) { idx[i] = uint8(j); seen = true; break; }
            }
            if (!seen) { tmp[u] = full[i]; idx[i] = uint8(u); u++; }
        }
        uniq = new bytes32[](u);
        for (uint256 i = 0; i < u; i++) uniq[i] = tmp[i];
    }

    /// @notice Anyone submits the KMS-signed cleartexts; verified on-chain, then scores and prizes are computed.
    function submitReveal(bytes calldata cleartexts, bytes calldata decryptionProof)
        external onlyPhase(Phase.Revealing)
    {
        if (block.timestamp > cfg.revealDeadline) revert TooLate();
        uint8 n = uint8(_players.length);
        (bytes32[] memory uniq, uint8[] memory idx) = _revealLayout();
        if (cleartexts.length != uniq.length * 32) revert BadReveal();
        FHE.checkSignatures(uniq, cleartexts, decryptionProof);
        for (uint8 s = 0; s < n; s++) {
            revealedSanta.push(uint8(_word(cleartexts, idx[s])));
            revealedFoundAt.push(uint8(_word(cleartexts, idx[n + s])));
        }
        phase = Phase.Revealed;
        _score(n);
        emit Revealed();
    }

    function _word(bytes calldata d, uint256 i) private pure returns (uint256) {
        return uint256(bytes32(d[i * 32:(i + 1) * 32]));
    }

    /// @dev scores are computed in plaintext after the reveal (no encrypted score arithmetic).
    function _score(uint8 n) private {
        uint8[] memory recipient = new uint8[](n);
        for (uint8 t = 0; t < n; t++) recipient[revealedSanta[t]] = t; // santa[t] gifts t
        uint256[] memory fPts = new uint256[](n);
        uint256[] memory hPts = new uint256[](n);
        uint256 fTotal;
        uint256 hTotal;
        uint8 bestFa = 255;
        for (uint8 s = 0; s < n; s++) {
            if (!hasSent[s]) continue; // skippers forfeit everything
            uint8 fa = revealedFoundAt[s];
            if (fa > 0) {
                fPts[s] = FIND_POINTS * (attemptsAllowed - fa + 1);
                fTotal += fPts[s];
                if (fa < bestFa) bestFa = fa;
            }
            if (revealedFoundAt[recipient[s]] == 0) { hPts[s] = HIDDEN_POINTS; hTotal += hPts[s]; }
        }
        for (uint8 s = 0; s < n; s++) points.push(fPts[s] + hPts[s]);

        _payPrizes(n, fPts, hPts, fTotal, hTotal);

        // season points + hats (best effort: a broken Almanac never blocks a reveal)
        for (uint8 s = 0; s < n; s++) {
            uint256 hat;
            if (fPts[s] > 0 && revealedFoundAt[s] == bestFa) hat |= 1;
            if (hPts[s] > 0) hat |= 2;
            if (points[s] > 0 || hat > 0 || hasSent[s]) {
                try almanac.record(_players[s], points[s], hat) {} catch {}
            }
        }
    }

    function _payPrizes(uint8 n, uint256[] memory fPts, uint256[] memory hPts, uint256 fTotal, uint256 hTotal) private {
        uint256 pot = cfg.stake * n;
        totalPrizePot = pot;
        if (pot == 0) return;
        if (fTotal == 0 && hTotal == 0) {
            // nobody scored: refund the stakes of those who sent a parcel (skippers forfeit)
            uint256 senders = sentCount;
            if (senders == 0) { for (uint8 s = 0; s < n; s++) prizeOf[_players[s]] += cfg.stake; return; }
            uint256 each = pot / senders;
            bool dust;
            for (uint8 s = 0; s < n; s++) {
                if (!hasSent[s]) continue;
                prizeOf[_players[s]] += each + (dust ? 0 : pot - each * senders);
                dust = true;
            }
            return;
        }
        uint256 fPot = (pot * 60) / 100;
        uint256 hPot = pot - fPot;
        if (fTotal == 0) { hPot += fPot; fPot = 0; }
        if (hTotal == 0) { fPot += hPot; hPot = 0; }
        uint256 fPaid;
        uint256 hPaid;
        uint8 firstF = 255;
        uint8 firstH = 255;
        for (uint8 s = 0; s < n; s++) {
            if (fPts[s] > 0) { uint256 a = (fPot * fPts[s]) / fTotal; prizeOf[_players[s]] += a; fPaid += a; if (firstF == 255) firstF = s; }
            if (hPts[s] > 0) { uint256 a = (hPot * hPts[s]) / hTotal; prizeOf[_players[s]] += a; hPaid += a; if (firstH == 255) firstH = s; }
        }
        if (firstF != 255) prizeOf[_players[firstF]] += fPot - fPaid;
        if (firstH != 255) prizeOf[_players[firstH]] += hPot - hPaid;
    }

    mapping(uint8 => bool) public titleGiven; // per seat: Big Heart sent (by recipient) / Master Bluffer claimed (by Santa)
    event TitleAwarded(address indexed player, uint256 hatMask);

    /// @notice After the reveal, the recipient may thank their Santa with the Big Heart title.
    function giveBigHeart() external onlyPhase(Phase.Revealed) {
        uint8 me = _seat(msg.sender);
        if (titleGiven[me]) revert AlreadyDone();
        uint8 santa = revealedSanta[me];
        if (!hasSent[santa]) revert NotSent();
        titleGiven[me] = true;
        almanac.awardHat(_players[santa], 4);
        emit TitleAwarded(_players[santa], 4);
    }

    /// @notice After the reveal, a Santa nobody found may claim the Master Bluffer title.
    function claimMasterBluffer() external onlyPhase(Phase.Revealed) {
        uint8 me = _seat(msg.sender);
        uint8 recipient;
        for (uint8 t = 0; t < _players.length; t++) if (revealedSanta[t] == me) { recipient = t; break; }
        if (!hasSent[me] || revealedFoundAt[recipient] != 0 || bluffClaimed[me]) revert NothingToClaim();
        bluffClaimed[me] = true;
        almanac.awardHat(msg.sender, 8);
        emit TitleAwarded(msg.sender, 8);
    }
    mapping(uint8 => bool) public bluffClaimed;

    /// @notice Make every feedback of `seat` publicly decryptable after the reveal.
    function publishResults(uint8 seat) external onlyPhase(Phase.Revealed) {
        for (uint8 i = 0; i < attemptsUsed[seat]; i++) FHE.makePubliclyDecryptable(results[seat][i]);
    }

    function claimPrize() external nonReentrant {
        uint256 amt = prizeOf[msg.sender];
        if (amt == 0) revert NothingToClaim();
        prizeOf[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amt}("");
        if (!ok) revert TransferFailed();
        emit PrizeClaimed(msg.sender, amt);
    }

    // ================================================================== timeouts / refunds
    /// @notice Anyone can cancel a stalled room: too few players, a missed assignment or reveal deadline.
    function cancelStalled() external {
        Phase p = phase;
        bool ok;
        if (p == Phase.Joining) ok = block.timestamp >= cfg.joinDeadline && _players.length < cfg.minPlayers;
        else if (p == Phase.Assigning) ok = block.timestamp > cfg.assignDeadline;
        else if (p == Phase.Revealing) ok = block.timestamp > cfg.revealDeadline;
        if (!ok) revert TooEarly();
        phase = Phase.Cancelled;
        emit Cancelled(p);
    }

    function refund() external onlyPhase(Phase.Cancelled) nonReentrant {
        uint256 amt = deposit[msg.sender];
        if (amt == 0) revert NothingToClaim();
        deposit[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amt}("");
        if (!ok) revert TransferFailed();
    }

    // ================================================================== views (handles only; never plaintext)
    function players() external view returns (address[] memory) { return _players; }
    function playerCount() external view returns (uint8) { return uint8(_players.length); }
    function recipientHandle(uint8 s) external view returns (euint8) { return recipientOf[s]; }
    function parcelCoinsHandle(uint8 s) external view returns (euint64) { return parcelCoins[s]; }
    function parcelCardHandle(uint8 s, uint8 i) external view returns (euint8) { return parcelCards[s][i]; }
    function goldenHandle(uint8 s) external view returns (euint8) { return golden[s]; }
    function resultHandle(uint8 s, uint8 a) external view returns (euint8) { return results[s][a]; }

    // ================================================================== internals
    function _seat(address a) private view returns (uint8) {
        uint8 s = seatOf[a];
        if (s == 0) revert NotPlayer();
        return s - 1;
    }

    function _totalUnits(uint8 n) private pure returns (uint8) { return (n - 2) + n; }

    /// @dev Footprints floor(log2(N-2)); KnockKnock ceil((N-2)/3); host value overrides; never above N-2.
    function _attempts(uint8 n) private view returns (uint8 a) {
        uint8 pool = n - 2;
        if (cfg.customAttempts > 0) a = cfg.customAttempts;
        else if (cfg.mode == Mode.KnockKnock) a = uint8((uint256(pool) + 2) / 3);
        else {
            uint8 l;
            uint8 x = pool;
            while (x > 1) { x >>= 1; l++; }
            a = l;
        }
        if (a == 0) a = 1;
        if (a > pool) a = pool;
    }
}
