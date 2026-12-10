"use client";
import { Bauble, GiftCube, Parallax, Tilt } from "@/ui/Tilt3D";
import { Holly, Wreath, Stocking, CandyCane, GiftBox, ChristmasCountdown } from "@/ui/Decor";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { ArrowRight, ExternalLink, Gift, Lock, Search, Snowflake } from "lucide-react";
import { addrUrl, getDeployment, short, txUrl } from "@/chain";
import { play } from "@/ui/sound";
import { Lights } from "@/ui/Lights";

type SceneState = { scroll: number; hold: number; pointer: { x: number; y: number } };

const CHAPTERS = [
  { icon: Lock, tag: "Chapter I", title: "Santa draws the names", text: "The list is shuffled under encryption. Nobody sees it, not even the host." },
  { icon: Gift, tag: "Chapter II", title: "Every sleigh visits every door", text: "Coins and hint cards ride to all houses alike, so no one can follow a parcel." },
  { icon: Search, tag: "Chapter III", title: "Find your Santa", text: "Knock on a few doors. The footprints in the snow point the way." },
];

const PITCH_STEPS = [
  { t: "Gather", d: "Villagers claim a house." },
  { t: "Shuffle", d: "The hat machine mixes sealed tags." },
  { t: "Post Night", d: "Send an encrypted parcel." },
  { t: "Hunt", d: "Knock on doors to find your Santa." },
  { t: "Reveal", d: "Scores, prizes and titles." },
];
const PITCH_SECRETS = [
  { t: "Who gives to whom", d: "An oblivious shuffle on encrypted values. Never decrypted." },
  { t: "Parcel contents", d: "Coins and hints are encrypted in your browser until post night closes." },
  { t: "Your hunt guesses", d: "Each guess is encrypted. The answer opens only for the guesser." },
];

