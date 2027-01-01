import { describe, expect, it } from "vitest";
import { confirmedLevel, levelOf, matchAlerts, planEvents, summarizeHistory, type ActiveEvent, type PegReading, type RecentHistory } from "./detect";
import { buildAlertEmail } from "./email";
import { riskScore } from "./risk";

const r = (stablecoinId: string, deviationPct: number): PegReading => ({ stablecoinId, deviationPct, price: 1 + deviationPct / 100 });

describe("levelOf", () => {
  it("returns the highest threshold strictly exceeded", () => {
    expect(levelOf(0.1)).toBe(0);
    expect(levelOf(-0.11)).toBe(0.1);
    expect(levelOf(0.5)).toBe(0.1);
    expect(levelOf(-0.7)).toBe(0.5);
    expect(levelOf(3)).toBe(1);
  });
});

const hist = (entries: Record<string, Partial<RecentHistory>>) =>
  new Map(Object.entries(entries).map(([id, h]) => [id, { prevDeviationPct: null, maxAbsPct: 0, count: 0, ...h }]));

describe("confirmedLevel", () => {
  it("needs two consecutive readings on the same side of the peg", () => {
    expect(confirmedLevel(-0.6, null)).toBe(0);
    expect(confirmedLevel(-0.6, 0.6)).toBe(0);
    expect(confirmedLevel(-0.6, -0.2)).toBe(0.1);
    expect(confirmedLevel(-1.5, -0.7)).toBe(0.5);
    expect(confirmedLevel(2, 3)).toBe(1);
  });
});

describe("planEvents", () => {
  it("ignores a single reading beyond the threshold", () => {
    const plan = planEvents([r("a", -0.6)], [], hist({ a: { prevDeviationPct: 0.02 } }));
    expect(plan).toEqual({ open: [], update: [], close: [], crossings: [] });
  });

  it("opens a confirmed event and reports every confirmed threshold", () => {
    const plan = planEvents([r("a", -0.6), r("b", 0.05)], [], hist({ a: { prevDeviationPct: -0.7 }, b: { prevDeviationPct: 0.2 } }));
    expect(plan.open).toEqual([{ stablecoinId: "a", peakLevel: 0.5, peakDeviationPct: -0.7, peakPrice: 0.993 }]);
    expect(plan.crossings.map((c) => c.threshold)).toEqual([0.1, 0.5]);
    expect(plan.update).toEqual([]);
    expect(plan.close).toEqual([]);
  });

  it("only reports new confirmed thresholds when an event escalates", () => {
    const active: ActiveEvent[] = [{ id: 7, stablecoinId: "a", peakLevel: 0.1, peakDeviationPct: -0.2 }];
    const plan = planEvents([r("a", -1.2)], active, hist({ a: { prevDeviationPct: -1.1, maxAbsPct: 1.1, count: 6 } }));
    expect(plan.crossings.map((c) => [c.eventId, c.threshold])).toEqual([
      [7, 0.5],
      [7, 1],
    ]);
    expect(plan.update[0]).toMatchObject({ id: 7, peakLevel: 1, peakDeviationPct: -1.2, lastDeviationPct: -1.2 });
  });

  it("tracks the raw peak but doesn't escalate on an unconfirmed spike", () => {
    const active: ActiveEvent[] = [{ id: 7, stablecoinId: "a", peakLevel: 0.1, peakDeviationPct: -0.2 }];
    const plan = planEvents([r("a", -1.2)], active, hist({ a: { prevDeviationPct: -0.15, count: 6 } }));
    expect(plan.crossings).toEqual([]);
    expect(plan.update).toEqual([{ id: 7, lastDeviationPct: -1.2, peakDeviationPct: -1.2, peakPrice: 0.988 }]);
  });

  it("keeps the peak when the deviation shrinks, and never re-alerts within an event", () => {
    const active: ActiveEvent[] = [{ id: 7, stablecoinId: "a", peakLevel: 0.5, peakDeviationPct: -0.8 }];
    const plan = planEvents([r("a", -0.3)], active, hist({ a: { prevDeviationPct: -0.6, maxAbsPct: 0.8, count: 6 } }));
    expect(plan.crossings).toEqual([]);
    expect(plan.update).toEqual([{ id: 7, lastDeviationPct: -0.3 }]);
  });

  it("closes only after 30 minutes back near the peg, with enough readings", () => {
    const active: ActiveEvent[] = [
      { id: 1, stablecoinId: "a", peakLevel: 0.1, peakDeviationPct: 0.2 },
      { id: 2, stablecoinId: "b", peakLevel: 0.1, peakDeviationPct: 0.2 },
      { id: 3, stablecoinId: "c", peakLevel: 0.1, peakDeviationPct: 0.2 },
      { id: 4, stablecoinId: "d", peakLevel: 0.1, peakDeviationPct: 0.2 },
    ];
    const plan = planEvents([r("a", 0.04), r("b", 0.04), r("c", 0.04), r("d", 0.08)], active, hist({
      a: { prevDeviationPct: 0.03, maxAbsPct: 0.12, count: 6 }, // dipped back out within the window
      b: { prevDeviationPct: 0.03, maxAbsPct: 0.04, count: 2 }, // not enough readings (data gap)
      c: { prevDeviationPct: 0.03, maxAbsPct: 0.04, count: 6 },
      d: { prevDeviationPct: 0.03, maxAbsPct: 0.04, count: 6 }, // current reading not under 0.05
    }));
    expect(plan.close).toEqual([{ id: 3, lastDeviationPct: 0.04 }]);
    expect(plan.update.map((u) => u.id)).toEqual([1, 2, 4]);
  });

  it("leaves events without a reading untouched", () => {
    const plan = planEvents([], [{ id: 1, stablecoinId: "a", peakLevel: 1, peakDeviationPct: 5 }]);
    expect(plan).toEqual({ open: [], update: [], close: [], crossings: [] });
  });
});

