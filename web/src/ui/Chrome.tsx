"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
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
          <ConnectButton chainStatus="none" showBalance={false} accountStatus="avatar" label="Connect" />
        </nav>
      </div>
    </header>
  );
}

export function Chrome({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const home = path === "/" || path === "/pitch";
  useEffect(() => {
    applyMute();
    const go = () => { startMusic(); window.removeEventListener("pointerdown", go); };
    window.addEventListener("pointerdown", go);
    return () => window.removeEventListener("pointerdown", go);
  }, []);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-lantern focus:px-3 focus:py-1 focus:text-midnight">Skip to content</a>
      {false && <Snow />}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30"><Lights /></div>
      <Navbar home={home} />
      <div id="main" className={`relative z-10 ${home ? "text-white" : "mx-auto w-full max-w-6xl px-4 pb-16 pt-4"}`}>{children}</div>
      <Toaster />
    </>
  );
}
