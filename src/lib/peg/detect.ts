import { PEG_THRESHOLDS } from "@/lib/market/summary";

export type Threshold = (typeof PEG_THRESHOLDS)[number];
/** 0 = within ±0.1%; otherwise the highest threshold strictly exceeded. */
export type Level = 0 | Threshold;

/** An event closes once |deviation| stays under this for CLOSE_AFTER_MINUTES. */
export const CLOSE_BELOW_PCT = 0.05;
/** How long a coin must stay back near the peg before its event closes. */
export const CLOSE_AFTER_MINUTES = 30;
/** Readings (besides the current one) needed in that window to close: guards against gaps in the data. */
export const CLOSE_MIN_READINGS = 5;
/** The previous reading only confirms a move if it is this recent (one missed sync is tolerated). */
export const CONFIRM_WITHIN_MINUTES = 12;
/** The same alert is not emailed again within this window, even for a new event. */
export const ALERT_COOLDOWN_HOURS = 6;

export interface PegReading {
  stablecoinId: string;
  price: number;
  /** Signed deviation from the peg, in %. */
  deviationPct: number;
}

/** What the previous syncs saw for a coin (excluding the current reading). */
export interface RecentHistory {
  /** Deviation at the previous sync, or null if it is missing or older than CONFIRM_WITHIN_MINUTES. */
  prevDeviationPct: number | null;
  /** Largest |deviation| over the last CLOSE_AFTER_MINUTES. */
  maxAbsPct: number;
  /** Number of readings over the last CLOSE_AFTER_MINUTES. */
  count: number;
}

export interface ActiveEvent {
  id: number;
  stablecoinId: string;
  peakLevel: Threshold;
  peakDeviationPct: number;
}

export interface Crossing {
  stablecoinId: string;
  /** Existing event id, or null when the event is opened in this run. */
  eventId: number | null;
  threshold: Threshold;
  deviationPct: number;
  price: number;
}

export interface EventPlan {
  open: { stablecoinId: string; peakLevel: Threshold; peakDeviationPct: number; peakPrice: number }[];
  update: { id: number; lastDeviationPct: number; peakLevel?: Threshold; peakDeviationPct?: number; peakPrice?: number }[];
  close: { id: number; lastDeviationPct: number }[];
  /** Thresholds crossed upwards in this run; each fires at most once per event. */
  crossings: Crossing[];
}

export function levelOf(deviationPct: number): Level {
  const abs = Math.abs(deviationPct);
  let level: Level = 0;
  for (const t of PEG_THRESHOLDS) if (abs > t) level = t;
  return level;
}

/**
 * Level confirmed by two consecutive syncs: a threshold counts only if both
 * the current and the previous reading exceed it, on the same side of the peg.
 * One-off spikes (a single bad price) never open an event or send an alert.
 */
export function confirmedLevel(deviationPct: number, prevDeviationPct: number | null): Level {
  if (prevDeviationPct === null || Math.sign(deviationPct) !== Math.sign(prevDeviationPct)) return 0;
  return Math.min(levelOf(deviationPct), levelOf(prevDeviationPct)) as Level;
}

const EMPTY_HISTORY: RecentHistory = { prevDeviationPct: null, maxAbsPct: 0, count: 0 };

/**
 * Decides which peg events to open, update and close from this run's
 * readings and the recent history. Coins with an active event but no reading
 * (no price, or dropped below the size floor) are left untouched.
 */
