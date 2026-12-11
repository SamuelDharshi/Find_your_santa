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

const TXS: [string, string][] = [
  ["Create village", "0x3e6aa7bd57d9c227d6104d1305cf7c6974db4a00a373bd46212cf82a029cd015"],
  ["Join (claim a house)", "0x942cd8586ee7f02f683680d55bd21dfec179cbf5e4c622344f3599d77a2448fc"],
  ["Close the gates", "0xeb1d555923f57889542dfb8fbf70c4e36bb751062b8db138972e1d7414085ece"],
  ["Shuffle crank 1", "0x81f201226ec09e652beda02fbd9620527b233155e9fa97301612f8dc491be56e"],
  ["Shuffle crank 2", "0xfa49869d62c8fe0a2b97525d56370905ed5160a3fc993a6f612c6b9dac56933c"],
  ["Set Snowcoin operator", "0x3d31d7328cc93f1a5cb4af577b2d55a0be6d9707dc59371cde9bed5e57ee3883"],
  ["Send encrypted parcel", "0xbefc5a574dd16284ab917fdfa15ab82cd4ad546f575a07375dc45b6ab5b670ba"],
  ["Deliver parcel", "0x5aacb4cdc3aa527d90689e3e9f9076ee5065174b65c240f511d1a35da7224e80"],
  ["Open parcels, start the hunt", "0x662c1c8c6c6d67fc709e06945101857e1f51d648fe7f24eff38ed1882b6ee921"],
  ["Encrypted knock", "0x9aa53140a3d5d75689d158b9a6f17f584343ce5617cd96197c76152d18acb3f5"],
];

