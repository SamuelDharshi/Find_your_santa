"use client";
import { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import type { Hex } from "viem";
import { ABI, CARDS } from "@/chain";
import { useEncryptedGuess, useTx, useUnseal } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip, Villager } from "@/scene/Art";
import { Badge, Button, Card, Countdown, toast, useAction, useNow } from "@/ui/kit";
import { Envelope, LanternMeter, Notebook, useNotebook } from "@/ui/Interact";
import { play } from "@/ui/sound";
import type { PhaseProps } from "./Gather";

export function Hunt({ room, seat, refresh }: PhaseProps) {
  const { address } = useAccount();
  const pub = usePublicClient();
  const tx = useTx();
  const { busy, run } = useAction();
  const encGuess = useEncryptedGuess(room.address);
  const now = useNow();
  const nb = useNotebook(`fys:${room.address}:${address}`);
  const [pick, setPick] = useState<number | null>(null);
  const [handles, setHandles] = useState<{ coins?: Hex; cards: Hex[]; golden?: Hex; results: Hex[] }>({ cards: [], results: [] });
  const [guesses, setGuesses] = useState<{ attempt: number; seat: number }[]>([]);
  const used = room.attemptsUsed[seat] ?? 0;
  const open = now < room.cfg.guessDeadline;
  const left = room.attemptsAllowed - used;

  useEffect(() => { try { setGuesses(JSON.parse(localStorage.getItem(`fys:${room.address}:${address}:g`) ?? "[]")); } catch { /* ignore */ } }, [room.address, address]);

  // ciphertext handles are public references; reading them reveals nothing
  useEffect(() => {
    (async () => {
      const rd = (fn: string, args: unknown[]) => pub!.readContract({ address: room.address, abi: ABI.room, functionName: fn, args }) as Promise<Hex>;
      const results = await Promise.all(Array.from({ length: used }, (_, i) => rd("resultHandle", [seat, i])));
      const cards = await Promise.all([0, 1, 2].map((i) => rd("parcelCardHandle", [seat, i])));
      setHandles({ coins: await rd("parcelCoinsHandle", [seat]), cards, golden: room.cfg.goldenClue ? await rd("goldenHandle", [seat]) : undefined, results });
    })().catch(() => {});
  }, [pub, room.address, room.cfg.goldenClue, seat, used]);

  const mail = useUnseal([
    ...(handles.coins ? [{ handle: handles.coins, contract: room.address }] : []),
    ...handles.cards.map((h) => ({ handle: h, contract: room.address })),
    ...(handles.golden ? [{ handle: handles.golden, contract: room.address }] : []),
  ]);
  const feedback = useUnseal(handles.results.map((h) => ({ handle: h, contract: room.address })));

  const coins = handles.coins ? mail.get(handles.coins) : undefined;
  const cards = handles.cards.map((h) => mail.get(h));
  const golden = handles.golden ? mail.get(handles.golden) : undefined;
  const results = handles.results.map((h) => feedback.get(h));

  // footprints on the houses I knocked on, from decrypted feedback
  const marks = useMemo(() => {
    const m: Record<number, string> = {};
    guesses.forEach((g) => {
      const r = results[g.attempt];
      if (r === undefined) { m[g.seat] = "🔒"; return; }
      if (r === 0n) m[g.seat] = "🎉";
      else if (room.cfg.mode === 0) m[g.seat] = r === 1n ? "👣⬇" : "👣⬆";
      else if (room.cfg.mode === 1) m[g.seat] = "✖";
      else m[g.seat] = `↔${r}`;
    });
    return m;
  }, [guesses, results, room.cfg.mode]);
  const found = results.some((r) => r === 0n);

  const knock = () => run("knock", async (set) => {
    if (pick === null) return;
    set("sealing");
    const e = await encGuess(pick);
    set("sent");
    const rc = await tx({ address: room.address, abi: ABI.room, fn: "guess", args: [e.handle, e.proof] });
    const g = [...guesses, { attempt: used, seat: pick }];
    setGuesses(g); localStorage.setItem(`fys:${room.address}:${address}:g`, JSON.stringify(g));
    play("knock"); setPick(null); refresh(); return rc;
  }, "Knock knock — the answer is sealed for you");

  const finalize = () => run("fin", async () => { const r = await tx({ address: room.address, abi: ABI.room, fn: "finalize" }); refresh(); return r; }, "The night is over — time to reveal");
  const claim = () => run("claim", async () => { const r = await tx({ address: room.address, abi: ABI.room, fn: "claimCoins" }); refresh(); return r; }, "Coins moved to your sealed balance");
  const canFinalize = now >= room.cfg.guessDeadline || room.exhausted >= room.players.length;

  const footprint = (r: bigint | undefined) => {
    if (r === undefined) return <Badge tone="frost">🔒 sealed</Badge>;
    if (r === 0n) return <Badge tone="pine">🎉 found!</Badge>;
    if (room.cfg.mode === 0) return <Badge tone="lantern">{r === 1n ? "👣 Santa lives at a LOWER house" : "👣 Santa lives at a HIGHER house"}</Badge>;
    if (room.cfg.mode === 1) return <Badge tone="berry">✖ not them</Badge>;
    return <Badge tone="lantern">↔ {String(r)} steps along the loop</Badge>;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card night className="lg:col-span-3">
        <Village slots={room.players.length} players={room.players} me={seat} dark={nb.dark} selected={pick} marks={marks}
          onSelect={(i) => { if (left > 0 && open) { setPick(i); play("crunch"); } }} caption="Tap a house to knock. Dark houses are ruled out in your notebook." />
      </Card>
      <div className="space-y-4 lg:col-span-2">
        <Pip mood={found ? "happy" : "think"} line={found ? "You found your Santa! Now stay quiet and enjoy the reveal." : pick !== null ? `Knock on house ${pick}? Footprints will tell you which way to go.` : "Read your cards, then knock on a door. Santa may be bluffing!"} />
        <Card>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-2xl">🏮 Lantern Hunt</h2><Countdown to={room.cfg.guessDeadline} label="ends" /></div>
          <LanternMeter allowed={room.attemptsAllowed} used={used} />
          <Button className="mt-3" busy={busy === "knock"} disabled={pick === null || left <= 0 || !open} onClick={knock}>
            {pick === null ? "Pick a house" : `🚪 Knock on house ${pick}`}
          </Button>
          <div className="mt-3 space-y-1.5">
            {used === 0 && <p className="text-sm opacity-60">No knocks yet.</p>}
            {Array.from({ length: used }, (_, i) => {
              const g = guesses.find((x) => x.attempt === i);
              return <div key={i} className="flex items-center justify-between rounded-xl bg-black/5 px-3 py-1.5 text-sm font-bold"><span>🏮 #{i + 1} → {g ? `house ${g.seat}` : "(not stored)"}</span>{footprint(results[i])}</div>;
            })}
          </div>
          {used > 0 && !feedback.ready && <Button tone="ghost" className="mt-3" busy={feedback.pending} onClick={() => feedback.unseal().catch((e) => toast.err(e.message.slice(0, 140)))}>Unseal the footprints</Button>}
        </Card>
        <Card>
          <h3 className="mb-2 text-xl">📬 Mailbox</h3>
          <Envelope title="Parcel from your Santa" busy={mail.pending} opened={mail.ready && coins !== undefined ? (
            <div className="w-full space-y-1 px-6 text-center text-sm font-bold">
              <div className="font-display text-2xl text-berry">{(Number(coins) / 1e6).toLocaleString()} SNOW</div>
              {cards.map((c, i) => <div key={i} className="rounded-lg bg-white/70 px-2 py-0.5 text-xs">{c === undefined ? "—" : CARDS[Number(c)] ?? `card ${c}`}</div>)}
              {golden !== undefined && <div className="rounded-lg border-2 border-lantern bg-lantern/25 px-2 py-0.5 text-xs">✨ Golden Clue: your Santa’s house number is <b>{golden === 0n ? "even" : "odd"}</b> (certified)</div>}
            </div>
          ) : null} onOpen={async () => { try { await mail.unseal(); } catch (e) { toast.err((e as Error).message.slice(0, 140)); } }} />
          <p className="mt-1 text-center text-[11px] opacity-60">Santa may lie. A skipped parcel looks like 0 coins and random cards.</p>
          <div className="mt-2 flex justify-center"><Button tone="gold" busy={busy === "claim"} disabled={room.coinsClaimed[seat]} onClick={claim}>{room.coinsClaimed[seat] ? "Coins claimed" : "🪙 Claim coins"}</Button></div>
        </Card>
        <Notebook seat={pick} nb={nb} />
        <Card className="!p-4 flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-bold">{room.exhausted}/{room.players.length} villagers are out of lanterns</span>
          <Button tone="gold" busy={busy === "fin"} disabled={!canFinalize} onClick={finalize}>🎀 End the night</Button></Card>
        <div className="flex items-center gap-2 text-xs opacity-60"><Villager address={address ?? room.players[seat]} size={22} /> house {seat}</div>
      </div>
    </div>
  );
}
