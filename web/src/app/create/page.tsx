"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseEther, decodeEventLog, type Address } from "viem";
import { useAccount } from "wagmi";
import { WalletButton } from "@/ui/WalletButton";
import { ABI, MODES, MODE_HELP, getDeployment } from "@/chain";
import { useTx } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip } from "@/scene/Art";
import { Button, Card, Field, useAction } from "@/ui/kit";

const num = (v: string, d: number) => (Number.isFinite(+v) && v !== "" ? +v : d);

function attempts(mode: number, n: number, custom: number) {
  const pool = n - 2;
  let a = custom > 0 ? custom : mode === 1 ? Math.ceil(pool / 3) : Math.floor(Math.log2(pool));
  a = Math.max(1, Math.min(a, pool));
  return a;
}

export default function Create() {
  const { address } = useAccount();
  const tx = useTx();
  const router = useRouter();
  const { busy, run } = useAction();
  const dep = getDeployment();
  const [f, setF] = useState({ min: "4", max: "8", join: "30", assign: "20", gift: "60", guess: "60", reveal: "60", stake: "0", mode: 0, custom: "0", golden: false });
  const set = (k: keyof typeof f, v: string | number | boolean) => setF((s) => ({ ...s, [k]: v }));
  const max = num(f.max, 8), min = num(f.min, 4);
  const bad = min < 4 || max > 32 || min > max || (f.mode === 2 && num(f.custom, 0) < 1);

  const create = () => run("create", async () => {
    const now = Math.floor(Date.now() / 1000);
    const j = now + num(f.join, 30) * 60, a = j + num(f.assign, 20) * 60, g = a + num(f.gift, 60) * 60, u = g + num(f.guess, 60) * 60, r = u + num(f.reveal, 60) * 60;
    const cfg = { minPlayers: min, maxPlayers: max, joinDeadline: BigInt(j), assignDeadline: BigInt(a), giftDeadline: BigInt(g), guessDeadline: BigInt(u), revealDeadline: BigInt(r),
      stake: parseEther(f.stake || "0"), mode: f.mode, customAttempts: num(f.custom, 0), goldenClue: f.golden };
    const rc = await tx({ address: dep!.factory, abi: ABI.factory, fn: "createRoom", args: [cfg] });
    for (const l of rc.logs) {
      try { const ev = decodeEventLog({ abi: ABI.factory, data: l.data, topics: l.topics }); if (ev.eventName === "RoomCreated") { router.push(`/room/${(ev.args as unknown as { room: Address }).room}`); break; } } catch { /* other log */ }
    }
    return rc;
  }, "Village created");

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <Pip mood="calm" line="Pin your notice on the town-hall board. The preview village grows as you add houses." />
        <Card>
          <h1 className="mb-3 text-3xl">📜 Town-hall notice</h1>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Min villagers" hint="at least 4"><input className="field" inputMode="numeric" value={f.min} onChange={(e) => set("min", e.target.value)} /></Field>
            <Field label="Max villagers" hint="up to 32"><input className="field" inputMode="numeric" value={f.max} onChange={(e) => set("max", e.target.value)} /></Field>
            <Field label="Gather window (min)"><input className="field" inputMode="numeric" value={f.join} onChange={(e) => set("join", e.target.value)} /></Field>
            <Field label="Shuffle window (min)" hint="cancelled + refunded if missed"><input className="field" inputMode="numeric" value={f.assign} onChange={(e) => set("assign", e.target.value)} /></Field>
            <Field label="Post Night window (min)"><input className="field" inputMode="numeric" value={f.gift} onChange={(e) => set("gift", e.target.value)} /></Field>
            <Field label="Lantern Hunt window (min)"><input className="field" inputMode="numeric" value={f.guess} onChange={(e) => set("guess", e.target.value)} /></Field>
            <Field label="Reveal window (min)" hint="cancelled + refunded if missed"><input className="field" inputMode="numeric" value={f.reveal} onChange={(e) => set("reveal", e.target.value)} /></Field>
            <Field label="Stake per villager (ETH)" hint="0 = free. Skipping your parcel forfeits it."><input className="field" value={f.stake} onChange={(e) => set("stake", e.target.value)} /></Field>
            <Field label="Hunt mode" hint={MODE_HELP[f.mode]}>
              <select className="field" value={f.mode} onChange={(e) => set("mode", +e.target.value)}>{MODES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select>
            </Field>
            <Field label="Custom lanterns" hint={f.mode === 2 ? "required for Red Thread" : "0 = use the mode formula"}><input className="field" inputMode="numeric" value={f.custom} onChange={(e) => set("custom", e.target.value)} /></Field>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={f.golden} onChange={(e) => set("golden", e.target.checked)} /> ✨ Golden Clue (contract certifies if your Santa’s house number is odd or even)</label>
          <div className="mt-3 rounded-xl bg-black/5 p-3 text-xs font-bold">
            Lanterns per villager: {[4, 8, 16, 32].filter((n) => n >= min && n <= max).map((n) => `${n} players → ${attempts(f.mode, n, num(f.custom, 0))}`).join(" · ") || "—"}
          </div>
          <div className="mt-4">
            {!address ? <WalletButton label="Connect wallet" /> : <Button busy={busy === "create"} disabled={bad || !dep} onClick={create}>🏘️ Pin the notice &amp; build the village</Button>}
            {!dep && <p className="mt-2 text-sm font-bold text-berry">Contracts are not deployed on Sepolia yet.</p>}
          </div>
        </Card>
      </div>
      <Card night className="lg:col-span-2 h-fit"><Village slots={Math.min(32, Math.max(4, max))} players={[]} caption="Preview village" /></Card>
    </div>
  );
}
