<p align="center">
  <img src="docs/images/logo.svg" alt="Find Your Santa logo" width="360" />
</p>

<h1 align="center">Find Your Santa</h1>
<p align="center"><b>A confidential Secret Santa on Zama FHEVM.</b><br/>
Hang the stockings. Hide a gift. Only one door can open the parcel.</p>

<p align="center">
  <img src="docs/images/landing.png" alt="Find Your Santa landing page: Santa's sleigh over a snowy village at night" width="900" />
</p>

<p align="center">
  <a href="#the-idea">Idea</a> ·
  <a href="#how-it-works-in-one-picture">How it works</a> ·
  <a href="#sequence-diagram">Sequence</a> ·
  <a href="#how-to-play">How to play</a> ·
  <a href="#run-it-yourself">Run it</a> ·
  <a href="#live-on-sepolia">Live contracts</a> ·
  <a href="FEEDBACK.md">Feedback for Zama</a>
</p>

---

## Contents
1. [The idea](#the-idea)
2. [Why FHE is essential](#why-fhe-is-essential)
3. [How it works in one picture](#how-it-works-in-one-picture)
4. [Sequence diagram](#sequence-diagram)
5. [The five phases](#the-five-phases)
6. [What stays secret, and from whom](#what-stays-secret-and-from-whom)
7. [The Lantern Hunt: modes, lanterns and scoring](#the-lantern-hunt-modes-lanterns-and-scoring)
8. [How to play (step by step)](#how-to-play)
9. [A tour of the app](#a-tour-of-the-app)
10. [Run it yourself](#run-it-yourself)
11. [Architecture and repository layout](#architecture-and-repository-layout)
12. [Live on Sepolia](#live-on-sepolia)
13. [Testing](#testing)
14. [Safety nets: timeouts, refunds and keepers](#safety-nets-timeouts-refunds-and-keepers)
15. [FAQ](#faq)
16. [Known limits](#known-limits)

---

## The idea

Everyone knows Secret Santa: names go in a hat, everyone draws one, and you buy a gift for the person you drew. The trouble is that **somebody always has to hold the list**. The organiser, a spreadsheet or an app knows every pair, so the surprise depends on trusting them.

**Find Your Santa** removes that person. A group joins a village (a smart-contract room). The contract shuffles the names **while they are encrypted**, using Zama's fully homomorphic encryption (FHE). The result is one big loop of houses, where each villager gives to the next house and receives from the previous one. Nobody sees the loop, not the host, not the other players and not the contract's deployer. Each villager can open exactly one envelope: **who they give to**.

Then the game begins. Gifts are sent as encrypted parcels so nobody can follow one from sender to receiver. When the night is over, each villager goes on a **Lantern Hunt**: knock on a few doors and use encrypted hints to work out who their own secret Santa is. Finding your Santa quickly earns points. Staying hidden earns your Santa points too.

| | |
|---|---|
| **Genre** | Social deduction + confidential gifting |
| **Players** | 4 to 32 per village |
| **Chain** | Ethereum Sepolia, Zama FHEVM |
| **Wallets** | MetaMask, Rainbow, Coinbase, WalletConnect or any browser wallet |
| **Practice mode** | A bot village with no wallet and no chain, to learn the rules |

## Why FHE is essential

The "breaks without it" test: what would fail if every value were public?

| If this were public... | What breaks |
|---|---|
| The assignment (who gives to whom) | Everyone reads their Santa at block 1. The game is over before it starts. |
| Gift transfers with a visible receiver | The transaction itself exposes the sender to receiver link. |
| Guesses and their feedback | Other players learn the loop from your misses. |
| A commit-reveal shuffle instead of FHE | Somebody must *know* the permutation to produce it. That person is a trusted party again. |

FHE lets the contract **generate, store and compute on** the permutation without any person or server ever holding it in plaintext.

## How it works in one picture

```
                         THE VILLAGE (one smart contract per game)

                                   house 0
                                  .-------.
                       house 5   /  [0]    \   house 1
                      .-------. /           \ .-------.
                     |  [5]   |               |  [1]   |
                      '-------'                '-------'
                          ^                        |
                          |     one sealed loop    |
                          |   (nobody can read it) v
                      .-------.                .-------.
                     |  [4]   |               |  [2]   |
                      '-------' \           / '-------'
                       house 4   \  [3]    /   house 2
                                  '-------'
                                   house 3

     Each house gives to the NEXT house on the loop and receives from the PREVIOUS one.
     Seat 0 is pinned, the rest are shuffled under encryption, and reading the shuffled
     array as a single cycle guarantees that nobody ever gives a gift to themselves.
```

```
   ENCRYPTED INSIDE THE CONTRACT                 WHAT EACH VILLAGER CAN OPEN
   ---------------------------------             ---------------------------------
   permutation  [ ?? ?? ?? ?? ?? ?? ]    --->    "You give to house 3"   (only you)
   parcels      [ ?? coins, ?? hints ]   --->    "Your Santa sent: 250 coins + 3 hints" (only you, after Post Night)
   guesses      [ ?? attempt answers ]   --->    footprints for YOUR knocks (only you)
   found-at     [ ?? ?? ?? ?? ?? ?? ]    --->    public only AFTER the reveal
```

## Sequence diagram

```mermaid
sequenceDiagram
    autonumber
    actor Host
    actor P as Villager (each player)
    participant F as SantaFactory
    participant R as SantaRoom (FHE)
    participant Z as Zama relayer
    participant A as Almanac

    Host->>F: createRoom(config)
    F-->>Host: new room (EIP-1167 clone)
    P->>R: join() (+ optional stake)
    Note over R: Gather window ends
    P->>R: closeJoining()
    loop until the loop is built
        P->>R: assignStep(n)  (anyone can crank)
        Note over R: oblivious Fisher-Yates on euint8 values
    end
    P->>Z: user-decrypt request (signed permit)
    Z-->>P: "you give to house N" (only this player)
    P->>Z: encrypt parcel (coins + hint cards) in the browser
    P->>R: sendParcel(encrypted handles + proof)
    P->>R: deliver() then closeGifting()
    loop each lantern
        P->>R: guess(encrypted house)
        R-->>P: encrypted footprints (found / lower / higher)
        P->>Z: user-decrypt footprints
    end
    Note over R: guess window ends
    P->>R: finalize()  (marks the loop and found-at counts publicly decryptable)
    Z-->>P: public-decryption proof of the loop and found-at counts
    P->>R: submitReveal(cleartexts, proof)
    R->>R: score players, pay prize pot
    R->>A: record(points, hats)
    P->>R: giveBigHeart() / claimMasterBluffer()
```

The same flow as plain text, for terminals and printed pages:

```
 Host            Villager            SantaRoom (FHE)        Zama relayer       Almanac
  |  createRoom      |                       |                    |                |
  |----------------->|                       |                    |                |
  |                  |  join()               |                    |                |
  |                  |---------------------->|                    |                |
  |                  |  closeJoining()       |                    |                |
  |                  |---------------------->|                    |                |
  |                  |  assignStep() x k     |  shuffle encrypted |                |
  |                  |---------------------->|  house numbers     |                |
  |                  |  decrypt my recipient |                    |                |
  |                  |------------------------------------------->| permit checked |
  |                  |<-------------------------------------------| "house N"      |
  |                  |  sendParcel(enc)      |                    |                |
  |                  |---------------------->|                    |                |
  |                  |  closeGifting()       |                    |                |
  |                  |---------------------->|                    |                |
  |                  |  guess(enc house)     |                    |                |
  |                  |---------------------->| encrypted footprints                |
  |                  |  finalize()           |                    |                |
  |                  |---------------------->|  public decrypt    |                |
  |                  |  submitReveal(proof)  |<-------------------|                |
  |                  |---------------------->|  scores, prizes    |  record()      |
  |                  |                       |-------------------------------------->|
```

## The five phases

```
  +--------+     +---------+     +------------+     +--------------+     +--------+
  | GATHER |---->| SHUFFLE |---->| POST NIGHT |---->| LANTERN HUNT |---->| REVEAL |
  +--------+     +---------+     +------------+     +--------------+     +--------+
   claim a        the hat         send an            knock on doors,       scores,
   house          machine         encrypted          read footprints       prizes,
                  mixes tags      parcel                                   titles
      |               |               |                   |                   |
      +---------------+---------------+-------------------+-------------------+
                          every phase has a deadline. Miss it and the
                          village is CANCELLED and stakes are refunded.
```

| # | Phase | What happens | Who can act |
|---|---|---|---|
| 1 | **Gather** | Villagers claim a numbered house (optional ETH stake). The gate closes when the window ends or the village is full. | Anyone with a wallet |
| 2 | **Shuffle** | The contract builds the encrypted loop. Work is split into small steps so it fits in a block. | **Anyone** can turn the crank |
| 3 | **Post Night** | Each villager seals an encrypted parcel (Snowcoin plus three hint cards). Parcels are delivered to every house alike. | Players |
| 4 | **Lantern Hunt** | Each villager gets a few lanterns. Each knock returns encrypted footprints that only the knocker can read. | Players |
| 5 | **Reveal** | The loop and the found-at counts become publicly decryptable. Scores, prizes, season points and titles are settled. | Anyone |

## What stays secret, and from whom

| Secret | Host | Other players | Deployer | You |
|---|:-:|:-:|:-:|:-:|
| The full loop | no | no | no | no |
| Who you give to | no | no | no | **yes** |
| Who gives to you | no | no | no | only by hunting, or at the reveal |
| Parcel contents | no | no | no | **yes**, after Post Night closes |
| Your hunt guesses and feedback | no | no | no | **yes** |
| The loop and scores | no | no | no | **everyone**, after the reveal |

No role has a "see everything" key. Access is granted per encrypted value through the FHEVM access-control list (ACL), and the contract tests check the ACL for leaks.

## The Lantern Hunt: modes, lanterns and scoring

Every villager tries to find their own Santa by knocking on doors. The host picks how the footprints behave:

| Mode | A knock tells you | Best for |
|---|---|---|
| **Footprints** | Found, or Santa lives at a **lower** house number, or **higher** | Fast games, binary search works |
| **Knock-Knock** | Found, or not them | Casual play, more lanterns |
| **Red Thread** | Found, or how many steps along the loop you are from Santa | Puzzle lovers |

```
   Footprints in action (you are house 4, you knock on house 2)

        house 0   house 1   house 2   house 3   house 4   house 5
          .         .       KNOCK        .       (you)       .
                              |
                              +--> footprints point UP: "your Santa lives at a HIGHER house number"
```

**Lanterns (attempts).** Footprints gives `floor(log2(N-2))`, Knock-Knock gives `ceil((N-2)/3)`, and the host can override with a custom value. The number never exceeds `N-2`.

**Scoring** is computed in plaintext after the reveal:

| Event | Points |
|---|---|
| You find your Santa using lantern *k* of *A* | `100 x (A - k + 1)`. The earlier, the better. |
| Nobody finds *your* parcel's sender, you stayed hidden (you must have sent a parcel) | **150** |
| You never sent a parcel | Everything is forfeited |

With a stake, the pot is paid out according to these points. If nobody scores, stakes are refunded to the villagers who sent parcels.

**Golden Clue (optional).** The host can turn it on so the contract certifies whether your Santa's house number is odd or even.

**Titles** (the Almanac records them as hats):

| Title | How to earn it |
|---|---|
| **Big Heart** | After the reveal, thank the Santa who gave to you. |
| **Master Bluffer** | After the reveal, claim it if nobody found you as a Santa. |

## How to play

### Quick start: no wallet needed
1. Open the app and press **Try practice**.
2. A village of bots appears. Follow the rabbit helper through the five steps: shuffle, parcel, hunt, reveal.
3. Knock on a house, read the footprints, and try to find your Santa before your lanterns run out.

### Play a real village
1. **Install a wallet** such as MetaMask and switch it to **Sepolia**. Get free Sepolia ETH from any faucet.
2. Open the app and press **Connect**. A red button sits at the top right of the navbar.
3. **Join or create a village.**
   * *Join:* open **Play**, pick a village in the Gather phase and press **Claim a house**.
   * *Create:* open `/create`, fill in the "Town-hall notice" (players, windows, stake, hunt mode, lanterns) and press **Pin the notice & build the village**. Share the link or the QR code from the **Share** button.
4. **Gather.** Wait for enough villagers. When the window ends, anyone can press **Close the gates**.
5. **Shuffle.** Press **Auto-crank until done**. Each step is a transaction, and anyone can do it. The progress bar fills as the encrypted loop is built.
6. **Post Night.**
   * Hold the wax seal (or focus it and press Enter) to **unseal your recipient**. Your wallet asks for a signature. This only authorises *you* to read *your* value.
   * Press **Faucet +1000 SNOW** for test coins.
   * Choose an amount and three hint cards, then press **Tie the ribbon & send**. The parcel is encrypted in your browser before it leaves.
   * Press **Push the cart** to deliver parcels, then **Open parcels & start the hunt** when the window ends.
7. **Lantern Hunt.** Unseal the parcel from your Santa, pick a house, press **Knock on house N**, then **Unseal the footprints**. Use the hints and the clues to narrow it down.
8. **Reveal.** When the hunt ends, press the reveal buttons. The scoreboard shows points and prizes. Then claim **Big Heart** or **Master Bluffer** if you qualify.
9. **Almanac.** Open the Almanac page to see your season points and the hats you have earned.

### For hosts
* You cannot see anything secret. You only set the rules (players, windows, stake, mode, lanterns, golden clue).
* You do not control the game. Any phase can be advanced by anyone once its deadline passes, so a missing host never stalls a village.

## A tour of the app

```
   /                 Landing: video hero, the pitch, how the night works, live contracts
   /pitch            Animated pitch deck (arrow keys, Space or click to move)
   /villages         Every village on Sepolia: phase, villagers, stake. Create a village.
   /create           Town-hall notice: all the rules, with a live village preview
   /room/[addr]      The game itself: one screen per phase, with the village ring
   /practice         Bots only. No wallet, no chain. Learns the rules in five steps.
   /almanac          Season leaderboard, hats you earned, shelf of finished villages
```

<table>
<tr>
<td width="50%"><img src="docs/images/villages.png" alt="The villages page listing games and their phases" /><br/><sub><b>Villages</b>: every game and its phase.</sub></td>
<td width="50%"><img src="docs/images/practice.png" alt="The practice village with bots" /><br/><sub><b>Practice</b>: learn the rules against bots.</sub></td>
</tr>
<tr>
<td colspan="2"><img src="docs/images/pitch.png" alt="The pitch page showing the five steps" /><br/><sub><b>Pitch</b>: the animated deck inside the app.</sub></td>
</tr>
</table>

## Run it yourself

**Requirements:** Node 20+, a Sepolia wallet with a little test ETH to deploy (only if you deploy your own copy). On Windows, run Hardhat from a path with a capital drive letter, for example `D:\...`.

```bash
# 1. Install
npm install
cd web && npm install --legacy-peer-deps && cd ..

# 2. Compile. The postcompile step regenerates the ABIs for the web app and the indexer
npx hardhat compile

# 3. Run the contract tests (local fhEVM mock, free)
npx hardhat test

# 4. Start the web app
cd web && npm run dev        # http://localhost:3000
```

The app already points at the contracts deployed on Sepolia (see below), so you can play without deploying anything.

**Optional**
```bash
npm run deploy:sepolia   # deploy your own copy. Needs PRIVATE_KEY in .env. Writes web/src/chain/deployment.json
npm run test:sepolia     # a full 4-player match on real Sepolia (costs test ETH, takes a while)
npm run keeper           # a permissionless keeper that advances phases for anyone
cd indexer && npm install && npm run dev   # Ponder indexer (rooms, joins, scores) at http://localhost:42069
```

**Environment (`.env`, never committed)**

| Variable | Purpose |
|---|---|
| `PRIVATE_KEY` | Funded Sepolia key for deploys and Sepolia tests. Use a throwaway wallet. |
| `SEPOLIA_RPC_URL` | Sepolia RPC. The default `https://ethereum-sepolia-rpc.publicnode.com` works. |
| `ETHERSCAN_API_KEY` | Optional, for contract verification. |
| `NEXT_PUBLIC_WC_PROJECT_ID` | Optional, WalletConnect. |
| `NEXT_PUBLIC_INDEXER_URL` | Optional, points the Almanac at the Ponder indexer. |

## Architecture and repository layout

```
  Browser (Next.js, wagmi, RainbowKit)
      |  encrypt inputs / sign permits           reads rooms, events
      v                                              ^
  Zama relayer SDK  <---- encrypted handles ---->  Ethereum Sepolia (FHEVM)
  (@zama-fhe/sdk)                                    |
                                                     +--> SantaFactory  (clones one SantaRoom per village)
                                                     +--> SantaRoom     (the game: five phases, FHE logic)
                                                     +--> Snowcoin      (confidential ERC-7984-style token)
                                                     +--> Almanac       (season points and hats)
                                                     ^
                                           Ponder indexer (optional) --> REST /rooms /leaderboard
```

| Path | What |
|---|---|
| `contracts/SantaFactory.sol` | Clones rooms (EIP-1167), indexes them, tells the Almanac which rooms are genuine |
| `contracts/SantaRoom.sol` | Gather, Shuffle, Post Night, Lantern Hunt, Reveal. Timeouts and refunds. |
| `contracts/PermutationLib.sol` | Seat 0 pinned, oblivious Fisher-Yates, single-loop lookups |
| `contracts/Snowcoin.sol` | Confidential token with a faucet |
| `contracts/Almanac.sol` | Season points and hats, writable only by genuine rooms |
| `test/SantaRoom.ts`, `test/Scale.ts` | fhEVM tests: properties, ACL, leaks, timeouts, N=32 compute checks |
| `test/SantaRoomSepolia.ts` | A full 4-player match on real Sepolia |
| `scripts/keeper.ts` | Permissionless keeper for every phase |
| `web/` | The app: landing, pitch, villages, game screens, practice, almanac |
| `indexer/` | Ponder indexer for rooms, joins and scores |
| `docs/images/` | Screenshots and the logo used in this README |

**Tech stack:** Solidity 0.8.x with `@fhevm/solidity`, Hardhat and the fhEVM mock, Next.js 16, Tailwind v4, wagmi and viem, RainbowKit, `@zama-fhe/sdk` and `react-sdk`, framer-motion, RetroUI components, Ponder.

## Live on Sepolia

| Contract | Address |
|---|---|
| SantaFactory | [`0xe6624234f9338D539226f81a89788AEB1C48DAeD`](https://sepolia.etherscan.io/address/0xe6624234f9338D539226f81a89788AEB1C48DAeD) |
| Almanac | [`0x0c5BDFD319b0EFAD005b0Ba31866643cAc0fDb99`](https://sepolia.etherscan.io/address/0x0c5BDFD319b0EFAD005b0Ba31866643cAc0fDb99) |
| Snowcoin | [`0x02c94f94902209558213D28AE23FAa97da6Bf389`](https://sepolia.etherscan.io/address/0x02c94f94902209558213D28AE23FAa97da6Bf389) |

Deployment transactions are recorded in `web/src/chain/deployment.json`. Every transaction the app sends links to the Sepolia explorer.

## Testing

| What | How | Result |
|---|---|---|
| Contract properties, ACL and leak checks, timeouts | `npx hardhat test` | 11 SantaRoom tests pass locally |
| Compute limits and gas per shuffle step (N = 8, 16, 32) | `npx hardhat test test/Scale.ts` | See the gas table in [FEEDBACK.md](FEEDBACK.md) |
| Browser smoke tests, desktop and mobile | `cd web && npx playwright test` | 14 tests pass |
| Real-chain browser flow with an injected wallet | `node web/e2e/chain-flow.mjs` | Connect, create, join, close, shuffle verified on Sepolia |
| Full match on Sepolia | `npm run test:sepolia` | Spends test ETH. Run one at a time. |

## Safety nets: timeouts, refunds and keepers

* **No host lock-in.** After a deadline, anyone can advance the village.
* **Missed windows cancel the village.** If the shuffle or the reveal is not finished in time, the village is cancelled and stakes are refundable.
* **Skippers forfeit.** A villager who never sends a parcel forfeits their points and stake share, so one absent player cannot hold the others hostage.
* **A broken Almanac never blocks a reveal.** Season points are recorded on a best-effort basis.
* **Keeper script.** `npm run keeper` is a permissionless bot. Anyone can run it to push every phase forward.

## FAQ

**Can the host cheat?** No. The host only sets rules. The shuffle runs inside the contract on encrypted values.

**Can a player read the loop from the blockchain?** No. The loop is stored as encrypted handles. Only the ACL-approved account can request a decryption for a given value.

**Can someone gift to themselves?** No. Reading the shuffled array as a single cycle makes a self-gift impossible.

**What are the coins?** Snowcoin is a confidential test token with a faucet. Amounts in parcels are encrypted.

**Do I need real money?** No. Everything runs on the Sepolia test network.

**Why is the shuffle several transactions?** FHE work is heavy, so the contract splits the shuffle into small steps that fit in one block. Anyone can turn the crank.

## Known limits

* Sepolia public RPC reads can lag a block behind, so the UI may take a moment to update.
* The Zama relayer can answer a permit with a transient error. The app and tests retry automatically.
* The shuffle cost grows with the number of players. See [FEEDBACK.md](FEEDBACK.md) for numbers and a proposed fix.
* This is a hackathon project on a testnet. It has not been audited.

## License

BSD-3-Clause-Clear. See [LICENSE](LICENSE).
