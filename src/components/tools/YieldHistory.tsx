"use client";

import { useMemo, useState } from "react";
import type { YieldPoint } from "@/lib/yields/types";
import { LineChart } from "./charts";

const RANGES = { "30d": 30, "90d": 90, "1y": 365 } as const;

export function YieldHistory({ history }: { history: YieldPoint[] }) {
  const [range, setRange] = useState<keyof typeof RANGES>("90d");
  const points = useMemo(() => history.slice(-RANGES[range]), [history, range]);
  const times = useMemo(() => points.map((p) => Date.parse(p.date)), [points]);
  const apy = useMemo(() => [{ label: "APY", data: points.map((p) => p.apy) }], [points]);
  const tvl = useMemo(() => [{ label: "TVL", data: points.map((p) => p.tvlUsd) }], [points]);
  const btn = (on: boolean) => `rounded px-2 py-0.5 text-xs ${on ? "bg-fg text-bg" : "text-muted hover:text-fg"}`;
  if (history.length < 2) return <p className="text-sm text-muted">History is still loading for this pool (it fills in within a few hours).</p>;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1" role="group" aria-label="Range">
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={btn(range === r)}>
            {r}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">APY</p>
          <LineChart times={times} series={apy} format="pct" label="APY history" height={240} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">TVL</p>
          <LineChart times={times} series={tvl} format="usd" label="TVL history" height={240} />
        </div>
      </div>
    </div>
  );
}
