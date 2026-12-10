"use client";
import { useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import type { Address } from "viem";
import { ABI, getDeployment } from "@/chain";
import { useEncryptedParcel, useReadHandle, useTx, useUnseal } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip, Villager } from "@/scene/Art";
import { Button, Card, Countdown, STAGE_TEXT, toast, useAction, useNow } from "@/ui/kit";
import { Envelope, ParcelBuilder } from "@/ui/Interact";
import type { PhaseProps } from "./Gather";

export function PostNight({ room, seat, refresh }: PhaseProps) {
  const { address } = useAccount();
  const pub = usePublicClient();
  const tx = useTx();
  const dep = getDeployment()!;
  const { busy, stage, failure, run } = useAction();
  const encParcel = useEncryptedParcel(room.address);
  const now = useNow();
  const n = room.players.length;
  const open = now < room.cfg.giftDeadline;
  const [balance, setBalance] = useState<bigint | null>(null);

  const recipientHandle = useRecipientHandle(room.address, seat);
  const un = useUnseal(recipientHandle ? [{ handle: recipientHandle, contract: room.address }] : []);
  const recipient = recipientHandle ? un.get(recipientHandle) : undefined;

  // the user's own coin balance is sealed too
  const balHandle = useBalanceHandle(dep.token, address as Address);
  const balUn = useUnseal(balHandle ? [{ handle: balHandle, contract: dep.token }] : []);
  const bal = balHandle ? balUn.get(balHandle) ?? balance : balance;

  const faucet = () => run("faucet", async () => { const r = await tx({ address: dep.token, abi: ABI.token, fn: "faucet" }); await balUn.refetch?.(); return r; }, "Snowcoin delivered to your sealed balance");

  const send = async (coins: bigint, cards: [number, number, number]) => {
    await run("send", async (set) => {
      const isOp = await pub!.readContract({ address: dep.token, abi: ABI.token, functionName: "isOperator", args: [address, room.address] });
      if (!isOp) await tx({ address: dep.token, abi: ABI.token, fn: "setOperator", args: [room.address, Math.floor(Date.now() / 1000) + 30 * 86400] });
      set("sealing");
      const e = await encParcel(coins, cards);
      set("sent");
      const rc = await tx({ address: room.address, abi: ABI.room, fn: "sendParcel", args: [e.handles[0], e.handles[1], e.handles[2], e.handles[3], e.proof] });
      // route my own parcel through every door right away
      for (let guard = 0; guard < 40; guard++) {
        const up = Number(await pub!.readContract({ address: room.address, abi: ABI.room, functionName: "deliveredUpTo", args: [seat] }));
        if (up >= n) break;
        await tx({ address: room.address, abi: ABI.room, fn: "deliver", args: [seat, 8] });
      }
      refresh(); return rc;
    }, "Parcel sent — the cart visits every door");
  };

  const deliverOthers = () => run("deliver", async () => {
    let last;
    for (let g = 0; g < n; g++) if (room.hasSent[g] && room.deliveredUpTo[g] < n) last = await tx({ address: room.address, abi: ABI.room, fn: "deliver", args: [g, 8] });
    refresh(); return last;
  }, "Parcels delivered");

  const allSent = room.sentCount >= n;
  const canClose = (now >= room.cfg.giftDeadline || allSent) && room.deliveredCount >= room.sentCount;
  const closeGifting = () => run("close", async () => {
    let last; let guard = 0;
    for (;;) {
      last = await tx({ address: room.address, abi: ABI.room, fn: "closeGifting", args: [8] });
      const a = Number(await pub!.readContract({ address: room.address, abi: ABI.room, functionName: "allowCursor" }));
      if (a >= n || ++guard > 10) break;
    }
    refresh(); return last;
  }, "Parcels opened — the Lantern Hunt begins");

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card night className="lg:col-span-3"><Village slots={n} players={room.players} me={seat} lit={room.hasSent} cart={room.sentCount > 0 && room.deliveredCount < room.sentCount} caption="A lit window means that house has sent its parcel" /></Card>
      <div className="space-y-4 lg:col-span-2">
        <Pip mood={failure ? "oops" : "calm"} line={failure ? `Oh no: ${failure.reason}. Your parcel is kept, try again.` : room.hasSent[seat] ? "Parcel on its way! Every door gets an identical delivery, so nobody can tell where yours went." : "Whose door will your parcel visit? Unseal the envelope to find out."} />
        <Card>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-2xl">📮 Post Night</h2><Countdown to={room.cfg.giftDeadline} label="post closes" /></div>
          <Envelope title="Your recipient" busy={un.pending} opened={recipient !== undefined ? (
            <div className="flex flex-col items-center gap-1"><Villager address={room.players[Number(recipient)]} size={70} /><div className="font-display text-xl">House {String(recipient)}</div><div className="text-[11px] opacity-60">you gift this villager</div></div>
          ) : null} onOpen={async () => { try { await un.unseal(); } catch (e) { toast.err((e as Error).message.slice(0, 160)); } }} />
        </Card>
        {room.hasSent[seat] ? (
          <Card><div className="font-bold text-pine">✅ You sent your parcel{room.deliveredUpTo[seat] < n ? ` — delivering ${room.deliveredUpTo[seat]}/${n} doors` : " to every door"}.</div></Card>
        ) : (
          <Card>
            <div className="mb-2 flex items-center justify-between"><h3 className="text-xl">🎁 Wrap parcel</h3>
              <Button tone="ghost" busy={busy === "faucet"} onClick={faucet}>Faucet +1000 SNOW</Button></div>
            <ParcelBuilder balance={bal ?? null} busy={busy === "send"} disabled={!open || recipient === undefined} onSend={send} />
            {recipient === undefined && <p className="mt-2 text-xs font-bold text-berry">Unseal your recipient first.</p>}
            {busy === "send" && <p className="mt-2 text-sm font-bold">{STAGE_TEXT[stage]}</p>}
            {bal === undefined && <button className="mt-2 text-xs underline" onClick={() => balUn.unseal().catch((e) => toast.err(e.message.slice(0, 120)))}>Unseal my balance</button>}
          </Card>
        )}
        <Card className="!p-4 space-y-2">
          <div className="text-sm font-bold">{room.sentCount}/{n} parcels sent · {room.deliveredCount} fully delivered</div>
          <div className="flex flex-wrap gap-2">
            <Button tone="ghost" busy={busy === "deliver"} disabled={room.deliveredCount >= room.sentCount} onClick={deliverOthers}>🛷 Push the cart</Button>
            <Button tone="gold" busy={busy === "close"} disabled={!canClose} onClick={closeGifting}>🔓 Open parcels &amp; start the hunt</Button>
          </div>
          <p className="text-xs opacity-60">Parcels stay sealed until post night closes, so nobody can watch their total change.</p>
        </Card>
      </div>
    </div>
  );
}

function useRecipientHandle(room: Address, seat: number) {
  return useReadHandle(room, ABI.room, "recipientHandle", [seat]);
}
function useBalanceHandle(token: Address, who: Address) {
  return useReadHandle(token, ABI.token, "confidentialBalanceOf", [who], !!who);
}
