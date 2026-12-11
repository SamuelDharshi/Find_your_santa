"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { addrUrl, getDeployment, short } from "@/chain";

/* The pitch, slide by slide, in the same look as the demo video: night sky, cream cards, locks and envelopes. */

const CREAM = "#f6eee0", RED = "#e23b4e", GOLD = "#ffc857", PANEL = "#0e1a47", ICE = "#8fd0f5";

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
const VILLAGE = "0xbDfFcec4517ccC1a89D2FBEB0e6D2B12469E2fAc";

/* ---------- little pictures ---------- */
function House({ n, c = "#d9453f", s = 46 }: { n?: number; c?: string; s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 46 46" aria-hidden>
      <polygon points="3,22 23,4 43,22" fill="#f4f1ff" />
      <rect x="8" y="21" width="30" height="21" rx="2" fill={c} />
      <rect x="13" y="26" width="7" height="7" fill="#ffe9a8" /><rect x="26" y="26" width="7" height="7" fill="#ffe9a8" />
      {n !== undefined && <text x="23" y="40" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">{n}</text>}
    </svg>
  );
}
function Lock({ c = ICE, s = 40 }: { c?: string; s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 40 40" aria-hidden>
      <path d="M12 18v-5a8 8 0 0 1 16 0v5" fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" />
      <rect x="7" y="17" width="26" height="20" rx="5" fill={c} /><circle cx="20" cy="26" r="3" fill="#12204f" /><rect x="19" y="27" width="2" height="6" fill="#12204f" />
    </svg>
  );
}
function Envelope({ s = 64 }: { s?: number }) {
  return (
    <svg width={s} height={s * 0.7} viewBox="0 0 64 44" aria-hidden>
      <rect x="1" y="1" width="62" height="42" rx="5" fill="#e8e6ee" stroke="#c9c6d6" /><path d="M2 4l30 20L62 4" fill="none" stroke="#c9c6d6" strokeWidth="2" />
      <circle cx="32" cy="22" r="6" fill={RED} />
    </svg>
  );
}
function Gift({ s = 22 }: { s?: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden><rect x="3" y="9" width="18" height="12" rx="1.5" fill={RED} /><rect x="11" y="9" width="2" height="12" fill={GOLD} /><rect x="2" y="6" width="20" height="4" rx="1" fill={GOLD} /><path d="M12 6C8 1 5 4 8 6zM12 6c4-5 7-2 4 0z" fill={GOLD} /></svg>
  );
}
const Check = () => <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden><circle cx="17" cy="17" r="16" fill="#0f7a55" /><path d="M9 17.5l5.5 5.5L25 12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

const Cream = ({ title, children, delay = 0, hl }: { title: string; children: React.ReactNode; delay?: number; hl?: boolean }) => (
  <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.5 }}
    className="rounded-2xl p-5 shadow-[0_10px_0_rgba(0,0,0,.25)]" style={{ background: CREAM, color: "#2b2540", outline: hl ? `4px solid ${GOLD}` : undefined }}>
    <h3 className="text-2xl font-bold" style={{ color: RED }}>{title}</h3><div className="mt-1 text-base leading-snug text-[#3a3550]">{children}</div>
  </motion.div>
);
const Panel = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) => (
  <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay, duration: 0.5 }} className={`rounded-2xl border border-white/10 p-5 ${className}`} style={{ background: PANEL }}>{children}</motion.div>
);
const Head = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div className="mb-6"><p className="text-sm font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>{eyebrow}</p><h1 className="mt-1 text-4xl font-bold leading-tight text-white sm:text-5xl">{title}</h1></div>
);

/* ---------- slides ---------- */
const READABLE: [number, number][] = [[0, 2], [2, 3], [3, 1], [1, 0]];

