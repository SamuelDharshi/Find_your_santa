"use client";
import { useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

/** A card that tilts toward the pointer in 3D and lifts on hover. */
export function Tilt({ children, className = "", max = 10 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0), py = useMotionValue(0);
  const rx = useSpring(useTransform(py, [-0.5, 0.5], [max, -max]), { stiffness: 220, damping: 18 });
  const ry = useSpring(useTransform(px, [-0.5, 0.5], [-max, max]), { stiffness: 220, damping: 18 });
  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div ref={ref} style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }} whileHover={{ scale: 1.03, z: 30 }} className="h-full"
        onPointerMove={(e) => { const r = ref.current!.getBoundingClientRect(); px.set((e.clientX - r.left) / r.width - 0.5); py.set((e.clientY - r.top) / r.height - 0.5); }}
        onPointerLeave={() => { px.set(0); py.set(0); }}>
        {children}
      </motion.div>
    </div>
  );
}

/** A glossy 3D Christmas bauble (pure CSS spheres) that bobs gently. */
export function Bauble({ color = "#d7263d", size = 90, delay = 0, className = "", style }: { color?: string; size?: number; delay?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <motion.div aria-hidden className={`pointer-events-none absolute ${className}`} style={style} animate={{ y: [0, -14, 0], rotate: [-4, 4, -4] }} transition={{ duration: 5 + delay, repeat: Infinity, ease: "easeInOut", delay }}>
      <div style={{ width: size * 0.22, height: size * 0.14, margin: "0 auto", background: "linear-gradient(#f5d36b,#b8860b)", borderRadius: 3 }} />
      <div style={{ width: size, height: size, borderRadius: "50%", background: `radial-gradient(circle at 32% 28%, #fff 0 6%, ${color}cc 14%, ${color} 45%, #00000066 100%)`, boxShadow: `0 18px 28px #00000066, inset -8px -10px 18px #00000055, 0 0 40px ${color}55` }} />
    </motion.div>
  );
}

/** A slowly spinning 3D gift cube with ribbon. */
export function GiftCube({ size = 120, color = "#d7263d", className = "" }: { size?: number; color?: string; className?: string }) {
  const h = size / 2;
  const face = (t: string): React.CSSProperties => ({ position: "absolute", width: size, height: size, transform: t, background: `linear-gradient(90deg, transparent 43%, #ffc857 43% 57%, transparent 57%), linear-gradient(transparent 43%, #ffc857 43% 57%, transparent 57%), ${color}`, border: "2px solid #00000033", boxShadow: "inset 0 0 30px #00000044" });
  return (
    <div aria-hidden className={`pointer-events-none absolute ${className}`} style={{ width: size, height: size, perspective: 700 }}>
      <motion.div style={{ width: size, height: size, position: "relative", transformStyle: "preserve-3d" }} animate={{ rotateY: 360, rotateX: [18, 28, 18] }} transition={{ rotateY: { duration: 14, repeat: Infinity, ease: "linear" }, rotateX: { duration: 7, repeat: Infinity, ease: "easeInOut" } }}>
        {[`translateZ(${h}px)`, `rotateY(180deg) translateZ(${h}px)`, `rotateY(90deg) translateZ(${h}px)`, `rotateY(-90deg) translateZ(${h}px)`, `rotateX(90deg) translateZ(${h}px)`, `rotateX(-90deg) translateZ(${h}px)`].map((t) => <div key={t} style={face(t)} />)}
      </motion.div>
    </div>
  );
}

/** Pointer parallax wrapper: children drift opposite to the pointer by `depth` px. */
export function Parallax({ children, depth = 20, className = "" }: { children: ReactNode; depth?: number; className?: string }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 60, damping: 20 }), sy = useSpring(y, { stiffness: 60, damping: 20 });
  if (typeof window !== "undefined") {
    // attach once per mount via ref callback below
  }
  return (
    <motion.div className={className} style={{ x: sx, y: sy }} ref={(el) => {
      if (!el || (el as HTMLElement & { _p?: boolean })._p) return;
      (el as HTMLElement & { _p?: boolean })._p = true;
      window.addEventListener("pointermove", (e) => { x.set(-((e.clientX / innerWidth) * 2 - 1) * depth); y.set(-((e.clientY / innerHeight) * 2 - 1) * depth); });
    }}>{children}</motion.div>
  );
}
