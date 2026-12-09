const fs = require("fs"), path = require("path");
const out = {};
for (const n of ["SantaRoom", "SantaFactory", "Snowcoin", "Almanac"]) {
  out[n] = require(`../artifacts/contracts/${n}.sol/${n}.json`).abi;
}
fs.mkdirSync(path.join(__dirname,"..","web","src","chain"), { recursive: true });
fs.writeFileSync(path.join(__dirname,"..","web","src","chain","abis.json"), JSON.stringify(out));
console.log("abis synced");
// the Ponder indexer wants `as const` ABIs so event names are typed
for (const n of ["SantaRoom", "SantaFactory", "Almanac"]) {
  fs.mkdirSync(path.join(__dirname, "..", "indexer", "abis"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "indexer", "abis", `${n}Abi.ts`), `export const ${n}Abi = ${JSON.stringify(out[n], null, 1)} as const;\n`);
}