export default function Landing() {
  const state = useRef<SceneState>({ scroll: 0, hold: 0, pointer: { x: 0, y: 0 } });
  const { scrollYProgress } = useScroll();
  useMotionValueEvent(scrollYProgress, "change", (v) => { state.current.scroll = v; });
  const dep = getDeployment();

  // press & hold to wake Santa: fills in 1.4s, drains when released, stays awake once full
  const [pct, setPct] = useState(0);
  const [awake, setAwake] = useState(false);
  const holding = useRef(false);
  const awakeRef = useRef(false);
  useEffect(() => {
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000; last = now;
      const h = state.current.hold;
      const next = awakeRef.current ? 1 : holding.current ? Math.min(1, h + dt / 1.4) : Math.max(0, h - dt * 0.6);
      if (next !== h) { state.current.hold = next; setPct(Math.round(next * 100)); }
      if (next >= 1 && !awakeRef.current) { awakeRef.current = true; setAwake(true); play("hoho"); setTimeout(() => play("jingle"), 700); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const move = (e: PointerEvent) => { state.current.pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: -((e.clientY / innerHeight) * 2 - 1) }; };
    window.addEventListener("pointermove", move);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); };
  }, []);
  const down = () => { holding.current = true; };
  const up = () => { holding.current = false; };

  return (
    <div className="relative">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0b1230]">
        <video className="h-full w-full object-cover" src="/video/santa-gift-night.mp4" autoPlay muted loop playsInline preload="auto" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070b22]/85 via-[#070b22]/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#070b22]/80 to-transparent" />
      </div>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_80%_60%,rgba(255,170,60,0.18),transparent_55%),radial-gradient(ellipse_at_10%_0%,rgba(200,16,46,0.22),transparent_50%)]" />

      {/* hero */}
      <section className="relative z-10 mx-auto flex min-h-[94vh] max-w-6xl items-end px-5 pb-14 md:items-center md:pb-0">
        <div className="max-w-xl">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-lantern backdrop-blur">
            <Snowflake size={14} /> Merry Christmas · <ChristmasCountdown />
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="font-hero text-6xl leading-[0.95] sm:text-8xl">
            Find your <span className="text-[#ff4157]">Santa.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-4 text-lg opacity-80">
            Hang the stockings. Hide a gift. Only one door can open the parcel.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mt-8 flex flex-wrap items-center gap-4">
            <button
              aria-label="Press and hold to wake Santa"
              onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
              onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") down(); }} onKeyUp={up}
              className="hold-ring relative flex h-20 w-20 touch-none select-none items-center justify-center rounded-full p-1.5"
              style={{ ["--p" as string]: pct }}>
              <span className="flex h-full w-full items-center justify-center rounded-full bg-[#141b3c] text-center text-[10px] font-extrabold uppercase leading-tight tracking-wider">
                {awake ? "Ho ho ho!" : "Press & hold"}
              </span>
            </button>
            <Link href="/villages" className="btn">Play <ArrowRight size={18} /></Link>
            <Link href="/practice" className="btn btn-ghost">Try practice</Link>
          </motion.div>
          <p className="mt-3 text-xs opacity-50">{awake ? "Santa is awake. Scroll to follow the sleigh." : "Hold the ring to wake him up."}</p>
        </div>
      </section>

      {/* floating 3D ornaments */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 hidden h-[94vh] md:block">
        <Parallax depth={26} className="absolute inset-0">
          <Bauble color="#d7263d" size={96} className="right-[9%] top-[22%]" />
          <Bauble color="#ffc857" size={64} delay={1} className="right-[24%] top-[12%]" />
          <Bauble color="#2fa566" size={78} delay={2} className="right-[4%] top-[52%]" />
          <GiftCube size={92} className="right-[18%] top-[64%]" />
        </Parallax>
      </div>

      {/* story */}
      <div className="relative z-10 mx-auto flex max-w-6xl items-center gap-3 px-5 pt-16"><Holly /><h2 className="font-hero text-4xl sm:text-5xl">How the night works</h2><CandyCane size={30} className="hidden sm:block" /></div>
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-24">
        <div className="grid gap-6 md:max-w-[46%]">
          {CHAPTERS.map((c, i) => (
            <Tilt key={c.title}><motion.div initial={{ opacity: 0, x: -56 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: "-90px" }}
              transition={{ duration: 0.65, delay: i * 0.05 }}
              className="flex h-full gap-4 rounded-2xl border border-white/15 bg-[#0d1230]/65 p-5 shadow-[0_20px_40px_rgba(0,0,0,.45)] backdrop-blur-md">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#c8102e]/25 text-[#ff6b7c]"><c.icon size={22} /></span>
              <div><div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-lantern">{c.tag}</div><h3 className="text-xl">{c.title}</h3><p className="mt-1 text-sm opacity-70">{c.text}</p></div>
            </motion.div></Tilt>
          ))}
        </div>
      </section>

      {/* pitch */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-20">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-lantern">The pitch</p>
        <h2 className="font-hero text-5xl sm:text-6xl">Secret Santa without a host who knows.</h2>
        <p className="mt-4 max-w-2xl text-lg opacity-80">Normally someone draws the names, so someone sees every pair. Here the shuffle happens under encryption on Zama FHEVM. The loop is fair, public and unreadable, and each villager can open only their own recipient.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-5">
          {PITCH_STEPS.map((st, i) => (
            <Tilt key={st.t}><motion.div initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, delay: i * 0.08 }}
              className="h-full rounded-2xl border border-white/15 bg-[#0d1230]/65 p-5 shadow-[0_20px_40px_rgba(0,0,0,.45)] backdrop-blur-md">
              <div className="num text-3xl text-lantern">{i + 1}</div>
              <h3 className="mt-1 text-xl">{st.t}</h3>
              <p className="mt-1 text-sm opacity-70">{st.d}</p>
            </motion.div></Tilt>
          ))}
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PITCH_SECRETS.map((x) => (
            <div key={x.t} className="rounded-2xl border border-[#c8102e]/30 bg-[#c8102e]/10 p-5">
              <h3 className="text-lg">{x.t}</h3><p className="mt-1 text-sm opacity-75">{x.d}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm opacity-70"><span className="text-lantern">Three ways to hunt:</span> higher or lower, yes or no, or steps along the loop. <span className="text-lantern">Titles:</span> Big Heart for thanking your Santa, Master Bluffer for a Santa nobody found.</p>
      </section>

      <Lights className="relative z-10 mx-auto max-w-6xl px-5 opacity-80" />

      {/* built with */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-16">
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] opacity-50">Built with</p>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
          <a href="https://www.zama.org" target="_blank" rel="noreferrer" aria-label="Zama">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sponsors/zama-wordmark-white.svg" alt="Zama" height={26} className="h-7 w-auto" />
          </a>
          <a href="https://ethereum.org" target="_blank" rel="noreferrer" aria-label="Ethereum" className="flex items-center gap-2 font-display text-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sponsors/ethereum.svg" alt="" width={22} height={22} /> Sepolia
          </a>
        </div>
      </section>

      {/* live on-chain */}
      {dep && (
        <section className="relative z-10 mx-auto max-w-6xl px-5 py-12">
          <h2 className="font-hero text-4xl">Live on Sepolia</h2>
          <div className="mt-5 grid gap-3 md:max-w-[60%]">
            {([["Factory", dep.factory, dep.txs?.factory], ["Almanac", dep.almanac, dep.txs?.almanac], ["Snowcoin", dep.token, dep.txs?.token]] as const).map(([n, a, t]) => (
              <div key={n} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d1230]/60 px-4 py-3 text-sm backdrop-blur">
                <span className="font-display text-base">{n}</span>
                <span className="num flex items-center gap-3 text-xs">
                  <a className="inline-flex items-center gap-1 underline-offset-4 hover:underline" href={addrUrl(a)} target="_blank" rel="noreferrer">{short(a)} <ExternalLink size={12} /></a>
                  {t && <a className="inline-flex items-center gap-1 opacity-70 underline-offset-4 hover:underline" href={txUrl(t)} target="_blank" rel="noreferrer">deploy tx <ExternalLink size={12} /></a>}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* cta */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-24 text-center">
        <div className="mb-2 flex items-end justify-center gap-4"><GiftBox /><Wreath /><GiftBox color="#1f8a4c" /></div>
        <h2 className="font-hero text-5xl sm:text-6xl">Are you naughty or nice?</h2>
        <p className="mt-2 opacity-70">Only your Santa knows.</p>
        <div className="mt-6 flex justify-center gap-3"><Link href="/create" className="btn btn-gold">Create a village</Link><Link href="/villages" className="btn btn-ghost">Join one</Link></div>
      </section>

      <footer className="relative z-10 overflow-hidden pt-10">
        <div className="mx-auto flex max-w-6xl justify-between px-5 pb-4 text-xs opacity-50"><span>© Find Your Santa</span><span>Zama FHEVM · Sepolia</span></div>
        <div aria-hidden className="select-none whitespace-nowrap text-center font-hero text-[22vw] leading-[0.8] text-white/[0.06]">Find Your Santa</div>
      </footer>
    </div>
  );
}
