"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useAnimationControls } from "framer-motion";
import { CARDS } from "@/chain";
import { Button, Card } from "./kit";
import { play } from "./sound";

/* ------------------------------------------------------------------ Envelope: press and hold to melt the wax seal */
export function Envelope({ title, onOpen, opened, busy }: { title: string; onOpen: () => Promise<void>; opened: ReactNode | null; busy?: boolean }) {
  const [p, setP] = useState(0);
  const raf = useRef(0);
  const start = useRef(0);
  const fired = useRef(false);
  const HOLD = 1100;
  const stop = () => { cancelAnimationFrame(raf.current); if (!fired.current) setP(0); };
  const tick = () => {
    const v = Math.min(1, (performance.now() - start.current) / HOLD);
    setP(v);
    if (v >= 1) { fired.current = true; play("seal"); void onOpen().finally(() => { fired.current = false; setP(0); }); return; }
    raf.current = requestAnimationFrame(tick);
  };
  const down = () => { if (busy || opened) return; fired.current = false; start.current = performance.now(); raf.current = requestAnimationFrame(tick); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-sm font-bold opacity-70">{title}</div>
      <div className="relative h-44 w-72 max-w-full">
        <svg viewBox="0 0 288 176" className="absolute inset-0 h-full w-full" aria-hidden>
          <rect x="4" y="12" width="280" height="160" rx="10" fill="#fff8e8" stroke="#d6c7a6" strokeWidth="3" />
          <path d="M4 18 L144 100 L284 18" fill="none" stroke="#d6c7a6" strokeWidth="3" />
          <path d="M4 168 L110 88 M284 168 L178 88" stroke="#e5d8b9" strokeWidth="3" />
        </svg>
        {opened ? (
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-0 flex items-center justify-center">{opened}</motion.div>
        ) : (
          <button aria-label={`${title}. Press and hold, or press Enter, to unseal`} onPointerDown={down} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
            onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !busy) { e.preventDefault(); play("seal"); void onOpen(); } }}
            className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 select-none rounded-full outline-offset-4" style={{ touchAction: "none" }}>
            <svg width="86" height="86" viewBox="0 0 86 86">
              <circle cx="43" cy="43" r="38" className="wax" style={{ filter: `drop-shadow(0 3px 3px rgba(0,0,0,.35)) saturate(${1 - p * 0.5})` }} fill="#d7374a" />
              <circle cx="43" cy="43" r="38" fill="none" stroke="#ffc857" strokeWidth="5" strokeDasharray={`${p * 238} 238`} strokeLinecap="round" transform="rotate(-90 43 43)" />
              <path d="M30 50 L43 28 L56 50 L43 44Z" fill="#8e1f2d" opacity={0.7 - p * 0.5} />
              {p > 0.55 && <path d="M20 40 L34 46 L28 56 M60 36 L52 46 L66 52" stroke="#fff8e8" strokeWidth="2" fill="none" />}
            </svg>
          </button>
        )}
      </div>
      {!opened && <div className="text-xs opacity-60">{busy ? "Opening…" : "Hold the wax seal (or press Enter) to melt it"}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Lantern meter: one lantern per attempt */
export function LanternMeter({ allowed, used }: { allowed: number; used: number }) {
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${allowed - used} of ${allowed} lanterns left`}>
      {Array.from({ length: allowed }, (_, i) => (
        <svg key={i} width="26" height="34" viewBox="0 0 26 34" className={i >= used ? "flicker" : ""}>
          <rect x="11" y="0" width="4" height="6" fill="#6b4a2d" />
          <rect x="4" y="6" width="18" height="22" rx="5" fill={i < used ? "#4a5171" : "#ffc857"} stroke="#8a5d00" strokeWidth="1.5" />
          {i >= used && <circle cx="13" cy="17" r="4" fill="#fff6d6" />}
          <rect x="7" y="28" width="12" height="3" rx="1.5" fill="#6b4a2d" />
        </svg>
      ))}
      <span className="text-sm font-bold">{allowed - used} left</span>
    </div>
  );
}

/* ------------------------------------------------------------------ Notebook: private suspects, stored only in this browser */
export function useNotebook(key: string) {
  const [dark, setDark] = useState<Record<number, true>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  useEffect(() => {
    try { setDark(JSON.parse(localStorage.getItem(key + ":d") ?? "{}")); setNotes(JSON.parse(localStorage.getItem(key + ":n") ?? "{}")); } catch { /* ignore */ }
  }, [key]);
  const save = (d: Record<number, true>, n: Record<number, string>) => { localStorage.setItem(key + ":d", JSON.stringify(d)); localStorage.setItem(key + ":n", JSON.stringify(n)); };
  return {
    dark, notes,
    toggleDark: (s: number) => { const d = { ...dark }; if (d[s]) delete d[s]; else d[s] = true; setDark(d); save(d, notes); },
    setNote: (s: number, t: string) => { const n = { ...notes, [s]: t }; setNotes(n); save(dark, n); },
  };
}

export function Notebook({ seat, nb }: { seat: number | null; nb: ReturnType<typeof useNotebook> }) {
  return (
    <Card className="!p-4">
      <h4 className="mb-1 text-lg">📓 Suspect notebook</h4>
      <p className="mb-2 text-xs opacity-60">Private. Stored only in this browser, never on-chain.</p>
      {seat === null ? <p className="text-sm opacity-70">Tap a house to take notes about it.</p> : (
        <div className="space-y-2">
          <div className="text-sm font-bold">House {seat}</div>
          <input className="field" aria-label={`Note about house ${seat}`} placeholder="Your clue or hunch…" value={nb.notes[seat] ?? ""} onChange={(e) => nb.setNote(seat, e.target.value)} />
          <Button tone="ghost" onClick={() => nb.toggleDark(seat)}>{nb.dark[seat] ? "💡 Light this house again" : "🌑 Rule this house out"}</Button>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Parcel builder */
const PAPERS = [["#d7374a", "Berry"], ["#1f7a5c", "Pine"], ["#ffc857", "Lantern"], ["#fff1f2", "Frost"]] as const;

export function ParcelBuilder({ balance, onSend, busy, disabled }: {
  balance: bigint | null; busy: boolean; disabled: boolean;
  onSend: (coins: bigint, cards: [number, number, number]) => Promise<void>;
}) {
  const [coins, setCoins] = useState(10);
  const [cards, setCards] = useState<number[]>([]);
  const [paper, setPaper] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const ctl = useAnimationControls();
  const toggle = (i: number) => setCards((c) => (c.includes(i) ? c.filter((x) => x !== i) : c.length < 3 ? [...c, i] : c));
  const ready = cards.length === 3 && coins >= 0;
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between"><h4 className="text-lg">🪙 Snowcoin</h4>
          <span className="text-xs opacity-60">{balance === null ? "balance sealed" : `balance ${(Number(balance) / 1e6).toLocaleString()} SNOW`}</span></div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex gap-2" aria-label="Drag coins into the box">
            {[1, 5, 10].map((v) => (
              <motion.div key={v} drag dragSnapToOrigin dragElastic={0.2} whileDrag={{ scale: 1.15, zIndex: 20 }}
                onDragEnd={(_, info) => {
                  const r = box.current?.getBoundingClientRect();
                  if (r && info.point.x >= r.left && info.point.x <= r.right && info.point.y >= r.top && info.point.y <= r.bottom) { setCoins((c) => c + v); play("crunch"); void ctl.start({ y: [0, -6, 0] }); }
                }}
                className="flex h-12 w-12 cursor-grab touch-none select-none items-center justify-center rounded-full border-4 border-[#c8932a] bg-lantern font-display text-lg shadow-md" role="img" aria-label={`${v} coin, drag into the box`}>{v}</motion.div>
            ))}
          </div>
          <motion.div ref={box} animate={ctl} className="flex h-20 w-28 flex-col items-center justify-center rounded-xl border-4 border-dashed border-[#7a5200]/50 bg-[#f1e3bd] text-center">
            <span className="font-display text-2xl">{coins}</span><span className="text-[10px] font-bold opacity-60">in the box</span>
          </motion.div>
          <div className="flex gap-1">
            <button className="btn btn-ghost !px-3 !py-1" style={{ ["--depth" as string]: "3px" }} aria-label="Remove one coin" onClick={() => setCoins((c) => Math.max(0, c - 1))}>−</button>
            <button className="btn btn-ghost !px-3 !py-1" style={{ ["--depth" as string]: "3px" }} aria-label="Add one coin" onClick={() => setCoins((c) => c + 1)}>+</button>
          </div>
        </div>
      </div>
      <div>
        <h4 className="mb-1 text-lg">🃏 Pick 3 hint cards <span className="text-sm opacity-60">({cards.length}/3) — you may bluff</span></h4>
        <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
          {CARDS.map((c, i) => (
            <button key={i} onClick={() => toggle(i)} aria-pressed={cards.includes(i)}
              className={`rounded-lg border-2 px-2 py-1.5 text-left text-xs font-bold transition ${cards.includes(i) ? "border-berry bg-berry/15" : "border-midnight/15 bg-white/60 hover:border-midnight/40"}`}>
              {cards.includes(i) && <span className="mr-1 text-berry">#{cards.indexOf(i) + 1}</span>}{c}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h4 className="mb-1 text-lg">🎀 Wrapping paper</h4>
        <div className="flex gap-2">{PAPERS.map(([col, name], i) => (
          <button key={name} aria-label={`${name} paper`} aria-pressed={paper === i} onClick={() => setPaper(i)} className={`h-9 w-9 rounded-lg border-4 ${paper === i ? "border-midnight" : "border-transparent"}`} style={{ background: col }} />
        ))}</div>
      </div>
      <div className="flex items-center gap-4">
        <svg width="84" height="64" viewBox="0 0 84 64" aria-hidden><rect x="6" y="14" width="72" height="44" rx="6" fill={PAPERS[paper][0]} /><rect x="38" y="14" width="8" height="44" fill="#fff8e8" /><rect x="6" y="30" width="72" height="8" fill="#fff8e8" />
          <path d="M42 14 Q28 -2 22 8 Q30 16 42 14 Q54 16 62 8 Q56 -2 42 14Z" fill="#fff8e8" stroke="#d6c7a6" /></svg>
        <Button tone="berry" busy={busy} disabled={!ready || disabled} onClick={() => onSend(BigInt(coins) * 1_000_000n, cards as [number, number, number])}>🎀 Tie the ribbon &amp; send</Button>
        {!ready && <span className="text-xs opacity-60">pick exactly 3 cards</span>}
      </div>
    </div>
  );
}
