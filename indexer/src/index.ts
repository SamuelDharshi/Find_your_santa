import { ponder } from "ponder:registry";
import { room, join, score } from "ponder:schema";

// Only public events are indexed: no encrypted handle or guess ever shows up here.
ponder.on("SantaFactory:RoomCreated", async ({ event, context }) => {
  const cfg = event.args.cfg as any;
  await context.db.insert(room).values({
    address: event.args.room, host: event.args.host, mode: Number(cfg.mode), stake: cfg.stake,
    createdAt: event.block.timestamp, revealed: false, cancelled: false, players: 0,
  });
});

ponder.on("SantaRoom:Joined", async ({ event, context }) => {
  await context.db.insert(join).values({ id: event.id, room: event.log.address, seat: Number(event.args.seat), player: event.args.player, txHash: event.transaction.hash });
  await context.db.update(room, { address: event.log.address }).set((r) => ({ players: r.players + 1 }));
});

ponder.on("SantaRoom:Revealed", async ({ event, context }) => {
  await context.db.update(room, { address: event.log.address }).set({ revealed: true });
});

ponder.on("SantaRoom:Cancelled", async ({ event, context }) => {
  await context.db.update(room, { address: event.log.address }).set({ cancelled: true });
});

ponder.on("Almanac:Recorded", async ({ event, context }) => {
  await context.db.insert(score).values({ player: event.args.player, season: Number(event.args.season), points: event.args.points, hats: event.args.hatMask })
    .onConflictDoUpdate((r) => ({ season: Number(event.args.season), points: r.points + event.args.points, hats: r.hats | event.args.hatMask }));
});
