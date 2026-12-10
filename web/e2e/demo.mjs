// Records a demo video of the app (no wallet, no chain spend): landing scroll, hold-to-wake Santa, villages, almanac, practice.
import { chromium } from "@playwright/test";
const BASE = process.env.BASE ?? "http://localhost:3000";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: "e2e/demo", size: { width: 1280, height: 720 } } });
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 90000 });
await wait(4000);
const hold = page.locator(".hold-ring, [aria-label*='hold' i]").first();
if (await hold.count()) { const b = await hold.boundingBox(); if (b) { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await wait(2200); await page.mouse.up(); } }
await wait(2000);
for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 600); await wait(1100); }
await wait(1500);
for (const path of ["/villages", "/almanac", "/practice"]) {
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 90000 }); await wait(3500);
  await page.mouse.wheel(0, 500); await wait(1500);
}
const btns = page.getByRole("button");
for (let i = 0; i < 3; i++) { const b = btns.filter({ hasText: /start|play|begin|claim|crank|knock|next/i }).first(); if (await b.count()) { await b.click().catch(() => {}); await wait(2500); } }
await ctx.close(); await browser.close();
console.log("video saved in e2e/demo");
