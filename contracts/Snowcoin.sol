// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint64, ebool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Snowcoin (ERC-7984-style)
/// @notice Gift currency with fully encrypted balances and transfer amounts.
///         Includes a rate-limited public faucet so any tester can fund themselves.
contract Snowcoin is ZamaEthereumConfig {
    string public constant name = "Snowcoin";
    string public constant symbol = "SNOW";
    uint8 public constant decimals = 6;

    uint64 public constant FAUCET_AMOUNT = 1_000 * 1e6;
    uint256 public constant FAUCET_COOLDOWN = 1 hours;

    mapping(address => euint64) private _balances;
    mapping(address => mapping(address => uint48)) private _operatorUntil;
    mapping(address => uint256) public lastFaucet;

    event ConfidentialTransfer(address indexed from, address indexed to, euint64 amount);
    event OperatorSet(address indexed holder, address indexed operator, uint48 until);
    event Faucet(address indexed to, uint64 amount);

    error NotAuthorized();
    error FaucetCooldown(uint256 availableAt);
    error ZeroAddress();

    function confidentialBalanceOf(address a) external view returns (euint64) {
        return _balances[a];
    }

    function isOperator(address holder, address spender) public view returns (bool) {
        return holder == spender || _operatorUntil[holder][spender] > block.timestamp;
    }

    function setOperator(address operator, uint48 until) external {
        _operatorUntil[msg.sender][operator] = until;
        emit OperatorSet(msg.sender, operator, until);
    }

    /// @notice Mint FAUCET_AMOUNT of encrypted tokens to the caller (once per cooldown).
    function faucet() external {
        uint256 next = lastFaucet[msg.sender] + FAUCET_COOLDOWN;
        if (lastFaucet[msg.sender] != 0 && block.timestamp < next) revert FaucetCooldown(next);
        lastFaucet[msg.sender] = block.timestamp;
        euint64 minted = FHE.asEuint64(FAUCET_AMOUNT);
        _credit(msg.sender, minted);
        emit Faucet(msg.sender, FAUCET_AMOUNT);
    }

    /// @notice Transfer an encrypted amount supplied by a user (with input proof).
    function confidentialTransfer(
        address to,
        externalEuint64 encAmount,
        bytes calldata proof
    ) external returns (euint64 sent) {
        euint64 amt = FHE.fromExternal(encAmount, proof);
        sent = _transfer(msg.sender, to, amt);
    }

    /// @notice Transfer an existing ciphertext handle the caller is allowed to use.
    function confidentialTransfer(address to, euint64 amount) external returns (euint64 sent) {
        if (!FHE.isSenderAllowed(amount)) revert NotAuthorized();
        sent = _transfer(msg.sender, to, amount);
    }

    /// @notice Operator pull with an existing handle the operator is allowed to use.
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64 sent) {
        if (!isOperator(from, msg.sender)) revert NotAuthorized();
        if (!FHE.isSenderAllowed(amount)) revert NotAuthorized();
        sent = _transfer(from, to, amount);
    }

    function _transfer(address from, address to, euint64 amount) internal returns (euint64 sent) {
        if (to == address(0)) revert ZeroAddress();
        // clamp to balance: a transfer that exceeds the balance silently moves 0
        ebool ok = FHE.le(amount, _balances[from]);
        sent = FHE.select(ok, amount, FHE.asEuint64(0));
        _balances[from] = FHE.sub(_balances[from], sent);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);
        _credit(to, sent);
        FHE.allow(sent, from);
        FHE.allow(sent, to);
        FHE.allow(sent, msg.sender);
        emit ConfidentialTransfer(from, to, sent);
    }

    function _credit(address to, euint64 amount) internal {
        _balances[to] = FHE.add(_balances[to], amount);
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
    }
}
