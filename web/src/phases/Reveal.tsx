"use client";
import { useMemo, useRef } from "react";
import { formatEther, type Hex } from "viem";
import { usePublicClient } from "wagmi";
import { ABI, short } from "@/chain";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePublicReveal, useTx } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip, Villager } from "@/scene/Art";
import { Badge, Button, Card, Countdown, useAction } from "@/ui/kit";
import { play } from "@/ui/sound";
import type { PhaseProps } from "./Gather";

/** Phase 4: the night is over; anyone fetches the KMS-signed public decryption and submits it. */
export function RevealStep({ room, refresh }: PhaseProps) {
  const pub = usePublicClient();
  const tx = useTx();
  const decrypt = usePublicReveal();
  const { busy, run, stage } = useAction();
  const go = () => run("reveal", async (set) => {
    set("opening");
    const handles = (await pub!.readContract({ address: room.address, abi: ABI.room, functionName: "revealHandles" })) as Hex[];
    const { cleartexts, proof } = await decrypt(handles);
    set("sent");
    const r = await tx({ address: room.address, abi: ABI.room, fn: "submitReveal", args: [cleartexts, proof] });
    refresh(); play("win"); return r;
  }, "The ribbon is flying — verified on-chain");
  const stall = () => run("stall", async () => { const r = await tx({ address: room.address, abi: ABI.room, fn: "cancelStalled" }); refresh(); return r; }, "Room cancelled — refunds open");
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Pip mood="happy" line="Ready for the Ribbon Reveal? The village unseals the whole loop together." />
      <Card className="space-y-3 text-center">
        <h2 className="text-2xl">🎀 Ribbon Reveal</h2>
        <p className="text-sm opacity-75">The loop and the found-attempts are now publicly decryptable. Submit the KMS-signed result; the contract verifies the signatures, counts points and sets the prizes.</p>
        <Countdown to={room.cfg.revealDeadline} label="reveal deadline" />
        <div className="flex flex-wrap justify-center gap-2">
          <Button tone="gold" busy={busy === "reveal"} onClick={go}>Decrypt &amp; reveal on-chain</Button>
          <Button tone="ghost" busy={busy === "stall"} onClick={stall}>Cancel if deadline missed</Button>
        </div>
        {busy === "reveal" && <p className="text-sm font-bold">{stage === "opening" ? "Opening…" : "Sent — waiting for confirmation…"}</p>}
      </Card>
    </div>
  );
}

