"use client";
import { BackgroundVideo } from "@/ui/BackgroundVideo";
import { Bauble, GiftCube, Parallax, Tilt } from "@/ui/Tilt3D";
import { Holly, Wreath, CandyCane, GiftBox } from "@/ui/Decor";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ExternalLink, Gift, Lock, Search } from "lucide-react";
import { addrUrl, getDeployment, short, txUrl } from "@/chain";
import { Lights } from "@/ui/Lights";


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
  const dep = getDeployment();

  return (
    <div className="relative">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-white">
        <BackgroundVideo src="/video/santa-gift-night.mp4" loopEnd={17} />
        <div className="absolute inset-0 bg-[#e0243a] opacity-30 mix-blend-color" />
        <div className="absolute inset-0 bg-white/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-white/85 via-white/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white/90 to-transparent" />
      </div>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_80%_60%,rgba(255,170,60,0.18),transparent_55%),radial-gradient(ellipse_at_10%_0%,rgba(200,16,46,0.22),transparent_50%)]" />

      {/* hero */}
      <section className="relative z-10 mx-auto flex min-h-[94vh] max-w-6xl items-end px-5 pb-14 md:items-center md:pb-0">
        <div className="max-w-xl">
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="font-hero text-6xl leading-[0.95] sm:text-8xl">
            Find your <span className="text-[#c8102e] underline decoration-[#ffc857] decoration-4 underline-offset-8">Santa.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-4 text-lg opacity-80">
            Hang the stockings. Hide a gift. Only one door can open the parcel.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/villages" className="btn">Play <ArrowRight size={18} /></Link>
            <Link href="/practice" className="btn btn-ghost">Try practice</Link>
          </motion.div>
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

      <div className="relative z-10 bg-gradient-to-b from-white/30 via-white/60 to-white/80 backdrop-blur-[2px]">
      {/* story */}
      <div className="relative z-10 mx-auto flex max-w-6xl items-center gap-3 px-5 pt-16"><Holly /><h2 className="font-hero text-4xl sm:text-5xl">How the night works</h2><CandyCane size={30} className="hidden sm:block" /></div>
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-24">
        <div className="grid gap-6 md:max-w-[46%]">
          {CHAPTERS.map((c, i) => (
            <Tilt key={c.title}><motion.div initial={{ opacity: 0, x: -56 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: "-90px" }}
              transition={{ duration: 0.65, delay: i * 0.05 }}
              className="flex h-full gap-4 rounded-2xl border border-[#c8102e] bg-[#c8102e] text-white shadow-[0_14px_0_rgba(143,11,34,.3)] p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#c8102e]"><c.icon size={22} /></span>
              <div><div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-lantern">{c.tag}</div><h3 className="text-xl">{c.title}</h3><p className="mt-1 text-sm opacity-70">{c.text}</p></div>
            </motion.div></Tilt>
          ))}
        </div>
      </section>

      {/* pitch */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-20">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#c8102e]">The pitch</p>
        <h2 className="font-hero text-5xl sm:text-6xl">Secret Santa without a host who knows.</h2>
        <p className="mt-4 max-w-2xl text-lg opacity-80">Normally someone draws the names, so someone sees every pair. Here the shuffle happens under encryption on Zama FHEVM. The loop is fair, public and unreadable, and each villager can open only their own recipient.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-5">
          {PITCH_STEPS.map((st, i) => (
            <Tilt key={st.t}><motion.div initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, delay: i * 0.08 }}
              className="h-full rounded-2xl border border-[#c8102e] bg-[#c8102e] text-white shadow-[0_14px_0_rgba(143,11,34,.3)] p-5">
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
        <p className="mt-6 text-sm opacity-70"><span className="text-[#c8102e]">Three ways to hunt:</span> higher or lower, yes or no, or steps along the loop. <span className="text-[#c8102e]">Titles:</span> Big Heart for thanking your Santa, Master Bluffer for a Santa nobody found.</p>
      </section>

      <Lights className="relative z-10 mx-auto max-w-6xl px-5 opacity-80" />

      {/* built with */}
      <section className="relative z-10 mx-auto max-w-6xl px-5 py-16">
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] opacity-50">Built with</p>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-6">
          <a href="https://www.zama.org" target="_blank" rel="noreferrer" aria-label="Zama">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sponsors/zama-wordmark-white.svg" alt="Zama" height={26} className="h-7 w-auto brightness-0" />
          </a>
          <a href="https://ethereum.org" target="_blank" rel="noreferrer" aria-label="Ethereum" className="flex items-center gap-2 font-display text-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sponsors/ethereum.svg" alt="" width={22} height={22} className="brightness-0" /> Sepolia
          </a>
        </div>
      </section>

      {/* live on-chain */}
      {dep && (
        <section className="relative z-10 mx-auto max-w-6xl px-5 py-12">
          <h2 className="font-hero text-4xl">Live on Sepolia</h2>
          <div className="mt-5 grid gap-3 md:max-w-[60%]">
            {([["Factory", dep.factory, dep.txs?.factory], ["Almanac", dep.almanac, dep.txs?.almanac], ["Snowcoin", dep.token, dep.txs?.token]] as const).map(([n, a, t]) => (
              <div key={n} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c8102e] bg-[#c8102e] text-white px-4 py-3 text-sm">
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
        <div aria-hidden className="select-none whitespace-nowrap text-center font-hero text-[22vw] leading-[0.8] text-[#c8102e]/10">Find Your Santa</div>
      </footer>
      </div>
    </div>
  );
}
