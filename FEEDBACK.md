# FEEDBACK: the missing primitive behind every "encrypted game loop"

**Project:** Find Your Santa, a confidential Secret Santa on Zama FHEVM (Sepolia)
**Audience:** Zama Developer Program judges and the fhEVM / relayer teams
**One-line summary:** Zama gives developers encrypted *values* but no encrypted *indexing*. Anything that needs "read or swap slot *k* where *k* is secret" (shuffles, auctions, matchmaking, card games) must be rebuilt by hand from `eq` + `select` scans. That makes cost grow with the square of the player count, hides the cost until a transaction fails, and pushes every app into multi-transaction "cranks" that need their own keepers, timeouts and refunds.

> **How to read this document.** Section 3 is measured on this repository. Section 5 is a proposal. We write what we observed and what we propose separately, and we say where we did not verify an internal detail of the Zama stack.

---

## Table of contents
1. [Context: what we built and why it stresses the stack](#1-context)
2. [The problem in one picture](#2-the-problem-in-one-picture)
3. [Evidence from this repository](#3-evidence)
4. [The real pain point (root cause)](#4-the-real-pain-point)
5. [What could have been done: a near-perfect solution](#5-near-perfect-solution)
6. [What we built here (the fix we provide today)](#6-what-we-built-here)
7. [Plan: from our workaround to an upstream fix](#7-plan)
8. [Impact and who benefits](#8-impact)
9. [Risks and trade-offs](#9-risks-and-trade-offs)
10. [Other feedback (smaller, still real)](#10-other-feedback)
11. [How a judge can verify every claim](#11-verify)
12. [Conclusion](#12-conclusion)

---

## 1. Context

Find Your Santa is a Secret Santa where the contract shuffles the players **while they are encrypted**, so nobody knows who gives to whom. The core algorithm is an **oblivious Fisher-Yates shuffle** over `euint8` house numbers (`contracts/PermutationLib.sol`), read as a single cycle so nobody gifts themselves.

This is a typical "confidential game" workload. The same shape appears in:

* a sealed-bid or Dutch **auction** (find the highest bid at a secret index),
* **card games** (shuffle and deal a hidden deck),
* **matchmaking and lotteries** (pick a secret winner index),
* **voting with secret ballots** (tally into a secret slot).

All of them need the same thing: *use an encrypted number as an array index*.

## 2. The problem in one picture

In a normal contract, swapping two array slots is two storage writes.

```solidity
// plaintext: O(1)
(arr[i], arr[r]) = (arr[r], arr[i]);
```

Under FHE the index `r` is a ciphertext, so the contract cannot jump to `arr[r]`. It does not know which slot to touch, and touching only that slot would leak `r`. The only safe way with today's API is to **touch every slot and select**:

```solidity
// what we have to write today (PermutationLib.swapStep, simplified)
for (uint8 j = 1; j < i; j++) {
    ebool isJ = FHE.eq(r, j);                       // 1 encrypted compare
    picked    = FHE.select(isJ, perm[j], picked);   // 1 encrypted select
    perm[j]   = FHE.select(isJ, tmp, perm[j]);      // 1 encrypted select + 1 storage write + 1 ACL call
    FHE.allowThis(perm[j]);
}
```

```
   plaintext swap                          oblivious swap (today)

   arr[ 0 ][ 1 ][ 2 ][ 3 ][ 4 ]            arr[ 0 ][ 1 ][ 2 ][ 3 ][ 4 ]
              ^         ^                         ^    ^    ^    ^    ^
              |         |                         |    |    |    |    |
         read/write 2 slots                  eq + select on EVERY slot
         cost: 2                              cost: ~3 x (number of slots)
```

One swap costs `O(i)`. A shuffle of `n` players does `n` swaps, so the whole shuffle is **`O(n^2)`** encrypted operations. A second round of the same kind of scan is needed again to read the loop back (`lookup`).

## 3. Evidence

### 3.1 Cost grows with the player count and with the batch size (measured)

Command: `npx hardhat test test/Scale.ts --grep "gas profile"` (local fhEVM mock, which enforces the compute limits). The figure is the **maximum gas of one `assignStep` transaction**.

| Players (N) | `assignStep(1)` | `assignStep(2)` | `assignStep(4)` |
|---:|---:|---:|---:|
| 8 | 799,525 | 1,483,096 | 2,830,350 |
| 16 | 1,129,634 | 2,111,322 | 4,054,835 |

Two things stand out:

* Going from 8 to 16 players raises the per-step cost by about 41% at batch 1, and each extra step in the batch adds roughly the same again.
* There is no formula the developer can use up front. We found the safe batch size by running the profile and picking a number.

### 3.2 The same on the real Sepolia network

A real room, shuffled from the browser UI on Sepolia (4 players, 6 steps in total):

| Transaction | Gas used | Notes |
|---|---:|---|
| [`0x5a5f12a6...ecfb0`](https://sepolia.etherscan.io/tx/0x5a5f12a6f4f0ac4f1f71f932098693d6e8fb554afde1b00ae7cd81abb50ecfb0) | 1,346,360 | first crank, event `AssignmentProgress(cursor 0, total 6)` |
| [`0xdb99806a...fff3f5`](https://sepolia.etherscan.io/tx/0xdb99806a5525b6e0166247194353caab5822499ff4a997682ab562c8b4fff3f5) | 4,702,193 | second crank, `assignStep(4)`, event `AssignmentProgress(cursor 4, total 6)` |

Room: [`0xC56c1E062151ec01fb098026B7B43284B1A3e155`](https://sepolia.etherscan.io/address/0xC56c1E062151ec01fb098026B7B43284B1A3e155). Even for **four players**, the shuffle does not fit in one transaction we are comfortable sending, and one of the steps costs 4.7 million gas.

### 3.3 The operation count is `O(n^2)` (derived from the loop bounds, not measured)

`swapStep` for position `i` runs the inner loop `i - 1` times. Summed over the shuffle, that is on the order of `n^2 / 2` encrypted equality checks and `n^2` encrypted selects, before the second pass that reads the loop back. For `n = 32` (our maximum) that is a few hundred encrypted operations per shuffle, spread over `(n - 2) + n = 62` work units (`SantaRoom._totalUnits`).

### 3.4 The workarounds the cost forced on us

| Workaround we had to build | Where | Why it exists |
|---|---|---|
| Resumable crank: `assignStep(maxUnits)`, `assignCursor`, `totalAssignUnits`, `AssignmentProgress` / `AssignmentDone` | `contracts/SantaRoom.sol` | The shuffle cannot finish in one transaction |
| Permissionless keeper | `scripts/keeper.ts` | Somebody must keep cranking and advancing phases |
| Per-phase deadlines, `cancelStalled()` and `refund()` | `contracts/SantaRoom.sol` | If nobody cranks or relays a decryption, stakes would be stuck |
| UI auto-crank with a single-loop guard and retry | `web/src/phases/Shuffle.tsx` | Several tabs or a double render must not race each other |
| Gas profile test | `test/Scale.ts` | We had to measure the safe batch size ourselves |

Each of these is correct and tested. But **none of it is game logic**. It is plumbing that every encrypted app with a secret index has to rebuild.

## 4. The real pain point

Stated plainly:

> **FHEVM has no first-class oblivious indexing primitive, and no way to see the compute budget of a function before it fails. So the cost of the most common confidential-app pattern is `O(n)` per access, invisible at design time, and enforced only by reverting at run time.**

It is worth separating the symptom from the cause:

| | Symptom (what developers see) | Cause (what is missing) |
|---|---|---|
| 1 | Transactions revert or cost millions of gas as `n` grows | No `readAt` / `writeAt` / `swapAt` over `euint` arrays |
| 2 | Safe batch size found by trial and error | No compute-budget preview in the toolchain |
| 3 | Every app ships a keeper and cancel/refund paths | Multi-transaction work is the default, but there is no standard pattern for it |
| 4 | Each team re-implements, and may subtly mis-implement, an oblivious shuffle | No audited reference shuffle in the library |

The fourth row matters most for **security**. A hand-written oblivious shuffle is easy to get subtly wrong: a missing `allowThis` breaks the next transaction, a biased `rem` makes the permutation non-uniform, and an early `break` on an encrypted condition is impossible. Our tests check the permutation is a bijection and a single cycle, but every team has to write those tests too.

## 5. Near-perfect solution

This is a proposal. We have used the public library API as a consumer and did not read the coprocessor internals, so the exact cost saving of item A depends on how the backend executes comparisons.

### A. Oblivious array primitives in `@fhevm/solidity`

```solidity
// proposed API (names are illustrative)
euint8 x = FHE.readAt(euint8[] storage arr, euint8 encIndex);        // returns arr[encIndex]
FHE.writeAt(euint8[] storage arr, euint8 encIndex, euint8 value);    // arr[encIndex] = value
FHE.swapAt(euint8[] storage arr, euint8 encI, euint8 encJ);          // swap two secret slots
euint8[] memory p = FHE.shuffle(euint8[] storage arr, uint8 n);      // audited oblivious shuffle
```

Behind the API, the library or the coprocessor can use a one-hot compare and a vectorised select. The developer-facing cost is then one operation per call, and the library, not every app, carries the correctness burden. An audited `FHE.shuffle` with a uniformity proof removes the riskiest hand-written code.

### B. A compute budget the developer can see

* **A Hardhat command** that prints the compute cost per function and suggests a safe batch size. Our `test/Scale.ts` is a prototype of exactly this table.
* **A view such as `FHE.budgetLeft()`** so a function can say "crank until the remaining budget drops below X" and self-batch inside one transaction instead of hard-coding `maxUnits`.

### C. A standard for "work that spans transactions"

* A small `ICrankable` pattern (`cursor`, `total`, `step(maxUnits)`, `Progress` and `Done` events) so keepers and UIs can drive any app without custom code.
* For public decryption, an optional **decrypt-and-callback with a bounty**: the requester escrows a fee, and whoever submits the valid proof gets it. This turns "somebody must remember to relay" into an incentive, so apps stop needing a custom keeper.

### D. Relayer behaviour

Return a machine-readable "retry after" for the transient 400 (see section 10) so SDKs can back off correctly instead of every app guessing.

```
   TODAY                                          PROPOSED

   app --> hand-written eq/select scans           app --> FHE.shuffle / FHE.swapAt
       --> hand-tuned maxUnits                          --> fhevm profile (budget table)
       --> custom keeper + cancel/refund                --> ICrankable + decrypt bounty
       --> custom retry for relayer                     --> relayer "retry after"
        (every team, every time)                         (once, upstream, audited)
```

## 6. What we built here

Because we could not wait for an upstream fix, we shipped the best version of the workaround and made it reusable.

| Deliverable | File | What it gives a developer |
|---|---|---|
| Oblivious permutation library | `contracts/PermutationLib.sol` | `init`, `swapStep`, `lookup`: seat 0 pinned, Fisher-Yates over `euint8`, read as one cycle, with ACL calls handled |
| Resumable crank | `SantaRoom.assignStep`, `totalAssignUnits`, `assignCursor`, events | A copy-paste pattern for work that spans transactions |
| Property tests | `test/SantaRoom.ts` | Checks: every seat gets exactly one recipient, the loop is one cycle of length N, nobody gifts themselves, no ACL leaks |
| Gas and scale profiler | `test/Scale.ts` | The table in section 3.1, reproducible with one command |
| Permissionless keeper | `scripts/keeper.ts` | Anyone can run it to advance every phase |
| Liveness pattern | `cancelStalled()`, `refund()`, per-phase deadlines | Funds are never stuck if nobody cranks or relays |
| Safe UI crank | `web/src/phases/Shuffle.tsx` | One cranking loop per mount (even under React strict mode), retries transient errors, shows progress |
| Relayer retry helper | `test/SantaRoomSepolia.ts` (`userDecrypt`) | Retries the transient 400 so Sepolia tests are deterministic |

A concrete example of why the crank must be safe: during development, React strict mode started two cranking loops in the browser at once. Because `assignStep` is guarded by the cursor, the second transaction **reverted instead of corrupting the shuffle** (we saw "Transaction reverted" and the cursor stayed consistent). The pattern held, but the UI needed a fix. A shared `ICrankable` standard would have documented this requirement up front.

## 7. Plan

| Phase | Work | Outcome | Effort |
|---|---|---|---|
| 0 (done) | Ship the library, crank pattern, profiler and keeper in this repo | Working Secret Santa on Sepolia, reproducible numbers | Done |
| 1 | Extract `PermutationLib` and the crank into a standalone package with docs and an example for an auction and a card shuffle | Other teams stop re-implementing the shuffle | About 1 week |
| 2 | Turn `test/Scale.ts` into a Hardhat task, `npx hardhat fhevm:profile`, that prints per-function cost and a recommended batch size | Developers see the budget before deploying | About 1 week |
| 3 | Propose `readAt` / `writeAt` / `swapAt` to the fhEVM library with our benchmarks as the case for them | One-operation oblivious indexing | Needs the Zama team |
| 4 | Propose the decrypt-with-bounty callback and the relayer retry-after field | No custom keepers, no custom retry code | Needs the Zama team |

## 8. Impact

| Who | Today | With the fix |
|---|---|---|
| **App developers** | Hand-write and hand-tune an `O(n^2)` shuffle, build a keeper, guess batch sizes | Call `FHE.shuffle`, read a budget table, plug into a standard crank |
| **Players** | More transactions and a longer wait for the shuffle | Fewer, cheaper transactions |
| **Zama** | Each team's pain shows up as support questions and abandoned prototypes | A stronger story for "confidential gaming": games are the flagship use case and they all need a secret index |
| **Security reviewers** | Every project's custom shuffle needs its own audit | One audited primitive |

## 9. Risks and trade-offs

* **Backend cost.** A vectorised `readAt` may still cost `O(n)` at the coprocessor. Even so, moving the loop below the Solidity layer cuts per-call overhead, storage writes and ACL calls, and it makes the cost predictable.
* **Leaking through gas.** Any oblivious primitive must keep its cost independent of the secret index. Our library scans every slot for this reason, and an upstream one must keep that property.
* **API surface.** More primitives mean more to maintain. We suggest starting with `readAt` and `swapAt`, then adding `shuffle` once those are stable.
* **Our own limits.** We did not read the coprocessor code, and our numbers come from the mock and from one real Sepolia room. They show the shape of the problem, not a final benchmark.

## 10. Other feedback

Smaller issues we hit while building. Each one is real, each has a cheap fix.

| # | Observation | Evidence | Suggestion |
|---|---|---|---|
| 1 | The relayer sometimes answers a user-decrypt permit with a **transient HTTP 400** (`requestValidity`) that succeeds if repeated a few seconds later | Retry helper and comment at `test/SantaRoomSepolia.ts:15` | Return a clear retryable status or a retry-after hint, and document it |
| 2 | Public Sepolia RPC reads can lag a block behind a confirmed write, so the UI briefly shows stale state | We added logic that stops on the transaction receipt's own events rather than a follow-up read (`web/src/phases/Shuffle.tsx`) | A note in the docs, and SDK helpers that wait for the same block |
| 3 | Struct getters on public state return a tuple array, so TypeScript clients get `NaN` fields unless they map it | Fixed with `parseCfg` in `web/src/chain/index.ts` | Generated typed getters in the SDK |
| 4 | Forgetting `FHE.allowThis` on a stored handle fails only in a *later* transaction | Handled in every write in `PermutationLib` | A lint or compile-time warning for stored handles with no ACL grant |
| 5 | Free RPC plans on some providers reject Sepolia | We switched to a public node | A short "RPC that works" list in the docs |

## 11. Verify

Every number and claim above can be checked.

```bash
# 3.1 the gas table (local fhEVM mock, free, about 5 seconds)
npx hardhat test test/Scale.ts --grep "gas profile"

# the permutation is a bijection and a single cycle, with no ACL leaks
npx hardhat test test/SantaRoom.ts

# 3.2 the real Sepolia receipts (open the links in section 3.2)
#   gas used 1,346,360 and 4,702,193 for the two cranks of room 0xC56c...e155

# the retry helper for the transient relayer 400
sed -n 15,20p test/SantaRoomSepolia.ts
```

Code pointers: `contracts/PermutationLib.sol` (`swapStep`, `lookup`), `contracts/SantaRoom.sol` (`assignStep`, `_totalUnits`, `cancelStalled`, `refund`), `scripts/keeper.ts`, `web/src/phases/Shuffle.tsx`.

## 12. Conclusion

Zama's encrypted values are powerful, and a confidential game is the best demonstration of why. But the moment a game needs a **secret index**, the developer leaves the nice API and hand-builds an `O(n^2)` scan, hand-tunes its batch size, and ships a keeper and refund path to survive the multi-transaction result.

**The fix is small in concept:** oblivious `readAt` / `writeAt` / `swapAt` and an audited `shuffle`, a compute-budget preview, and a standard crank and decrypt-with-bounty pattern. We built the workaround, measured it, and wrote it up so it can become the upstream version.

| | Before | After |
|---|---|---|
| Shuffle code | Tens of hand-written lines, easy to get wrong | `FHE.shuffle(arr, n)` |
| Safe batch size | Trial and error | Printed by `fhevm:profile` |
| Keepers and refunds | Rebuilt by each app | A standard pattern plus a bounty |
| Cost | Grows with `n^2`, invisible until it reverts | Predictable and previewed |
