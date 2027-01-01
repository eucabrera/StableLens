export const YIELD_PROJECTS = ["aave-v3", "compound-v3", "curve-dex"] as const;
export type YieldProject = (typeof YIELD_PROJECTS)[number];

export const PROJECT_LABEL: Record<YieldProject, string> = {
  "aave-v3": "Aave v3",
  "compound-v3": "Compound v3",
  "curve-dex": "Curve",
};

export interface YieldPool {
  pool: string;
  project: YieldProject;
  chain: string;
  symbol: string;
  poolMeta: string | null;
  exposure: "single" | "multi";
  tvlUsd: number;
  apy: number | null;
  apyBase: number | null;
  apyReward: number | null;
  apyMean30d: number | null;
  apyPct7d: number | null;
}

export interface YieldPoint {
  date: string;
  apy: number | null;
  tvlUsd: number | null;
}

/** Tokens in a pool symbol: "DAI-USDC-USDT" → ["DAI", "USDC", "USDT"]. */
export function poolTokens(symbol: string): string[] {
  return symbol.toUpperCase().split(/[-/+ ]+/).filter(Boolean);
}

/** DefiLlama's page for a pool (shows the full history and risk notes). */
export const poolUrl = (pool: string) => `https://defillama.com/yields/pool/${pool}`;

/** "4.21%", or "—". */
export const apyText = (v: number | null | undefined) => (v === null || v === undefined ? "—" : `${v.toFixed(2)}%`);