function Problem() {
  return (
    <div><Head eyebrow="The problem" title="In Secret Santa, someone always knows" />
      <div className="grid gap-5 md:grid-cols-5">
        <div className="space-y-4 md:col-span-2">
          <Cream title="The organiser" delay={0.2}>draws the names, so knows every pair.</Cream>
          <Cream title="A public blockchain" delay={0.9}>shows the whole list to everyone.</Cream>
          <Cream title="Game over" delay={1.6}>One leak and there is nothing left to guess.</Cream>
        </div>
        <Panel className="md:col-span-3" delay={0.4}>
          <div className="mb-3 text-sm font-bold" style={{ color: ICE }}>public contract storage</div>
          {READABLE.map(([a, b], k) => (
            <motion.div key={k} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 + k * 0.35 }} className="flex items-center gap-4 py-2">
              <House n={a} /><svg width="150" height="14" viewBox="0 0 150 14" aria-hidden><line x1="2" y1="7" x2="140" y2="7" stroke={RED} strokeWidth="3" strokeDasharray="1 14" strokeLinecap="round" /><path d="M136 1l10 6-10 6z" fill={RED} /></svg><House n={b} c="#1f7a52" />
              <span className="text-lg font-extrabold" style={{ color: RED }}>readable</span>
            </motion.div>
          ))}
        </Panel>
      </div>
    </div>
  );
}

