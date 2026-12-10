// Real-chain browser flow: a Chromium page with an injected wallet (signs with a throwaway key),
// the real Zama relayer and real Sepolia. Run: node e2e/chain-flow.mjs   (needs the dev server on :3000)
import { chromium } from "@playwright/test";
import { createPublicClient, createWalletClient, http, parseEther, formatEther } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { sepolia } from "viem/chains";
import { readFileSync, mkdirSync, existsSync, writeFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync("../.env", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const RPC = env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";
const dep = JSON.parse(readFileSync("src/chain/deployment.json", "utf8"))["11155111"];
const abis = JSON.parse(readFileSync("src/chain/abis.json", "utf8"));
const pub = createPublicClient({ chain: sepolia, transport: http(RPC) });
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
mkdirSync("e2e/shots", { recursive: true });
const TXS = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---- funding: deployer -> throwaway wallets
const deployer = createWalletClient({ account: privateKeyToAccount("0x" + env.PRIVATE_KEY.replace(/^0x/, "")), chain: sepolia, transport: http(RPC) });
// throwaway keys are kept in .e2e-wallets.json (git-ignored) so leftover test ETH is reused, never stranded
const WF = ".e2e-wallets.json";
const keys = existsSync(WF) ? JSON.parse(readFileSync(WF, "utf8")) : { mine: generatePrivateKey(), helpers: [0, 1, 2].map(() => generatePrivateKey()) };
writeFileSync(WF, JSON.stringify(keys));
const mine = privateKeyToAccount(keys.mine);
const helpers = keys.helpers.map((k) => privateKeyToAccount(k));
for (const [a, v] of [[mine, "0.03"], ...helpers.map((h) => [h, "0.005"])]) {
  const have = await pub.getBalance({ address: a.address });
  if (have >= parseEther(v) * 7n / 10n) continue; // already funded enough
  const h = await deployer.sendTransaction({ to: a.address, value: parseEther(v) - have });
  await pub.waitForTransactionReceipt({ hash: h });
}
log("funded browser wallet", mine.address, "balance", formatEther(await pub.getBalance({ address: mine.address })));

// ---- browser with an injected EIP-1193 wallet backed by `mine`
const wallet = createWalletClient({ account: mine, chain: sepolia, transport: http(RPC) });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const REC = process.env.RECORD === "1";
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...(REC ? { recordVideo: { dir: "e2e/demo-chain", size: { width: 1280, height: 720 } } } : {}) });
const page = await ctx.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") { console.log("BROWSER", m.text().slice(0, 300)); problems.push("console: " + m.text().slice(0, 300)); } });
page.on("requestfailed", (r) => { if (/zama|relayer/.test(r.url())) problems.push("relayer request failed: " + r.url() + " " + r.failure()?.errorText); });

