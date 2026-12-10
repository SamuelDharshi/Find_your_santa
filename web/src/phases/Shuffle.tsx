"use client";
import { useEffect, useState } from "react";
import { decodeEventLog } from "viem";
import { ABI } from "@/chain";
import { useTx } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip } from "@/scene/Art";
import { Button, Card, Countdown, toast, useAction } from "@/ui/kit";
import { play } from "@/ui/sound";
import type { PhaseProps } from "./Gather";

export function Shuffle({ room, seat, refresh }: PhaseProps) {
  const tx = useTx();
  const { busy, run } = useAction();
  const n = room.players.length;
  const [batch, setBatch] = useState(n <= 8 ? 4 : n <= 16 ? 2 : 1);
  const [auto, setAuto] = useState(false);
  const pct = room.totalUnits ? Math.round((room.assignCursor / room.totalUnits) * 100) : 0;

  const crank = async () => {
    const rc = await tx({ address: room.address, abi: ABI.room, fn: "assignStep", args: [batch] });
    refresh();
    // stop on the receipt's own event (public RPC reads can lag a block)
    return rc.logs.some((l) => { try { return decodeEventLog({ abi: ABI.room, data: l.data, topics: l.topics }).eventName === "AssignmentDone"; } catch { return false; } }) ? "done" : "more";
  };
  useEffect(() => {
    if (!auto) return;
    // per-run flag: React strict mode runs the effect twice in dev, which must not start two cranking loops
    let cancelled = false;
    (async () => {
      let fails = 0;
      while (!cancelled) {
        try {
          if ((await crank()) === "done") { setAuto(false); toast.ok("The shuffle is complete — nobody can read the loop"); play("bell"); return; }
          fails = 0;
        } catch (e) {
          const msg = (e as Error).message ?? "crank failed";
          console.error("[shuffle] crank error", msg);
          // public RPCs can lag a block and reject a step; retry a couple of times unless the user declined
          if (/reject|denied/i.test(msg) || ++fails > 3) { toast.err(msg.slice(0, 160)); setAuto(false); return; }
          await new Promise((r) => setTimeout(r, 4000));
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card night className="lg:col-span-3"><Village slots={n} players={room.players} me={seat} sealedNames caption="Name tags tumble face down in the hat machine and never turn over" /></Card>
      <div className="space-y-4 lg:col-span-2">
        <Pip mood="think" line="The hat machine is shuffling names… every tag stays face down. Even I can't peek!" />
        <Card>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-2xl">🎩 The Great Shuffle</h2><Countdown to={room.cfg.assignDeadline} label="deadline" /></div>
          <p className="mb-3 text-sm opacity-75">The contract mixes encrypted house numbers (an oblivious Fisher–Yates), then reads them as one big loop. Anyone can turn the crank.</p>
          <div className="mb-1 h-4 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-berry transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="mb-3 text-xs font-bold opacity-70">{room.assignCursor} / {room.totalUnits} steps · {pct}%</div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-bold">Steps per tx <select className="field !inline-block !w-20" value={batch} onChange={(e) => setBatch(+e.target.value)}>{[1, 2, 3, 4].map((b) => <option key={b}>{b}</option>)}</select></label>
            <Button busy={busy === "crank"} disabled={auto} onClick={() => run("crank", () => crank(), "Crank turned")}>⚙️ Crank once</Button>
            <Button tone={auto ? "ghost" : "gold"} onClick={() => setAuto(!auto)}>{auto ? "Stop" : "Auto-crank until done"}</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
