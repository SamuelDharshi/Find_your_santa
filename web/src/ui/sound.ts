"use client";
import { Howl, Howler } from "howler";
import { create } from "zustand";

/* Sounds are synthesised once into tiny WAV data URIs and played through Howler (no asset files needed). */
type Note = { f: number; d: number; v?: number; type?: "sine" | "tri" | "noise" };

function wav(notes: Note[], rate = 22050): string {
  const total = notes.reduce((s, n) => s + n.d, 0);
  const len = Math.floor(total * rate);
  const pcm = new Int16Array(len);
  let t0 = 0;
  for (const n of notes) {
    const nlen = Math.floor(n.d * rate);
    for (let i = 0; i < nlen; i++) {
      const t = i / rate;
      // soft attack, gentle decay, and a release that reaches exactly zero so notes never click at their edges
      const rel = Math.min(1, (nlen - i) / (rate * 0.03));
      const env = Math.min(1, i / (rate * 0.012)) * Math.exp(-1.6 * (i / nlen)) * rel * rel * (3 - 2 * Math.min(1, rel));
      let s: number;
      if (n.type === "noise") s = Math.random() * 2 - 1;
      else if (n.type === "tri") s = (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * n.f * t));
      else s = Math.sin(2 * Math.PI * n.f * t) + 0.25 * Math.sin(4 * Math.PI * n.f * t);
      pcm[t0 + i] = Math.max(-1, Math.min(1, (s / 1.25) * env * (n.v ?? 0.4))) * 32767;
    }
    t0 += nlen;
  }
  const buf = new ArrayBuffer(44 + len * 2);
  const dv = new DataView(buf);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); dv.setUint32(4, 36 + len * 2, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true); dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  w(36, "data"); dv.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) dv.setInt16(44 + i * 2, pcm[i], true);
  let bin = ""; const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return "data:audio/wav;base64," + btoa(bin);
}

/* Jingle Bells (public domain), chorus. [note, beats]; a bell-like pair of partials plays each note. */
const HZ: Record<string, number> = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
const TUNE: [string, number][] = [["E", 1], ["E", 1], ["E", 2], ["E", 1], ["E", 1], ["E", 2], ["E", 1], ["G", 1], ["C", 1.5], ["D", 0.5], ["E", 4],
  ["F", 1], ["F", 1], ["F", 1.5], ["F", 0.5], ["F", 1], ["E", 1], ["E", 1], ["E", 0.5], ["E", 0.5], ["E", 1], ["D", 1], ["D", 1], ["E", 1], ["D", 2], ["G", 2]];
const BEAT = 0.3;
const JINGLE: Note[] = TUNE.flatMap(([n, b]) => [{ f: HZ[n], d: b * BEAT, v: 0.55, type: "sine" as const }]);
const LOOP: Note[] = [...JINGLE, { f: 0, d: 0.9, v: 0 }];

const DEFS: Record<string, Note[]> = {
  crunch: [{ f: 0, d: 0.06, type: "noise", v: 0.25 }, { f: 0, d: 0.05, type: "noise", v: 0.18 }],
  knock: [{ f: 160, d: 0.07, type: "tri", v: 0.6 }, { f: 0, d: 0.05, v: 0 }, { f: 150, d: 0.08, type: "tri", v: 0.6 }],
  seal: [{ f: 0, d: 0.03, type: "noise", v: 0.5 }, { f: 520, d: 0.12, v: 0.25 }, { f: 780, d: 0.18, v: 0.25 }],
  bell: [{ f: 988, d: 0.25, v: 0.3 }, { f: 1318, d: 0.4, v: 0.25 }],
  win: [{ f: 523, d: 0.12 }, { f: 659, d: 0.12 }, { f: 784, d: 0.12 }, { f: 1046, d: 0.35 }],
  hoho: [{ f: 140, d: 0.16, type: "tri", v: 0.7 }, { f: 0, d: 0.06, v: 0 }, { f: 130, d: 0.16, type: "tri", v: 0.7 }, { f: 0, d: 0.06, v: 0 }, { f: 118, d: 0.3, type: "tri", v: 0.7 }],
  jingle: JINGLE,
  oops: [{ f: 220, d: 0.18, type: "tri" }, { f: 170, d: 0.3, type: "tri" }],
};

type SoundState = { muted: boolean; toggle: () => void };
export const useSound = create<SoundState>((set, get) => ({
  muted: typeof window !== "undefined" && localStorage.getItem("fys:muted") === "1",
  toggle: () => {
    const m = !get().muted;
    localStorage.setItem("fys:muted", m ? "1" : "0");
    Howler.mute(m);
    set({ muted: m });
  },
}));

const cache: Record<string, Howl> = {};
let music: Howl | null = null;

export function play(name: keyof typeof DEFS) {
  if (typeof window === "undefined" || useSound.getState().muted) return;
  if (!cache[name]) cache[name] = new Howl({ src: [wav(DEFS[name])], format: ["wav"], volume: 0.7 });
  cache[name].play();
}
export function startMusic() {
  if (typeof window === "undefined" || music) return;
  music = new Howl({ src: [wav(LOOP)], format: ["wav"], loop: true, volume: 0.5 });
  if (!useSound.getState().muted) music.play();
}
export function applyMute() { Howler.mute(useSound.getState().muted); }
