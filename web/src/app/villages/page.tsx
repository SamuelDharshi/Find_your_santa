"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePublicClient } from "wagmi";
import { formatEther, type Address } from "viem";
import { ABI, MODES, PHASES, getDeployment, short } from "@/chain";
import { Badge, Card } from "@/ui/kit";
import { Villager } from "@/scene/Art";
import { loadRoomLite, type RoomLite } from "../lite";

export default function Villages() {
  const dep = getDeployment();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3"><h1 className="font-hero text-5xl">Villages</h1><Link href="/create" className="btn btn-gold">Create a village</Link></div>
      {dep ? <Shelf /> : <Card><p>Contracts are not deployed to Sepolia yet.</p></Card>}
    </div>
  );
}

function Shelf() {
  const pub = usePublicClient();
  const [rooms, setRooms] = useState<RoomLite[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const dep = getDeployment()!;
  const done = useRef(false);
  useEffect(() => {
    if (!pub || done.current) return; done.current = true;
    (async () => {
      try {
        const addrs = (await pub.readContract({ address: dep.factory, abi: ABI.factory, functionName: "rooms", args: [0n, 30n] })) as Address[];
        setRooms(await Promise.all(addrs.map((a) => loadRoomLite(pub, a))));
      } catch (e) { setErr((e as Error).message.slice(0, 200)); }
    })();
  }, [pub, dep.factory]);
  if (err) return <Card><span className="text-berry">{err}</span></Card>;
  if (!rooms) return <Card>Dusting off the shelf…</Card>;
  if (!rooms.length) return <Card>No villages yet. <Link href="/create" className="font-bold text-berry underline">Create the first one.</Link></Card>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rooms.map((r) => (
        <Link key={r.address} href={`/room/${r.address}`} className="block rounded-[1.25rem] transition hover:-translate-y-1">
          <Card night>
            <div className="flex items-center justify-between"><span className="font-display">{short(r.address)}</span><Badge tone={r.phase === 5 ? "pine" : r.phase === 6 ? "mute" : "lantern"}>{PHASES[r.phase]}</Badge></div>
            <div className="mt-3 flex -space-x-2">{r.players.slice(0, 8).map((p) => <Villager key={p} address={p} size={34} />)}</div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold opacity-80"><span>{r.players.length}/{r.max} villagers</span><span>· {MODES[r.mode]}</span><span>· {r.stake > 0n ? `${formatEther(r.stake)} ETH` : "free"}</span></div>
          </Card>
        </Link>
      ))}
    </div>
  );
}
