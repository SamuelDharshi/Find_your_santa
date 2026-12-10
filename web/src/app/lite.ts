import type { Address, PublicClient } from "viem";
import { ABI, parseCfg } from "@/chain";

export type RoomLite = { address: Address; phase: number; players: Address[]; max: number; mode: number; stake: bigint };

/** Cheap summary of a room for lists (shelf, almanac). */
export async function loadRoomLite(pub: PublicClient, address: Address): Promise<RoomLite> {
  const rd = (fn: string) => pub.readContract({ address, abi: ABI.room, functionName: fn });
  const [phase, players, cfg] = await Promise.all([rd("phase"), rd("players"), rd("cfg")]) as unknown as [number, Address[], unknown];
  const k = parseCfg(cfg);
  return { address, phase: Number(phase), players: [...players], max: k.maxPlayers, mode: k.mode, stake: k.stake };
}
