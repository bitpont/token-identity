function chain(value) {
  if (Number.isSafeInteger(value) && value > 0) return String(value);
  if (typeof value === "string" && /^[1-9][0-9]{0,77}$/.test(value) && BigInt(value) < 2n ** 256n) {
    return value;
  }
  throw new TypeError("Expected a positive safe integer or canonical decimal chain ID");
}

function contract(value) {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(value) ||
      /^0x(?:0{40}|e{40})$/i.test(value)) {
    throw new TypeError("Expected a token contract address");
  }
  return value.toLowerCase();
}

function symbol(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._+-]{0,31}$/.test(value)) {
    throw new TypeError("Expected a supported ASCII token symbol");
  }
  return value;
}

function decimals(value) {
  if (!Number.isInteger(value) || value < 0 || value > 255) {
    throw new TypeError("Expected decimals between 0 and 255");
  }
  return value;
}

export function tokenKey({ chainId, address }) {
  return "evm:" + chain(chainId) + ":" + contract(address);
}

export function createCatalog(tokens, links = []) {
  const identities = new Map();
  const bySymbol = new Map();
  const edges = new Map();

  for (const raw of tokens) {
    const chainId = chain(raw.chainId);
    const address = contract(raw.address);
    const key = tokenKey({ chainId, address });
    const asset = Object.freeze({
      key, chainId, address, symbol: symbol(raw.symbol), decimals: decimals(raw.decimals)
    });
    const entries = identities.get(key) ?? [];
    if (entries.some(t => t.symbol === asset.symbol && t.decimals === asset.decimals)) continue;
    entries.push(asset);
    identities.set(key, entries);

    const ticker = asset.symbol.toUpperCase();
    if (!bySymbol.has(ticker)) bySymbol.set(ticker, new Set());
    bySymbol.get(ticker).add(key);
  }

  function resolve(ref) {
    const key = tokenKey(ref);
    const matches = identities.get(key) ?? [];
    const expectedSymbol = ref.symbol === undefined ? undefined : symbol(ref.symbol);
    const expectedDecimals = ref.decimals === undefined ? undefined : decimals(ref.decimals);
    if (!matches.length) return { status: "unknown", key };
    const [token] = matches;
    if (matches.length !== 1 ||
        (expectedSymbol !== undefined && expectedSymbol !== token.symbol) ||
        (expectedDecimals !== undefined && expectedDecimals !== token.decimals)) {
      return { status: "conflict", key, candidates: [...matches] };
    }
    return { status: "resolved", token };
  }

  function lookupSymbol(value, chainId) {
    const scope = chainId === undefined ? undefined : chain(chainId);
    const keys = bySymbol.get(symbol(value).toUpperCase()) ?? [];
    const matches = [...keys].map(key => identities.get(key))
      .filter(group => scope === undefined || group[0].chainId === scope);
    // Keep all versions of an identity even if only one version used this ticker.
    const candidates = matches.flat();
    if (!matches.length) return { status: "unknown", candidates };
    if (matches.length > 1) return { status: "ambiguous", candidates };
    return { status: candidates.length > 1 ? "conflict" : "candidate", candidates };
  }

  for (const link of links) {
    const from = resolve(link.from);
    const to = resolve(link.to);
    if (from.status !== "resolved" || to.status !== "resolved") {
      throw new TypeError("Relationship endpoints must resolve without conflicts");
    }
    if (from.token.chainId === to.token.chainId) throw new TypeError("Expected different chains");
    if (!["bridged-to", "same-issuer"].includes(link.kind)) throw new TypeError("Unsupported relationship");
    if (typeof link.source !== "string" || !link.source.trim()) throw new TypeError("Missing relationship source");
    const { kind, source } = link;
    const edge = Object.freeze({ from: from.token.key, to: to.token.key, kind, source });
    if (!edges.has(edge.from)) edges.set(edge.from, []);
    edges.get(edge.from).push(edge);
  }

  function related(ref) {
    const result = resolve(ref);
    return result.status === "resolved" ? [...(edges.get(result.token.key) ?? [])] : [];
  }

  return Object.freeze({ resolve, lookupSymbol, related });
}
