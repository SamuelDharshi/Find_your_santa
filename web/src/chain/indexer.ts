import type { Address } from "viem";

/** Optional Ponder indexer (see /indexer). When NEXT_PUBLIC_INDEXER_URL is unset the app reads the chain directly. */
export const INDEXER_URL = process.env.NEXT_PUBLIC_INDEXER_URL;

export async function indexedLeaderboard(): Promise<{ who: Address[]; pts: bigint[] } | null> {
  if (!INDEXER_URL) return null;
  try {
    const r = await fetch(`${INDEXER_URL}/leaderboard`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const rows = (await r.json()) as { player: Address; points: string }[];
    return { who: rows.map((x) => x.player), pts: rows.map((x) => BigInt(x.points)) };
  } catch { return null; }
}
