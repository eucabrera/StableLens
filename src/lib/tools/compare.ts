import "server-only";
import { getMarketData } from "@/lib/market/store";
import { pegDeviationPct } from "@/lib/market/summary";
import type { Stablecoin } from "@/lib/market/types";
import { riskScore, type RiskScore } from "@/lib/peg/risk";
import { createAdminClient } from "@/lib/supabase/admin";
import { getYieldPools } from "@/lib/yields/store";
import { poolTokens, type YieldPool } from "@/lib/yields/types";
import { getPriceSeries } from "./prices";
import { pegStats, type PegStats, type Series } from "./stats";

export const MAX_COMPARE = 4;
export const DEFAULT_COMPARE = ["1", "2"]; // USDT, USDC (DefiLlama ids)

export interface CompareRow {
  coin: Stablecoin;
  deviationPct: number | null;
  supplyChange24hPct: number | null;
  peg30d: PegStats | null;
  peg90d: PegStats | null;
  pegEvents30d: number | null;
  bestYield: YieldPool | null;
  risk: RiskScore;
  series: Series | null;
}

export function parseIds(raw: string | null | undefined): string[] {
  const ids = (raw ?? "").split(",").map((s) => s.trim()).filter((s) => /^\d{1,6}$/.test(s));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

/** Best single-asset yield for a symbol among pools with at least $10M TVL. */
export function bestYieldFor(symbol: string, pools: YieldPool[]): YieldPool | null {
  const s = symbol.toUpperCase();
  return (
    pools
      .filter((p) => p.exposure === "single" && poolTokens(p.symbol).length === 1 && poolTokens(p.symbol)[0] === s && p.tvlUsd >= 10e6 && p.apy !== null)
      .sort((a, b) => (b.apy ?? 0) - (a.apy ?? 0))[0] ?? null
  );
}

async function pegEventCounts(ids: string[]): Promise<Record<string, number> | null> {
  try {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data, error } = await createAdminClient().from("peg_events").select("stablecoin_id").in("stablecoin_id", ids).gte("started_at", since);
    if (error) throw error;
    const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
    for (const r of data ?? []) out[r.stablecoin_id as string]++;
    return out;
  } catch (err) {
    console.error("peg events read failed", err);
    return null;
  }
}

export async function getComparison(ids: string[]) {
  const market = await getMarketData();
  const coins = market.coins;
  const selected = ids.map((id) => coins.find((c) => c.id === id)).filter((c): c is Stablecoin => Boolean(c));
  const [pools, events, series] = await Promise.all([
    getYieldPools().then((r) => r.pools).catch(() => [] as YieldPool[]),
    pegEventCounts(selected.map((c) => c.id)),
    Promise.all(selected.map((c) => (c.geckoId ? getPriceSeries(c.geckoId) : Promise.resolve(null)))),
  ]);
  const rows: CompareRow[] = selected.map((coin, i) => {
    const s = series[i];
    const isUsd = coin.pegType === "USD";
    const deviationPct = pegDeviationPct(coin);
    const supplyChange24hPct = coin.marketCapPrevDay ? (coin.marketCap / coin.marketCapPrevDay - 1) * 100 : null;
    const peg7 = s && isUsd ? pegStats(s, 7) : null;
    return {
      coin,
      deviationPct,
      supplyChange24hPct,
      peg30d: s && isUsd ? pegStats(s, 30) : null,
      peg90d: s && isUsd ? pegStats(s, 90) : null,
      pegEvents30d: events?.[coin.id] ?? null,
      bestYield: bestYieldFor(coin.symbol, pools),
      risk: riskScore({
        pegMechanism: coin.pegMechanism,
        marketCap: coin.marketCap,
        supplyChange24hPct,
        maxDeviation7dPct: peg7?.maxDeviationPct ?? null,
        currentDeviationPct: deviationPct,
      }),
      series: s,
    };
  });
  // Options for the picker: the 60 largest coins.
  const options = coins.slice(0, 60).map((c) => ({ id: c.id, symbol: c.symbol, name: c.name }));
  return { rows, options, updatedAt: market.updatedAt };
}
