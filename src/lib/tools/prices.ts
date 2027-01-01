import "server-only";
import { cacheLife } from "next/cache";
import type { Series } from "./stats";

/** Days of hourly history fetched from CoinGecko (hourly granularity is available up to 90 days). */
export const PRICE_DAYS = 90;

function headers(): Record<string, string> {
  const key = process.env.COINGECKO_API_KEY;
  return { accept: "application/json", ...(key ? { "x-cg-demo-api-key": key } : {}) };
}

// The cached functions throw on failure so errors are never cached; the wrappers below catch.

async function fetchPriceSeries(geckoId: string): Promise<Series> {
  "use cache";
  cacheLife("hours");
  const res = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(geckoId)}/market_chart?vs_currency=usd&days=${PRICE_DAYS}`, {
    headers: headers(),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`coingecko responded ${res.status}`);
  const body = (await res.json()) as { prices?: [number, number][] };
  return (body.prices ?? []).filter(([t, p]) => Number.isFinite(t) && Number.isFinite(p));
}

async function fetchSpotPrices(ids: string[]): Promise<Record<string, number>> {
  "use cache";
  cacheLife("minutes");
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.map(encodeURIComponent).join(",")}&vs_currencies=usd`, {
    headers: headers(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`coingecko responded ${res.status}`);
  const body = (await res.json()) as Record<string, { usd?: number }>;
  return Object.fromEntries(Object.entries(body).flatMap(([id, v]) => (typeof v.usd === "number" ? [[id, v.usd]] : [])));
}

/** Hourly USD prices for the last 90 days, cached for an hour per coin; null if unavailable. */
export async function getPriceSeries(geckoId: string): Promise<Series | null> {
  try {
    return await fetchPriceSeries(geckoId);
  } catch (err) {
    console.error(`price history failed for ${geckoId}`, err);
    return null;
  }
}

/** Current USD prices for the collateral calculator, cached for a few minutes; {} if unavailable. */
export async function getSpotPrices(ids: string[]): Promise<Record<string, number>> {
  try {
    return await fetchSpotPrices(ids);
  } catch (err) {
    console.error("spot prices failed", err);
    return {};
  }
}
