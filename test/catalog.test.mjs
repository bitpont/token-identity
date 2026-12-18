import test from "node:test";
import assert from "node:assert/strict";
import { tokenKey, createCatalog } from "@bitpont/token-identity";

const first = { chainId: 90001, address: "0x" + "aB".repeat(20), symbol: "DEMO", decimals: 6 };
const second = { ...first, address: "0x" + "2".repeat(40), decimals: 18 };
const remote = { ...first, chainId: "90002" };
const third = { ...first, chainId: 90003, symbol: "THIRD" };
const edge = { from: first, to: remote, kind: "bridged-to", source: "Synthetic fixture" };

test("the normalized contract and the chain jointly define identity", () => {
  const ref = { chainId: "90001", address: first.address.toLowerCase() };
  assert.equal(tokenKey(first), tokenKey(ref));
  assert.notEqual(tokenKey(first), tokenKey(remote));
  assert.notEqual(tokenKey(first), tokenKey(second));
  const result = createCatalog([first]).resolve(ref);
  assert.equal(result.status, "resolved");
  assert.deepEqual(result.token, { ...first, ...ref, key: tokenKey(ref) });
});

test("strict chain IDs preserve precision beyond Number.MAX_SAFE_INTEGER", () => {
  for (const chainId of [0, -1, 0.1, "0", "01", " 1", "1e2", "0x1", NaN, 2 ** 53, String(2n ** 256n)]) {
    assert.throws(() => tokenKey({ ...first, chainId }), TypeError);
  }
  assert.notEqual(tokenKey({ ...first, chainId: "9007199254740992" }),
    tokenKey({ ...first, chainId: "9007199254740993" }));
});

test("invalid addresses and native placeholders never become token records", () => {
  for (const address of ["", "0x1", "0x" + "x".repeat(40), "0x" + "0".repeat(40), "0x" + "eE".repeat(20)]) {
    assert.throws(() => createCatalog([{ ...first, address }]), TypeError);
  }
});

test("reject malformed metadata without rounding or trimming", () => {
  for (const symbol of ["", " DEMO", "DЕMO", "X\n", null]) {
    assert.throws(() => createCatalog([{ ...first, symbol }]), TypeError);
  }
  for (const decimals of [-1, 256, "6", 1.1, undefined]) {
    assert.throws(() => createCatalog([{ ...first, decimals }]), TypeError);
  }
  assert.equal(createCatalog([{ ...first, decimals: 0 }]).lookupSymbol("DEMO").candidates[0].decimals, 0);
});

test("unknown addresses do not fall back to matching symbols or other chains", () => {
  const catalog = createCatalog([first]);
  for (const ref of [remote, second]) {
    assert.deepEqual(catalog.resolve(ref), { status: "unknown", key: tokenKey(ref) });
  }
  assert.throws(() => catalog.resolve({ symbol: "DEMO" }), TypeError);
  assert.deepEqual(catalog.lookupSymbol("DEMO", 90002), { status: "unknown", candidates: [] });
});

test("symbol discovery retains all candidates on one chain and across chains", () => {
  const catalog = createCatalog([first, second, remote, first]);
  assert.equal(catalog.lookupSymbol("demo").candidates.length, 3);
  const local = catalog.lookupSymbol("DeMo", "90001");
  assert.equal(local.status, "ambiguous");
  assert.deepEqual(local.candidates.map(c => c.decimals), [6, 18]);
  const single = catalog.lookupSymbol("demo", "90002");
  assert.equal(single.status, "candidate");
  assert.equal("token" in single, false);
});

test("conflicting decimals or symbols survive both insertion orders and filtering", () => {
  for (const other of [{ ...first, decimals: 18 }, { ...first, symbol: "DEMO.b" }]) {
    for (const tokens of [[first, other], [other, first]]) {
      const catalog = createCatalog(tokens);
      const result = catalog.resolve(first);
      assert.equal(result.status, "conflict");
      assert.equal("token" in result, false);
      assert.equal(catalog.lookupSymbol("DEMO").status, "conflict");
      assert.equal(catalog.lookupSymbol("DEMO").candidates.length, 2);
    }
  }
});

test("hints can detect stale metadata but cannot create matches", () => {
  const catalog = createCatalog([first]);
  for (const ref of [{ ...first, decimals: 18 }, { ...first, symbol: "demo" }]) {
    assert.equal(catalog.resolve(ref).status, "conflict");
  }
});

test("link claims are direct, directional and distinct from identity", () => {
  assert.deepEqual(createCatalog([first, remote]).related(first), []);
  const catalog = createCatalog([first, remote, third], [edge, {
    ...edge, from: remote, to: third, kind: "same-issuer"
  }]);
  assert.deepEqual(catalog.related(first), [{ ...edge, from: tokenKey(first), to: tokenKey(remote) }]);
  assert.equal(catalog.related(remote).length, 1);
  assert.equal(catalog.related(remote)[0].to, tokenKey(third));
  assert.deepEqual(catalog.related(third), []);
  assert.deepEqual(catalog.related({ ...first, decimals: 12 }), []);
  assert.notEqual(catalog.resolve(first).token.key, catalog.resolve(remote).token.key);
});

test("reject relationships with missing evidence, unsupported claims or uncertain endpoints", () => {
  for (const patch of [{ kind: "equivalent" }, { to: second }, { to: third }, { source: "  " }]) {
    assert.throws(() => createCatalog([first, second, remote], [{ ...edge, ...patch }]), TypeError);
  }
  assert.throws(() => createCatalog([first, remote, { ...first, decimals: 9 }], [edge]), TypeError);
});

test("callers cannot change the catalog through inputs, search results or links", () => {
  const entry = { ...first };
  const catalog = createCatalog([entry, remote], [edge]);
  entry.symbol = "CHANGED";
  const { candidates } = catalog.lookupSymbol("DEMO");
  candidates.pop();
  assert.throws(() => { candidates[0].decimals = 20; }, TypeError);
  assert.throws(() => { catalog.related(first)[0].source = ""; }, TypeError);
  assert.equal(catalog.lookupSymbol("DEMO").candidates.length, 2);
  assert.equal(catalog.resolve(first).token.symbol, "DEMO");
});
