"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { WalletButton } from "./WalletButton";
import { useAccount } from "wagmi";
import { Snow } from "@/scene/Art";
import { Toaster } from "./kit";
import { Lights } from "./Lights";
import { applyMute, startMusic, useSound } from "./sound";

const LINKS = [["Play", "/villages"], ["Pitch", "/pitch"], ["Practice", "/practice"], ["Almanac", "/almanac"]] as const;

function Navbar({ home }: { home: boolean }) {
  const { muted, toggle } = useSound();
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const on = () => setFloating(window.scrollY > 48);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 px-3 pt-3 ${home && !floating ? "text-white" : "text-[#3a0a12]"}`}>
      <div className={`mx-auto flex items-center justify-between gap-3 transition-all duration-300 ${floating ? "max-w-5xl rounded-2xl border border-[#c8102e]/30 bg-white/95 px-4 py-2 shadow-xl shadow-black/25 backdrop-blur-xl" : "max-w-6xl px-1 py-2"}`}>
        <Link href="/" className="flex items-center gap-2" aria-label="Find Your Santa home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.svg" alt="" width={32} height={32} />
          <span className="font-hero text-2xl leading-none">Find Your Santa</span>
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold sm:gap-3">
          {LINKS.map(([t, h]) => <Link key={t} href={h} className="hidden rounded-lg px-2 py-1 opacity-80 transition hover:bg-[#c8102e]/10 hover:opacity-100 sm:block">{t}</Link>)}
          <button aria-label={muted ? "Unmute sound" : "Mute sound"} aria-pressed={muted} onClick={toggle} className="rounded-lg px-2 py-1 hover:bg-[#c8102e]/10">{muted ? "🔇" : "🔔"}</button>
          <WalletButton />
        </nav>
      </div>
    </header>
  );
}

export function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { address } = useAccount(); const home = path === "/" || path === "/pitch";
  useEffect(() => {
    applyMute();
    const ev = ["pointerdown", "keydown", "touchstart", "click"] as const;
    const go = () => { startMusic(); ev.forEach((e) => window.removeEventListener(e, go)); };
    ev.forEach((e) => window.addEventListener(e, go));
    return () => ev.forEach((e) => window.removeEventListener(e, go));
  }, []);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-lantern focus:px-3 focus:py-1 focus:text-midnight">Skip to content</a>
      {false && <Snow />}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30"><Lights /></div>
      <Navbar home={home} />
      <div id="main" className={`relative z-10 ${home ? "text-white" : "mx-auto w-full max-w-6xl px-4 pb-16 pt-4"}`}>{!home && !address && path !== "/practice" && path !== "/almanac" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#c8102e]/40 bg-white px-4 py-3 text-[#3a0a12] shadow-[0_6px_0_rgba(200,16,46,.15)]">
            <span className="text-sm font-bold">👛 Connect your wallet (Sepolia) to create or join a village.</span>
            <WalletButton label="Connect wallet" />
          </div>
        )}
        {children}</div>
      <Toaster />
    </>
  );
}
