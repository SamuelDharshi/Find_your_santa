import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { deployAll, createRoom, joinAll, myRecipient, encU8, postParcel, closeGifting, Mode } from "./helpers";

async function wallets(n: number) {
  const all = await ethers.getSigners();
  const out: any[] = [...all.slice(1, 20)];
  while (out.length < n) {
    const w = ethers.Wallet.createRandom().connect(ethers.provider);
    await all[0].sendTransaction({ to: w.address, value: ethers.parseEther("1") });
    out.push(w);
  }
  return { host: all[0], ps: out.slice(0, n) };
}

describe("Scale and gas (HCU limits are enforced by the fhEVM mock)", function () {
  before(function () { if (!fhevm.isMock) this.skip(); });
  this.timeout(20 * 60 * 1000);

  it("gas profile per assignStep batch (N=8, 16)", async function () {
    for (const n of [8, 16]) {
      const { host, ps } = await wallets(n);
      for (const batch of [1, 2, 4]) {
        const { factory } = await deployAll();
        const { room } = await createRoom(factory, host);
        await joinAll(room, ps);
        await time.increaseTo((await room.cfg()).joinDeadline);
        await (await room.closeJoining()).wait();
        let max = 0n;
        while ((await room.phase()) == 1n) { const rc = await (await room.assignStep(batch)).wait(); if (rc!.gasUsed > max) max = rc!.gasUsed; }
        console.log(`      N=${n} batch=${batch}: max gas/tx = ${max}`);
      }
    }
  });

  it("N=32 full match fits the compute limit: assign, parcel, deliver, close, guess (Red Thread), reveal", async function () {
    const { host, ps } = await wallets(32);
    const { token, factory } = await deployAll();
    const { room } = await createRoom(factory, host, { mode: Mode.RedThread, customAttempts: 3, goldenClue: true });
    await joinAll(room, ps);
    await time.increaseTo((await room.cfg()).joinDeadline);
    await (await room.closeJoining()).wait();
    let maxAssign = 0n;
    while ((await room.phase()) == 1n) { const rc = await (await room.assignStep(1)).wait(); if (rc!.gasUsed > maxAssign) maxAssign = rc!.gasUsed; }
    const rec: number[] = [];
    for (let s = 0; s < 32; s++) rec.push(await myRecipient(room, s, ps[s]));
    expect(new Set(rec).size).to.eq(32);
    let cur = 0, len = 0;
    do { cur = rec[cur]; len++; } while (cur !== 0);
    expect(len).to.eq(32);

    const roomAddr = await room.getAddress();
    await (await token.connect(ps[0]).faucet()).wait();
    await (await token.connect(ps[0]).setOperator(roomAddr, (await time.latest()) + 99999)).wait();
    const e = await (await import("./helpers")).encParcel(room, ps[0].address, 1_000_000n, [1, 2, 3]);
    const sp = await (await room.connect(ps[0]).sendParcel(e.handles[0], e.handles[1], e.handles[2], e.handles[3], e.inputProof)).wait();
    let maxDeliver = 0n;
    while (Number(await room.deliveredUpTo(0)) < 32) { const rc = await (await room.deliver(0, 32)).wait(); if (rc!.gasUsed > maxDeliver) maxDeliver = rc!.gasUsed; }
    await time.increaseTo((await room.cfg()).giftDeadline);
    let maxClose = 0n;
    while ((await room.phase()) == 2n) { const rc = await (await room.closeGifting(32)).wait(); if (rc!.gasUsed > maxClose) maxClose = rc!.gasUsed; }
    const ge = await encU8(room, ps[5].address, 3);
    const gg = await (await room.connect(ps[5]).guess(ge.handles[0], ge.inputProof)).wait();
    await time.increaseTo((await room.cfg()).guessDeadline);
    const f = await (await room.finalize()).wait();
    const pd = await fhevm.publicDecrypt(await room.revealHandles());
    const sr = await (await room.submitReveal(pd.abiEncodedClearValues, pd.decryptionProof)).wait();
    console.log(`      N=32 gas: assignStep(1)=${maxAssign} sendParcel=${sp!.gasUsed} deliver(32)=${maxDeliver} closeGifting(32)=${maxClose} guess=${gg!.gasUsed} finalize=${f!.gasUsed} submitReveal=${sr!.gasUsed}`);
    expect(await room.phase()).to.eq(5n);
  });
});
