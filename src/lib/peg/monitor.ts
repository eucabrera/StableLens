import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { PEG_MIN_MARKET_CAP, pegDeviationPct } from "@/lib/market/summary";
import type { Stablecoin } from "@/lib/market/types";
import { buildAlertEmail } from "./email";
import {
  CLOSE_AFTER_MINUTES,
  matchAlerts,
  planEvents,
  summarizeHistory,
  type ActiveEvent, type Notification, type PegReading, type Threshold } from "./detect";

/** Raw 5-minute snapshots older than this are deleted. */
export const SNAPSHOT_RETENTION_DAYS = 7;
/** How far back the events history goes. */
export const EVENT_HISTORY_DAYS = 90;

type Db = ReturnType<typeof createAdminClient>;

/** Coins the monitor tracks: USD peg, a price, and market cap above the floor. */
export function monitoredReadings(coins: Stablecoin[]): PegReading[] {
  const out: PegReading[] = [];
  for (const c of coins) {
    const dev = pegDeviationPct(c);
    if (dev === null || c.price === null || c.marketCap < PEG_MIN_MARKET_CAP) continue;
    out.push({ stablecoinId: c.id, price: c.price, deviationPct: dev });
  }
  return out;
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Runs after each market sync: stores snapshots, opens/updates/closes peg
 * events, emails alert subscribers and prunes old snapshots.
 */
export async function runPegMonitor(coins: Stablecoin[]) {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const readings = monitoredReadings(coins);
  // Read the previous syncs before storing this one.
  const history = summarizeHistory(await recentSnapshots(db, now), Date.parse(now));

  if (readings.length > 0) {
    const { error } = await db.from("peg_snapshots").insert(
      readings.map((r) => ({ stablecoin_id: r.stablecoinId, price: r.price, deviation_pct: r.deviationPct, captured_at: now })),
    );
    if (error) throw error;
  }

  const { data: activeRows, error: activeError } = await db
    .from("peg_events")
    .select("id, stablecoin_id, peak_level, peak_deviation_pct")
    .is("ended_at", null);
  if (activeError) throw activeError;
  const active: ActiveEvent[] = (activeRows ?? []).map((e) => ({
    id: Number(e.id),
    stablecoinId: e.stablecoin_id,
    peakLevel: Number(e.peak_level) as Threshold,
    peakDeviationPct: Number(e.peak_deviation_pct),
  }));

  const plan = planEvents(readings, active, history);

  if (plan.open.length > 0) {
    const { error } = await db.from("peg_events").insert(
      plan.open.map((o) => ({
        stablecoin_id: o.stablecoinId,
        started_at: now,
        peak_level: o.peakLevel,
        peak_deviation_pct: o.peakDeviationPct,
        peak_price: o.peakPrice,
        last_deviation_pct: o.peakDeviationPct,
        updated_at: now,
      })),
    );
    if (error) throw error;
  }
  for (const u of plan.update) {
    const { error } = await db
      .from("peg_events")
      .update({
        last_deviation_pct: u.lastDeviationPct,
        updated_at: now,
        ...(u.peakLevel !== undefined ? { peak_level: u.peakLevel } : {}),
        ...(u.peakDeviationPct !== undefined ? { peak_deviation_pct: u.peakDeviationPct, peak_price: u.peakPrice } : {}),
      })
      .eq("id", u.id);
    if (error) throw error;
  }
  for (const c of plan.close) {
    const { error } = await db
      .from("peg_events")
      .update({ ended_at: now, last_deviation_pct: c.lastDeviationPct, updated_at: now })
      .eq("id", c.id);
    if (error) throw error;
  }

  const emailed = await notify(db, plan.crossings, coins, now);

  const cutoff = new Date(Date.now() - SNAPSHOT_RETENTION_DAYS * 86_400_000).toISOString();
  const { error: pruneError } = await db.from("peg_snapshots").delete().lt("captured_at", cutoff);
  if (pruneError) throw pruneError;

  return {
    monitored: readings.length,
    eventsOpened: plan.open.length,
    eventsClosed: plan.close.length,
    crossings: plan.crossings.length,
    emailed,
  };
}

/** Snapshots from the last CLOSE_AFTER_MINUTES, paged to stay under PostgREST's row limit. */
async function recentSnapshots(db: Db, now: string) {
  const since = new Date(Date.parse(now) - CLOSE_AFTER_MINUTES * 60_000).toISOString();
  const rows: { stablecoinId: string; deviationPct: number; capturedAt: string }[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await db
      .from("peg_snapshots")
      .select("id, stablecoin_id, deviation_pct, captured_at")
      .gt("captured_at", since)
      .order("id")
      .range(from, from + page - 1);
    if (error) throw error;
    for (const r of data ?? []) {
      if (r.stablecoin_id) rows.push({ stablecoinId: r.stablecoin_id, deviationPct: Number(r.deviation_pct), capturedAt: r.captured_at });
    }
    if (!data || data.length < page) return rows;
  }
}

async function notify(db: Db, crossings: ReturnType<typeof planEvents>["crossings"], coins: Stablecoin[], now: string) {
  if (crossings.length === 0) return 0;
  const ids = [...new Set(crossings.map((c) => c.stablecoinId))];
  const { data: alerts, error } = await db
    .from("alerts")
    .select("id, email, stablecoin_id, threshold_pct, last_notified_at")
    .eq("active", true)
    .in("stablecoin_id", ids);
  if (error) throw error;

  const notifications = matchAlerts(
    crossings,
    (alerts ?? []).map((a) => ({ id: a.id, email: a.email, stablecoinId: a.stablecoin_id, thresholdPct: Number(a.threshold_pct),
      lastNotifiedAt: a.last_notified_at,
    })),
  );
  if (notifications.length === 0) return 0;

  const sent = await sendAlertEmails(notifications, coins);
  const deliveredIds = sent.flatMap((n) => n.alertIds);
  if (deliveredIds.length > 0) {
    const { error: markError } = await db.from("alerts").update({ last_notified_at: now }).in("id", deliveredIds);
    if (markError) console.error("alerts last_notified_at update failed", markError);
  }
  return sent.length;
}

/** Sends the emails through Resend. Returns the notifications that were accepted. */
async function sendAlertEmails(notifications: Notification[], coins: Stablecoin[]): Promise<Notification[]> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn(`peg alerts: ${notifications.length} email(s) not sent, RESEND_API_KEY or RESEND_FROM_EMAIL missing`);
    return [];
  }
  const resend = new Resend(apiKey);
  const byId = new Map(coins.map((c) => [c.id, c]));
  const base = siteUrl();
  const sent: Notification[] = [];

  // Resend's batch endpoint takes up to 100 emails per call.
  for (let i = 0; i < notifications.length; i += 100) {
    const chunk = notifications.slice(i, i + 100);
    const emails = chunk.map((n) => {
      const coin = byId.get(n.stablecoinId);
      const { subject, text, html } = buildAlertEmail({
        symbol: coin?.symbol ?? n.stablecoinId,
        name: coin?.name ?? n.stablecoinId,
        price: n.price,
        deviationPct: n.deviationPct,
        threshold: n.threshold,
        coinUrl: `${base}/monitor/${encodeURIComponent(n.stablecoinId)}`,
        manageUrl: `${base}/monitor#alerts`,
      });
      return { from, to: n.email, subject, text, html };
    });
    const res = await resend.batch.send(emails);
    if (res.error) console.error("peg alert emails failed", res.error);
    else sent.push(...chunk);
  }
  return sent;
}

