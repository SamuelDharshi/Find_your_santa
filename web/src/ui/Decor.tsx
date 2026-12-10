"use client";
import { useEffect, useState } from "react";

/** Small hand-drawn Christmas SVGs used on the landing page. */
export function Holly({ size = 56, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M32 34c-6-14-20-14-26-8 4 10 16 14 26 8z" fill="#1f8a4c" stroke="#0e5a31" strokeWidth="2" />
      <path d="M32 34c6-14 20-14 26-8-4 10-16 14-26 8z" fill="#27a85d" stroke="#0e5a31" strokeWidth="2" />
      {[[26, 38], [38, 38], [32, 44]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5.5" fill="#d7263d" stroke="#8e1424" strokeWidth="1.5" />)}
    </svg>
  );
}

export function Wreath({ size = 120, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden>
      {Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return <ellipse key={i} cx={60 + Math.cos(a) * 40} cy={60 + Math.sin(a) * 40} rx="13" ry="7" transform={`rotate(${(a * 180) / Math.PI + 90} ${60 + Math.cos(a) * 40} ${60 + Math.sin(a) * 40})`} fill={i % 2 ? "#1f8a4c" : "#27a85d"} />; })}
      {Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2 + 0.3; return <circle key={i} cx={60 + Math.cos(a) * 40} cy={60 + Math.sin(a) * 40} r="4.5" fill="#d7263d" />; })}
      <path d="M60 94 l-14 22 14-8 14 8z M46 100 q14 10 28 0" fill="#d7263d" stroke="#8e1424" strokeWidth="2" />
    </svg>
  );
}

export function Stocking({ size = 64, className = "", color = "#d7263d" }: { size?: number; className?: string; color?: string }) {
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 64 80" className={className} aria-hidden>
      <path d="M18 8h26v30c0 8 14 10 14 24 0 10-8 14-18 14-14 0-22-8-22-24z" fill={color} stroke="#7a1020" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="14" y="4" width="34" height="14" rx="6" fill="#fbfbf6" stroke="#d6d2c4" strokeWidth="2" />
      <path d="M40 60c10 0 14 4 14 10" stroke="#fbfbf6" strokeWidth="6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function CandyCane({ size = 56, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 1.5} viewBox="0 0 48 72" className={className} aria-hidden>
      <path d="M12 70V26a14 14 0 0 1 28 0" fill="none" stroke="#fbfbf6" strokeWidth="9" strokeLinecap="round" />
      <path d="M12 70V26a14 14 0 0 1 28 0" fill="none" stroke="#d7263d" strokeWidth="9" strokeLinecap="round" strokeDasharray="7 9" />
    </svg>
  );
}

export function GiftBox({ size = 72, className = "", color = "#d7263d" }: { size?: number; className?: string; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" className={className} aria-hidden>
      <rect x="8" y="28" width="56" height="38" rx="4" fill={color} />
      <rect x="4" y="20" width="64" height="14" rx="4" fill={color} stroke="#00000022" />
      <rect x="31" y="20" width="10" height="46" fill="#ffc857" />
      <path d="M36 20c-10-14-24-6-16 0zM36 20c10-14 24-6 16 0z" fill="none" stroke="#ffc857" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Days until Christmas, live. */
export function ChristmasCountdown() {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      let xmas = new Date(now.getFullYear(), 11, 25);
      if (now > xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
      const ms = xmas.getTime() - now.getTime();
      const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
      setTxt(d === 0 && now.getDate() === 25 ? "Merry Christmas!" : `${d}d ${h}h ${m}m to Christmas`);
    };
    tick(); const i = setInterval(tick, 30000); return () => clearInterval(i);
  }, []);
  return <span className="num">{txt || "Christmas is coming"}</span>;
}