describe("summarizeHistory", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  const s = (stablecoinId: string, deviationPct: number, minsAgo: number) => ({
    stablecoinId,
    deviationPct,
    capturedAt: new Date(now - minsAgo * 60_000).toISOString(),
  });

  it("keeps the last 30 minutes and takes the latest reading as the previous one", () => {
    const h = summarizeHistory([s("a", 0.3, 35), s("a", -0.2, 20), s("a", 0.04, 5), s("a", 0.01, 10), s("b", 0.5, 15)], now);
    expect(h.get("a")).toEqual({ prevDeviationPct: 0.04, maxAbsPct: 0.2, count: 3 });
    // b's latest reading is too old to confirm a move.
    expect(h.get("b")).toEqual({ prevDeviationPct: null, maxAbsPct: 0.5, count: 1 });
  });
});

describe("matchAlerts", () => {
  const crossings = planEvents([r("a", -0.6)], [], hist({ a: { prevDeviationPct: -0.6 } })).crossings;
  const now = Date.parse("2026-01-01T12:00:00Z");

  it("sends one email per person and coin, at the highest subscribed threshold", () => {
    const n = matchAlerts(
      crossings,
      [
        { id: "1", email: "x@a.com", stablecoinId: "a", thresholdPct: 0.1 },
        { id: "2", email: "x@a.com", stablecoinId: "a", thresholdPct: 0.5 },
        { id: "3", email: "y@a.com", stablecoinId: "a", thresholdPct: 1 },
        { id: "4", email: "z@a.com", stablecoinId: "b", thresholdPct: 0.1 },
        { id: "5", email: null, stablecoinId: "a", thresholdPct: 0.1 },
      ],
      now,
    );
    expect(n).toEqual([{ email: "x@a.com", stablecoinId: "a", threshold: 0.5, deviationPct: -0.6, price: 0.994, alertIds: ["1", "2"] }]);
  });

  it("skips alerts emailed in the last 6 hours", () => {
    const n = matchAlerts(
      crossings,
      [
        { id: "1", email: "x@a.com", stablecoinId: "a", thresholdPct: 0.1, lastNotifiedAt: "2026-01-01T09:00:00Z" },
        { id: "2", email: "y@a.com", stablecoinId: "a", thresholdPct: 0.1, lastNotifiedAt: "2026-01-01T05:00:00Z" },
      ],
      now,
    );
    expect(n.map((x) => x.email)).toEqual(["y@a.com"]);
  });
});

