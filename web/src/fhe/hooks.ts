"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { useDecryptPublicValues, useDecryptValues, useEncrypt, useGrantPermit } from "@zama-fhe/react-sdk";
import type { Abi, Address, Hex } from "viem";
import { ABI, errMsg, parseCfg, same } from "@/chain";

/* ------------------------------------------------------------------ transactions */
export function useTx() {
  const { data: wallet } = useWalletClient();
  const pub = usePublicClient();
  return useCallback(
    async (p: { address: Address; abi: Abi; fn: string; args?: unknown[]; value?: bigint }) => {
      if (!wallet || !pub) throw new Error("Connect your wallet first");
      const hash = await wallet.writeContract({
        address: p.address, abi: p.abi, functionName: p.fn, args: p.args ?? [], value: p.value, chain: wallet.chain, account: wallet.account,
      });
      const receipt = await pub.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("Transaction reverted");
      return receipt;
    },
    [wallet, pub],
  );
}

/* ------------------------------------------------------------------ encryption */
/** Encrypt a parcel: coins (euint64) + 3 hint cards (euint8) bound to one input proof. */
export function useEncryptedParcel(room: Address) {
  const { address } = useAccount();
  const enc = useEncrypt();
  return useCallback(async (coins: bigint, cards: [number, number, number]) => {
    const r = await enc.mutateAsync({
      values: [
        { type: "euint64", value: coins },
        ...cards.map((c) => ({ type: "euint8" as const, value: BigInt(c) })),
      ],
      contractAddress: room, userAddress: address as Address,
    });
    return { handles: r.encryptedValues as readonly Hex[], proof: r.inputProof as Hex };
  }, [enc, room, address]);
}

export function useEncryptedGuess(room: Address) {
  const { address } = useAccount();
  const enc = useEncrypt();
  return useCallback(async (seat: number) => {
    const r = await enc.mutateAsync({ values: [{ type: "euint8", value: BigInt(seat) }], contractAddress: room, userAddress: address as Address });
    return { handle: r.encryptedValues[0] as Hex, proof: r.inputProof as Hex };
  }, [enc, room, address]);
}

export function useEncryptedAmount(room: Address) {
  const { address } = useAccount();
  const enc = useEncrypt();
  return useCallback(async (amount: bigint) => {
    const r = await enc.mutateAsync({ values: [{ type: "euint64", value: amount }], contractAddress: room, userAddress: address as Address });
    return { handle: r.encryptedValues[0] as Hex, proof: r.inputProof as Hex };
  }, [enc, room, address]);
}

/* ------------------------------------------------------------------ unsealing (user decryption) */
export type Sealed = { handle: Hex; contract: Address };

/**
 * Unseal ciphertexts the connected wallet is allowed to read. Nothing is requested until `unseal()` is called
 * from a user action, because the wallet asks for an EIP-712 permit signature.
 */
export function useUnseal(items: Sealed[]) {
  const [armed, setArmed] = useState(false);
  const grant = useGrantPermit();
  const inputs = items.filter((i) => i.handle && !/^0x0+$/.test(i.handle)).map((i) => ({ encryptedValue: i.handle, contractAddress: i.contract }));
  const q = useDecryptValues(inputs as never, { enabled: armed && inputs.length > 0 });
  const unseal = useCallback(async () => {
    const contracts = Array.from(new Set(items.map((i) => i.contract)));
    await grant.mutateAsync(contracts);
    setArmed(true);
  }, [grant, items]);
  const get = (h: Hex): bigint | undefined => {
    const v = (q.data as Record<string, unknown> | undefined)?.[h] ?? (q.data as Record<string, unknown> | undefined)?.[h.toLowerCase()];
    return v === undefined ? undefined : BigInt(v as never);
  };
  return { unseal, get, pending: grant.isPending || (armed && q.isFetching), error: (grant.error ?? q.error) as Error | null, ready: armed && !!q.data, refetch: q.refetch };
}

/* ------------------------------------------------------------------ public reveal */
export function usePublicReveal() {
  const dec = useDecryptPublicValues();
  return useCallback(async (handles: Hex[]) => {
    const r = await dec.mutateAsync(handles);
    return { cleartexts: r.abiEncodedClearValues as Hex, proof: r.decryptionProof as Hex };
  }, [dec]);
}

