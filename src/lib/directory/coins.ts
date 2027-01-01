import "server-only";
import { getMarketData } from "@/lib/market/store";
import type { Stablecoin } from "@/lib/market/types";
import type { Company } from "./types";

/** Live market data for the stablecoins linked from directory entries; empty if market data fails. */
export async function getLinkedCoins(): Promise<Map<string, Stablecoin>> {
  try {
    const market = await getMarketData();
    return new Map(market.coins.map((c) => [c.id, c]));
  } catch (err) {
    console.error("directory market data failed", err);
    return new Map();
  }
}

export function symbolsBySlug(companies: Company[], coins: Map<string, Stablecoin>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const c of companies) {
    const symbols = c.stablecoinIds.map((id) => coins.get(id)?.symbol).filter((s): s is string => Boolean(s));
    if (symbols.length) out[c.slug] = symbols;
  }
  return out;
}
