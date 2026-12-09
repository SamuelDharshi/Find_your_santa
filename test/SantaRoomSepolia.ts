/**
 * Full match on REAL Sepolia (real coprocessor, KMS and relayer), 4 players, Footprints mode.
 *   npm run deploy:sepolia && npm run test:sepolia
 * The deployer funds four throwaway wallets (keys saved to .e2e-wallets.json so leftovers can be recovered).
 */
import { ethers, fhevm, deployments } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { expect } from "chai";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitUntil(ts: number) {
  for (;;) { if ((await ethers.provider.getBlock("latest"))!.timestamp >= ts) return; await sleep(4000); }
}

// the public relayer sometimes answers a permit with a transient 400 (requestValidity); retry a few times
async function userDecrypt(...a: Parameters<typeof fhevm.userDecryptEuint>) {
  for (let i = 0; ; i++) {
    try { return await fhevm.userDecryptEuint(...a); } catch (e) { if (i >= 5) throw e; await new Promise((r) => setTimeout(r, 8000)); }
  }
}

describe("Find Your Santa v2 — Sepolia E2E", function () {
  this.timeout(75 * 60 * 1000);
  before(function () { if (fhevm.isMock) this.skip(); });

  it("plays a full match on Sepolia", async function () {
    const [deployer] = await ethers.getSigners();
    const factory = await ethers.getContractAt("SantaFactory", (await deployments.get("SantaFactory")).address);
    const token = await ethers.getContractAt("Snowcoin", (await deployments.get("Snowcoin")).address);
    const N = 4;
    const wallets = Array.from({ length: N }, () => ethers.Wallet.createRandom().connect(ethers.provider));
    require("fs").writeFileSync(".e2e-wallets.json", JSON.stringify(wallets.map((w) => w.privateKey)));
    for (const w of wallets) await (await deployer.sendTransaction({ to: w.address, value: ethers.parseEther("0.02") })).wait();

    const t0 = (await ethers.provider.getBlock("latest"))!.timestamp;
    const cfg = {
      minPlayers: 4, maxPlayers: 8, joinDeadline: t0 + 420, assignDeadline: t0 + 420 + 300, giftDeadline: t0 + 420 + 300 + 900,
      guessDeadline: t0 + 420 + 300 + 900 + 420, revealDeadline: t0 + 420 + 300 + 900 + 420 + 1200,
      stake: 0n, mode: 0, customAttempts: 2, goldenClue: true,
    };
    const rc = await (await factory.createRoom(cfg)).wait();
    const ev = rc!.logs.map((l: any) => { try { return factory.interface.parseLog(l); } catch { return null; } }).find((e: any) => e?.name === "RoomCreated");
    const room = await ethers.getContractAt("SantaRoom", ev!.args.room);
    const roomAddr = await room.getAddress();
    console.log("room", roomAddr);

    for (const w of wallets) await (await room.connect(w).join()).wait();
    await waitUntil(cfg.joinDeadline);
    await (await room.closeJoining()).wait();
    for (let done = false; !done; ) {
      const r = await (await room.assignStep(2)).wait();
      done = r!.logs.some((l: any) => { try { return room.interface.parseLog(l)?.name === "AssignmentDone"; } catch { return false; } });
      console.log("assign step in block", r!.blockNumber);
    }
    await sleep(8000);
    const rec: number[] = [];
    for (let s = 0; s < N; s++) rec.push(Number(await userDecrypt(FhevmType.euint8, await room.recipientHandle(s), roomAddr, wallets[s])));
    console.log("(test only: all wallets are ours) loop:", rec.join(" -> "));
    expect(new Set(rec).size).to.eq(N);
    rec.forEach((r, s) => expect(r).to.not.eq(s));

    for (const w of wallets) {
      await (await token.connect(w).faucet()).wait();
      await (await token.connect(w).setOperator(roomAddr, Math.floor(Date.now() / 1000) + 86400)).wait();
    }
    await sleep(12000);
    for (let s = 0; s < N; s++) {
      const e = await fhevm.createEncryptedInput(roomAddr, wallets[s].address).add64(5_000_000n + BigInt(s)).add8(s).add8(s + 1).add8(s + 2).encrypt();
      await (await room.connect(wallets[s]).sendParcel(e.handles[0], e.handles[1], e.handles[2], e.handles[3], e.inputProof)).wait();
      while (Number(await room.deliveredUpTo(s)) < N) { await (await room.deliver(s, 8)).wait(); await sleep(3000); }
    }
    while ((await room.phase()) == 2n) { await (await room.closeGifting(8)).wait(); await sleep(3000); }

    const santa0 = rec.indexOf(0);
    const parcel = await userDecrypt(FhevmType.euint64, await room.parcelCoinsHandle(0), roomAddr, wallets[0]);
    expect(parcel).to.eq(5_000_000n + BigInt(santa0));
    let lo = 0, hi = N - 1;
    for (let i = 0; i < Number(await room.attemptsAllowed()); i++) {
      const g = Math.floor((lo + hi) / 2);
      const e = await fhevm.createEncryptedInput(roomAddr, wallets[0].address).add8(g).encrypt();
      await (await room.connect(wallets[0]).guess(e.handles[0], e.inputProof)).wait();
      await sleep(4000);
      const r = Number(await userDecrypt(FhevmType.euint8, await room.resultHandle(0, i), roomAddr, wallets[0]));
      console.log("knock", g, "->", r);
      if (r === 0) { expect(g).to.eq(santa0); break; }
      if (r === 1) hi = g - 1; else lo = g + 1;
    }

    await waitUntil(cfg.guessDeadline);
    await (await room.finalize()).wait();
    await sleep(8000);
    const pd = await fhevm.publicDecrypt(await room.revealHandles());
    await (await room.submitReveal(pd.abiEncodedClearValues, pd.decryptionProof)).wait();
    expect(await room.phase()).to.eq(5n);
    for (let s = 0; s < N; s++) expect(Number(await room.revealedSanta(s))).to.eq(rec.indexOf(s));
    console.log("match revealed on-chain, points:", (await Promise.all([0, 1, 2, 3].map((s) => room.points(s)))).join(", "));
  });
});
