import { DeployFunction } from "hardhat-deploy/types";
import { HardhatRuntimeEnvironment } from "hardhat/types";
import * as fs from "fs";
import * as path from "path";

const func: DeployFunction = async function (hre: HardhatRuntimeEnvironment) {
  const { deployer } = await hre.getNamedAccounts();
  const { deploy } = hre.deployments;
  const { ethers } = hre;

  const token = await deploy("Snowcoin", { from: deployer, log: true });
  const almanac = await deploy("Almanac", { from: deployer, log: true });
  const factory = await deploy("SantaFactory", { from: deployer, args: [token.address, almanac.address], log: true });
  if (factory.newlyDeployed || almanac.newlyDeployed) {
    const alm = await ethers.getContractAt("Almanac", almanac.address);
    if ((await alm.registry()) === ethers.ZeroAddress) await (await alm.setRegistry(factory.address)).wait();
  }
  console.log("Snowcoin:    ", token.address);
  console.log("Almanac:     ", almanac.address);
  console.log("SantaFactory:", factory.address);

  const chainId = Number(await hre.getChainId());
  const out = path.join(__dirname, "..", "web", "src", "chain", "deployment.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
  prev[chainId] = {
    token: token.address, almanac: almanac.address, factory: factory.address,
    txs: { token: token.transactionHash, almanac: almanac.transactionHash, factory: factory.transactionHash },
  };
  fs.writeFileSync(out, JSON.stringify(prev, null, 2));
};
export default func;
func.id = "deploy_santa_v2";
func.tags = ["Santa"];
