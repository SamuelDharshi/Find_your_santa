// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

interface IRoomRegistry {
    function isRoom(address) external view returns (bool);
}

/// @title Almanac
/// @notice Season points and cosmetic hats earned from public reveal results.
///         Only rooms created by the factory can write.
contract Almanac {
    uint256 public constant HAT_BLOODHOUND = 1; // fastest find
    uint256 public constant HAT_GHOST = 2; // stayed hidden
    uint256 public constant HAT_BIG_HEART = 4; // thanked by the person they gifted
    uint256 public constant HAT_MASTER_BLUFFER = 8; // stayed hidden and owned it

    address public owner;
    IRoomRegistry public registry;
    uint32 public season = 1;

    mapping(uint32 => mapping(address => uint256)) public points;
    mapping(uint32 => address[]) private _seasonPlayers;
    mapping(uint32 => mapping(address => bool)) private _seen;
    mapping(address => uint256) public hats; // bitmask of earned hats
    mapping(address => uint32) public matchesPlayed;

    event Recorded(uint32 indexed season, address indexed player, uint256 points, uint256 hatMask);
    event SeasonStarted(uint32 season);

    error NotOwner();
    error NotRoom();
    error AlreadySet();

    constructor() { owner = msg.sender; }

    function setRegistry(address r) external {
        if (msg.sender != owner) revert NotOwner();
        if (address(registry) != address(0)) revert AlreadySet();
        registry = IRoomRegistry(r);
    }

    function startNextSeason() external {
        if (msg.sender != owner) revert NotOwner();
        season++;
        emit SeasonStarted(season);
    }

    function record(address player, uint256 pts, uint256 hatMask) external {
        if (address(registry) == address(0) || !registry.isRoom(msg.sender)) revert NotRoom();
        if (!_seen[season][player]) { _seen[season][player] = true; _seasonPlayers[season].push(player); }
        points[season][player] += pts;
        hats[player] |= hatMask;
        matchesPlayed[player]++;
        emit Recorded(season, player, pts, hatMask);
    }

    /// @notice Opt-in titles granted by a finished room (see SantaRoom.giveBigHeart / claimMasterBluffer).
    function awardHat(address player, uint256 hatMask) external {
        if (address(registry) == address(0) || !registry.isRoom(msg.sender)) revert NotRoom();
        hats[player] |= hatMask;
        emit Recorded(season, player, 0, hatMask);
    }

    function seasonPlayerCount(uint32 s) external view returns (uint256) { return _seasonPlayers[s].length; }

    function seasonPlayers(uint32 s, uint256 offset, uint256 limit)
        external view returns (address[] memory who, uint256[] memory pts)
    {
        uint256 total = _seasonPlayers[s].length;
        if (offset >= total) return (new address[](0), new uint256[](0));
        uint256 n = total - offset < limit ? total - offset : limit;
        who = new address[](n); pts = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            who[i] = _seasonPlayers[s][offset + i];
            pts[i] = points[s][who[i]];
        }
    }
}
