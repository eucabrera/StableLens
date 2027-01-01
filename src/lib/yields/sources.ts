import { YIELD_PROJECTS, type YieldPoint, type YieldPool, type YieldProject } from "./types";

const POOLS_URL = "https://yields.llama.fi/pools";
const chartUrl = (pool: string) => `https://yields.llama.fi/chart/${pool}`;

/** Pools under this TVL are dropped: too small to be meaningful and often stale. */
export const MIN_POOL_TVL = 1_000_000;

export interface LlamaPool {
  pool: string;
  project: string;
  chain: string;
  symbol: string;
  poolMeta?: string | null;
  exposure?: string;
  stablecoin?: boolean;
  tvlUsd: number;
  apy?: number | null;
  apyBase?: number | null;
  apyReward?: number | null;
  apyMean30d?: number | null;
  apyPct7D?: number | null;
  outlier?: boolean;
}

export interface LlamaChartPoint {
  timestamp: string;
  tvlUsd?: number | null;
  apy?: number | null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Stablecoin pools of the tracked protocols, largest TVL first. */
export function buildYieldPools(raw: LlamaPool[]): YieldPool[] {
  const projects = new Set<string>(YIELD_PROJECTS);
  return raw
    .filter((p) => projects.has(p.project) && p.stablecoin === true && num(p.tvlUsd) !== null && p.tvlUsd >= MIN_POOL_TVL)
    .map((p) => ({
      pool: p.pool,
      project: p.project as YieldProject,
      chain: p.chain,
      symbol: p.symbol,
      poolMeta: p.poolMeta || null,
      exposure: p.exposure === "multi" ? ("multi" as const) : ("single" as const),
      tvlUsd: p.tvlUsd,
      apy: num(p.apy),
      apyBase: num(p.apyBase),
      apyReward: num(p.apyReward),
      apyMean30d: num(p.apyMean30d),
      apyPct7d: num(p.apyPct7D),
    }))
    .sort((a, b) => b.tvlUsd - a.tvlUsd);
}

/** Daily points (last value per UTC day) for the last `days` days. */
export function buildYieldHistory(raw: LlamaChartPoint[], days = 365): YieldPoint[] {
  const byDay = new Map<string, YieldPoint>();
  for (const p of raw) {
    const date = String(p.timestamp).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    byDay.set(date, { date, apy: num(p.apy), tvlUsd: num(p.tvlUsd) });
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-days);
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(45_000), cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchYieldPools(): Promise<YieldPool[]> {
  const body = await getJson<{ data: LlamaPool[] }>(POOLS_URL);
  return buildYieldPools(body.data ?? []);
}

export async function fetchYieldHistory(pool: string, days = 365): Promise<YieldPoint[]> {
  const body = await getJson<{ data: LlamaChartPoint[] }>(chartUrl(pool));
  return buildYieldHistory(body.data ?? [], days);
}
