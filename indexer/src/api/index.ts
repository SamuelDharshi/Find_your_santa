import { db } from "ponder:api";
import schema from "ponder:schema";
import { Hono } from "hono";
import { client, graphql } from "ponder";
import { desc } from "ponder";

const plain = (rows: unknown) => JSON.parse(JSON.stringify(rows, (_k: string, v: unknown) => (typeof v === "bigint" ? v.toString() : v)));

const app = new Hono();
app.use("/sql/*", client({ db, schema }));
app.use("/graphql", graphql({ db, schema }));
app.get("/rooms", async (c) => c.json(plain(await db.select().from(schema.room).orderBy(desc(schema.room.createdAt)).limit(50))));
app.get("/leaderboard", async (c) => c.json(plain(await db.select().from(schema.score).orderBy(desc(schema.score.points)).limit(50))));
export default app;
