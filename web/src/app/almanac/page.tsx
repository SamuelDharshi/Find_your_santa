"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAccount, usePublicClient } from "wagmi";
import type { Address } from "viem";
import { ABI, getDeployment, short } from "@/chain";
import { Badge, Card } from "@/ui/kit";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pip, Villager } from "@/scene/Art";
import { Village } from "@/scene/Village";
import { indexedLeaderboard } from "@/chain/indexer";
import { loadRoomLite, type RoomLite } from "../lite";

const HATS: [number, string, string][] = [[1, "🐕", "Bloodhound hat — fastest find"], [2, "👻", "Ghost hat — stayed hidden"], [4, "💝", "Big Heart — thanked by who you gifted"], [8, "🎭", "Master Bluffer — stayed hidden and owned it"]];

export default function Almanac() {
  const pub = usePublicClient();
  const { address } = useAccount();
  const dep = getDeployment();
  const [season, setSeason] = useState(1);
  const [board, setBoard] = useState<{ who: Address[]; pts: bigint[] } | null>(null);
  const [mine, setMine] = useState<{ hats: bigint; played: number } | null>(null);
  const [shelf, setShelf] = useState<RoomLite[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!pub || !dep) return;
    (async () => {
      try {
        const rd = (a: Address, abi: typeof ABI.almanac, fn: string, args: unknown[] = []) => pub.readContract({ address: a, abi, functionName: fn, args });
        const s = Number(await rd(dep.almanac, ABI.almanac, "season"));
        setSeason(s);
        const idx = await indexedLeaderboard();
        const [who, pts] = idx ? ([idx.who, idx.pts] as [Address[], bigint[]]) : ((await rd(dep.almanac, ABI.almanac, "seasonPlayers", [s, 0n, 100n])) as [Address[], bigint[]]);
        const order = who.map((w, i) => ({ w, p: pts[i] })).sort((a, b) => Number(b.p - a.p));
        setBoard({ who: order.map((o) => o.w), pts: order.map((o) => o.p) });
        if (address) setMine({ hats: (await rd(dep.almanac, ABI.almanac, "hats", [address])) as bigint, played: Number(await rd(dep.almanac, ABI.almanac, "matchesPlayed", [address])) });
        const rooms = (await rd(dep.factory, ABI.factory, "rooms", [0n, 40n])) as Address[];
        const lite = await Promise.all(rooms.map((r) => loadRoomLite(pub, r)));
        setShelf(lite.filter((r) => r.phase === 5));
      } catch (e) { setErr((e as Error).message.slice(0, 200)); }
    })();
  }, [pub, dep, address]);

  if (!dep) return <Card>The contracts are not deployed on Sepolia yet.</Card>;
  return (
    <div className="space-y-6">
      <Pip mood="happy" line="Welcome to the Almanac: season scores, hats you have earned, and every finished village on the shelf." />
      {err && <Card><span className="text-berry">{err}</span></Card>}
      <Tabs defaultValue="board" className="w-full min-w-0 flex-col">
        <TabsList><TabsTrigger value="board">Leaderboard</TabsTrigger><TabsTrigger value="hats">Hats</TabsTrigger><TabsTrigger value="shelf">Shelf</TabsTrigger></TabsList>
        <TabsContent value="board" className="min-w-0">
        <Card>
          <h2 className="mb-2 text-2xl">🏅 Season {season} leaderboard</h2>
          {!board ? "Counting points…" : board.who.length === 0 ? <p className="text-sm opacity-70">No finished villages this season yet.</p> : (
            <ol className="space-y-1.5">{board.who.slice(0, 20).map((w, i) => (
              <li key={w} className="flex items-center gap-2 rounded-xl bg-black/5 px-3 py-1.5 text-sm font-bold"><span className="w-6 text-right opacity-60">{i + 1}</span><Villager address={w} size={28} />{short(w)}<span className="ml-auto font-display text-berry">{String(board.pts[i])}</span></li>
            ))}</ol>
          )}
        </Card>
        </TabsContent>
        <TabsContent value="hats" className="min-w-0">
        <Card>
          <h2 className="mb-2 text-2xl">🎩 Your hats</h2>
          {!address ? <p className="text-sm opacity-70">Connect a wallet to see your hats.</p> : (
            <div className="space-y-2">
              <div className="text-sm font-bold">Villages played: {mine?.played ?? 0}</div>
              {HATS.map(([bit, icon, label]) => {
                const has = mine ? (mine.hats & BigInt(bit)) !== 0n : false;
                return <div key={bit} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-bold ${has ? "bg-lantern/30" : "bg-black/5 opacity-50"}`}><span className="text-2xl">{icon}</span>{label}{has && <Badge tone="pine">earned</Badge>}</div>;
              })}
            </div>
          )}
        </Card>
        </TabsContent>
        <TabsContent value="shelf" className="min-w-0">
        <h2 className="mb-3 text-2xl">🔮 The shelf</h2>
        {!shelf ? <Card>Dusting…</Card> : shelf.length === 0 ? <Card>No finished villages yet.</Card> : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shelf.map((r) => (
              <Link key={r.address} href={`/room/${r.address}`} className="block rounded-2xl transition hover:-translate-y-1">
                <Card night className="!p-2"><Village slots={r.players.length} players={r.players} caption={`Finished village ${short(r.address)}`} /><div className="text-center text-xs font-bold opacity-70">{short(r.address)} · {r.players.length} villagers</div></Card>
              </Link>
            ))}
          </div>
        )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
