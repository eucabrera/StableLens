"use client";

import { useMemo, useState } from "react";
import { alignPair, correlationLabel, pearson, thin, type Series } from "@/lib/tools/stats";
import { ScatterChart } from "./charts";

const RANGES = { "7d": 7, "30d": 30, "90d": 90 } as const;

/** Cell background: forest for positive, vermilion for negative, stronger with |r|. */
function cellStyle(r: number | null): React.CSSProperties {
  if (r === null) return {};
  const color = r >= 0 ? "var(--status-ok)" : "var(--status-off)";
  return { background: `color-mix(in srgb, ${color} ${Math.round(Math.abs(r) * 70)}%, transparent)` };
}

export function CorrelationView({ coins }: { coins: { symbol: string; series: Series | null }[] }) {
  const [range, setRange] = useState<keyof typeof RANGES>("30d");
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const days = RANGES[range];
  const usable = coins.map((c) => c.series && c.series.length > 0);

  const matrix = useMemo(
    () =>
      coins.map((a, i) =>
        coins.map((b, j) => (i === j ? 1 : a.series && b.series ? pearson(alignPair(a.series, b.series, days)) : null)),
      ),
    [coins, days],
  );
  const [i, j] = pair[0] < coins.length && pair[1] < coins.length ? pair : [0, 1];
  const points = useMemo(() => {
    const a = coins[i]?.series, b = coins[j]?.series;
    if (!a || !b || i === j) return [];
    return thin(alignPair(a, b, days), 900).map(([x, y]) => ({ x, y }));
  }, [coins, i, j, days]);
  const btn = (on: boolean) => `rounded px-2 py-0.5 text-xs ${on ? "bg-fg text-bg" : "text-muted hover:text-fg"}`;
  const r = matrix[i]?.[j] ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex gap-1" role="group" aria-label="Period">
        {(Object.keys(RANGES) as (keyof typeof RANGES)[]).map((k) => (
          <button key={k} type="button" aria-pressed={range === k} onClick={() => setRange(k)} className={btn(range === k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[auto_1fr]">
        <div className="overflow-x-auto">
          <table className="border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th />
                {coins.map((c) => (
                  <th key={c.symbol} className="px-2 py-1 text-xs font-medium text-muted">
                    {c.symbol}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {coins.map((a, ri) => (
                <tr key={a.symbol}>
                  <th scope="row" className="pr-2 text-right text-xs font-medium text-muted">
                    {a.symbol}
                  </th>
                  {coins.map((b, ci) => {
                    const v = matrix[ri][ci];
                    const active = (ri === i && ci === j) || (ri === j && ci === i);
                    return (
                      <td key={b.symbol} className="p-0">
                        <button
                          type="button"
                          disabled={ri === ci || v === null}
                          onClick={() => setPair([ri, ci])}
                          title={`${a.symbol} vs ${b.symbol}: ${correlationLabel(v)}`}
                          aria-pressed={active}
                          style={ri === ci ? undefined : cellStyle(v)}
                          className={`size-14 rounded font-mono text-xs ${ri === ci ? "bg-surface-2 text-muted" : "hover:outline hover:outline-1 hover:outline-fg"} ${active ? "outline outline-2 outline-fg" : ""}`}
                        >
                          {v === null ? "—" : v.toFixed(2)}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 max-w-xs text-xs text-muted">
            Pearson correlation of hourly prices. Green: move together; red: move in opposite directions. Click a cell to plot the pair.
            {usable.some((u) => !u) && " Coins without CoinGecko price history show —."}
          </p>
        </div>
        <div className="min-w-0">
          {points.length ? (
            <>
              <p className="mb-2 text-sm">
                <span className="font-medium">
                  {coins[i].symbol} vs {coins[j].symbol}
                </span>
                <span className="text-muted">
                  {" "}
                  · r = <span className="font-mono">{r === null ? "—" : r.toFixed(2)}</span> · {correlationLabel(r)} · {points.length} hourly points
                </span>
              </p>
              <ScatterChart points={points} xLabel={coins[i].symbol} yLabel={coins[j].symbol} />
            </>
          ) : (
            <p className="text-sm text-muted">Pick two coins with price history to see the scatter plot.</p>
          )}
        </div>
      </div>
    </div>
  );
}
