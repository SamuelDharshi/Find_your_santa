import abis from "./abis.json";
import deployment from "./deployment.json";
import type { Abi, Address } from "viem";

export const CHAIN_ID = 11155111;
export const RPC_URL = process.env.NEXT_PUBLIC_SEPOLIA_RPC ?? "https://ethereum-sepolia-rpc.publicnode.com";
export const EXPLORER = "https://sepolia.etherscan.io";

export const ABI = {
  room: abis.SantaRoom as Abi,
  factory: abis.SantaFactory as Abi,
  token: abis.Snowcoin as Abi,
  almanac: abis.Almanac as Abi,
};

export type Deployed = { token: Address; almanac: Address; factory: Address; txs?: { token: string; almanac: string; factory: string } };
export function getDeployment(): Deployed | null {
  return ((deployment as Record<string, Deployed>)[String(CHAIN_ID)] ?? null) as Deployed | null;
}

export const PHASES = ["Gather", "Shuffle", "Post Night", "Lantern Hunt", "Revealing", "Ribbon Reveal", "Cancelled"] as const;
export const MODES = ["Footprints", "Knock Knock", "Red Thread"] as const;
export const MODE_HELP = [
  "Found, lower house number, or higher",
  "Found or not",
  "Steps along the loop from your guess to your Santa",
] as const;

/** Hint-card deck (32 presets). Card values are stored on-chain as 0..31. */
export const CARDS = [
  "🕒 I arrived early", "🔢 My house number is even", "🔢 My house number is odd", "🏘️ We are neighbors",
  "😄 Feeling cheerful", "😴 Sleepy", "🤔 Thinking hard", "😎 Too cool", "🥳 Party mood", "🙈 Not telling",
  "☕ Coffee person", "🍵 Tea person", "🐶 Dog person", "🐱 Cat person", "🌙 Night owl", "🌅 Early bird",
  "🎮 Gamer", "📚 Bookworm", "✈️ Traveller", "🍕 Pizza fan", "🎵 Music lover", "🏃 Sporty", "👩‍💻 Coder", "🎨 Artist",
  "🧣 Likes scarves", "⛄ Loves snow", "🔥 Prefers summer", "🌲 Outdoorsy", "🏠 Homebody", "🧩 Puzzle fan",
  "🎭 Might be bluffing", "🤫 Secret keeper",
] as const;

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const txUrl = (h: string) => `${EXPLORER}/tx/${h}`;
export const addrUrl = (a: string) => `${EXPLORER}/address/${a}`;
export const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function errMsg(e: unknown): string {
  const x = e as { shortMessage?: string; details?: string; message?: string; cause?: { shortMessage?: string } };
  return x?.cause?.shortMessage || x?.shortMessage || x?.details || x?.message || String(e);
}

/** The `cfg` getter is a public struct, so viem returns its members as a tuple in declaration order. */
export function parseCfg(c: unknown) {
  const t = c as unknown[];
  const o = (Array.isArray(t) ? Object.fromEntries(["minPlayers", "maxPlayers", "joinDeadline", "assignDeadline", "giftDeadline", "guessDeadline", "revealDeadline", "stake", "mode", "customAttempts", "goldenClue"].map((k, i) => [k, t[i]])) : c) as Record<string, unknown>;
  return {
    minPlayers: Number(o.minPlayers), maxPlayers: Number(o.maxPlayers), joinDeadline: Number(o.joinDeadline), assignDeadline: Number(o.assignDeadline),
    giftDeadline: Number(o.giftDeadline), guessDeadline: Number(o.guessDeadline), revealDeadline: Number(o.revealDeadline),
    stake: o.stake as bigint, mode: Number(o.mode), customAttempts: Number(o.customAttempts), goldenClue: Boolean(o.goldenClue),
  };
}
