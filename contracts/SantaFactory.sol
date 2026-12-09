// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {SantaRoom} from "./SantaRoom.sol";

/// @title SantaFactory
/// @notice Clones rooms, indexes them and tells the Almanac which rooms are genuine.
contract SantaFactory {
    address public immutable implementation;
    address public immutable token;
    address public immutable almanac;
    address[] private _rooms;
    mapping(address => address[]) private _byHost;
    mapping(address => bool) public isRoom;

    event RoomCreated(address indexed room, address indexed host, SantaRoom.Config cfg);

    constructor(address token_, address almanac_) {
        implementation = address(new SantaRoom());
        token = token_;
        almanac = almanac_;
    }

    function createRoom(SantaRoom.Config calldata cfg) external returns (address room) {
        room = Clones.clone(implementation);
        isRoom[room] = true;
        SantaRoom(room).initialize(msg.sender, cfg, token, almanac);
        _rooms.push(room);
        _byHost[msg.sender].push(room);
        emit RoomCreated(room, msg.sender, cfg);
    }

    function roomCount() external view returns (uint256) { return _rooms.length; }

    function rooms(uint256 offset, uint256 limit) external view returns (address[] memory out) {
        uint256 total = _rooms.length;
        if (offset >= total) return new address[](0);
        uint256 n = total - offset < limit ? total - offset : limit;
        out = new address[](n);
        for (uint256 i = 0; i < n; i++) out[i] = _rooms[total - 1 - offset - i];
    }

    function roomsOf(address host) external view returns (address[] memory) { return _byHost[host]; }
}
