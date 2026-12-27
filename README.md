# Bitpont Token Identity

Check a public token contract against [Bitpont’s network catalogues](https://www.bitpont.com/swap/networks/). Start with the chain and the contract address. Several tokens can share a ticker, even on one network.

## Check USDC on Base

[Connect to Bitpont](https://www.bitpont.com/help/ai-agents/connect-bitpont-mcp/) over Streamable HTTP at `https://www.bitpont.com/api/v1/mcp?catalog=full`. If your client supports `mcpServers`, merge the [Bitpont entry](examples/client.json) once. Leave credentials out of the file. Keep manual approval enabled because the full catalogue includes tools that can change state.

1. After initialization, call `tools/list`. Pass each `nextCursor` back as `cursor` until no cursor remains. The full catalogue has 1,253 tools across 32 pages.
2. Inspect `bitpont_findAssets`. Check the input schema, `readOnlyHint: true` and `destructiveHint: false`. Stop if discovery fails, a schema differs or credentials are requested.
3. Review the JSON below as the `params` of one `tools/call` request. Check the required `q` value and the Base chain ID. Approve only this public lookup. Compare the returned network, contract and decimals with the intended asset. Treat any mismatch as unresolved.

```json
{
  "name": "bitpont_findAssets",
  "arguments": {
    "chainId": "evm:8453",
    "q": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
    "limit": 3
  }
}
```

**Compact clients only.** Replace `?catalog=full` with `?catalog=compact` on the same connection. Use `bitpont_getTool` to confirm public, read-only access with scope `discovery:read` for `bitpont_findAssets`. In this mode, pass the example object as the arguments to `bitpont_callTool` after the same review. Never grant blanket approval to the dispatcher.

The address is public. Do not send a wallet address or a private token list. To compare a ticker search, replace only `q` with `USDC`. Review the new request separately. Check `items`, `total` and `nextPage` before treating the first page as complete. A missing result says nothing about whether a contract exists onchain.

## Interpret the match

A catalogue match identifies a Bitpont entry. It cannot establish issuer authenticity, cross-chain equivalence or route availability. Verify each network independently. The lookup places no order and provides no evidence of fee collection. See [the API reference](https://www.bitpont.com/developers/api-reference/) and [Bitpont fees](https://www.bitpont.com/fees/).

## Moving from version 0.1.0

This branch replaces the local EVM catalogue package with hosted lookup instructions and connection settings. Your old decimal chain ID `8453` corresponds to `evm:8453` here. Keep historical catalogues and relationship claims local. This service does not import them or infer links between assets. The earlier release and its license remain unchanged.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