export function planEvents(
  readings: PegReading[],
  active: ActiveEvent[],
  history: Map<string, RecentHistory> = new Map(),
): EventPlan {
  const activeByCoin = new Map(active.map((e) => [e.stablecoinId, e]));
  const plan: EventPlan = { open: [], update: [], close: [], crossings: [] };

  for (const r of readings) {
    const h = history.get(r.stablecoinId) ?? EMPTY_HISTORY;
    const level = confirmedLevel(r.deviationPct, h.prevDeviationPct);
    const event = activeByCoin.get(r.stablecoinId);
    const abs = Math.abs(r.deviationPct);

    if (!event) {
      if (level === 0) continue;
      // Peak = the larger of the two confirming readings.
      const prevAbs = Math.abs(h.prevDeviationPct ?? 0);
      const peakDeviationPct = abs >= prevAbs ? r.deviationPct : h.prevDeviationPct!;
      plan.open.push({ stablecoinId: r.stablecoinId, peakLevel: level, peakDeviationPct, peakPrice: 1 + peakDeviationPct / 100 });
      for (const t of PEG_THRESHOLDS) {
        if (t <= level) plan.crossings.push({ stablecoinId: r.stablecoinId, eventId: null, threshold: t, deviationPct: r.deviationPct, price: r.price });
      }
      continue;
    }

    if (abs < CLOSE_BELOW_PCT && h.maxAbsPct < CLOSE_BELOW_PCT && h.count >= CLOSE_MIN_READINGS) {
      plan.close.push({ id: event.id, lastDeviationPct: r.deviationPct });
      continue;
    }

    const update: EventPlan["update"][number] = { id: event.id, lastDeviationPct: r.deviationPct };
    if (abs > Math.abs(event.peakDeviationPct)) {
      update.peakDeviationPct = r.deviationPct;
      update.peakPrice = r.price;
    }
    if (level > event.peakLevel) {
      update.peakLevel = level as Threshold;
      for (const t of PEG_THRESHOLDS) {
        if (t > event.peakLevel && t <= level) {
          plan.crossings.push({ stablecoinId: r.stablecoinId, eventId: event.id, threshold: t, deviationPct: r.deviationPct, price: r.price });
        }
      }
    }
    plan.update.push(update);
  }

  return plan;
}

/** Builds each coin's RecentHistory from the snapshots of the last CLOSE_AFTER_MINUTES. */
export function summarizeHistory(
  snapshots: { stablecoinId: string; deviationPct: number; capturedAt: string }[],
  now = Date.now(),
): Map<string, RecentHistory> {
  const out = new Map<string, RecentHistory & { lastAt: number }>();
  const windowStart = now - CLOSE_AFTER_MINUTES * 60_000;
  for (const s of snapshots) {
    const at = Date.parse(s.capturedAt);
    if (at <= windowStart || at > now) continue;
    const h = out.get(s.stablecoinId) ?? { prevDeviationPct: null, maxAbsPct: 0, count: 0, lastAt: -Infinity };
    h.count += 1;
    h.maxAbsPct = Math.max(h.maxAbsPct, Math.abs(s.deviationPct));
    if (at > h.lastAt) {
      h.lastAt = at;
      h.prevDeviationPct = now - at <= CONFIRM_WITHIN_MINUTES * 60_000 ? s.deviationPct : null;
    }
    out.set(s.stablecoinId, h);
  }
  return new Map([...out].map(([id, h]) => [id, { prevDeviationPct: h.prevDeviationPct, maxAbsPct: h.maxAbsPct, count: h.count }]));
}

export interface AlertSubscription {
  id: string;
  email: string | null;
  stablecoinId: string;
  thresholdPct: number;
  lastNotifiedAt?: string | null;
}

export interface Notification {
  email: string;
  stablecoinId: string;
  /** Highest threshold crossed that this person subscribed to. */
  threshold: Threshold;
  deviationPct: number;
  price: number;
  alertIds: string[];
}

/**
 * One email per person and coin per run, for the highest threshold they
 * subscribed to. Alerts emailed within ALERT_COOLDOWN_HOURS are skipped.
 */
export function matchAlerts(crossings: Crossing[], alerts: AlertSubscription[], now = Date.now()): Notification[] {
  const cooldownStart = now - ALERT_COOLDOWN_HOURS * 3_600_000;
  const byKey = new Map<string, Notification>();
  for (const c of crossings) {
    for (const a of alerts) {
      if (!a.email || a.stablecoinId !== c.stablecoinId || Number(a.thresholdPct) !== c.threshold) continue;
      if (a.lastNotifiedAt && Date.parse(a.lastNotifiedAt) > cooldownStart) continue;
      const key = `${a.email}|${c.stablecoinId}`;
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, { email: a.email, stablecoinId: c.stablecoinId, threshold: c.threshold, deviationPct: c.deviationPct, price: c.price, alertIds: [a.id] });
      } else {
        prev.alertIds.push(a.id);
        if (c.threshold > prev.threshold) prev.threshold = c.threshold;
      }
    }
  }
  return [...byKey.values()];
}
