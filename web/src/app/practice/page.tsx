"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Pip } from "@/scene/Art";
import { Village } from "@/scene/Village";
import { Button, Card } from "@/ui/kit";
import { Envelope, LanternMeter } from "@/ui/Interact";
import { play } from "@/ui/sound";

/**
 * Practice village: a 30-second tutorial with five bot villagers. It runs entirely in your browser,
 * with no wallet and no chain, so it only teaches the rules. Real villages are encrypted on Sepolia.
 */
const BOTS = Array.from({ length: 6 }, (_, i) => `0x${(i * 7919 + 4242).toString(16).padStart(6, "0")}${"ab".repeat(17)}`);

export default function Practice() {
  const N = BOTS.length;
  const loop = useMemo(() => { // house 0 stays put, the rest are shuffled (the same rule the contract uses)
    const rest = [1, 2, 3, 4, 5];
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [0, ...rest];
  }, []);
  const recipientOf = (s: number) => loop[(loop.indexOf(s) + 1) % N];
  const santaOf = (s: number) => loop[(loop.indexOf(s) + N - 1) % N];
  const [step, setStep] = useState(0); // 0 shuffle, 1 unseal, 2 send, 3 hunt, 4 reveal
  const [opened, setOpened] = useState(false);
  const [used, setUsed] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [found, setFound] = useState(false);
  const allowed = 2; // floor(log2(N-2)) for 6 villagers
  const knock = () => {
    if (pick === null) return;
    const s = santaOf(0); play("knock");
    setMarks((m) => ({ ...m, [pick]: pick === s ? "🎉" : pick > s ? "👣⬇" : "👣⬆" }));
    setUsed((u) => u + 1); if (pick === s) { setFound(true); play("win"); } setPick(null);
  };
  const lines = [
    "Welcome! This is a practice village with bots. First, the hat machine shuffles the names face down.",
    "Press and hold the wax seal to unseal the name of the villager YOU gift. Only you can read it.",
    "You would now wrap coins and 3 hint cards. Every door gets an identical delivery, so nobody can tell where yours went.",
    found ? "You found your Santa! In a real village, it is all sealed until the reveal." : used >= allowed ? "Out of lanterns! Santa stays hidden — 150 points for them." : "Knock on a house. Footprints say whether your Santa lives at a LOWER or HIGHER house number.",
    "The red ribbon closes the loop. In real villages this is verified on-chain with KMS signatures.",
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card night className="lg:col-span-3">
        <Village slots={N} players={BOTS} me={0} marks={marks} sealedNames={step === 0} cart={step === 2}
          ribbon={step === 4 ? loop.map((f, k) => ({ from: f, to: loop[(k + 1) % N] })) : null}
          onSelect={step === 3 && !found && used < allowed ? setPick : undefined} selected={pick} lit={BOTS.map((_, i) => step >= 2 && i !== 0 || step >= 3)} caption="Practice village" />
      </Card>
      <div className="space-y-4 lg:col-span-2">
        <Pip mood={found ? "happy" : "calm"} line={lines[step]} />
        <Card>
          <div className="mb-2 flex items-center justify-between"><h1 className="text-2xl">🎓 Practice village</h1><span className="text-xs font-bold opacity-60">step {step + 1}/5</span></div>
          <p className="mb-3 text-xs opacity-60">No wallet, no chain: bots only. This just teaches the rules.</p>
          {step === 0 && <Button onClick={() => setStep(1)}>Shuffle complete →</Button>}
          {step === 1 && <><Envelope title="Your recipient" opened={opened ? <div className="text-center"><div className="font-display text-2xl">House {recipientOf(0)}</div><div className="text-xs opacity-60">you gift them</div></div> : null} onOpen={async () => setOpened(true)} />
            {opened && <Button className="mt-3" onClick={() => setStep(2)}>Wrap a parcel →</Button>}</>}
          {step === 2 && <Button onClick={() => setStep(3)}>🎀 Send parcel &amp; start the hunt →</Button>}
          {step === 3 && <div className="space-y-3"><LanternMeter allowed={allowed} used={used} />
            <Button disabled={pick === null || found || used >= allowed} onClick={knock}>{pick === null ? "Pick a house" : `🚪 Knock on house ${pick}`}</Button>
            {(found || used >= allowed) && <Button tone="gold" onClick={() => setStep(4)}>See the ribbon →</Button>}</div>}
          {step === 4 && <div className="space-y-2"><p className="text-sm font-bold">Your Santa was house {santaOf(0)}. {found ? `You scored ${100 * (allowed - used + 1)} points.` : "They stayed hidden: 150 points for them."}</p>
            <div className="flex gap-2"><Link href="/create" className="btn">Create a real village</Link><Link href="/#villages" className="btn btn-gold">Join one</Link></div></div>}
        </Card>
      </div>
    </div>
  );
}
