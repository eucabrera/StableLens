import "server-only";
import type { Stablecoin } from "@/lib/market/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { FLOW_COINS, FLOW_HISTORY_DAYS, fetchChainHistory, MIN_CHAIN_SUPPLY, type ChainDay } from "./sources";

/** The largest USD stablecoins, which the flows view tracks. */
export function flowCoins(coins: Stablecoin[]): Stablecoin[] {
  return coins
    .filter((c) => c.pegType === "USD")
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, FLOW_COINS);
}

/** Writes today's supply per chain for the tracked coins and backfills one coin's history per run. */
export async function syncChainSupply(coins: Stablecoin[], { backfill = true } = {}) {
  const db = createAdminClient();
  const tracked = flowCoins(coins);
  const today = new Date().toISOString().slice(0, 10);
  const rows = tracked.flatMap((c) =>
    Object.entries(c.chainCirculating)
      .filter(([, v]) => v >= MIN_CHAIN_SUPPLY)
      .map(([chain, v]) => ({ stablecoin_id: c.id, chain, date: today, circulating_usd: v })),
  );
  if (rows.length) {
    const { error } = await db.from("stablecoin_chain_daily").upsert(rows, { onConflict: "stablecoin_id,chain,date" });
    if (error) throw error;
  }

  if (!backfill) return { rows: rows.length, backfilled: null };
  const { data: pending, error: pendingError } = await db
    .from("stablecoins")
    .select("id")
    .in("id", tracked.map((c) => c.id))
    .eq("chain_history_backfilled", false)
    .order("market_cap", { ascending: false })
    .limit(1);
  if (pendingError) throw pendingError;
  let backfilled: string | null = null;
  const id = pending?.[0]?.id as string | undefined;
  if (id) {
    const history = (await fetchChainHistory(id)).filter((h) => h.date < today);
    for (let i = 0; i < history.length; i += 1000) {
      const chunk = history.slice(i, i + 1000).map((h) => ({ stablecoin_id: id, chain: h.chain, date: h.date, circulating_usd: h.circulatingUsd }));
      const { error } = await db.from("stablecoin_chain_daily").upsert(chunk, { onConflict: "stablecoin_id,chain,date" });
      if (error) throw error;
    }
    const { error } = await db.from("stablecoins").update({ chain_history_backfilled: true }).eq("id", id);
    if (error) throw error;
    backfilled = id;
  }
  return { rows: rows.length, backfilled };
}

/** Daily chain supply for the given coins over the last `days` days (+ margin). */
export async function getChainHistory(ids: string[], days: number): Promise<ChainDay[]> {
  const since = new Date(Date.now() - (days + 7) * 86_400_000).toISOString().slice(0, 10);
  const db = createAdminClient();
  const out: ChainDay[] = [];
  // Page through: PostgREST caps each response at 1,000 rows.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("stablecoin_chain_daily")
      .select("chain, date, circulating_usd")
      .in("stablecoin_id", ids)
      .gte("date", since)
      .order("date")
      .order("chain")
      .range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []).map((r) => ({ chain: r.chain as string, date: String(r.date), circulatingUsd: Number(r.circulating_usd) })));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export { FLOW_HISTORY_DAYS };
