# Bitpont token identity

A local EVM token catalog for Node.js 24. Look up a contract on a specific chain, see every candidate when a ticker collides, and record direct cross-chain relationships with their sources. Includes [TypeScript declarations](index.d.mts). No dependencies or network requests.

## Use with Bitpont

[Check supported swap networks ↗](https://www.bitpont.com/swap/networks/?utm_source=github&utm_medium=readme&utm_campaign=token-identity) · [Partner integrations](https://www.bitpont.com/business/?utm_source=github&utm_medium=readme&utm_campaign=token-identity&utm_content=partner)

[Try a real token lookup on Bitpont](https://www.bitpont.com/help/ai-agents/#agent-try). Choose **Find USDC and ETH swap pairs on Base** and click **Run example**. Compare `from.chainId`, `from.address` and `from.decimals` on a matching entry in `data.items` with your own catalog. A symbol match alone cannot establish identity.

The [same lookup over REST](https://github.com/bitpont/bitpont/blob/main/docs/DEVELOPERS.md#look-up-a-swap-pair-on-base) also returns the market path. Use the network and token addresses to select the right result before opening [USDC to ETH on Base](https://www.bitpont.com/swap/base/usdc/eth/).

The local analysis is free. [Route and network fees](https://www.bitpont.com/fees/) can apply when you transact. The links include this project’s campaign name and carry no receipt or wallet data.

## Try a collision

From this repository, run the synthetic example and the offline tests.

```sh
node examples/catalog.mjs
node --test
```

Two contracts on the same chain both display `DEMO`. One has 6 decimals, the other 18. Selecting the first search result could give the wrong scale. Keep both candidates visible and resolve a contract only after establishing its address and chain independently.

```js
import { createCatalog, tokenKey } from "@bitpont/token-identity";

const a = { chainId: 90001, address: "0x" + "1".repeat(40), symbol: "DEMO", decimals: 6 };
const b = { ...a, address: "0x" + "2".repeat(40), decimals: 18 };
const catalog = createCatalog([a, b]);

console.log(catalog.lookupSymbol("demo", 90001).status); // ambiguous
const result = catalog.resolve({ chainId: "90001", address: a.address });
if (result.status === "resolved") {
  console.log(tokenKey(result.token), result.token.decimals); // evm:90001:0x111…111 6
}
```

## Resolution rules

| Method | Result |
| --- | --- |
| `tokenKey(ref)` | A local key of the form `evm:<decimal-chain-id>:<lowercase-address>`. Metadata never enters the key. |
| `catalog.resolve(ref)` | Only `resolved` returns a token. A missing contract yields `unknown`. Contradictory records or a mismatch with optional `symbol` or `decimals` in the reference yield `conflict`. |
| `catalog.lookupSymbol(symbol, chainId?)` | ASCII case-insensitive search. Returns `unknown`, `candidate`, `ambiguous` for several identities, or `conflict` for one disputed identity. A lone candidate still requires an address check. |
| `catalog.related(ref)` | Direct outgoing claims for a resolved identity. An empty list means no outgoing claim was returned. |

Exact duplicates collapse. For a disputed key the catalog keeps every distinct symbol and decimal count together, even when only one spelling matched the search. No insertion order or matching hint can break the tie.

## Cross-chain claims

The [example](examples/catalog.mjs) supplies `createCatalog(tokens, links)` with a synthetic `bridged-to` record. Each link needs a `from` and `to` reference on different chains, a `kind` of `bridged-to` or `same-issuer`, and a nonempty `source`. Both endpoints must resolve. The library stores these statements as supplied and never infers reverse or transitive links. A relationship establishes no redemption right, conversion rate, route availability or permission to substitute assets.

## Input boundaries

- Supply a positive safe integer or canonical decimal string below 2²⁵⁶ for the chain. Use strings for large IDs. Catalog results use decimal strings.
- Supply `0x` followed by 40 hexadecimal digits. Zero and all-e native placeholders are excluded. Case is normalized for comparison. Validate [ERC-55 checksums](https://eips.ethereum.org/EIPS/eip-55) separately if needed.
- This catalog requires integer decimals from 0 to 255 and 1–32 ASCII symbol characters. Start with a letter or digit. The remaining characters may also include `.`, `_`, `+` or `-`. Exact symbol hints are case-sensitive. [ERC-20 metadata](https://eips.ethereum.org/EIPS/eip-20) can be absent, so supply verified values instead of guessing defaults.
- Malformed entries throw `TypeError`. Catalog consistency cannot prove deployment, token authenticity or current metadata. The caller supplies and verifies all records.

[MIT license](LICENSE) · [Contribute](CONTRIBUTING.md) · [Security](SECURITY.md)
