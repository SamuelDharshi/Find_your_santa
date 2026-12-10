"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { getAddress, isAddress, formatEther, type Address } from "viem";
import { useAccount } from "wagmi";
import { PHASES, addrUrl, short, ABI } from "@/chain";
import { useMySeat, useRoom, useTx } from "@/fhe/hooks";
import { Pip } from "@/scene/Art";
import { Badge, Button, Card, Modal, toast, useAction } from "@/ui/kit";
import { Village } from "@/scene/Village";
import { Gather } from "@/phases/Gather";
import { Shuffle } from "@/phases/Shuffle";
import { PostNight } from "@/phases/PostNight";
import { Hunt } from "@/phases/Hunt";
import { Reveal, RevealStep } from "@/phases/Reveal";

const STEPS = ["Gather", "Shuffle", "Post Night", "Hunt", "Reveal"];

export default function RoomPage() {
  const { addr } = useParams<{ addr: string }>();
  if (!isAddress(addr)) return <Card>That is not a village address.</Card>;
  return <Room address={getAddress(addr)} />;
}

function Room({ address }: { address: Address }) {
  const { room, error, refresh } = useRoom(address);
  const seat = useMySeat(room);
  const { address: me } = useAccount();
  const [share, setShare] = useState(false);
  const tx = useTx();
  const { busy, run } = useAction();
  if (error && !room) return <Card><span className="text-berry">Could not load this village: {error}</span></Card>;
  if (!room) return <Card>Walking to the village…</Card>;
  const idx = room.phase === 4 ? 3 : room.phase === 6 ? -1 : room.phase;
  const url = typeof window !== "undefined" ? window.location.href : "";
  const player = seat >= 0;
  const spectator = (
    <div className="space-y-4">
      <Pip line="You are watching from the hill. The loop stays sealed for everyone, but you can still push the village along." />
      <Card night><Village slots={room.players.length} players={room.players} caption="The village from the hill" lit={room.players.map(() => true)} /></Card>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/" className="text-xs font-bold opacity-60 hover:opacity-100">← all villages</Link>
          <h1 className="text-3xl">Village <a className="text-lantern underline-offset-4 hover:underline" href={addrUrl(address)} target="_blank" rel="noreferrer">{short(address)}</a></h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={room.phase === 5 ? "pine" : room.phase === 6 ? "mute" : "lantern"}>{PHASES[room.phase]}</Badge>
          {room.cfg.stake > 0n && <Badge tone="frost">stake {formatEther(room.cfg.stake)} ETH</Badge>}
          <Button tone="ghost" onClick={() => setShare(true)}>🔗 Share</Button>
        </div>
      </div>
      <Modal open={share} onClose={() => setShare(false)} title="Invite villagers">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-xl bg-white p-3"><QRCodeSVG value={url} size={180} /></div>
          <input readOnly className="field" value={url} onFocus={(e) => e.target.select()} aria-label="Village link" />
          <Button tone="gold" onClick={() => { void navigator.clipboard.writeText(url); toast.info("Link copied"); }}>Copy link</Button>
        </div>
      </Modal>

      <ol className="flex flex-wrap gap-2 text-xs font-bold" aria-label="Phases">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === idx ? "step" : undefined} className={`rounded-full px-3 py-1 ${i < idx ? "bg-pine text-white" : i === idx ? "bg-lantern text-midnight" : "bg-white/10 text-white/60"}`}>{i + 1}. {s}</li>
        ))}
      </ol>

      {room.phase === 0 && <Gather room={room} seat={seat} refresh={refresh} />}
      {room.phase === 1 && <Shuffle room={room} seat={seat} refresh={refresh} />}
      {room.phase === 2 && (player ? <PostNight room={room} seat={seat} refresh={refresh} /> : spectator)}
      {room.phase === 3 && (player ? <Hunt room={room} seat={seat} refresh={refresh} /> : spectator)}
      {room.phase === 4 && <RevealStep room={room} seat={seat} refresh={refresh} />}
      {room.phase === 5 && <Reveal room={room} seat={seat} refresh={refresh} />}
      {room.phase === 6 && (
        <Card className="space-y-3"><Pip mood="oops" line="This village was cancelled. Stakes can be refunded." />
          {player && room.cfg.stake > 0n && me && (
            <Button tone="gold" busy={busy === "refund"} onClick={() => run("refund", () => tx({ address, abi: ABI.room, fn: "refund" }).then((r) => { refresh(); return r; }), "Stake refunded")}>Claim refund</Button>
          )}
        </Card>
      )}
      {room.phase === 1 && !player && null}
    </div>
  );
}
