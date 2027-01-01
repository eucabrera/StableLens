/** Stablecoins tracked in the flows view: the largest USD coins. */
export const FLOW_COINS = 10;
/** Days of chain history backfilled from DefiLlama. */
export const FLOW_HISTORY_DAYS = 120;
/** Chains below this supply are left out of the daily rows (noise). */
export const MIN_CHAIN_SUPPLY = 1_000_000;

const detailUrl = (id: string) => `https://stablecoins.llama.fi/stablecoin/${encodeURIComponent(id)}`;

interface DetailToken {
  date: number | string;
  circulating?: Record<string, number | undefined>;
}
export interface LlamaStablecoinDetail {
  pegType: string;
  chainBalances?: Record<string, { tokens?: DetailToken[] }>;
}

export interface ChainDay {
  chain: string;
  date: string;
  circulatingUsd: number;
}

/** Per-chain daily supply for the last `days` days. Amounts are in the peg currency, i.e. USD for USD coins. */
export function buildChainHistory(detail: LlamaStablecoinDetail, days = FLOW_HISTORY_DAYS, now = Date.now()): ChainDay[] {
  const since = new Date(now - days * 86_400_000).toISOString().slice(0, 10);
  const out: ChainDay[] = [];
  for (const [chain, { tokens = [] }] of Object.entries(detail.chainBalances ?? {})) {
    for (const t of tokens) {
      const ts = Number(t.date);
      const v = t.circulating?.[detail.pegType];
      if (!Number.isFinite(ts) || typeof v !== "number" || !Number.isFinite(v) || v < MIN_CHAIN_SUPPLY) continue;
      const date = new Date(ts * 1000).toISOString().slice(0, 10);
      if (date >= since) out.push({ chain, date, circulatingUsd: v });
    }
  }
  return out;
}

export async function fetchChainHistory(id: string): Promise<ChainDay[]> {
  const res = await fetch(detailUrl(id), { headers: { accept: "application/json" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
  if (!res.ok) throw new Error(`stablecoins.llama.fi responded ${res.status}`);
  const detail = (await res.json()) as LlamaStablecoinDetail;
  if (detail.pegType !== "peggedUSD") return [];
  return buildChainHistory(detail);
}

export interface ChainFlow {
  chain: string;
  now: number;
  before: number | null;
  /** Net change in supply over the period, USD. Positive = supply grew on the chain. */
  change: number;
  changePct: number | null;
}

/**
 * Net supply change per chain between the latest day and `days` earlier.
 * `rows` can mix several coins: they are summed per chain and day.
 */
export function computeFlows(rows: ChainDay[], days: number): { flows: ChainFlow[]; latest: string | null; base: string | null } {
  const byDay = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const day = byDay.get(r.date) ?? new Map<string, number>();
    day.set(r.chain, (day.get(r.chain) ?? 0) + r.circulatingUsd);
    byDay.set(r.date, day);
  }
  const dates = [...byDay.keys()].sort();
  const latest = dates.at(-1) ?? null;
  if (!latest) return { flows: [], latest: null, base: null };
  const target = new Date(Date.parse(latest) - days * 86_400_000).toISOString().slice(0, 10);
  // Closest available day on or before the target (history can have gaps).
  const base = [...dates].reverse().find((d) => d <= target) ?? null;
  const nowMap = byDay.get(latest)!;
  const beforeMap = base ? byDay.get(base)! : new Map<string, number>();
  const chains = new Set([...nowMap.keys(), ...beforeMap.keys()]);
  const flows = [...chains].map((chain) => {
    const now = nowMap.get(chain) ?? 0;
    const before = base ? (beforeMap.get(chain) ?? 0) : null;
    const change = before === null ? 0 : now - before;
    return { chain, now, before, change, changePct: before ? (change / before) * 100 : null };
  });
  flows.sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || b.now - a.now);
  return { flows, latest, base };
}
