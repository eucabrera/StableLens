import { describe, expect, it } from "vitest";
import { computeFlows } from "@/lib/flows/sources";
import { buildChainHistory } from "@/lib/flows/sources";
import { buildYieldHistory, buildYieldPools } from "@/lib/yields/sources";
import { poolTokens } from "@/lib/yields/types";
import { computeCollateral } from "./collateral";
import { toCsv } from "./export";
import { alignPair, correlationLabel, pearson, pegStats, thin, type Series } from "./stats";

const H = 3_600_000;
const series = (prices: number[], start = 0): Series => prices.map((p, i) => [start + i * H, p]);

describe("stats", () => {
  it("aligns by hour and computes Pearson correlation", () => {
    const a = series([1, 2, 3, 4, 5]);
    const b: Series = [...series([2, 4, 6, 8]), [4 * H + 1000, 10]]; // same hour, a few seconds later
    const pairs = alignPair(a, b, 30);
    expect(pairs).toHaveLength(5);
    expect(pearson(pairs)).toBeCloseTo(1);
    expect(pearson(alignPair(a, series([5, 4, 3, 2, 1]), 30))).toBeCloseTo(-1);
    expect(pearson(alignPair(a, series([1, 1, 1, 1, 1]), 30))).toBeNull();
    expect(alignPair(series([1, 2, 3, 4, 5]), series([1, 2, 3, 4, 5]), 2 / 24)).toHaveLength(2);
    expect(correlationLabel(0.85)).toBe("Strong positive");
    expect(correlationLabel(-0.5)).toBe("Moderate negative");
    expect(correlationLabel(0.05)).toBe("No clear relation");
  });

  it("measures peg deviation", () => {
    const s = pegStats(series([1, 0.99, 1.002, 0.9996]), 30);
    expect(s.maxDeviationPct).toBeCloseTo(-1);
    expect(s.hoursOffPegPct).toBeCloseTo(25);
    expect(s.points).toBe(4);
    expect(pegStats([], 30).maxDeviationPct).toBeNull();
    expect(thin([1, 2, 3, 4, 5, 6], 3)).toEqual([1, 3, 5]);
  });
});

describe("collateral", () => {
  it("computes ratio, liquidation price and health", () => {
    const r = computeCollateral({ amount: 10, price: 3000, debt: 15000, minRatio: 110 });
    expect(r.collateralValue).toBe(30000);
    expect(r.ratio).toBe(200);
    expect(r.liquidationPrice).toBe(1650);
    expect(r.dropToLiquidation).toBeCloseTo(45);
    expect(r.maxDebt).toBeCloseTo(27272.73, 1);
    expect(r.health).toBe("healthy");
    expect(computeCollateral({ amount: 10, price: 3000, debt: 25000, minRatio: 110 }).health).toBe("at-risk");
    expect(computeCollateral({ amount: 10, price: 3000, debt: 28000, minRatio: 110 }).health).toBe("liquidatable");
    expect(computeCollateral({ amount: 10, price: 3000, debt: 0, minRatio: 110 }).ratio).toBeNull();
  });
});

describe("yields", () => {
  it("keeps stablecoin pools of tracked protocols above the TVL floor", () => {
    const base = { chain: "Ethereum", symbol: "USDC", stablecoin: true, tvlUsd: 5e6, apy: 4, exposure: "single" };
    const pools = buildYieldPools([
      { ...base, pool: "a", project: "aave-v3" },
      { ...base, pool: "b", project: "aave-v3", tvlUsd: 5e5 },
      { ...base, pool: "c", project: "uniswap-v3" },
      { ...base, pool: "d", project: "curve-dex", stablecoin: false },
      { ...base, pool: "e", project: "curve-dex", symbol: "DAI-USDC-USDT", exposure: "multi", tvlUsd: 9e6, apyPct7D: 0.5 },
    ]);
    expect(pools.map((p) => p.pool)).toEqual(["e", "a"]);
    expect(pools[0]).toMatchObject({ exposure: "multi", apyPct7d: 0.5 });
    expect(poolTokens("DAI-USDC-USDT")).toEqual(["DAI", "USDC", "USDT"]);
  });

  it("builds daily history, last value per day", () => {
    const h = buildYieldHistory([
      { timestamp: "2026-01-01T01:00:00Z", apy: 1, tvlUsd: 10 },
      { timestamp: "2026-01-01T23:00:00Z", apy: 2, tvlUsd: 20 },
      { timestamp: "2026-01-02T23:00:00Z", apy: null, tvlUsd: 30 },
    ]);
    expect(h).toEqual([
      { date: "2026-01-01", apy: 2, tvlUsd: 20 },
      { date: "2026-01-02", apy: null, tvlUsd: 30 },
    ]);
  });
});

describe("flows", () => {
  it("reads chain history from the DefiLlama detail shape", () => {
    const now = Date.parse("2026-03-10T00:00:00Z");
    const day = (d: string) => Date.parse(d) / 1000;
    const rows = buildChainHistory(
      {
        pegType: "peggedUSD",
        chainBalances: {
          Tron: { tokens: [{ date: day("2026-03-01"), circulating: { peggedUSD: 5e9 } }, { date: day("2025-01-01"), circulating: { peggedUSD: 1e9 } }] },
          Tiny: { tokens: [{ date: day("2026-03-01"), circulating: { peggedUSD: 10 } }] },
        },
      },
      30,
      now,
    );
    expect(rows).toEqual([{ chain: "Tron", date: "2026-03-01", circulatingUsd: 5e9 }]);
  });

  it("computes net change per chain, summing coins", () => {
    const rows = [
      { chain: "Ethereum", date: "2026-01-01", circulatingUsd: 100 },
      { chain: "Ethereum", date: "2026-01-01", circulatingUsd: 50 },
      { chain: "Tron", date: "2026-01-01", circulatingUsd: 80 },
      { chain: "Ethereum", date: "2026-01-08", circulatingUsd: 120 },
      { chain: "Ethereum", date: "2026-01-08", circulatingUsd: 50 },
      { chain: "Tron", date: "2026-01-08", circulatingUsd: 60 },
      { chain: "Base", date: "2026-01-08", circulatingUsd: 5 },
    ];
    const { flows, latest, base } = computeFlows(rows, 7);
    expect([latest, base]).toEqual(["2026-01-08", "2026-01-01"]);
    expect(flows.map((f) => [f.chain, f.change])).toEqual([["Ethereum", 20], ["Tron", -20], ["Base", 5]]);
    expect(flows[1].changePct).toBeCloseTo(-25);
    expect(computeFlows(rows, 30).base).toBeNull();
  });
});

describe("export", () => {
  it("quotes CSV cells", () => {
    expect(toCsv([{ a: "x,y", b: 'say "hi"', c: null }, { a: 1, b: true, c: "ok" }])).toBe('a,b,c\n"x,y","say ""hi""",\n1,true,ok');
    expect(toCsv([])).toBe("");
  });
});
