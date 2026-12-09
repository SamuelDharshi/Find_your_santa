import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { deployAll, createRoom, joinAll, crank, myRecipient, unseal, encU8, postParcel, closeGifting, Mode } from "./helpers";

describe("Find Your Santa v2", function () {
  before(function () { if (!fhevm.isMock) this.skip(); });
  this.timeout(10 * 60 * 1000);

  async function setup(n: number, over: Record<string, any> = {}) {
    const all = await ethers.getSigners();
    const host = all[0];
    const players = all.slice(1, 1 + n);
    const d = await deployAll();
    const { room } = await createRoom(d.factory, host, over);
    await joinAll(room, players, over.stake ?? 0n);
    await crank(room, host);
    return { ...d, room, players, host };
  }
  async function chain(room: any, players: any[]) {
    const rec: number[] = [];
    for (let s = 0; s < players.length; s++) rec.push(await myRecipient(room, s, players[s]));
    return rec;
  }

  it("attempt formulas match the PRD table (N=4,8,16,32)", async function () {
    const all = await ethers.getSigners();
    const wallets = [...all.slice(1, 20)];
    while (wallets.length < 32) {
      const w = ethers.Wallet.createRandom().connect(ethers.provider);
      await all[0].sendTransaction({ to: w.address, value: ethers.parseEther("1") });
      wallets.push(w as any);
    }
    const foot: Record<number, number> = { 4: 1, 8: 2, 16: 3, 32: 4 };
    const knock: Record<number, number> = { 4: 1, 8: 2, 16: 5, 32: 10 };
    for (const n of [4, 8, 16, 32]) {
      for (const [mode, tbl] of [[Mode.Footprints, foot], [Mode.KnockKnock, knock]] as const) {
        const { factory } = await deployAll();
        const { room } = await createRoom(factory, all[0], { mode });
        await joinAll(room, wallets.slice(0, n));
        await time.increaseTo((await room.cfg()).joinDeadline);
        await (await room.closeJoining()).wait();
        expect(await room.attemptsAllowed(), `N=${n} mode=${mode}`).to.eq(tbl[n]);
      }
    }
  });

  it("rejects fewer than 4 players in config and cancels short rooms", async function () {
    const all = await ethers.getSigners();
    const { factory } = await deployAll();
    await expect(createRoom(factory, all[0], { minPlayers: 3 })).to.be.reverted;
    const { room } = await createRoom(factory, all[0], { stake: 5n });
    await joinAll(room, all.slice(1, 4), 5n);
    await time.increaseTo((await room.cfg()).joinDeadline);
    await (await room.closeJoining()).wait();
    expect(await room.phase()).to.eq(6n);
    await (await room.connect(all[1]).refund()).wait();
    await expect(room.connect(all[1]).refund()).to.be.reverted;
  });

  for (const n of [4, 5, 8, 10]) {
    it(`one loop, no self gifts, seat 0 pinned, every seat once (N=${n})`, async function () {
      const { room, players } = await setup(n);
      const rec = await chain(room, players);
      expect(new Set(rec).size).to.eq(n);
      rec.forEach((r, s) => { expect(r).to.not.eq(s); expect(r).to.be.lessThan(n); });
      let cur = 0, len = 0;
      do { cur = rec[cur]; len++; } while (cur !== 0);
      expect(len).to.eq(n);
    });
  }

  it("ACL: other players cannot unseal my recipient; parcels are sealed until gifting closes", async function () {
    const { room, token, players } = await setup(5, { customAttempts: 2 });
    await expect(unseal(room, await room.recipientHandle(0), players[1])).to.be.rejected;
    const roomAddr = await room.getAddress();
    for (const p of players) {
      await (await token.connect(p).faucet()).wait();
      await (await token.connect(p).setOperator(roomAddr, (await time.latest()) + 99999)).wait();
    }
    await postParcel(room, token, players[0], 0, 1_000_000n, [1, 2, 3]);
    await time.increaseTo((await room.cfg()).giftDeadline);
    // gifting not closed yet: even the owner cannot read a parcel
    await expect(unseal(room, await room.parcelCoinsHandle(0), players[0], FhevmType.euint64)).to.be.rejected;
    await closeGifting(room);
    expect(await room.phase()).to.eq(3n);
    await unseal(room, await room.parcelCoinsHandle(0), players[0], FhevmType.euint64); // now fine
    await expect(unseal(room, await room.parcelCoinsHandle(0), players[1], FhevmType.euint64)).to.be.rejected;
  });

  it("full match: parcels, skipper, footprints, reveal, scores, prizes, almanac", async function () {
    const stake = ethers.parseEther("0.01");
    const n = 5;
    const { room, token, almanac, players } = await setup(n, { stake, customAttempts: 2, goldenClue: true });
    const roomAddr = await room.getAddress();
    const rec = await chain(room, players);
    for (const p of players) {
      await (await token.connect(p).faucet()).wait();
      await (await token.connect(p).setOperator(roomAddr, (await time.latest()) + 99999)).wait();
    }
    const SKIP = 4;
    for (let s = 0; s < n; s++) if (s !== SKIP) await postParcel(room, token, players[s], s, BigInt(100 + s) * 1_000_000n, [s, s + 1, s + 2]);
    await expect(room.closeGifting(8)).to.be.reverted; // window still open and not everyone sent
    await time.increaseTo((await room.cfg()).giftDeadline);
    await closeGifting(room);

    for (let s = 0; s < n; s++) {
      const santa = rec.indexOf(s);
      const coins = await unseal(room, await room.parcelCoinsHandle(s), players[s], FhevmType.euint64);
      const cards = [];
      for (let i = 0; i < 3; i++) cards.push(Number(await unseal(room, await room.parcelCardHandle(s, i), players[s])));
      if (santa === SKIP) { expect(coins).to.eq(0n); cards.forEach((c) => expect(c).to.be.lessThan(32)); }
      else { expect(coins).to.eq(BigInt(100 + santa) * 1_000_000n); expect(cards).to.deep.eq([santa, santa + 1, santa + 2]); }
      const gold = Number(await unseal(room, await room.goldenHandle(s), players[s]));
      expect(gold).to.eq(santa % 2);
    }
    await (await room.connect(players[1]).claimCoins()).wait();

    // seat 0 knocks on the true Santa; seat 1 knocks on a wrong door and reads the footprints
    const s0 = rec.indexOf(0);
    let e = await encU8(room, players[0].address, s0);
    await (await room.connect(players[0]).guess(e.handles[0], e.inputProof)).wait();
    expect(Number(await unseal(room, await room.resultHandle(0, 0), players[0]))).to.eq(0);
    const s1 = rec.indexOf(1);
    const wrong = [0, 2, 3, 4].find((x) => x !== s1)!;
    e = await encU8(room, players[1].address, wrong);
    await (await room.connect(players[1]).guess(e.handles[0], e.inputProof)).wait();
    const fp = Number(await unseal(room, await room.resultHandle(1, 0), players[1]));
    expect(fp).to.eq(s1 < wrong ? 1 : 2);
    await expect(unseal(room, await room.resultHandle(1, 0), players[2])).to.be.rejected;

    await time.increaseTo((await room.cfg()).guessDeadline);
    await (await room.finalize()).wait();
    const pd = await fhevm.publicDecrypt(await room.revealHandles());
    await (await room.submitReveal(pd.abiEncodedClearValues, pd.decryptionProof)).wait();
    expect(await room.phase()).to.eq(5n);

    const A = 2;
    for (let s = 0; s < n; s++) {
      expect(await room.revealedSanta(s)).to.eq(rec.indexOf(s));
      const found = s === 0 ? 1 : 0;
      expect(await room.revealedFoundAt(s)).to.eq(found);
      let pts = 0;
      if (s !== SKIP) {
        if (found) pts += 100 * (A - found + 1);
        if (rec[s] !== 0) pts += 150; // my recipient (rec[s]) did not find me; only seat 0 found anyone
      }
      expect(await room.points(s), `points seat ${s}`).to.eq(pts);
      expect(await almanac.points(1, players[s].address)).to.eq(pts);
    }
    let paid = 0n;
    for (const p of players) paid += await room.prizeOf(p.address);
    expect(paid).to.eq(stake * BigInt(n));
    expect(await room.prizeOf(players[SKIP].address)).to.eq(0n); // skipper forfeits
    await (await room.connect(players[0]).claimPrize()).wait();
    await expect(room.connect(players[0]).claimPrize()).to.be.reverted;
    expect((await almanac.hats(players[0].address)) & 1n).to.eq(1n); // Bloodhound

    // titles: opt-in after the reveal
    const hidden = [...Array(n).keys()].find((x) => x !== SKIP && rec[x] !== 0)!; // nobody found their recipient
    await (await room.connect(players[hidden]).claimMasterBluffer()).wait();
    expect((await almanac.hats(players[hidden].address)) & 8n).to.eq(8n);
    await expect(room.connect(players[hidden]).claimMasterBluffer()).to.be.reverted; // once
    const found = rec.indexOf(0) === -1 ? 0 : rec.indexOf(0); // santa of seat 0 was found, cannot bluff
    if (found !== SKIP) await expect(room.connect(players[found]).claimMasterBluffer()).to.be.reverted;
    const santaOfZero = Number(await room.revealedSanta(0));
    if (santaOfZero !== SKIP) {
      await (await room.connect(players[0]).giveBigHeart()).wait();
      expect((await almanac.hats(players[santaOfZero].address)) & 4n).to.eq(4n);
      await expect(room.connect(players[0]).giveBigHeart()).to.be.reverted;
    }
  });

  it("Red Thread returns the steps along the loop from the guess to your Santa", async function () {
    const { room, players } = await setup(6, { mode: Mode.RedThread, customAttempts: 3 });
    const rec = await chain(room, players);
    await time.increaseTo((await room.cfg()).giftDeadline);
    await closeGifting(room);
    const pos: Record<number, number> = {}; let c = 0;
    for (let k = 0; k < 6; k++) { pos[c] = k; c = rec[c]; }
    const santa = rec.indexOf(2);
    for (const [i, g] of [0, 1, 3].entries()) {
      const e = await encU8(room, players[2].address, g);
      await (await room.connect(players[2]).guess(e.handles[0], e.inputProof)).wait();
      const r = Number(await unseal(room, await room.resultHandle(2, i), players[2]));
      expect(r).to.eq((pos[santa] - pos[g] + 6) % 6);
      expect(g === santa ? r === 0 : r !== 0).to.eq(true);
    }
  });

  it("timeouts: stalled assignment and missed reveal cancel the room and refund", async function () {
    const all = await ethers.getSigners();
    const stake = ethers.parseEther("0.001");
    const d = await deployAll();
    const { room } = await createRoom(d.factory, all[0], { stake });
    await joinAll(room, all.slice(1, 5), stake);
    await time.increaseTo((await room.cfg()).joinDeadline);
    await (await room.closeJoining()).wait();
    await expect(room.cancelStalled()).to.be.reverted; // still within the assignment window
    await time.increaseTo(Number((await room.cfg()).assignDeadline) + 1);
    await expect(room.assignStep(1)).to.be.reverted;
    await (await room.cancelStalled()).wait();
    expect(await room.phase()).to.eq(6n);
    const before = await ethers.provider.getBalance(all[1].address);
    await (await room.connect(all[1]).refund()).wait();
    expect(await ethers.provider.getBalance(all[1].address)).to.be.greaterThan(before);

    const s = await setup(4, { stake });
    await time.increaseTo((await s.room.cfg()).giftDeadline);
    await closeGifting(s.room);
    await time.increaseTo((await s.room.cfg()).guessDeadline);
    await (await s.room.finalize()).wait();
    await time.increaseTo(Number((await s.room.cfg()).revealDeadline) + 1);
    await expect(s.room.submitReveal("0x", "0x")).to.be.reverted;
    await (await s.room.cancelStalled()).wait();
    expect(await s.room.phase()).to.eq(6n);
  });

  it("leak check: events and public views never carry a recipient, guessed seat or coin amount", async function () {
    const { room, token, players } = await setup(4, { customAttempts: 1 });
    const roomAddr = await room.getAddress();
    for (const p of players) {
      await (await token.connect(p).faucet()).wait();
      await (await token.connect(p).setOperator(roomAddr, (await time.latest()) + 99999)).wait();
    }
    for (let s = 0; s < 4; s++) await postParcel(room, token, players[s], s, 1_000_000n, [1, 2, 3]);
    await closeGifting(room);
    const e = await encU8(room, players[0].address, 1);
    await (await room.connect(players[0]).guess(e.handles[0], e.inputProof)).wait();
    for (const l of await ethers.provider.getLogs({ address: roomAddr, fromBlock: 0 })) {
      const ev = room.interface.parseLog(l);
      if (!ev) continue;
      for (const i of ev.fragment.inputs) expect(/recipient|santa|guess|coin|amount/i.test(i.name), `${ev.name}.${i.name}`).to.eq(false);
    }
    for (const f of room.interface.fragments.filter((x: any) => x.type === "function") as any[]) {
      if (f.stateMutability === "view" && f.outputs.length && /recipient|santa|parcel|result|golden/i.test(f.name) && !f.name.startsWith("revealed")) {
        expect(f.outputs[0].type, f.name).to.eq("bytes32");
      }
    }
  });
});