describe("riskScore", () => {
  it("scores a large, stable fiat-backed coin as low", () => {
    const s = riskScore({ pegMechanism: "fiat-backed", marketCap: 100e9, supplyChange24hPct: 0.1, maxDeviation7dPct: 0.12, currentDeviationPct: -0.05 });
    expect(s).toEqual({ score: 5, band: "low", parts: { peg: 5, backing: 0, size: 0, supply: 0 } });
  });

  it("adds backing, size and supply-shock points", () => {
    const s = riskScore({ pegMechanism: "algorithmic", marketCap: 50e6, supplyChange24hPct: -12, maxDeviation7dPct: null, currentDeviationPct: 0.3 });
    expect(s.parts).toEqual({ peg: 12, backing: 30, size: 20, supply: 10 });
    expect(s.band).toBe("high");
  });

  it("caps the peg component at a 1% deviation", () => {
    expect(riskScore({ pegMechanism: "crypto-backed", marketCap: 5e8, supplyChange24hPct: 4, maxDeviation7dPct: 99, currentDeviationPct: -99 }).parts.peg).toBe(40);
  });
});

describe("buildAlertEmail", () => {
  it("includes the coin, deviation and links, and escapes HTML", () => {
    const e = buildAlertEmail({
      symbol: "USD<X>",
      name: "Test & Co",
      price: 0.9948,
      deviationPct: -0.52,
      threshold: 0.5,
      coinUrl: "https://stablelens.netlify.app/monitor/1",
      manageUrl: "https://stablelens.netlify.app/monitor#alerts",
    });
    expect(e.subject).toBe("USD<X> is -0.52% off its $1 peg");
    expect(e.text).toContain("0.52% below its $1 peg");
    expect(e.text).toContain("https://stablelens.netlify.app/monitor/1");
    expect(e.html).toContain("USD&lt;X&gt;");
    expect(e.html).toContain("Test &amp; Co");
    expect(e.html).not.toContain("USD<X>");
  });
});

describe("events table helpers", () => {
  it("formats durations", async () => {
    const { formatDuration } = await import("@/components/monitor/EventsTable");
    const t0 = "2026-01-01T00:00:00Z";
    expect(formatDuration(t0, "2026-01-01T00:42:00Z")).toBe("42 min");
    expect(formatDuration(t0, "2026-01-01T05:07:00Z")).toBe("5 h 7 min");
    expect(formatDuration(t0, "2026-01-04T03:00:00Z")).toBe("3 d 3 h");
    expect(formatDuration(t0, null, Date.parse("2026-01-01T00:10:00Z"))).toBe("10 min");
  });

  it("exports CSV with quoting", async () => {
    const { eventsToCsv } = await import("@/components/monitor/EventsTable");
    const csv = eventsToCsv([
      { id: 1, stablecoinId: "1", symbol: "USDX", name: 'Hex "Trust", USD', startedAt: "2026-01-01T00:00:00Z", endedAt: null, peakLevel: 1, peakDeviationPct: -2.5, peakPrice: 0.975 },
    ]);
    expect(csv.split("\n")).toEqual([
      "symbol,name,started_at,ended_at,peak_threshold_pct,peak_deviation_pct,peak_price",
      'USDX,"Hex ""Trust"", USD",2026-01-01T00:00:00Z,,1,-2.5,0.975',
    ]);
  });
});
