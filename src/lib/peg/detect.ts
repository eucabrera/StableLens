import { PEG_THRESHOLDS } from "@/lib/market/summary";

export type Threshold = (typeof PEG_THRESHOLDS)[number];
/** 0 = within ±0.1%; otherwise the highest threshold strictly exceeded. */
export type Level = 0 | Threshold;

/** An event closes once |deviation| is back under this (hysteresis against noise at 0.1%). */
export const CLOSE_BELOW_PCT = 0.05;

export interface PegReading {
  stablecoinId: string;
  price: number;
  /** Signed deviation from the peg, in %. */
  deviationPct: number;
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
 * Decides which peg events to open, update and close from this run's
 * readings. Coins with an active event but no reading (no price, or dropped
 * below the size floor) are left untouched rather than closed.
 */
export function planEvents(readings: PegReading[], active: ActiveEvent[]): EventPlan {
  const activeByCoin = new Map(active.map((e) => [e.stablecoinId, e]));
  const plan: EventPlan = { open: [], update: [], close: [], crossings: [] };

  for (const r of readings) {
    const level = levelOf(r.deviationPct);
    const event = activeByCoin.get(r.stablecoinId);
    const abs = Math.abs(r.deviationPct);

    if (!event) {
      if (level === 0) continue;
      plan.open.push({ stablecoinId: r.stablecoinId, peakLevel: level, peakDeviationPct: r.deviationPct, peakPrice: r.price });
      for (const t of PEG_THRESHOLDS) {
        if (t <= level) plan.crossings.push({ stablecoinId: r.stablecoinId, eventId: null, threshold: t, deviationPct: r.deviationPct, price: r.price });
      }
      continue;
    }

    if (abs < CLOSE_BELOW_PCT) {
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

export interface AlertSubscription {
  id: string;
  email: string | null;
  stablecoinId: string;
  thresholdPct: number;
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

/** One email per person and coin per run, for the highest threshold they subscribed to. */
export function matchAlerts(crossings: Crossing[], alerts: AlertSubscription[]): Notification[] {
  const byKey = new Map<string, Notification>();
  for (const c of crossings) {
    for (const a of alerts) {
      if (!a.email || a.stablecoinId !== c.stablecoinId || Number(a.thresholdPct) !== c.threshold) continue;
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
