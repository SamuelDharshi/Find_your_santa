"use client";
import { formatEther } from "viem";
import { useAccount } from "wagmi";
import { WalletButton } from "@/ui/WalletButton";
import { ABI, MODES, same, short } from "@/chain";
import { useTx, type RoomView } from "@/fhe/hooks";
import { Village } from "@/scene/Village";
import { Pip, Villager } from "@/scene/Art";
import { Button, Card, Countdown, useAction, useNow } from "@/ui/kit";
import { play } from "@/ui/sound";

export type PhaseProps = { room: RoomView; seat: number; refresh: () => void };

export function Gather({ room, seat, refresh }: PhaseProps) {
  const { address } = useAccount();
  const tx = useTx();
  const { busy, run } = useAction();
  const now = useNow();
  const c = room.cfg;
  const closed = now >= c.joinDeadline;
  const full = room.players.length >= c.maxPlayers;
  const enough = room.players.length >= c.minPlayers;
  const act = (fn: string, value?: bigint) => tx({ address: room.address, abi: ABI.room, fn, value }).then((r) => { refresh(); return r; });
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card night className="lg:col-span-3">
        <Village slots={c.maxPlayers} players={room.players} me={seat} lit={room.players.map(() => true)} caption="Houses in the village. A lit window means that player has arrived." />
      </Card>
      <div className="space-y-4 lg:col-span-2">
        <Pip mood="happy" line={seat >= 0 ? "You have a house! Share the link and wait for the others to arrive." : "Claim a house to join the night."} />
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-2xl">🏘️ Gather</h2><Countdown to={c.joinDeadline} label="clock tower" /></div>
          <ul className="mb-3 space-y-1 text-sm font-semibold">
            <li>{room.players.length}/{c.maxPlayers} villagers (need {c.minPlayers}+)</li>
            <li>Hunt: {MODES[c.mode]}{c.customAttempts ? ` · ${c.customAttempts} lanterns` : ""}{c.goldenClue ? " · Golden Clue" : ""}</li>
            <li>Stake: {c.stake > 0n ? `${formatEther(c.stake)} ETH` : "free"}</li>
          </ul>
          {!address ? <WalletButton label="Connect wallet" /> : seat >= 0 ? (
            <div className="flex items-center gap-2 text-sm font-bold text-pine"><Villager address={address} size={36} /> You live in house {seat}</div>
          ) : (
            <Button busy={busy === "join"} disabled={closed || full}
              onClick={() => run("join", () => act("join", c.stake), "A villager walks in — your window is lit").then(() => play("knock"))}>
              🏠 Claim a house {c.stake > 0n ? `(stake ${formatEther(c.stake)} ETH)` : ""}
            </Button>
          )}
          {address && (closed || full) && (
            <Button tone="gold" className="mt-3" busy={busy === "close"} onClick={() => run("close", () => act("closeJoining"), enough ? "The shuffle can begin" : "Too few villagers — room cancelled")}>
              {enough ? "Close the gates & start the shuffle" : "Cancel (too few villagers)"}
            </Button>
          )}
          {room.cfg.stake > 0n && address && closed && !enough && (
            <Button tone="ghost" className="mt-3" busy={busy === "cancel"} onClick={() => run("cancel", () => act("cancelStalled"), "Room cancelled — refunds open")}>Cancel stalled room</Button>
          )}
        </Card>
        <Card className="!p-4"><h4 className="mb-2 text-lg">Villagers</h4>
          <div className="flex flex-wrap gap-2">{room.players.map((p, i) => (
            <div key={p} className="flex items-center gap-1 rounded-full bg-black/5 py-0.5 pl-0.5 pr-3 text-xs font-bold"><Villager address={p} size={26} />{i}·{same(p, address) ? "you" : short(p)}</div>
          ))}</div>
        </Card>
      </div>
    </div>
  );
}
