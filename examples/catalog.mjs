import { createCatalog } from "@bitpont/token-identity";

// All networks, token entries and relationships here are illustrative.
const origin = { chainId: 90001, address: "0x" + "1".repeat(40), symbol: "DEMO", decimals: 6 };
const unrelated = { ...origin, address: "0x" + "2".repeat(40), decimals: 18 };
const remote = { ...origin, chainId: 90002, symbol: "DEMO.b" };
const catalog = createCatalog([origin, unrelated, remote], [
  { from: origin, to: remote, kind: "bridged-to", source: "Synthetic bridge map, row 1" }
]);

console.log("Search by symbol", catalog.lookupSymbol("DEMO", 90001));
console.log("Check exact identity", catalog.resolve({ chainId: 90001, address: origin.address }));
console.log("Check a conflicting decimal count", catalog.resolve({ ...origin, decimals: 18 }));
console.log("Inspect direct relationships", catalog.related(origin));
