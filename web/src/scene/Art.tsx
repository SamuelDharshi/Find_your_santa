"use client";
import { useEffect, useRef, type ReactNode } from "react";

/* ------------------------------------------------------------------ Villager (generated from an address) */
const SCARVES = ["#d7374a", "#1f7a5c", "#ffc857", "#fff1f2", "#b56cd6", "#f08a4b"];
const SKIN = ["#f2c9a5", "#e0a97a", "#c98b5e", "#a56a43", "#7a4a2d", "#f7dcc0"];
const HATS = ["beanie", "tall", "bobble", "ears", "flat"] as const;

export function villagerTraits(address: string) {
  const n = parseInt(address.slice(2, 12), 16);
  return {
    scarf: SCARVES[n % SCARVES.length], skin: SKIN[Math.floor(n / 7) % SKIN.length], hat: HATS[Math.floor(n / 53) % HATS.length],
    hatColor: SCARVES[Math.floor(n / 11) % SCARVES.length], eyes: Math.floor(n / 97) % 3, mouth: Math.floor(n / 193) % 3,
  };
}

export function Villager({ address, size = 48, title }: { address: string; size?: number; title?: string }) {
  const t = villagerTraits(address);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={title ?? `Villager ${address.slice(0, 6)}`}>
      <ellipse cx="32" cy="58" rx="16" ry="3" fill="rgba(0,0,0,.18)" />
      <circle cx="32" cy="38" r="20" fill={t.skin} />
      <path d="M13 46 Q32 62 51 46 L49 54 Q32 66 15 54Z" fill={t.scarf} />
      {t.hat === "beanie" && <><path d="M12 32 Q32 2 52 32Z" fill={t.hatColor} /><rect x="11" y="30" width="42" height="7" rx="3" fill={t.scarf} /></>}
      {t.hat === "tall" && <><rect x="20" y="4" width="24" height="28" rx="6" fill={t.hatColor} /><rect x="12" y="29" width="40" height="7" rx="3" fill={t.scarf} /></>}
      {t.hat === "bobble" && <><path d="M12 32 Q32 4 52 32Z" fill={t.hatColor} /><circle cx="32" cy="8" r="5" fill="#fff" /><rect x="11" y="30" width="42" height="7" rx="3" fill="#fff" /></>}
      {t.hat === "ears" && <><circle cx="16" cy="22" r="7" fill={t.hatColor} /><circle cx="48" cy="22" r="7" fill={t.hatColor} /><path d="M12 32 Q32 12 52 32Z" fill={t.hatColor} /></>}
      {t.hat === "flat" && <><ellipse cx="32" cy="28" rx="22" ry="6" fill={t.hatColor} /><path d="M18 28 Q32 14 46 28Z" fill={t.hatColor} /></>}
      {t.eyes === 0 && <><circle cx="25" cy="40" r="2.4" fill="#5a0b17" /><circle cx="39" cy="40" r="2.4" fill="#5a0b17" /></>}
      {t.eyes === 1 && <><path d="M22 40 Q25 37 28 40" stroke="#5a0b17" strokeWidth="2" fill="none" /><path d="M36 40 Q39 37 42 40" stroke="#5a0b17" strokeWidth="2" fill="none" /></>}
      {t.eyes === 2 && <><circle cx="25" cy="40" r="3.2" fill="#fff" /><circle cx="39" cy="40" r="3.2" fill="#fff" /><circle cx="25" cy="40" r="1.6" fill="#5a0b17" /><circle cx="39" cy="40" r="1.6" fill="#5a0b17" /></>}
      {t.mouth === 0 && <path d="M27 48 Q32 53 37 48" stroke="#5a0b17" strokeWidth="2" fill="none" strokeLinecap="round" />}
      {t.mouth === 1 && <ellipse cx="32" cy="49" rx="3" ry="2.4" fill="#8e1f2d" />}
      {t.mouth === 2 && <path d="M28 49 L36 49" stroke="#5a0b17" strokeWidth="2" strokeLinecap="round" />}
      <circle cx="21" cy="45" r="3" fill="#f27c8a" opacity=".5" /><circle cx="43" cy="45" r="3" fill="#f27c8a" opacity=".5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ Pip, the snow-hare postmaster */
export function Pip({ line, mood = "calm", size = 84 }: { line: ReactNode; mood?: "calm" | "happy" | "oops" | "think"; size?: number }) {
  return (
    <div className="flex items-end gap-3" role="status" aria-live="polite">
      <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden className={mood === "happy" ? "bob" : ""}>
        <ellipse cx="40" cy="74" rx="20" ry="4" fill="rgba(0,0,0,.25)" />
        <ellipse cx="28" cy="20" rx="7" ry="18" fill="#fff" /><ellipse cx="52" cy="20" rx="7" ry="18" fill="#fff" />
        <ellipse cx="28" cy="22" rx="3" ry="12" fill="#f4b8c0" /><ellipse cx="52" cy="22" rx="3" ry="12" fill="#f4b8c0" />
        <ellipse cx="40" cy="52" rx="24" ry="22" fill="#fff" />
        <path d="M18 62 Q40 80 62 62 L58 70 Q40 84 22 70Z" fill="#d7374a" />
        <path d="M24 34 h32 l-3 -8 h-26z" fill="#1f7a5c" /><circle cx="56" cy="24" r="4" fill="#ffc857" />
        {mood === "oops" ? <><path d="M29 48 l7 4 M51 48 l-7 4" stroke="#5a0b17" strokeWidth="2.4" strokeLinecap="round" /></> : <><circle cx="31" cy="49" r="3" fill="#5a0b17" /><circle cx="49" cy="49" r="3" fill="#5a0b17" /></>}
        <ellipse cx="40" cy="56" rx="3" ry="2" fill="#f27c8a" />
        {mood === "happy" ? <path d="M33 61 Q40 68 47 61" stroke="#5a0b17" strokeWidth="2" fill="none" strokeLinecap="round" /> : <path d="M36 62 Q40 64 44 62" stroke="#5a0b17" strokeWidth="2" fill="none" strokeLinecap="round" />}
      </svg>
      <div className="paper relative max-w-sm px-4 py-2 text-sm font-semibold"><span className="relative z-10">{line}</span></div>
    </div>
  );
}

/* ------------------------------------------------------------------ Snow (canvas layer, honours reduced motion) */
export function Snow({ density = 70 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0;
    const flakes = Array.from({ length: density }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, s: 0.02 + Math.random() * 0.05, d: Math.random() * 6 }));
    const size = () => { w = c.width = window.innerWidth; h = c.height = window.innerHeight; };
    size(); window.addEventListener("resize", size);
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = "rgba(255,255,255,.8)";
      for (const f of flakes) {
        if (!reduce) { f.y += f.s * 0.016; if (f.y > 1.02) f.y = -0.02; }
        const x = (f.x + Math.sin(t / 1800 + f.d) * 0.012) * w;
        ctx.beginPath(); ctx.arc(x, f.y * h, f.r, 0, 7); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); };
  }, [density]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0" />;
}
