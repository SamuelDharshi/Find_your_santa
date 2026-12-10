# Find Your Santa: full project script

Written for: hackathon judges and viewers of the demo video. Read aloud it takes about 4 minutes.

## 1. The one-liner

Find Your Santa is a Secret Santa game where nobody can see who is gifting whom, not even the person who deployed the contract. It runs on Zama's fhEVM on Sepolia.

## 2. The problem

Secret Santa only works if the pairings stay secret. On a normal blockchain everything is public:

- If the "who gifts whom" list is stored on-chain, anyone can read it in the first block and the game is over.
- If gifts are sent with a visible recipient, every transfer reveals the giver-to-recipient link.
- If guesses and results are public, your wrong guesses leak the chain to everyone else.
- Commit-reveal does not fix it, because someone has to know the full shuffle to produce it. That someone is a trusted party.

## 3. The idea

With fully homomorphic encryption the contract can **create, store and compute on** the shuffle without anyone ever holding it in plaintext. Each player can decrypt only their own slot: the one house they are gifting.

## 4. How a game works (the story to tell on screen)

1. **Create a village.** The host sets the number of players, the timings, and how many lantern attempts each player gets. One transaction builds a new room as a cheap clone of the room contract.
2. **Hang the stockings.** Players connect a wallet and claim a house. Each join is a transaction.
3. **Close the gates, then shuffle under encryption.** The contract runs an oblivious Fisher–Yates shuffle. Anyone can crank it forward, and every step stays encrypted.
4. **Post Night.** Each player unseals their own recipient with a signed permit and the Zama relayer. Nobody else can read it. They wrap a parcel: encrypted Snowcoin plus three hint cards, which may be bluffs.
5. **Deliver.** The parcel is routed through every door, so an observer cannot tell which door it was meant for.
6. **Lantern Hunt.** Each player opens the parcel sent to them, reads the coins and the three hints, then knocks on a house to guess who their Santa is. Knocks are encrypted too, so wrong guesses reveal nothing.
7. **Reveal.** At the end the contract publishes the results through public decryption and the Almanac records points and hats such as Big Heart and Master Bluffer.

## 5. What is on-chain and what is encrypted

| Part | Where it lives |
|---|---|
| Pairing (who gifts whom) | Encrypted on-chain, never in plaintext |
| Parcel coins and hint cards | Encrypted handles |
| Snowcoin balances | Confidential token, encrypted balances |
| Guesses and results | Encrypted until the reveal |
| Final reveal | Public decryption, verified on-chain |
| Points and hats | Almanac registry, written only by genuine rooms |

Sepolia deployments:

- Snowcoin: `0x02c94f94902209558213D28AE23FAa97da6Bf389`
- Almanac: `0x0c5BDFD319b0EFAD005b0Ba31866643cAc0fDb99`
- SantaFactory: `0xe6624234f9338D539226f81a89788AEB1C48DAeD`

## 6. Tech stack

- **Contracts:** Solidity with Zama's `@fhevm/solidity` 0.11, EIP-1167 clones, a confidential token, the Almanac.
- **Frontend:** Next.js 16, Tailwind v4, wagmi and viem, RainbowKit, the Zama relayer SDK, framer-motion.
- **Indexing:** a Ponder indexer for villages and results.
- **Testing:** Playwright runs a real-browser flow against the real Zama relayer and real Sepolia, with no mocks.
- **Hosting:** Vercel, at https://findyoursanta.luffyy.tech.

## 7. The narration script (about 4 minutes)

**[0:00 Landing page, night video behind it]**
"Every December someone asks who has who for Secret Santa. On a blockchain the answer is public in the first block. This is Find Your Santa: a Secret Santa where the pairings stay encrypted, even from the person who deployed the game."

**[0:20 Connect wallet, create a village]**
"I connect my wallet on Sepolia and create a village for four players, with short timers for this demo. That is one real transaction, and it is on Etherscan."

**[0:45 Four players join]**
"Four players claim a house. Each one is a transaction."

**[1:05 Close the gates, shuffle]**
"Now the contract shuffles everyone. This is an oblivious Fisher–Yates running on encrypted values. The contract never sees the order it is producing. Anyone can press crank, and the shuffle moves forward one encrypted step at a time."

**[1:40 Unseal the recipient]**
"I sign a permit and the Zama relayer decrypts only my slot. I learn that I am gifting house 3. Nobody else can read that, and the chain only holds ciphertext."

**[2:05 Wrap and send a parcel]**
"I add coins and pick three hint cards. I can bluff. The coins and cards are encrypted in the browser and sent in one transaction. The cart then visits every door, so nobody can tell which door my parcel was for."

**[2:40 Lantern Hunt]**
"Now the hunt. I open the parcel sent to me, which holds coins and three hints about my Santa. I knock on the house I suspect. My guess is encrypted as well, so a wrong knock leaks nothing."

**[3:20 Reveal and Almanac]**
"When the village ends, the contract publishes the results with public decryption. The Almanac records points and hats such as Big Heart and Master Bluffer."

**[3:45 Close]**
"Find Your Santa: a game that cannot work without encryption. Everything you saw ran on Sepolia with the real Zama relayer. The code and the live site are linked below."

## 8. Honest limits

- This is a hackathon project on a testnet and has not been audited.
- Phase timers are short in the demo so the video fits in a few minutes.
- The public Sepolia RPC can lag behind the chain, so the interface sometimes needs a moment to catch up.

## 9. Links

- Live site: https://findyoursanta.luffyy.tech
- Code: https://github.com/SamuelDharshi/Find_your_santa
