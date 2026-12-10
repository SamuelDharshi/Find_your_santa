"use client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { create } from "zustand";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { errMsg, txUrl } from "@/chain";
import { play } from "./sound";

/* ------------------------------------------------------------------ primitives */
export function Card({ children, className = "", night = false }: { children: ReactNode; className?: string; night?: boolean }) {
  return <div className={`paper ${night ? "paper-night" : ""} p-5 sm:p-6 ${className}`}><div className="relative z-10">{children}</div></div>;
}
export function Badge({ children, tone = "lantern" }: { children: ReactNode; tone?: "lantern" | "berry" | "pine" | "frost" | "mute" }) {
  const c = {
    lantern: "bg-lantern/25 text-[#7a5200] border-lantern", berry: "bg-berry/15 text-berry border-berry/50",
    pine: "bg-pine/15 text-pine border-pine/50", frost: "bg-frost/30 text-[#1a5878] border-frost", mute: "bg-black/5 text-midnight/60 border-midnight/15",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${c}`}>{children}</span>;
}
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "berry" | "gold" | "pine" | "ghost"; busy?: boolean };
export function Button({ tone = "berry", busy, className = "", children, disabled, onClick, ...p }: BtnProps) {
  const t = { berry: "", gold: "btn-gold", pine: "btn-pine", ghost: "btn-ghost" }[tone];
  return (
    <button {...p} disabled={disabled || busy} onClick={(e) => { play("crunch"); onClick?.(e); }} className={`btn ${t} ${className}`}>
      {busy && <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
      {children}
    </button>
  );
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-bold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs opacity-60">{hint}</span>}
    </label>
  );
}

export function useNow(ms = 1000) {
  const [n, setN] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => { const i = setInterval(() => setN(Math.floor(Date.now() / 1000)), ms); return () => clearInterval(i); }, [ms]);
  return n;
}
export function Countdown({ to, label }: { to: number; label?: string }) {
  const left = Math.max(0, to - useNow());
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return (
    <span className="inline-flex items-baseline gap-2">
      {label && <span className="text-xs font-bold uppercase tracking-wider opacity-60">{label}</span>}
      <span className="num text-xl font-bold text-berry">{left === 0 ? "now" : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`}</span>
    </span>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display text-xl">{title}</DialogTitle></DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ toasts */
type T = { id: number; kind: "ok" | "err" | "info"; text: string; href?: string };
export const useToasts = create<{ list: T[]; push: (t: Omit<T, "id">) => void; drop: (id: number) => void }>((set) => ({
  list: [],
  push: (t) => { const id = Math.random(); set((s) => ({ list: [...s.list, { ...t, id }] })); setTimeout(() => set((s) => ({ list: s.list.filter((x) => x.id !== id) })), 7000); },
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));
export const toast = {
  ok: (text: string, hash?: string) => { play("bell"); useToasts.getState().push({ kind: "ok", text, href: hash ? txUrl(hash) : undefined }); },
  err: (text: string) => { play("oops"); useToasts.getState().push({ kind: "err", text }); },
  info: (text: string) => useToasts.getState().push({ kind: "info", text }),
};
export function Toaster() {
  const { list, drop } = useToasts();
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2" role="status" aria-live="polite">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} onClick={() => drop(t.id)}
            className={`retro-toast cursor-pointer border-l-[10px] px-4 py-3 text-sm font-semibold ${t.kind === "err" ? "!border-l-berry" : t.kind === "ok" ? "!border-l-pine" : "!border-l-frost"}`}>
            <span className="relative z-10">{t.kind === "err" ? "⚠️ " : t.kind === "ok" ? "✅ " : "✨ "}{t.text}
              {t.href && <a href={t.href} target="_blank" rel="noreferrer" className="ml-2 text-berry underline" onClick={(e) => e.stopPropagation()}>view tx</a>}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ actions with in-world status words */
export type Stage = "idle" | "sealing" | "sent" | "confirmed" | "opening" | "failed";
export const STAGE_TEXT: Record<Stage, string> = { idle: "", sealing: "Sealing…", sent: "Sent — waiting for the village…", confirmed: "Confirmed", opening: "Opening…", failed: "Something went wrong" };

/** Runs an async action, tracking a stage the UI can show, keeping the user's input on failure. */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [failure, setFailure] = useState<{ key: string; reason: string } | null>(null);
  async function run<T>(key: string, fn: (set: (s: Stage) => void) => Promise<T>, okMsg?: string): Promise<T | undefined> {
    setBusy(key); setStage("sealing"); setFailure(null);
    try {
      const r = await fn(setStage);
      setStage("confirmed");
      const hash = (r as { transactionHash?: string } | undefined)?.transactionHash;
      if (okMsg) toast.ok(okMsg, hash);
      return r;
    } catch (e) {
      const reason = errMsg(e).slice(0, 240);
      setStage("failed"); setFailure({ key, reason }); toast.err(reason);
    } finally { setBusy(null); }
  }
  return { busy, stage, failure, run, clear: () => { setFailure(null); setStage("idle"); } };
}
