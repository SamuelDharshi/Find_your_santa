"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { addrUrl, getDeployment, short } from "@/chain";
import { BackgroundVideo } from "@/ui/BackgroundVideo";
import { Bauble } from "@/ui/Tilt3D";
import { GiftBox, Wreath } from "@/ui/Decor";

type Slide = { eyebrow: string; title: React.ReactNode; body?: React.ReactNode; cards?: { t: string; d: string }[]; cols?: number };

const SLIDES: Slide[] = [
  { eyebrow: "A secret Santa on Zama FHEVM", title: <>Find your <span className="text-[#c8102e] underline decoration-[#ffc857] decoration-4 underline-offset-8">Santa.</span></>, body: "Hang the stockings. Hide a gift. Only one door can open the parcel." },
  { eyebrow: "The problem", title: "Secret Santa needs someone you must trust.", cards: [
    { t: "A host who sees it all", d: "Someone draws the names, so someone knows every pair." },
    { t: "A spreadsheet that leaks", d: "One forwarded email and the surprise is gone." },
    { t: "A draw you can’t verify", d: "Nobody can prove the shuffle was fair." }] },
  { eyebrow: "The idea", title: "The shuffle happens under encryption.", body: "Every villager joins on-chain. The contract mixes encrypted house numbers with Zama’s fully homomorphic encryption, so the loop is fair, public and unreadable. Each player can open only their own recipient.", cards: [
    { t: "0", d: "people who can read the draw" }, { t: "1", d: "recipient per villager, sealed for them" }] },
  { eyebrow: "How a night plays", title: "Five steps, all on-chain.", cols: 5, cards: [
    { t: "1 · Gather", d: "Villagers claim a house." }, { t: "2 · Shuffle", d: "The hat machine mixes sealed tags." }, { t: "3 · Post Night", d: "Send an encrypted parcel." },
    { t: "4 · Hunt", d: "Knock on doors to find your Santa." }, { t: "5 · Reveal", d: "Scores, prizes and titles." }] },
  { eyebrow: "Under the hood", title: "What stays secret, and when.", cards: [
    { t: "Who gives to whom", d: "An oblivious Fisher–Yates shuffle on encrypted values. Never decrypted." },
    { t: "Parcel contents", d: "Coins and hints are encrypted in your browser until post night closes." },
    { t: "Your hunt guesses", d: "Each guess is encrypted. The answer opens only for the guesser." }] },
  { eyebrow: "Hunt modes and titles", title: "Choose how you search.", cards: [
    { t: "Higher or lower", d: "Each knock says which way Santa lives." }, { t: "Yes or no", d: "Each knock rules one house in or out." }, { t: "Along the loop", d: "Each knock tells how many steps away." }],
    body: "Titles: Big Heart for thanking your Santa, Master Bluffer for a Santa nobody found." },
  { eyebrow: "Live on Sepolia", title: "Real contracts. No mocks.", body: "__live__" },
  { eyebrow: "What is built", title: "A full game, tested.", cards: [
    { t: "Contracts", d: "Room, factory, Almanac and the Snowcoin token. 11 passing tests plus a Sepolia match test." },
    { t: "App", d: "Next.js, wagmi, the Zama relayer SDK and RetroUI." },
    { t: "Checks", d: "14 browser smoke tests and a real-chain browser flow. A Ponder indexer feeds the Almanac." }] },
  { eyebrow: "Your turn", title: "Are you naughty or nice?", body: "Only your Santa knows.", cards: [] },
];

