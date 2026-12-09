/**
 * Keeper: every transition in a village is permissionless, so this cron-style loop pushes stalled rooms along:
 * closeJoining -> assignStep -> deliver -> closeGifting -> finalize -> submitReveal -> cancelStalled.
 *   npx hardhat run --network sepolia scripts/keeper.ts
 */
import { ethers, fhevm, deployments } from "hardhat";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function tick(factory: any) {
  const total = Number(await factory.roomCount());
  const addrs: string[] = total ? await factory.rooms(0, Math.min(total, 50)) : [];
  const now = (await ethers.provider.getBlock("latest"))!.timestamp;
  for (const a of addrs) {
    const room = await ethers.getContractAt("SantaRoom", a);
    const phase = Number(await room.phase());
    if (phase === 5 || phase === 6) continue;
    const n = Number(await room.playerCount());
    const c = await room.cfg();
    try {
      if (phase === 0 && (now >= Number(c.joinDeadline) || n >= Number(c.maxPlayers))) {
        await (await room.closeJoining()).wait(); console.log("closeJoining", a);
      } else if (phase === 1) {
        if (now > Number(c.assignDeadline)) { await (await room.cancelStalled()).wait(); console.log("cancelStalled", a); }
        else { await (await room.assignStep(n <= 8 ? 4 : n <= 16 ? 2 : 1)).wait(); console.log("assignStep", a); }
      } else if (phase === 2) {
        for (let g = 0; g < n; g++) {
          if ((await room.hasSent(g)) && Number(await room.deliveredUpTo(g)) < n) { await (await room.deliver(g, 8)).wait(); console.log("deliver", a, g); }
        }
        const sent = Number(await room.sentCount());
        if ((now >= Number(c.giftDeadline) || sent >= n) && Number(await room.deliveredCount()) >= sent) {
          await (await room.closeGifting(8)).wait(); console.log("closeGifting", a);
        }
      } else if (phase === 3 && (now >= Number(c.guessDeadline) || Number(await room.exhausted()) >= n)) {
        await (await room.finalize()).wait(); console.log("finalize", a);
      } else if (phase === 4) {
        if (now > Number(c.revealDeadline)) { await (await room.cancelStalled()).wait(); console.log("cancelStalled", a); }
        else {
          const pd = await fhevm.publicDecrypt(await room.revealHandles());
          await (await room.submitReveal(pd.abiEncodedClearValues, pd.decryptionProof)).wait(); console.log("submitReveal", a);
        }
      }
    } catch (e) { console.error("keeper error for", a, (e as Error).message.slice(0, 160)); }
  }
}

async function main() {
  const factory = await ethers.getContractAt("SantaFactory", (await deployments.get("SantaFactory")).address);
  for (;;) { await tick(factory); await sleep(15000); }
}
main().catch((e) => { console.error(e); process.exit(1); });
