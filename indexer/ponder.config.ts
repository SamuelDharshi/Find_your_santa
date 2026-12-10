import { createConfig, factory } from "ponder";
import { getAbiItem } from "viem";
import deployment from "../web/src/chain/deployment.json";
import { SantaRoomAbi } from "./abis/SantaRoomAbi";
import { SantaFactoryAbi } from "./abis/SantaFactoryAbi";
import { AlmanacAbi } from "./abis/AlmanacAbi";

const d = (deployment as any)["11155111"];

export default createConfig({
  chains: { sepolia: { id: 11155111, rpc: process.env.PONDER_RPC_URL_11155111 ?? "https://ethereum-sepolia-rpc.publicnode.com" } },
  contracts: {
    SantaFactory: { chain: "sepolia", abi: SantaFactoryAbi, address: d.factory, startBlock: 12304539 },
    SantaRoom: {
      chain: "sepolia",
      abi: SantaRoomAbi,
      address: factory({
        address: d.factory,
        event: getAbiItem({ abi: SantaFactoryAbi, name: "RoomCreated" }),
        parameter: "room",
      }),
      startBlock: 12304539,
    },
    Almanac: { chain: "sepolia", abi: AlmanacAbi, address: d.almanac, startBlock: 12304539 },
  },
});