const SLIDES: Slide[] = [
  { eyebrow: "A Secret Santa on Zama FHEVM", title: <>Find Your <span className="text-white underline decoration-[#ffc857] decoration-4 underline-offset-8">Santa</span></>, body: "A Secret Santa game where nobody can see who is gifting whom. Not the other players, not the host, not even the people who built it." },
  { eyebrow: "The problem", title: "In Secret Santa, someone always knows.", cards: [
    { t: "The organiser", d: "Draws the names, so knows every pair." },
    { t: "A public blockchain", d: "Shows the whole list to everyone." },
    { t: "Game over", d: "One leak and there is nothing left to guess." }] },
  { eyebrow: "The idea", title: "Compute on secrets without seeing them.", body: "Think of a locked box with gloves built in, made of frosted glass. The contract mixes everything, but cannot look. Zama fully homomorphic encryption (FHE) makes it real.", cards: [
    { t: "0", d: "people who can read the draw" }, { t: "1", d: "slip per player: their own, sealed for them" }] },
  { eyebrow: "How a night plays", title: "Five steps, all on-chain.", cols: 5, cards: [
    { t: "1 · Gather", d: "4 to 32 players claim a house." }, { t: "2 · Shuffle", d: "One secret gift loop." }, { t: "3 · Post Night", d: "Hidden coins and 3 hint cards. You may lie." },
    { t: "4 · Hunt", d: "Knock to find your Santa." }, { t: "5 · Reveal", d: "Scores, prizes and titles." }] },
  { eyebrow: "Under the hood", title: "Why watching the chain tells you nothing.", cards: [
    { t: "Oblivious shuffle", d: "A Fisher–Yates that touches every encrypted position." },
    { t: "Hidden routing", d: "Every door gets a write. Only one holds the gift." },
    { t: "Private guessing", d: "The knock is encrypted. Only you read the answer: found, lower or higher." }] },
  { eyebrow: "The stack", title: "From your browser to Sepolia.", cards: [
    { t: "Web app", d: "Next.js 16, Tailwind v4, wagmi, viem, RainbowKit, framer-motion." },
    { t: "SantaFactory and SantaRoom", d: "The factory clones one room per village. The room shuffles, takes parcels and guesses, and reveals." },
    { t: "Snowcoin and Almanac", d: "A confidential ERC-7984 token, and a registry of points and hats." }] },
  { eyebrow: "See it play", title: "A real round, start to finish.", body: "__video__" },
  { eyebrow: "Proof on Sepolia", title: "One real test run, ten transactions.", body: "__tx__" },
  { eyebrow: "Live on Sepolia", title: "Real contracts. No mocks.", body: "__live__" },
  { eyebrow: "Your turn", title: "A game that cannot work without encryption.", body: "findyoursanta.luffyy.tech. A testnet hackathon build, not audited. Colluding players can share what they know.", cards: [] },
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
    <div className="relative min-h-[85vh] text-white">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#1a0a0e]">
        <BackgroundVideo src="/video/santa-gift-night.mp4" loopEnd={17} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/15 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
      </div>
      <Bauble color="#c8102e" size={64} className="right-[4%] top-[14%] z-10 hidden md:block" />
      <Bauble color="#ffc857" size={46} delay={1.5} className="right-[30%] top-[10%] z-10 hidden md:block" />

      <main className="relative z-10 mx-auto flex min-h-[80vh] max-w-6xl flex-col justify-center px-2 py-24" onClick={() => go(1)}>
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 40, rotateX: -8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} exit={{ opacity: 0, y: -30 }} transition={{ duration: 0.5 }} style={{ perspective: 1000 }}>
            <p className="mb-4 text-sm font-extrabold uppercase tracking-[0.25em] text-[#ffc857]">{s.eyebrow}</p>
            <h1 className={`font-hero leading-[1] ${i === 0 ? "text-7xl sm:text-9xl" : "text-5xl sm:text-7xl"}`}>{s.title}</h1>
            {s.body === "__video__" ? (
              <div className="mt-6 w-full max-w-xl overflow-hidden rounded-2xl border-4 border-white bg-black shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <video className="aspect-video w-full" src="/video/find-your-santa-pitch.mp4" controls playsInline preload="metadata" />
              </div>
            ) : s.body === "__tx__" ? (
              <div className="mt-8 grid max-w-4xl gap-2 sm:grid-cols-2" onClick={(e) => e.stopPropagation()}>
                {TXS.map(([n, h], k) => (
                  <motion.a key={h} href={`https://sepolia.etherscan.io/tx/${h}`} target="_blank" rel="noreferrer" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + k * 0.06 }}
                    className="flex items-center justify-between rounded-xl border border-[#c8102e]/40 bg-white px-4 py-2.5 text-[#3a0a12]">
                    <span className="font-display text-base">{k + 1} · {n}</span><span className="num flex items-center gap-1 text-xs text-[#c8102e]">{h.slice(0, 8)}… <ExternalLink size={12} /></span>
                  </motion.a>
                ))}
              </div>
            ) : s.body === "__live__" ? (
              <div className="mt-8 grid max-w-3xl gap-3">
                {dep && ([["Factory", dep.factory], ["Almanac", dep.almanac], ["Snowcoin", dep.token]] as const).map(([n, a], k) => (
                  <motion.a key={n} href={addrUrl(a)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + k * 0.12 }}
                    className="flex items-center justify-between rounded-2xl border border-[#c8102e]/40 bg-white px-5 py-4 text-[#3a0a12]">
                    <span className="font-display text-xl">{n}</span><span className="num flex items-center gap-2 text-sm text-[#c8102e]">{short(a)} <ExternalLink size={14} /></span>
                  </motion.a>
                ))}
              </div>
            ) : s.body ? <p className="mt-6 max-w-3xl text-xl text-white/90 sm:text-2xl">{s.body}</p> : null}
            {s.cards && s.cards.length > 0 && (
              <div className={`mt-10 grid gap-4 ${s.cols === 5 ? "md:grid-cols-5" : s.cards.length === 2 ? "md:grid-cols-2 md:max-w-3xl" : "md:grid-cols-3"}`}>
                {s.cards.map((c, k) => (
                  <motion.div key={c.t} initial={{ opacity: 0, y: 30, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25 + k * 0.1, type: "spring", stiffness: 140, damping: 14 }}
                    className="rounded-2xl border-2 border-[#c8102e]/40 bg-white p-5 text-[#3a0a12] shadow-[0_12px_0_rgba(0,0,0,.28)]">
                    <h3 className="text-xl text-[#c8102e] sm:text-2xl">{c.t}</h3><p className="mt-2 text-base text-[#3a0a12]/80">{c.d}</p>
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
        <div className="flex gap-2" role="tablist" aria-label="Slides">{SLIDES.map((_, k) => <button key={k} role="tab" aria-selected={k === i} aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all ${k === i ? "w-8 bg-[#ffc857]" : "w-2.5 bg-white/60"}`} />)}</div>
        <button aria-label="Next slide" className="btn btn-ghost !px-3 !py-2" onClick={() => go(1)} disabled={last}><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