export function Reveal({ room, seat, refresh }: PhaseProps) {
  const tx = useTx();
  const { busy, run } = useAction();
  const rv = room.revealed!;
  const n = room.players.length;
  const ribbon = useMemo(() => {
    const rec = new Array<number>(n);
    rv.santa.forEach((s, t) => { rec[s] = t; }); // santa[t] gifts t
    const out: { from: number; to: number }[] = []; let c = 0;
    for (let k = 0; k < n; k++) { out.push({ from: c, to: rec[c] }); c = rec[c]; }
    return out;
  }, [rv, n]);
  const sent = room.hasSent;
  const bestFa = Math.min(...rv.foundAt.filter((f, i) => f > 0 && sent[i]).concat([999]));
  const titles = (i: number) => {
    const t: string[] = [];
    if (sent[i] && rv.foundAt[i] > 0 && rv.foundAt[i] === bestFa) t.push("🐕 Bloodhound");
    const recip = rv.santa.findIndex((s) => s === i);
    if (sent[i] && recip >= 0 && rv.foundAt[recip] === 0) t.push("👻 Ghost");
    return t;
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const share = () => {
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    c.width = 900; c.height = 520;
    ctx.fillStyle = "#5a0b17"; ctx.fillRect(0, 0, 900, 520);
    ctx.fillStyle = "#f6f1e7"; ctx.font = "700 40px sans-serif"; ctx.fillText("Find Your Santa", 40, 70);
    ctx.font = "24px sans-serif"; ctx.fillStyle = "#ffc857";
    ctx.fillText(`Village ${short(room.address)} · ${n} villagers`, 40, 110);
    const cx = 640, cy = 300, R = 170;
    const p = (i: number) => [cx + R * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), cy + R * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)];
    ctx.strokeStyle = "#d7374a"; ctx.lineWidth = 4;
    ribbon.forEach((e) => { const [x1, y1] = p(e.from), [x2, y2] = p(e.to); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); });
    for (let i = 0; i < n; i++) { const [x, y] = p(i); ctx.fillStyle = "#ffc857"; ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.fill(); ctx.fillStyle = "#5a0b17"; ctx.font = "700 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText(String(i), x, y + 5); }
    ctx.textAlign = "left"; ctx.fillStyle = "#f6f1e7"; ctx.font = "22px sans-serif";
    const top = rv.points.map((pt, i) => [i, pt] as const).sort((a, b) => Number(b[1] - a[1])).slice(0, 5);
    top.forEach(([i, pt], k) => ctx.fillText(`${k + 1}. house ${i} — ${pt} pts`, 40, 190 + k * 40));
    const a = document.createElement("a"); a.download = "find-your-santa.png"; a.href = c.toDataURL("image/png"); a.click();
  };
  const claim = () => run("prize", async () => { const r = await tx({ address: room.address, abi: ABI.room, fn: "claimPrize" }); refresh(); return r; }, "Prize sent to your wallet");
  const mySanta = seat >= 0 ? rv.santa[seat] : -1;
  const myRecip = seat >= 0 ? rv.santa.findIndex((x) => x === seat) : -1;
  const canHeart = mySanta >= 0 && sent[mySanta];
  const canBluff = seat >= 0 && sent[seat] && myRecip >= 0 && rv.foundAt[myRecip] === 0;
  const title = (fn: string, ok: string) => run(fn, async () => { const r = await tx({ address: room.address, abi: ABI.room, fn }); refresh(); return r; }, ok);
  const myPrize = seat >= 0 ? rv.prizes[seat] : 0n;
  return (
    <div className="space-y-6">
      <Pip mood="happy" line="The red ribbon closed the loop! Here is who gifted whom, and who found whom." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card night><Village slots={n} players={room.players} me={seat} ribbon={ribbon} lit={room.players.map(() => true)} caption="The full gift loop as a red ribbon" /></Card>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 text-2xl">🏆 Scoreboard</h2>
            <Table className="text-sm">
              <TableHeader><TableRow><TableHead>House</TableHead><TableHead>Villager</TableHead><TableHead>Found</TableHead><TableHead>Points</TableHead><TableHead>Prize</TableHead></TableRow></TableHeader>
              <TableBody>{room.players.map((p, i) => (
                <TableRow key={p}>
                  <TableCell className="font-bold">{i}</TableCell>
                  <TableCell><span className="flex items-center gap-1"><Villager address={p} size={24} />{i === seat ? "you" : short(p)}</span>{titles(i).map((t) => <Badge key={t} tone="lantern">{t}</Badge>)}{!sent[i] && <Badge tone="mute">skipped</Badge>}</TableCell>
                  <TableCell>{rv.foundAt[i] > 0 ? `attempt ${rv.foundAt[i]}` : "—"}</TableCell>
                  <TableCell className="num font-bold">{String(rv.points[i])}</TableCell>
                  <TableCell className="num text-xs">{rv.prizes[i] > 0n ? `${formatEther(rv.prizes[i])} ETH` : "—"}</TableCell>
                </TableRow>))}</TableBody></Table>
            <p className="mt-2 text-xs opacity-60">Find your Santa: 100 × (lanterns − attempt + 1). Stay hidden after sending a parcel: 150.</p>
          </Card>
          {seat >= 0 && myPrize > 0n && (
            <Card className="flex items-center justify-between"><span className="font-bold">You won <b className="text-berry">{formatEther(myPrize)} ETH</b></span>
              <Button tone="gold" busy={busy === "prize"} onClick={claim}>Claim prize</Button></Card>
          )}
          {seat >= 0 && (canHeart || canBluff) && (
            <Card>
              <h3 className="mb-2 text-xl">Titles</h3>
              <div className="flex flex-wrap gap-2">
                {canHeart && <Button busy={busy === "giveBigHeart"} onClick={() => title("giveBigHeart", "Big Heart sent to your Santa")}>💝 Thank my Santa (Big Heart)</Button>}
                {canBluff && <Button tone="pine" busy={busy === "claimMasterBluffer"} onClick={() => title("claimMasterBluffer", "Master Bluffer claimed")}>🎭 Claim Master Bluffer</Button>}
              </div>
            </Card>
          )}
          <div className="flex gap-2"><Button tone="pine" onClick={share}>🖼️ Download share image</Button></div>
          <canvas ref={canvasRef} className="hidden" aria-hidden />
        </div>
      </div>
    </div>
  );
}
