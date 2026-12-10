"use client";
import { useState, type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { Villager } from "./Art";

export type VillageProps = {
  slots: number; // houses shown (max players, or joined count once the room is closed)
  players: string[]; // address per seat (may be shorter than slots)
  me?: number;
  lit?: boolean[]; // window lit = this seat did the phase's action
  dark?: Record<number, true>; // ruled-out houses in the notebook
  selected?: number | null;
  marks?: Record<number, string>; // small label above a house (footprints etc.)
  onSelect?: (seat: number) => void;
  cart?: boolean; // post cart circling the ring
  ribbon?: { from: number; to: number }[] | null; // reveal: red ribbon edges in loop order
  sealedNames?: boolean; // Great Shuffle: name tags tumble face down
  caption?: string;
};

const SIZE = 600, C = SIZE / 2, R = 215;
const pos = (i: number, n: number, r = R) => {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a), a };
};

export function Village({ slots, players, me = -1, lit = [], dark = {}, selected = null, marks = {}, onSelect, cart, ribbon, sealedNames, caption }: VillageProps) {
  const [zoom, setZoom] = useState(1);
  const n = Math.max(slots, 4);
  const hw = Math.max(24, Math.min(46, ((2 * Math.PI * R) / n) * 0.78));
  const hh = hw * 0.78;
  const key = (e: KeyboardEvent, i: number) => { if ((e.key === "Enter" || e.key === " ") && onSelect) { e.preventDefault(); onSelect(i); } };
  return (
    <div className="relative">
      <div className="absolute right-2 top-2 z-10 flex gap-1" aria-label="Zoom controls">
        <button aria-label="Zoom out" className="btn btn-ghost !px-3 !py-1 !text-lg" style={{ ["--depth" as string]: "3px" }} onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}>−</button>
        <button aria-label="Zoom in" className="btn btn-ghost !px-3 !py-1 !text-lg" style={{ ["--depth" as string]: "3px" }} onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}>+</button>
      </div>
      <div className="overflow-auto rounded-3xl" style={{ touchAction: "pan-x pan-y pinch-zoom", maxHeight: "78vh" }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ width: `${zoom * 100}%`, minWidth: "100%" }} role="group" aria-label={caption ?? "The village"}>
          <defs>
            <radialGradient id="glow"><stop offset="0" stopColor="#ffc857" stopOpacity=".55" /><stop offset="1" stopColor="#ffc857" stopOpacity="0" /></radialGradient>
            <radialGradient id="ground" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#f6f1e7" /><stop offset="1" stopColor="#d9e2ea" /></radialGradient>
            <marker id="rib" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#d7374a" /></marker>
          </defs>
          {/* snow globe */}
          <circle cx={C} cy={C} r={285} fill="#1b2352" stroke="#8fd3f4" strokeWidth="6" opacity=".95" />
          <ellipse cx={C} cy={C + 20} rx={262} ry={252} fill="url(#ground)" />
          {/* path ring */}
          <circle cx={C} cy={C} r={R} fill="none" stroke="#e6dccb" strokeWidth={hw * 0.5} opacity=".7" />
          {/* lantern tree */}
          <circle cx={C} cy={C} r="90" fill="url(#glow)" className="flicker" />
          <path d={`M${C} ${C - 62} L${C - 40} ${C + 6} H${C + 40}Z M${C} ${C - 40} L${C - 50} ${C + 32} H${C + 50}Z`} fill="#1f7a5c" />
          <rect x={C - 6} y={C + 30} width="12" height="22" fill="#6b4a2d" />
          {[[-22, -6], [18, 4], [-4, -34], [28, 26], [-30, 22]].map(([dx, dy], k) => <circle key={k} cx={C + dx} cy={C + dy} r="4" fill="#ffc857" className="flicker" style={{ animationDelay: `${k * 0.3}s` }} />)}

          {/* ribbon (reveal) */}
          {ribbon?.map((e, k) => {
            const a = pos(e.from, n, R - hw * 0.1), b = pos(e.to, n, R - hw * 0.1);
            const mx = C + (a.x + b.x - 2 * C) * 0.16, my = C + (a.y + b.y - 2 * C) * 0.16;
            return <motion.path key={k} d={`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`} fill="none" stroke="#d7374a" strokeWidth="5" strokeLinecap="round" markerEnd="url(#rib)"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: k * 0.35, duration: 0.5 }} />;
          })}

          {/* houses */}
          {Array.from({ length: n }, (_, i) => {
            const p = pos(i, n);
            const who = players[i];
            const isMe = i === me, isSel = selected === i, isDark = !!dark[i];
            const interactive = !!onSelect && who && !isMe;
            const litNow = !!lit[i];
            return (
              <g key={i} transform={`translate(${p.x} ${p.y})`} opacity={isDark ? 0.4 : 1}
                role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined}
                aria-label={who ? `House ${i}${isMe ? " (yours)" : ""}${isDark ? ", ruled out" : ""}` : `House ${i}, empty`}
                aria-pressed={interactive ? isSel : undefined}
                onClick={() => interactive && onSelect!(i)} onKeyDown={(e) => key(e, i)} style={{ cursor: interactive ? "pointer" : "default" }}>
                <motion.g animate={isSel ? { y: -5 } : { y: 0 }}>
                  <rect x={-hw / 2 + 3} y={-hh / 2 + 5} width={hw} height={hh} rx="4" fill="rgba(20,27,60,.18)" />
                  <rect x={-hw / 2} y={-hh / 2} width={hw} height={hh} rx="4" fill={who ? (isMe ? "#ffe3a3" : "#f3d9b8") : "#e9e4d8"} stroke={isSel ? "#d7374a" : isMe ? "#ffc857" : "#b99b76"} strokeWidth={isSel ? 4 : 2} />
                  <path d={`M${-hw / 2 - 5} ${-hh / 2 + 1} L0 ${-hh / 2 - hh * 0.55} L${hw / 2 + 5} ${-hh / 2 + 1}Z`} fill={who ? "#d7374a" : "#b8b2a4"} />
                  <rect x={-hw * 0.12} y={hh * 0.02} width={hw * 0.24} height={hh * 0.46} rx="2" fill="#7a4e2b" />
                  <rect x={hw * 0.18} y={-hh * 0.3} width={hw * 0.22} height={hh * 0.26} rx="2" fill={litNow ? "#ffc857" : "#394a7d"} className={litNow ? "flicker" : ""} />
                  <rect x={-hw * 0.4} y={-hh * 0.3} width={hw * 0.22} height={hh * 0.26} rx="2" fill={litNow ? "#ffc857" : "#394a7d"} className={litNow ? "flicker" : ""} />
                  <text y={hh * 0.45} textAnchor="middle" fontSize={Math.max(9, hw * 0.28)} fontWeight="800" fill="#141b3c" style={{ fontFamily: "var(--font-fredoka)" }}>{i}</text>
                </motion.g>
                {who && <g transform={`translate(${-hw * 0.42} ${-hh * 1.35}) scale(${hw / 64 * 0.9})`}><foreignObject width="64" height="64"><Villager address={who} size={64} /></foreignObject></g>}
                {sealedNames && who && (
                  <motion.rect x={-hw * 0.4} y={hh * 0.62} width={hw * 0.8} height={hw * 0.28} rx="2" fill="#8fd3f4" stroke="#1a5878"
                    animate={{ rotate: [0, 160, 340, 520, 720], y: [0, -6, 4, -3, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut", delay: (i % 7) * 0.12 }} />
                )}
                {marks[i] && <text y={-hh * 1.55} textAnchor="middle" fontSize="15" fontWeight="800" fill="#d7374a">{marks[i]}</text>}
              </g>
            );
          })}

          {/* post cart: identical for every house */}
          {cart && (
            <motion.g animate={{ rotate: 360 }} transition={{ duration: 7, repeat: Infinity, ease: "linear" }} style={{ originX: `${C}px`, originY: `${C}px`, transformBox: "view-box" } as never}>
              <g transform={`translate(${C} ${C - R + hw * 0.65})`}>
                <rect x="-16" y="-10" width="32" height="14" rx="3" fill="#1f7a5c" /><rect x="-12" y="-18" width="14" height="9" rx="2" fill="#d7374a" /><rect x="2" y="-16" width="10" height="7" rx="2" fill="#ffc857" />
                <circle cx="-9" cy="6" r="5" fill="#141b3c" /><circle cx="9" cy="6" r="5" fill="#141b3c" />
              </g>
            </motion.g>
          )}
        </svg>
      </div>
    </div>
  );
}
