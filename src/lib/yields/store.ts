import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchYieldHistory, fetchYieldPools } from "./sources";
import type { YieldPoint, YieldPool, YieldProject } from "./types";

/** Yields change slowly and the feed is ~13 MB: refresh at most this often. */
const REFRESH_MS = 55 * 60_000;
/** Pools whose history is backfilled from DefiLlama per sync, largest first. */
const BACKFILL_PER_RUN = 4;
const BACKFILL_DAYS = 365;

interface PoolRow {
  pool: string;
  project: string;
  chain: string;
  symbol: string;
  pool_meta: string | null;
  exposure: string | null;
  tvl_usd: number | string;
  apy: number | string | null;
  apy_base: number | string | null;
  apy_reward: number | string | null;
  apy_mean_30d: number | string | null;
  apy_pct_7d: number | string | null;
  updated_at: string;
}

const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function fromRow(r: PoolRow): YieldPool {
  return {
    pool: r.pool,
    project: r.project as YieldProject,
    chain: r.chain,
    symbol: r.symbol,
    poolMeta: r.pool_meta,
    exposure: r.exposure === "multi" ? "multi" : "single",
    tvlUsd: Number(r.tvl_usd),
    apy: n(r.apy),
    apyBase: n(r.apy_base),
    apyReward: n(r.apy_reward),
    apyMean30d: n(r.apy_mean_30d),
    apyPct7d: n(r.apy_pct_7d),
  };
}

/**
 * Refreshes yield pools when the last refresh is over an hour old and records
 * today's APY/TVL. Every run also backfills a year of history for a few pools
 * that don't have it yet (a few small requests, so it stays within the cron's time limit).
 */
export async function syncYields(force = false) {
  const db = createAdminClient();
  let refreshed: number | null = null;

  const { data: latest, error: latestError } = await db.from("yield_pools").select("updated_at").order("updated_at", { ascending: false }).limit(1);
  if (latestError) throw latestError;
  const last = latest?.[0]?.updated_at;
  if (force || !last || Date.now() - new Date(last).getTime() >= REFRESH_MS) {
    refreshed = await refreshPools();
  }

  const { data: todo, error: todoError } = await db
    .from("yield_pools")
    .select("pool")
    .eq("listed", true)
    .eq("history_backfilled", false)
    .order("tvl_usd", { ascending: false })
    .limit(BACKFILL_PER_RUN);
  if (todoError) throw todoError;
  let backfilled = 0;
  const today = new Date().toISOString().slice(0, 10);
  for (const { pool } of todo ?? []) {
    try {
      const rows = (await fetchYieldHistory(pool, BACKFILL_DAYS))
        .filter((h) => h.date < today)
        .map((h) => ({ pool, date: h.date, apy: h.apy, tvl_usd: h.tvlUsd }));
      if (rows.length) {
        const { error } = await db.from("yield_history").upsert(rows, { onConflict: "pool,date" });
        if (error) throw error;
      }
      const { error } = await db.from("yield_pools").update({ history_backfilled: true }).eq("pool", pool);
      if (error) throw error;
      backfilled++;
    } catch (err) {
      console.error(`yield history backfill failed for ${pool}`, err);
    }
  }
  return { refreshed, backfilled };
}

async function refreshPools(): Promise<number> {
  const db = createAdminClient();
  const pools = await fetchYieldPools();
  if (pools.length === 0) throw new Error("yields feed returned no pools");
  const now = new Date().toISOString();

  const { error: upsertError } = await db.from("yield_pools").upsert(
    pools.map((p) => ({
      pool: p.pool,
      project: p.project,
      chain: p.chain,
      symbol: p.symbol,
      pool_meta: p.poolMeta,
      exposure: p.exposure,
      tvl_usd: p.tvlUsd,
      apy: p.apy,
      apy_base: p.apyBase,
      apy_reward: p.apyReward,
      apy_mean_30d: p.apyMean30d,
      apy_pct_7d: p.apyPct7d,
      listed: true,
      updated_at: now,
    })),
    { onConflict: "pool" },
  );
  if (upsertError) throw upsertError;
  const ids = pools.map((p) => `"${p.pool.replace(/"/g, "")}"`).join(",");
  const { error: unlistError } = await db.from("yield_pools").update({ listed: false }).eq("listed", true).not("pool", "in", `(${ids})`);
  if (unlistError) throw unlistError;

  const { error: todayError } = await db
    .from("yield_history")
    .upsert(pools.map((p) => ({ pool: p.pool, date: now.slice(0, 10), apy: p.apy, tvl_usd: p.tvlUsd })), { onConflict: "pool,date" });
  if (todayError) throw todayError;
  return pools.length;
}

export async function getYieldPools(): Promise<{ pools: YieldPool[]; updatedAt: string | null }> {
  const { data, error } = await createAdminClient().from("yield_pools").select("*").eq("listed", true).order("tvl_usd", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as PoolRow[];
  const updatedAt = rows.reduce<string | null>((max, r) => (!max || r.updated_at > max ? r.updated_at : max), null);
  return { pools: rows.map(fromRow), updatedAt };
}

/** Daily APY/TVL for one pool, oldest first. */
export async function getYieldHistory(pool: string, days = 365): Promise<YieldPoint[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await createAdminClient()
    .from("yield_history")
    .select("date, apy, tvl_usd")
    .eq("pool", pool)
    .gte("date", since)
    .order("date");
  if (error) throw error;
  return (data ?? []).map((r) => ({ date: String(r.date), apy: n(r.apy), tvlUsd: n(r.tvl_usd) }));
}

export async function getYieldPool(pool: string): Promise<YieldPool | null> {
  const { data, error } = await createAdminClient().from("yield_pools").select("*").eq("pool", pool).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data as PoolRow) : null;
}