await ctx.exposeBinding("__walletRequest", async (_src, { method, params }) => {
  if (/send|sign/i.test(method)) console.log("WALLET", method, JSON.stringify(params).slice(0, 100));
  switch (method) {
    case "eth_requestAccounts": case "eth_accounts": return [mine.address];
    case "eth_chainId": return "0xaa36a7";
    case "net_version": return "11155111";
    case "wallet_switchEthereumChain": case "wallet_addEthereumChain": return null;
    case "wallet_getPermissions": case "wallet_requestPermissions": return [{ parentCapability: "eth_accounts" }];
    case "personal_sign": return mine.signMessage({ message: { raw: params[0] } });
    case "eth_signTypedData_v4": {
      const t = JSON.parse(params[1]); const types = { ...t.types }; delete types.EIP712Domain;
      return mine.signTypedData({ domain: t.domain, types, primaryType: t.primaryType, message: t.message });
    }
    case "eth_sendTransaction": {
      const tx = params[0];
      try { const hash = await wallet.sendTransaction({ to: tx.to, data: tx.data, value: tx.value ? BigInt(tx.value) : undefined, gas: tx.gas ? BigInt(tx.gas) : undefined }); TXS.push({ hash, to: tx.to, sel: (tx.data || "").slice(0, 10), t: new Date().toISOString() }); writeFileSync("e2e/txs.json", JSON.stringify(TXS, null, 1)); return hash; } catch (e) { console.log("SEND ERROR:", (e.shortMessage || e.message).slice(0, 300), "|", String(e.details || "").slice(0, 200)); throw e; }
    }
    default: return pub.request({ method, params });
  }
});
await ctx.addInitScript(() => {
  const listeners = {};
  window.ethereum = {
    isMetaMask: true,
    request: ({ method, params }) => window.__walletRequest({ method, params: params ?? [] }),
    on: (e, f) => { (listeners[e] ||= []).push(f); }, removeListener: () => {}, removeAllListeners: () => {},
    enable: () => window.__walletRequest({ method: "eth_requestAccounts", params: [] }),
  };
  const provider = window.ethereum;
  const info = { uuid: "7b1e6a50-0000-4000-8000-000000000001", name: "Injected Test Wallet", icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnLz4=", rdns: "test.wallet" };
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
});

const shot = (n) => page.screenshot({ path: `e2e/shots/flow-${n}.png`, timeout: 8000 }).catch(() => {});
const step = async (name, fn) => { log("▶", name); try { await fn(); log("✓", name); } catch (e) { await shot("FAIL-" + name.replace(/\W+/g, "-")); log("✗", name, e.message.split("\n")[0]); console.log(problems.slice(-8)); await browser.close(); process.exit(1); } };

await step("connect wallet", async () => {
  if (REC) { await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 120000 }); await sleep(7000); await page.mouse.wheel(0, 900); await sleep(3000); }
  await page.goto(BASE + "/create", { waitUntil: "domcontentloaded", timeout: 120000 });
  const create = page.getByRole("button", { name: /Pin the notice/ });
  const connect = page.getByRole("button", { name: /^connect$/i }).first();
  await page.waitForFunction(() => [...document.querySelectorAll("button")].some((b) => /^Connect$|Pin the notice/.test((b.textContent || "").trim()) || /Pin the notice/.test(b.textContent || "")), null, { timeout: 240000, polling: 500 });
  if (await connect.isVisible().catch(() => false)) {
    await connect.click();
    await page.locator("[role=dialog] button", { hasText: /Browser Wallet|Injected/ }).first().click();
  }
  await create.waitFor({ timeout: 30000 });
});

await step("create village (real tx)", async () => {
  const fields = page.locator("input.field");
  await fields.nth(0).fill("4"); await fields.nth(1).fill("4");      // min / max
  await fields.nth(2).fill("3"); await fields.nth(3).fill("5");      // gather / shuffle
  await fields.nth(4).fill("4"); await fields.nth(5).fill("8");     // post night / hunt
  await fields.nth(6).fill("20");                                    // reveal
  await fields.nth(8).fill("2");                                     // custom lanterns
  await page.getByRole("button", { name: /Pin the notice/ }).click();
  await page.waitForURL(/\/room\/0x/, { timeout: 120000 });
});
const room = page.url().match(/room\/(0x[0-9a-fA-F]{40})/)[1];
log("room", room, "https://sepolia.etherscan.io/address/" + room);

await step("join as villager 1 (real tx)", async () => {
  await page.getByRole("button", { name: /Claim a house/ }).click();
  await page.getByText(/You live in house/).waitFor({ timeout: 120000 });
});

await step("three other villagers join (viem)", async () => {
  for (const h of helpers) {
    const w = createWalletClient({ account: h, chain: sepolia, transport: http(RPC) });
    const hash = await w.writeContract({ address: room, abi: abis.SantaRoom, functionName: "join", value: 0n });
    await pub.waitForTransactionReceipt({ hash });
  }
});

await step("close the gates when the gather window ends", async () => {
  const btn = page.getByRole("button", { name: /Close the gates/ });
  await btn.waitFor({ timeout: 6 * 60 * 1000 });
  await btn.click();
  await page.getByText(/crank/i).first().waitFor({ timeout: 120000 });
});