export default function Pitch() {
  const [i, setI] = useState(0);
  const dep = getDeployment();
  const go = useCallback((d: number) => setI((v) => Math.max(0, Math.min(SLIDES.length - 1, v + d))), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); go(1); } if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go]);
  const s = SLIDES[i], last = i === SLIDES.length - 1;
  return (
    <div className="relative min-h-[85vh] text-[#3a0a12]">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-white">
        <BackgroundVideo src="/video/santa-gift-night.mp4" loopEnd={17} />
        <div className="absolute inset-0 bg-[#e0243a] opacity-30 mix-blend-color" />
        <div className="absolute inset-0 bg-white/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white/90 to-transparent" />
      </div>
      <Bauble color="#c8102e" size={64} className="right-[4%] top-[14%] z-10 hidden md:block" />
      <Bauble color="#ffc857" size={46} delay={1.5} className="right-[30%] top-[10%] z-10 hidden md:block" />

      <main className="relative z-10 mx-auto flex min-h-[80vh] max-w-6xl flex-col justify-center px-2 py-24" onClick={() => go(1)}>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 40, rotateX: -8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: -30 }} transition={{ duration: 0.5 }} style={{ perspective: 1000 }}>
            <p className="mb-4 text-sm font-extrabold uppercase tracking-[0.25em] text-[#c8102e]">{s.eyebrow}</p>
            <h1 className={`font-hero leading-[1] ${i === 0 ? "text-7xl sm:text-9xl" : "text-5xl sm:text-7xl"}`}>{s.title}</h1>
            {s.body === "__live__" ? (
              <div className="mt-8 grid max-w-3xl gap-3">
                {dep && ([["Factory", dep.factory], ["Almanac", dep.almanac], ["Snowcoin", dep.token]] as const).map(([n, a], k) => (
                  <motion.a key={n} href={addrUrl(a)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + k * 0.12 }}
                    className="flex items-center justify-between rounded-2xl border border-[#c8102e] bg-[#c8102e] px-5 py-4 text-white">
                    <span className="font-display text-xl">{n}</span><span className="num flex items-center gap-2 text-sm text-[#ffc857]">{short(a)} <ExternalLink size={14} /></span>
                  </motion.a>
                ))}
              </div>
            ) : s.body ? <p className="mt-6 max-w-3xl text-xl text-[#3a0a12] sm:text-2xl">{s.body}</p> : null}
            {s.cards && s.cards.length > 0 && (
              <div className={`mt-10 grid gap-4 ${s.cols === 5 ? "md:grid-cols-5" : s.cards.length === 2 ? "md:grid-cols-2 md:max-w-3xl" : "md:grid-cols-3"}`}>
                {s.cards.map((c, k) => (
                  <motion.div key={c.t} initial={{ opacity: 0, y: 30, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25 + k * 0.1, type: "spring", stiffness: 140, damping: 14 }}
                    className="rounded-2xl border-2 border-[#c8102e] bg-[#c8102e] p-5 text-white shadow-[0_12px_0_rgba(143,11,34,.3)]">
                    <h3 className="text-xl sm:text-2xl">{c.t}</h3><p className="mt-2 text-base text-white/90">{c.d}</p>
                  </motion.div>
                ))}
              </div>
            )}
            {last && (
              <div className="mt-8 flex flex-wrap items-center gap-4" onClick={(e) => e.stopPropagation()}>
                <GiftBox size={64} /><Wreath size={80} /><GiftBox size={64} color="#ffffff" />
                <Link href="/villages" className="btn btn-gold">Play</Link><Link href="/practice" className="btn btn-ghost">Try practice</Link>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <div className="fixed inset-x-0 bottom-5 z-20 flex items-center justify-center gap-4" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Previous slide" className="btn btn-ghost !px-3 !py-2" onClick={() => go(-1)} disabled={i === 0}><ArrowLeft size={18} /></button>
        <div className="flex gap-2" role="tablist" aria-label="Slides">{SLIDES.map((_, k) => <button key={k} role="tab" aria-selected={k === i} aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all ${k === i ? "w-8 bg-[#c8102e]" : "w-2.5 bg-[#c8102e]/35"}`} />)}</div>
        <button aria-label="Next slide" className="btn btn-ghost !px-3 !py-2" onClick={() => go(1)} disabled={last}><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
