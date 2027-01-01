"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatAgo, formatPct, formatPrice, formatUsdCompact } from "@/lib/format";
import { RiskBadge, Sparkline, StatusBadge } from "./badges";
import type { MonitorRow } from "./types";

const PAGE = 25;

export function PegTable({ rows }: { rows: MonitorRow[] }) {
  const [onlyDeviations, setOnlyDeviations] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const sorted = useMemo(
    () =>
      rows
        .filter((r) => !onlyDeviations || r.status !== "ok")
        .sort((a, b) => Math.abs(b.deviationPct) - Math.abs(a.deviationPct) || b.marketCap - a.marketCap),
    [rows, onlyDeviations],
  );

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Deviations</h2>
          <p className="text-sm text-muted">USD stablecoins above $10M, largest deviation first</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={onlyDeviations}
            onChange={(e) => setOnlyDeviations(e.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Only beyond ±0.1%
        </label>
      </div>

      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-y border-line text-xs text-muted">
            <tr>
              <th scope="col" className="py-2 pl-4 pr-3 text-left font-medium sm:pl-5">Status</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Name</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Price</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Deviation</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Last 24h</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Max 24h</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Market cap</th>
              <th scope="col" className="py-2 pl-3 pr-4 text-left font-medium sm:pr-5">Risk</th>
            </tr>
          </thead>
          <tbody>
            {(showAll ? sorted : sorted.slice(0, PAGE)).map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                <td className="whitespace-nowrap py-2.5 pl-4 pr-3 sm:pl-5">
                  <StatusBadge status={r.status} />
                  {r.eventSince && <div className="mt-0.5 text-[11px] text-muted">since {formatAgo(r.eventSince)}</div>}
                </td>
                <td className="px-3 py-2.5">
                  <Link href={`/monitor/${encodeURIComponent(r.id)}`} className="group inline-flex items-center gap-2">
                    <span className="font-semibold group-hover:underline">{r.symbol}</span>
                    <span className="max-w-[12rem] truncate text-muted">{r.name}</span>
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-right font-mono">{formatPrice(r.price)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatPct(r.deviationPct)}</td>
                <td className="px-3 py-2.5">
                  <Sparkline prices={r.prices24h} status={r.status} />
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-muted">
                  {r.maxDev24h === null ? "—" : `±${r.maxDev24h.toFixed(2)}%`}
                </td>
                <td className="px-3 py-2.5 text-right font-mono">{formatUsdCompact(r.marketCap)}</td>
                <td className="py-2.5 pl-3 pr-4 sm:pr-5">
                  <RiskBadge risk={r.risk} />
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-muted">
                  Every monitored stablecoin is within ±0.1% of its peg.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {sorted.length > PAGE && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="self-center rounded-md border border-line px-4 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg"
        >
          {showAll ? "Show fewer" : `Show all ${sorted.length}`}
        </button>
      )}
    </section>
  );
}
