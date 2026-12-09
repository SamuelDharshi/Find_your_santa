# 🔮 Find Your Santa — v2 (Zama FHEVM)

Implementation of `Find Your Santa Build PRD v2.md`. One project folder: contracts + tests at the root, the village UI in `web/`.

## Layout
| Path | What |
|---|---|
| `contracts/SantaFactory.sol` | clones rooms, indexes them, tells the Almanac which rooms are genuine |
| `contracts/SantaRoom.sol` | Gather → Shuffle → Post Night → Lantern Hunt → Reveal, timeouts and refunds |
| `contracts/PermutationLib.sol` | seat 0 pinned + oblivious Fisher–Yates + single-loop lookups |
| `contracts/Snowcoin.sol` | ERC-7984-style confidential token with a faucet |
| `contracts/Almanac.sol` | season points + hats, written only by factory rooms |
| `test/SantaRoom.ts`, `test/Scale.ts` | fhEVM tests: properties, ACL, leaks, timeouts, N=32 compute-limit checks |
| `test/SantaRoomSepolia.ts` | full 4-player match on real Sepolia |
| `scripts/keeper.ts` | permissionless keeper for every phase |
| `web/` | Next.js + wagmi/RainbowKit + `@zama-fhe/sdk` / `react-sdk`, snow-globe village UI |

## Commands (Windows: run from `D:\...` with a capital drive letter)
```bash
npm install
npx hardhat test                  # 13 local tests
npm run deploy:sepolia            # needs PRIVATE_KEY in .env; writes web/src/chain/deployment.json
npm run test:sepolia              # full match on Sepolia
npm run keeper                    # optional keeper
cd web && npm install --legacy-peer-deps && npm run dev
```
`.env`: `PRIVATE_KEY`, `SEPOLIA_RPC_URL` (use an Alchemy/Infura URL), optional `ETHERSCAN_API_KEY`.
Optional for the UI: `NEXT_PUBLIC_WC_PROJECT_ID` (WalletConnect) and `NEXT_PUBLIC_SEPOLIA_RPC`.
