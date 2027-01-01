import "server-only";
import { getMarketData } from "@/lib/market/store";
import { pegDeviationPct } from "@/lib/market/summary";
import { getYieldPools } from "@/lib/yields/store";
import { PROJECT_LABEL } from "@/lib/yields/types";
import { getComparison, parseIds, DEFAULT_COMPARE } from "./compare";

export const DATASETS = ["stablecoins", "yields", "compare"] as const;
export type Dataset = (typeof DATASETS)[number];

type Row = Record<string, string | number | boolean | null>;
const round = (v: number | null | undefined, d = 6) => (v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(d)));

/** Flat rows for each exportable dataset. */
export async function datasetRows(dataset: Dataset, params: URLSearchParams): Promise<Row[]> {
  if (dataset === "stablecoins") {
    const { coins } = await getMarketData();
    return coins.map((c) => ({
      id: c.id,
      symbol: c.symbol,
      name: c.name,
      peg_currency: c.pegType,
      backing: c.pegMechanism,
      price_usd: round(c.price),
      peg_deviation_pct: round(pegDeviationPct(c), 4),
      market_cap_usd: round(c.marketCap, 0),
      supply_change_24h_pct: c.marketCapPrevDay ? round((c.marketCap / c.marketCapPrevDay - 1) * 100, 4) : null,
      volume_24h_usd: round(c.volume24h, 0),
      chains: c.chains.join(";"),
    }));
  }
  if (dataset === "yields") {
    const { pools } = await getYieldPools();
    return pools.map((p) => ({
      pool_id: p.pool,
      protocol: PROJECT_LABEL[p.project],
      chain: p.chain,
      symbol: p.symbol,
      pool_meta: p.poolMeta,
      exposure: p.exposure,
      apy_pct: round(p.apy, 4),
      apy_base_pct: round(p.apyBase, 4),
      apy_reward_pct: round(p.apyReward, 4),
      apy_mean_30d_pct: round(p.apyMean30d, 4),
      tvl_usd: round(p.tvlUsd, 0),
    }));
  }
  const ids = parseIds(params.get("ids"));
  const { rows } = await getComparison(ids.length ? ids : DEFAULT_COMPARE);
  return rows.map((r) => ({
    id: r.coin.id,
    symbol: r.coin.symbol,
    name: r.coin.name,
    price_usd: round(r.coin.price),
    peg_deviation_pct: round(r.deviationPct, 4),
    market_cap_usd: round(r.coin.marketCap, 0),
    supply_change_24h_pct: round(r.supplyChange24hPct, 4),
    volume_24h_usd: round(r.coin.volume24h, 0),
    backing: r.coin.pegMechanism,
    peg_currency: r.coin.pegType,
    chains: r.coin.chains.length,
    max_deviation_30d_pct: round(r.peg30d?.maxDeviationPct, 4),
    max_deviation_90d_pct: round(r.peg90d?.maxDeviationPct, 4),
    hours_off_peg_90d_pct: round(r.peg90d?.hoursOffPegPct, 2),
    peg_events_30d: r.pegEvents30d,
    risk_score: r.risk.score,
    risk_band: r.risk.band,
    best_yield_apy_pct: round(r.bestYield?.apy, 4),
    best_yield_pool: r.bestYield ? `${PROJECT_LABEL[r.bestYield.project]} ${r.bestYield.chain}` : null,
  }));
}
