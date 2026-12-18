export type ChainId = string | number;

export interface TokenRef {
  readonly chainId: ChainId;
  readonly address: string;
  readonly symbol?: string;
  readonly decimals?: number;
}

export interface TokenInput extends TokenRef {
  readonly symbol: string;
  readonly decimals: number;
}

export interface Token extends TokenInput {
  readonly chainId: string;
  readonly key: string;
}

export type Resolution =
  | { status: "resolved"; token: Token }
  | { status: "unknown"; key: string }
  | { status: "conflict"; key: string; candidates: readonly Token[] };

export interface SymbolLookup {
  status: "candidate" | "ambiguous" | "unknown" | "conflict";
  candidates: readonly Token[];
}

export interface LinkInput {
  readonly from: TokenRef;
  readonly to: TokenRef;
  readonly kind: "bridged-to" | "same-issuer";
  readonly source: string;
}

export interface Relationship extends Omit<LinkInput, "from" | "to"> {
  readonly from: string;
  readonly to: string;
}

export interface Catalog {
  resolve(ref: TokenRef): Resolution;
  lookupSymbol(symbol: string, chainId?: ChainId): SymbolLookup;
  related(ref: TokenRef): readonly Relationship[];
}

export function tokenKey(ref: TokenRef): string;
export function createCatalog(tokens: readonly TokenInput[], links?: readonly LinkInput[]): Catalog;