/* ------------------------------------------------------------------ reading room state */
export type RoomView = {
  address: Address; phase: number; host: Address;
  cfg: { minPlayers: number; maxPlayers: number; joinDeadline: number; assignDeadline: number; giftDeadline: number; guessDeadline: number; revealDeadline: number; stake: bigint; mode: number; customAttempts: number; goldenClue: boolean };
  players: Address[]; attemptsAllowed: number; assignCursor: number; totalUnits: number;
  hasSent: boolean[]; deliveredUpTo: number[]; sentCount: number; deliveredCount: number; allowCursor: number;
  attemptsUsed: number[]; exhausted: number; coinsClaimed: boolean[];
  revealed: { santa: number[]; foundAt: number[]; points: bigint[]; prizes: bigint[] } | null;
};

export function useRoom(address: Address, pollMs = 6000) {
  const pub = usePublicClient();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    if (!pub) return;
    try {
      const rd = (fn: string, args: unknown[] = []) => pub.readContract({ address, abi: ABI.room, functionName: fn, args }) as Promise<never>;
      const [phase, c, host, players, att, cursor, sent, delivered, allowC, exhausted] = await Promise.all([
        rd("phase"), rd("cfg"), rd("host"), rd("players"), rd("attemptsAllowed"), rd("assignCursor"), rd("sentCount"), rd("deliveredCount"), rd("allowCursor"), rd("exhausted"),
      ]) as unknown as [number, readonly unknown[] & Record<string, never>, Address, Address[], number, number, number, number, number, number];
      const n = players.length; const seats = Array.from({ length: n }, (_, i) => i);
      const ph = Number(phase);
      const [hasSent, deliveredUpTo, used, claimed, total] = await Promise.all([
        Promise.all(seats.map((s) => rd("hasSent", [s]))), Promise.all(seats.map((s) => rd("deliveredUpTo", [s]))),
        Promise.all(seats.map((s) => rd("attemptsUsed", [s]))), Promise.all(seats.map((s) => rd("coinsClaimed", [s]))),
        n >= 4 ? rd("totalAssignUnits") : Promise.resolve(0),
      ]) as unknown as [boolean[], number[], number[], boolean[], number];
      let revealed: RoomView["revealed"] = null;
      if (ph === 5) {
        const [santa, foundAt, points, prizes] = await Promise.all([
          Promise.all(seats.map((s) => rd("revealedSanta", [s]))), Promise.all(seats.map((s) => rd("revealedFoundAt", [s]))),
          Promise.all(seats.map((s) => rd("points", [s]))), Promise.all(players.map((p) => rd("prizeOf", [p]))),
        ]) as unknown as [number[], number[], bigint[], bigint[]];
        revealed = { santa: santa.map(Number), foundAt: foundAt.map(Number), points, prizes };
      }
      const view: RoomView = {
        address, phase: ph, host,
        cfg: parseCfg(c),
        players: [...players], attemptsAllowed: Number(att), assignCursor: Number(cursor), totalUnits: Number(total),
        hasSent: hasSent.map(Boolean), deliveredUpTo: deliveredUpTo.map(Number), sentCount: Number(sent), deliveredCount: Number(delivered), allowCursor: Number(allowC),
        attemptsUsed: used.map(Number), exhausted: Number(exhausted), coinsClaimed: claimed.map(Boolean), revealed,
      };
      if (alive.current) { setRoom(view); setError(null); }
    } catch (e) { if (alive.current) setError(errMsg(e)); }
  }, [pub, address]);
  useEffect(() => {
    alive.current = true; refresh();
    const i = setInterval(refresh, pollMs);
    return () => { alive.current = false; clearInterval(i); };
  }, [refresh, pollMs]);
  return { room, error, refresh };
}

export function useMySeat(room: RoomView | null) {
  const { address } = useAccount();
  return room && address ? room.players.findIndex((p) => same(p, address)) : -1;
}

/** Read a ciphertext handle (a bytes32 reference, never a secret) from a contract view. */
export function useReadHandle(address: Address, abi: Abi, fn: string, args: unknown[], enabled = true, version = 0) {
  const pub = usePublicClient();
  const [h, setH] = useState<Hex | null>(null);
  const key = JSON.stringify(args);
  useEffect(() => {
    if (!pub || !enabled) return;
    let live = true;
    pub.readContract({ address, abi, functionName: fn, args }).then((x) => { if (live) setH(x as Hex); }).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub, address, fn, key, enabled, version]);
  return h;
}