function Idea() {
  const env: [number, number][] = [[10, 8], [58, 2], [8, 50], [52, 52]];
  return (
    <div><Head eyebrow="The idea" title="Compute on secrets without seeing them" />
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <Panel>
            <div className="mb-2 text-center text-sm font-bold" style={{ color: ICE }}>the contract mixes, but cannot look</div>
            <div className="relative mx-auto h-52 max-w-sm rounded-xl border-4 border-[#4a7fc7]/60 bg-[#1f3a78]">
              {env.map(([l, t], k) => (
                <motion.div key={k} className="absolute" style={{ left: `${l}%`, top: `${t}%` }} animate={{ y: [0, -8, 0], rotate: [0, k % 2 ? 5 : -5, 0] }} transition={{ duration: 2.6 + k * 0.3, repeat: Infinity }}><Envelope /></motion.div>
              ))}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><Lock s={56} /></div>
            </div>
          </Panel>
          <p className="mt-3 text-center text-lg font-bold" style={{ color: GOLD }}>Zama fully homomorphic encryption (FHE)</p>
        </div>
        <div>
          <p className="mb-3 text-center text-lg font-bold text-white">Each player opens one slip: their own</p>
          <div className="space-y-3">
            <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }} className="flex items-center justify-between rounded-xl px-5 py-3 text-xl font-bold" style={{ background: CREAM, color: "#2b2540" }}>You gift &nbsp;House 3 <Check /></motion.div>
            {[1, 2, 3].map((h, k) => (
              <motion.div key={h} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1 + k * 0.2 }} className="flex items-center justify-between rounded-xl px-5 py-3 text-xl font-bold" style={{ background: "#16286b", color: ICE }}>House {h} gifts ? <Lock s={34} /></motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Steps() {
  const S: [string, string][] = [["Gather", "4 to 32 players claim a house"], ["Shuffle", "one secret gift loop"], ["Post Night", "hidden coins + 3 hint cards"], ["Hunt", "knock to find your Santa"], ["Reveal", "scores, prizes and titles"]];
  return (
    <div><Head eyebrow="How a night plays" title="Five steps, all on-chain" />
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {S.map(([t, d], k) => (
          <motion.div key={t} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + k * 0.35 }} className="rounded-2xl p-4 shadow-[0_10px_0_rgba(0,0,0,.25)]" style={{ background: CREAM, color: "#2b2540", outline: k === 2 ? `4px solid ${GOLD}` : undefined }}>
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full text-lg font-extrabold text-white" style={{ background: RED }}>{k + 1}</div>
            <h3 className="text-2xl font-bold">{t}</h3><p className="mt-1 text-sm leading-snug text-[#3a3550]">{d}</p>
          </motion.div>
        ))}
      </div>
      <div className="mt-12 flex flex-wrap justify-center gap-6 sm:gap-10">
        {[0, 1, 2, 3, 4, 5].map((n, k) => (
          <motion.div key={n} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.8 + k * 0.12, type: "spring" }} className="relative" style={{ filter: "drop-shadow(0 0 14px rgba(255,200,87,.55))" }}>
            <House n={n} c={["#d9453f", "#3f6fb3", "#d99a2b", "#2f8a57", "#7b4fb0", "#c6643a"][k]} s={70} />
            <div className="absolute -top-3 left-1/2 -translate-x-1/2"><Lock s={26} /></div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Hood() {
  return (
    <div><Head eyebrow="Under the hood" title="Why watching the chain tells you nothing" />
      <div className="grid gap-5 md:grid-cols-3">
        <Panel delay={0.2}>
          <h3 className="mb-4 text-center text-2xl font-bold" style={{ color: GOLD }}>Oblivious shuffle</h3>
          <div className="mx-auto grid w-48 grid-cols-3 gap-3">{[0, 1, 2, 3, 4, 5].map((k) => <motion.div key={k} animate={{ opacity: [0.7, 1, 0.7] }} transition={{ duration: 2, delay: k * 0.25, repeat: Infinity }} className="flex items-center justify-center rounded-xl py-3" style={{ background: k === 2 ? GOLD : "#8fd0f5" }}><Lock c="#12204f" s={30} /></motion.div>)}</div>
          <p className="mt-4 text-center text-base text-white">Fisher-Yates that touches every encrypted position</p>
        </Panel>
        <Panel delay={0.6}>
          <h3 className="mb-4 text-center text-2xl font-bold" style={{ color: GOLD }}>Hidden routing</h3>
          <div className="relative mx-auto grid h-44 w-52 grid-cols-2 place-items-center">
            {[0, 1, 2, 3].map((n) => <House key={n} n={n} s={54} />)}
            {[[44, 34], [58, 52], [38, 60]].map(([l, t], k) => <motion.div key={k} className="absolute" style={{ left: `${l}%`, top: `${t}%` }} animate={{ y: [0, -6, 0] }} transition={{ duration: 1.6, delay: k * 0.3, repeat: Infinity }}><Gift /></motion.div>)}
          </div>
          <p className="mt-4 text-center text-base text-white">Every door gets a write; only one holds the gift</p>
        </Panel>
        <Panel delay={1}>
          <h3 className="mb-3 text-center text-2xl font-bold" style={{ color: GOLD }}>Private guessing</h3>
          <div className="flex flex-col items-center"><House n={2} c="#2f8a57" s={64} /><Lock s={34} /></div>
          <div className="mt-3 flex justify-center gap-2">
            {[["found", "#1f7a52"], ["lower", RED], ["higher", "#3a6fd0"]].map(([t, c]) => <span key={t} className="rounded-lg px-3 py-1.5 text-sm font-bold text-white" style={{ background: c }}>{t}</span>)}
          </div>
          <p className="mt-4 text-center text-base text-white">The knock is encrypted; only you read the answer</p>
        </Panel>
      </div>
    </div>
  );
}

function Stack() {
  const dep = getDeployment();
  const Box = ({ t, d, a, delay }: { t: string; d: string; a?: string; delay: number }) => {
    const inner = (<><h3 className="text-2xl font-bold" style={{ color: RED }}>{t}</h3><p className="mt-1 text-sm leading-snug text-[#3a3550]">{d}</p>{a && <p className="num mt-1 text-sm text-[#3a3550]">{short(a)}</p>}</>);
    const cls = "block rounded-2xl p-4 shadow-[0_8px_0_rgba(0,0,0,.25)]";
    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
        {a ? <a href={addrUrl(a)} target="_blank" rel="noreferrer" className={cls} style={{ background: CREAM, color: "#2b2540" }} onClick={(e) => e.stopPropagation()}>{inner}</a> : <div className={cls} style={{ background: CREAM, color: "#2b2540" }}>{inner}</div>}
      </motion.div>
    );
  };
  return (
    <div><Head eyebrow="The stack" title="From your browser to Sepolia" />
      <div className="grid items-center gap-5 md:grid-cols-5">
        <div className="md:col-span-2"><Box t="Web app" d="Next.js 16 + Tailwind v4, wagmi, viem, RainbowKit, framer-motion" delay={0.2} /></div>
        <Panel className="md:col-span-3" delay={0.4}>
          <div className="mb-3 text-base font-bold" style={{ color: GOLD }}>Sepolia · Solidity + @fhevm/solidity</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Box t="SantaFactory" d="clones one room per village" a={dep?.factory} delay={0.7} />
            <Box t="SantaRoom" d="shuffle, parcels, guesses, reveal" delay={0.9} />
            <Box t="Snowcoin" d="confidential ERC-7984 token" a={dep?.token} delay={1.1} />
            <Box t="Almanac" d="points and hats" a={dep?.almanac} delay={1.3} />
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Watch() {
  return (
    <div className="flex flex-col items-center"><div className="self-start"><Head eyebrow="See it play" title="A real round, start to finish" /></div>
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border-4 bg-black shadow-2xl" style={{ borderColor: CREAM }} onClick={(e) => e.stopPropagation()}>
        <video className="aspect-video w-full" src="/video/find-your-santa-pitch.mp4" controls playsInline preload="metadata" />
      </div>
    </div>
  );
}

function Proof() {
  return (
    <div><p className="text-sm font-extrabold uppercase tracking-[0.18em]" style={{ color: GOLD }}>Proof on Sepolia</p>
      <h1 className="mt-1 text-4xl font-bold text-white sm:text-5xl">One real test run, ten transactions</h1>
      <p className="mb-5 mt-2 text-base" style={{ color: ICE }}>Village contract <a className="num underline" href={addrUrl(VILLAGE)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{VILLAGE}</a></p>
      <div className="grid gap-3 md:grid-cols-2">
        {TXS.map(([n, h], k) => (
          <motion.a key={h} href={`https://sepolia.etherscan.io/tx/${h}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + k * 0.1 }}
            className="flex items-center gap-3 rounded-xl px-4 py-2.5 shadow-[0_6px_0_rgba(0,0,0,.25)]" style={{ background: CREAM, color: "#2b2540" }}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0f7a55] text-sm font-extrabold text-white">{k + 1}</span>
            <span className="flex-1 text-lg font-bold">{n}</span><span className="num text-sm" style={{ color: RED }}>{h.slice(0, 9)}…</span>
          </motion.a>
        ))}
      </div>
    </div>
  );
}

function End() {
  return (
    <div className="mx-auto max-w-2xl rounded-3xl bg-[#101a45]/85 px-8 py-10 text-center shadow-2xl backdrop-blur" onClick={(e) => e.stopPropagation()}>
      <h1 className="text-5xl font-bold text-white sm:text-6xl">Find Your Santa</h1>
      <p className="mt-3 text-2xl font-bold" style={{ color: GOLD }}>A game that cannot work without encryption</p>
      <p className="mt-4 text-3xl font-bold" style={{ color: ICE }}>findyoursanta.luffyy.tech</p>
      <p className="mt-4 text-base text-white/85">Testnet hackathon build · not audited · colluding players can share what they know</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/villages" className="btn btn-gold">Play</Link><Link href="/practice" className="btn btn-ghost">Try practice</Link></div>
    </div>
  );
}

function Title() {
  return (
    <div className="flex min-h-[70vh] items-end justify-center pb-10 sm:pb-16">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }} className="rounded-3xl bg-[#101a45]/80 px-8 py-6 text-center shadow-2xl backdrop-blur">
        <h1 className="text-5xl font-bold text-white sm:text-7xl">Find Your Santa</h1>
        <p className="mt-2 text-xl font-bold sm:text-2xl" style={{ color: GOLD }}>A Secret Santa where nobody can see the draw</p>
      </motion.div>
    </div>
  );
}

const SLIDES: { node: () => React.JSX.Element; caption: string }[] = [
  { node: Title, caption: "A Secret Santa game where nobody can see who is gifting whom. Not the players, not the host, not even the people who built it." },
  { node: Problem, caption: "Put the game on a blockchain and it gets worse. Anyone could read the list, and the game is over." },
  { node: Idea, caption: "Think of a locked box with gloves built in, made of frosted glass. Each player gets a key to one slip only: their own." },
  { node: Steps, caption: "Two: the contract shuffles everyone into one secret gift loop. Three: you send hidden coins and three hint cards, and yes, you may lie." },
  { node: Hood, caption: "How does it stay secret? Each parcel is written to every door. The answer, found, higher or lower, opens only for you." },
  { node: Stack, caption: "The app uses Next.js, wagmi and RainbowKit, and runs on the Sepolia test network." },
  { node: Watch, caption: "Here is one full round, played for real on Sepolia." },
  { node: Proof, caption: "These are real Sepolia transactions." },
  { node: End, caption: "This is a testnet project and not yet audited." },
];

export default function Pitch() {
  const [i, setI] = useState(0);
  const go = useCallback((d: number) => setI((v) => Math.max(0, Math.min(SLIDES.length - 1, v + d))), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown"].includes(e.key) || (e.key === " " && !(e.target instanceof HTMLVideoElement))) { e.preventDefault(); go(1); }
      if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go]);
  const Slide = SLIDES[i].node;
  return (
    <div className="relative -mt-[4.5rem] min-h-screen overflow-hidden text-white">
      {/* backdrop: the video's sleigh scene for the title, a starry navy sky for the rest */}
      <div className="pointer-events-none fixed inset-0 z-0" style={{ background: "linear-gradient(180deg,#0a1240 0%,#142463 60%,#1b2f73 100%)" }}>
        <div className="absolute inset-0 opacity-70" style={{ backgroundImage: "radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(1.5px 1.5px at 90px 80px,#fff,transparent),radial-gradient(2px 2px at 160px 20px,#fff,transparent),radial-gradient(1.5px 1.5px at 60px 140px,#fff,transparent)", backgroundSize: "200px 180px" }} />
        <div className="absolute right-[12%] top-[8%] h-32 w-32 rounded-full bg-[#d9dcea]/20" />
        <AnimatePresence>{i === 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <motion.img key="title" src="/pitch/title.jpg" alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} className="absolute inset-0 h-full w-full object-cover" />
        )}</AnimatePresence>
      </div>
      <main className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-5 pb-36 pt-24" onClick={() => go(1)}>
        <AnimatePresence mode="wait"><motion.div key={i} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.4 }}><Slide /></motion.div></AnimatePresence>
      </main>
      <div className="fixed inset-x-0 bottom-16 z-20 flex justify-center px-4" onClick={(e) => e.stopPropagation()}>
        <p className="max-w-3xl rounded-lg bg-black/70 px-4 py-1.5 text-center text-base font-bold text-white">{SLIDES[i].caption}</p>
      </div>
      <div className="fixed inset-x-0 bottom-5 z-20 flex items-center justify-center gap-4" onClick={(e) => e.stopPropagation()}>
        <button aria-label="Previous slide" className="btn btn-ghost !px-3 !py-2" onClick={() => go(-1)} disabled={i === 0}><ArrowLeft size={18} /></button>
        <div className="flex gap-2" role="tablist" aria-label="Slides">{SLIDES.map((_, k) => <button key={k} role="tab" aria-selected={k === i} aria-label={`Slide ${k + 1}`} onClick={() => setI(k)} className={`h-2.5 rounded-full transition-all ${k === i ? "w-8 bg-[#ffc857]" : "w-2.5 bg-white/60"}`} />)}</div>
        <button aria-label="Next slide" className="btn btn-ghost !px-3 !py-2" onClick={() => go(1)} disabled={i === SLIDES.length - 1}><ArrowRight size={18} /></button>
      </div>
    </div>
  );
}
