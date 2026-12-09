import { run, deployments } from "hardhat";
async function main() {
  const token = await deployments.get("Snowcoin");
  const almanac = await deployments.get("Almanac");
  const factory = await deployments.get("SantaFactory");
  await run("verify:verify", { address: token.address, constructorArguments: [] });
  await run("verify:verify", { address: almanac.address, constructorArguments: [] });
  await run("verify:verify", { address: factory.address, constructorArguments: [token.address, almanac.address] });
}
main().catch((e) => { console.error(e); process.exit(1); });
