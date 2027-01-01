"use client";

import { useMemo, useState } from "react";
import type { Series } from "@/lib/tools/stats";
import { Legend, LineChart, SERIES_COLORS } from "./charts";

const RANGES = { "7d": 7, "30d": 30, "90d": 90 } as const;
const DAY = 86_400_000;

/** Overlaid price history (daily closes for 90d, hourly for shorter ranges) of the compared coins. */
export function ComparePriceChart({ series }: { series: { symbol: string; data: Series | null }[] }) {
  const [range, setRange] = useState<keyof typeof RANGES>("30d");
  const { times, lines } = useMemo(() => {
    const days = RANGES[range];
    const bucket = days > 30 ? 6 * 3_600_000 : 3_600_000;
    const latest = Math.max(...series.flatMap((s) => (s.data?.length ? [s.data[s.data.length - 1][0]] : [0])));
    const since = latest - days * DAY;
    const maps = series.map((s) => {
      const m = new Map<number, number>();
      for (const [t, p] of s.data ?? []) if (t > since) m.set(Math.floor(t / bucket) * bucket, p);
      return m;
    });
    const times = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
    return { times, lines: series.map((s, i) => ({ label: s.symbol, data: times.map((t) => maps[i].get(t) ?? null) })) };
  }, [series, range]);
  const btn = (on: boolean) => `rounded px-2 py-0.5 text-xs ${on ? "bg-fg text-bg" : "text-muted hover:text-fg"}`;

  if (!times.length) return <p className="text-sm text-muted">No price history available for these coins.</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Legend items={series.map((s, i) => ({ label: s.symbol, color: SERIES_COLORS[i] }))} />
        <div className="flex gap-1" role="group" aria-label="Range">
          {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={btn(range === r)}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <LineChart times={times} series={lines} format="price" reference={1} label="Price history of the compared stablecoins" />
    </div>
  );
}
