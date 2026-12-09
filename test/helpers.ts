import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

export const Mode = { Footprints: 0, KnockKnock: 1, RedThread: 2 };

export async function deployAll() {
  const token = await (await ethers.getContractFactory("Snowcoin")).deploy();
  const almanac = await (await ethers.getContractFactory("Almanac")).deploy();
  const factory = await (await ethers.getContractFactory("SantaFactory")).deploy(await token.getAddress(), await almanac.getAddress());
  await almanac.setRegistry(await factory.getAddress());
  return { token, almanac, factory };
}

export async function createRoom(factory: any, host: HardhatEthersSigner, over: Record<string, any> = {}) {
  const now = await time.latest();
  const cfg = {
    minPlayers: 4, maxPlayers: 32, joinDeadline: now + 1000, assignDeadline: now + 5000, giftDeadline: now + 9000,
    guessDeadline: now + 13000, revealDeadline: now + 20000, stake: 0n, mode: Mode.Footprints, customAttempts: 0,
    goldenClue: false, ...over,
  };
  const rc = await (await factory.connect(host).createRoom(cfg)).wait();
  const ev = rc.logs.map((l: any) => { try { return factory.interface.parseLog(l); } catch { return null; } }).find((e: any) => e?.name === "RoomCreated");
  return { room: await ethers.getContractAt("SantaRoom", ev.args.room), cfg };
}

export async function joinAll(room: any, players: HardhatEthersSigner[], stake = 0n) {
  for (const p of players) await (await room.connect(p).join({ value: stake })).wait();
}

export async function crank(room: any, signer: HardhatEthersSigner, batch = 2) {
  await time.increaseTo((await room.cfg()).joinDeadline);
  await (await room.connect(signer).closeJoining()).wait();
  while ((await room.phase()) == 1n) await (await room.connect(signer).assignStep(batch)).wait();
}

export async function unseal(room: any, handle: string, signer: any, type = FhevmType.euint8) {
  return fhevm.userDecryptEuint(type, handle, await room.getAddress(), signer);
}
export async function myRecipient(room: any, seat: number, signer: any) {
  return Number(await unseal(room, await room.recipientHandle(seat), signer));
}
export async function encU8(room: any, user: string, v: number) {
  return fhevm.createEncryptedInput(await room.getAddress(), user).add8(v).encrypt();
}
export async function encParcel(room: any, user: string, coins: bigint, cards: [number, number, number]) {
  return fhevm.createEncryptedInput(await room.getAddress(), user).add64(coins).add8(cards[0]).add8(cards[1]).add8(cards[2]).encrypt();
}

/** Send a parcel and route it to every seat. */
export async function postParcel(room: any, token: any, p: any, seat: number, coins: bigint, cards: [number, number, number]) {
  const e = await encParcel(room, p.address, coins, cards);
  await (await room.connect(p).sendParcel(e.handles[0], e.handles[1], e.handles[2], e.handles[3], e.inputProof)).wait();
  const n = Number(await room.playerCount());
  while (Number(await room.deliveredUpTo(seat)) < n) await (await room.deliver(seat, 8)).wait();
}
export async function closeGifting(room: any, n = 8) {
  while ((await room.phase()) == 2n) await (await room.closeGifting(n)).wait();
}
