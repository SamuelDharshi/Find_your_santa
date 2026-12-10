import { onchainTable } from "ponder";

export const room = onchainTable("room", (t) => ({
  address: t.hex().primaryKey(),
  host: t.hex().notNull(),
  mode: t.integer().notNull(),
  stake: t.bigint().notNull(),
  createdAt: t.bigint().notNull(),
  revealed: t.boolean().notNull(),
  cancelled: t.boolean().notNull(),
  players: t.integer().notNull(),
}));

export const join = onchainTable("join", (t) => ({
  id: t.text().primaryKey(),
  room: t.hex().notNull(),
  seat: t.integer().notNull(),
  player: t.hex().notNull(),
  txHash: t.hex().notNull(),
}));

export const score = onchainTable("score", (t) => ({
  player: t.hex().primaryKey(),
  season: t.integer().notNull(),
  points: t.bigint().notNull(),
  hats: t.bigint().notNull(),
}));
