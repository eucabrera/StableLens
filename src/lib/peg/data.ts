import "server-only";
import { getMarketData } from "@/lib/market/store";
import { createClient } from "@/lib/supabase/server";
import type { AlertRow, CoinOption, MonitorRow } from "@/components/monitor/types";
import type { Stablecoin } from "@/lib/market/types";
import { getPegEvents, getPegStats, monitoredReadings, type PegEvent, type PegStats } from "./monitor";
import { riskScore } from "./risk";
import { pegStatus } from "./status";

function supplyChange(c: Stablecoin): number | null {
  return c.marketCapPrevDay ? (c.marketCap / c.marketCapPrevDay - 1) * 100 : null;
}

export interface MonitorData {
  rows: MonitorRow[];
  coins: Stablecoin[];
  events: PegEvent[];
  updatedAt: string | null;
  /** False when Supabase isn't reachable: no history, events or alerts. */
  hasHistory: boolean;
}

/**
 * Everything the monitor pages need, with graceful fallbacks when Supabase is
 * unavailable. Callers must `await connection()` first, outside any try/catch.
 */
export async function getMonitorData(opts: { stablecoinId?: string } = {}): Promise<MonitorData> {
  const market = await getMarketData();

  let stats = new Map<string, PegStats>();
  let events: PegEvent[] = [];
  let hasHistory = market.source === "cache";
  if (hasHistory) {
    try {
      [stats, events] = await Promise.all([getPegStats(), getPegEvents({ stablecoinId: opts.stablecoinId })]);
    } catch (err) {
      console.error("peg history read failed", err);
      hasHistory = false;
    }
  }

  const byId = new Map(market.coins.map((c) => [c.id, c]));
  const activeSince = new Map(events.filter((e) => e.endedAt === null).map((e) => [e.stablecoinId, e.startedAt]));

  const rows: MonitorRow[] = monitoredReadings(market.coins).map((r) => {
    const coin = byId.get(r.stablecoinId)!;
    const s = stats.get(r.stablecoinId);
    return {
      id: coin.id,
      symbol: coin.symbol,
      name: coin.name,
      price: r.price,
      deviationPct: r.deviationPct,
      status: pegStatus(r.deviationPct)!,
      marketCap: coin.marketCap,
      prices24h: s?.prices24h ?? [],
      maxDev24h: s?.maxDev24h ?? null,
      risk: riskScore({
        pegMechanism: coin.pegMechanism,
        marketCap: coin.marketCap,
        supplyChange24hPct: supplyChange(coin),
        maxDeviation7dPct: s?.maxDev7d ?? null,
        currentDeviationPct: r.deviationPct,
      }),
      eventSince: activeSince.get(r.stablecoinId) ?? null,
    };
  });

  return { rows, coins: market.coins, events, updatedAt: market.updatedAt, hasHistory };
}

export function eventsStartedWithin(events: PegEvent[], hours: number, now = Date.now()): number {
  return events.filter((e) => now - Date.parse(e.startedAt) < hours * 3_600_000).length;
}

export function coinOptions(rows: MonitorRow[]): CoinOption[] {
  return [...rows].sort((a, b) => b.marketCap - a.marketCap).map((r) => ({ id: r.id, symbol: r.symbol, name: r.name }));
}

/** The signed-in user's email and alerts (RLS returns only their rows). */
export async function getUserAlerts(): Promise<{ email: string | null; alerts: AlertRow[]; available: boolean }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { email: null, alerts: [], available: false };
    const { data, error } = await supabase
      .from("alerts")
      .select("id, stablecoin_id, threshold_pct, last_notified_at, stablecoins(symbol)")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return {
      email: user.email ?? null,
      available: true,
      alerts: (data ?? []).map((a) => {
        const coin = (Array.isArray(a.stablecoins) ? a.stablecoins[0] : a.stablecoins) as { symbol: string } | null;
        return {
          id: a.id,
          stablecoinId: a.stablecoin_id,
          symbol: coin?.symbol ?? a.stablecoin_id,
          thresholdPct: Number(a.threshold_pct),
          lastNotifiedAt: a.last_notified_at,
        };
      }),
    };
  } catch (err) {
    console.error("alerts read failed", err);
    return { email: null, alerts: [], available: false };
  }
}