// ---- Reads for the monitor pages ----

export interface PegStats {
  prices24h: number[];
  maxDev24h: number | null;
  maxDev7d: number | null;
}

export async function getPegStats(): Promise<Map<string, PegStats>> {
  const { data, error } = await createAdminClient().rpc("peg_stats");
  if (error) throw error;
  const rows = (data ?? []) as { stablecoin_id: string; prices_24h: number[] | null; max_dev_24h: number | null; max_dev_7d: number | null }[];
  return new Map(
    rows.map((r) => [
      r.stablecoin_id,
      {
        prices24h: (r.prices_24h ?? []).map(Number),
        maxDev24h: r.max_dev_24h === null ? null : Number(r.max_dev_24h),
        maxDev7d: r.max_dev_7d === null ? null : Number(r.max_dev_7d),
      },
    ]),
  );
}

export interface PegEvent {
  id: number;
  stablecoinId: string;
  symbol: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
  peakLevel: number;
  peakDeviationPct: number;
  peakPrice: number | null;
  lastDeviationPct: number;
}

export async function getPegEvents(opts: { stablecoinId?: string; days?: number } = {}): Promise<PegEvent[]> {
  const since = new Date(Date.now() - (opts.days ?? EVENT_HISTORY_DAYS) * 86_400_000).toISOString();
  let query = createAdminClient()
    .from("peg_events")
    .select("id, stablecoin_id, started_at, ended_at, peak_level, peak_deviation_pct, peak_price, last_deviation_pct, stablecoins(symbol, name)")
    // Include events that started earlier but were still open inside the window.
    .or(`started_at.gte.${since},ended_at.is.null,ended_at.gte.${since}`)
    .order("started_at", { ascending: false })
    .limit(1000);
  if (opts.stablecoinId) query = query.eq("stablecoin_id", opts.stablecoinId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((e) => {
    const coin = (Array.isArray(e.stablecoins) ? e.stablecoins[0] : e.stablecoins) as { symbol: string; name: string } | null;
    return {
      id: Number(e.id),
      stablecoinId: e.stablecoin_id,
      symbol: coin?.symbol ?? e.stablecoin_id,
      name: coin?.name ?? e.stablecoin_id,
      startedAt: e.started_at,
      endedAt: e.ended_at,
      peakLevel: Number(e.peak_level),
      peakDeviationPct: Number(e.peak_deviation_pct),
      peakPrice: e.peak_price === null ? null : Number(e.peak_price),
      lastDeviationPct: Number(e.last_deviation_pct),
    };
  });
}

export interface PegPoint {
  t: string;
  avg: number;
  min: number;
  max: number;
}

export async function getPegSeries(stablecoinId: string, hours: number, bucketMinutes: number): Promise<PegPoint[]> {
  const { data, error } = await createAdminClient().rpc("peg_series", {
    p_stablecoin: stablecoinId,
    p_hours: hours,
    p_bucket_minutes: bucketMinutes,
  });
  if (error) throw error;
  return ((data ?? []) as { bucket: string; avg_price: number; min_price: number; max_price: number }[]).map((r) => ({
    t: r.bucket,
    avg: Number(r.avg_price),
    min: Number(r.min_price),
    max: Number(r.max_price),
  }));
}