await step("shuffle runs under encryption (auto-crank)", async () => {
  const cursor = () => pub.readContract({ address: room, abi: abis.SantaRoom, functionName: "assignCursor" });
  await page.getByRole("button", { name: /Auto-crank/ }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(6000);
  log("clicking Auto-crank; cursor", await cursor());
  await page.getByRole("button", { name: /Auto-crank/ }).click();
  const heading = page.getByRole("heading", { name: /Post Night/ });
  for (let i = 0; i < 40; i++) {
    if (await heading.isVisible().catch(() => false)) break;
    await page.waitForTimeout(8000);
    const btn = await page.getByRole("button", { name: /Stop|Auto-crank/ }).first().innerText().catch(() => "?");
    const toast = (await page.locator("[role=status]").innerText().catch(() => "")).replace(/\n/g, " ").slice(0, 120);
    log("  shuffle poll: cursor", await cursor(), "| button:", btn, "| toast:", toast);
    if (i === 6) await page.screenshot({ path: "e2e/shots/flow-shuffle-stuck.png", timeout: 20000, animations: "disabled" }).catch(() => {});
  }
  await heading.waitFor({ timeout: 30000 });
  await shot("postnight");
});

await step("unseal my recipient (permit signature + relayer decrypt)", async () => {
  const seal = page.getByRole("button", { name: /Your recipient.*unseal/i });
  await seal.focus();
  await page.keyboard.press("Enter");
  await page.getByText(/House \d+/).first().waitFor({ timeout: 4 * 60 * 1000 });
});

await step("faucet + wrap parcel (relayer encrypt) + send (real txs)", async () => {
  await page.getByRole("button", { name: /Faucet/ }).click();
  await sleep(8000);
  for (let i = 0; i < 3; i++) { await page.getByRole("button", { name: "Add one coin" }).click(); await sleep(400); }
  const cards = page.locator("div.grid button[aria-pressed]");
  for (let i = 0; i < 3; i++) { await cards.nth(i).click(); await sleep(400); }
  await page.getByRole("button", { name: /Tie the ribbon/i }).last().click();
  await page.getByText(/You sent your parcel/).waitFor({ timeout: 8 * 60 * 1000 });
  await shot("parcel-sent");
});

await step("deliver parcel and open the hunt (real txs)", async () => {
  const cart = page.getByRole("button", { name: /Push the cart/ });
  if (await cart.isEnabled().catch(() => false)) { await cart.click(); await sleep(15000); }
  const open = page.getByRole("button", { name: /Open parcels/ });
  await page.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => /Open parcels/.test(x.textContent || "")); return b && !b.disabled; }, null, { timeout: 15 * 60 * 1000 });
  await open.click();
  await page.getByRole("heading", { name: /Lantern Hunt/ }).waitFor({ timeout: 6 * 60 * 1000 });
  await shot("hunt");
});

await step("hunt: unseal parcel, knock on a house, unseal footprints", async () => {
  const seal = page.getByRole("button", { name: /Parcel from your Santa.*unseal/i });
  await seal.focus();
  await page.keyboard.press("Enter");
  await page.getByText(/coins/i).first().waitFor({ timeout: 4 * 60 * 1000 });
  await page.getByRole("button", { name: /^House \d+, ?$|^House \d+$/ }).first().click().catch(() => {});
  await page.locator("[aria-label^='House 2']").first().click();
  await page.getByRole("button", { name: /Knock on house/ }).click();
  await page.getByRole("button", { name: /Unseal the footprints/ }).waitFor({ timeout: 6 * 60 * 1000 });
  await page.getByRole("button", { name: /Unseal the footprints/ }).click();
  await page.getByText(/🔒 sealed/).first().waitFor({ state: "detached", timeout: 4 * 60 * 1000 }).catch(() => {});
  await shot("hunt-knocked");
});

log("RESULT: wallet connect, create, join, close, shuffle, unseal and encrypted parcel all worked in the browser.");
console.log("problems seen:", problems.length ? problems.slice(0, 10) : "none");
await browser.close();
