"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatPct, formatPrice } from "@/lib/format";

export interface EventRow {
  id: number;
  stablecoinId: string;
  symbol: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
  peakLevel: number;
  peakDeviationPct: number;
  peakPrice: number | null;
}

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  // Fixed zone: the table renders on the server and in the browser, which must match.
  timeZone: "UTC",
});

export function formatDuration(startIso: string, endIso: string | null, now = Date.now()): string {
  const mins = Math.max(0, Math.round(((endIso ? new Date(endIso).getTime() : now) - new Date(startIso).getTime()) / 60_000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 48) return `${h} h ${mins % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}

function csvCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function eventsToCsv(rows: EventRow[]): string {
  const header = ["symbol", "name", "started_at", "ended_at", "peak_threshold_pct", "peak_deviation_pct", "peak_price"];
  const lines = rows.map((r) =>
    [r.symbol, r.name, r.startedAt, r.endedAt, r.peakLevel, r.peakDeviationPct, r.peakPrice].map(csvCell).join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

export function EventsTable({ events, showCoin = true }: { events: EventRow[]; showCoin?: boolean }) {
  const [coin, setCoin] = useState("");
  const [minLevel, setMinLevel] = useState(0.1);
  const [status, setStatus] = useState<"all" | "active" | "resolved">("all");

  const coins = useMemo(
    () =>
      [...new Map(events.map((e) => [e.stablecoinId, `${e.symbol} — ${e.name}`])).entries()].sort((a, b) => a[1].localeCompare(b[1])),
    [events],
  );
  const rows = useMemo(
    () =>
      events.filter(
        (e) =>
          (!coin || e.stablecoinId === coin) &&
          e.peakLevel >= minLevel &&
          (status === "all" || (status === "active" ? e.endedAt === null : e.endedAt !== null)),
      ),
    [events, coin, minLevel, status],
  );

  function download() {
    const blob = new Blob([eventsToCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stablelens-peg-events-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const select = "rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {showCoin && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Stablecoin</span>
            <select value={coin} onChange={(e) => setCoin(e.target.value)} className={select}>
              <option value="">All</option>
              {coins.map(([id, symbol]) => (
                <option key={id} value={id}>
                  {symbol}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Peak beyond</span>
          <select value={minLevel} onChange={(e) => setMinLevel(Number(e.target.value))} className={select}>
            <option value={0.1}>±0.1%</option>
            <option value={0.5}>±0.5%</option>
            <option value={1}>±1%</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={select}>
            <option value="all">All</option>
            <option value="active">Ongoing</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>
        <button
          type="button"
          onClick={download}
          disabled={rows.length === 0}
          className="ml-auto rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>

      <div className="-mx-4 overflow-x-auto sm:-mx-5">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-y border-line text-xs text-muted">
            <tr>
              {showCoin && <th scope="col" className="py-2 pl-4 pr-3 text-left font-medium sm:pl-5">Name</th>}
              <th scope="col" className={`py-2 pr-3 text-left font-medium ${showCoin ? "pl-3" : "pl-4 sm:pl-5"}`}>Started (UTC)</th>
              <th scope="col" className="px-3 py-2 text-left font-medium">Duration</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Peak deviation</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Peak price</th>
              <th scope="col" className="py-2 pl-3 pr-4 text-left font-medium sm:pr-5">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                {showCoin && (
                  <td className="py-2.5 pl-4 pr-3 sm:pl-5">
                    <Link href={`/monitor/${encodeURIComponent(e.stablecoinId)}`} className="font-semibold hover:underline">
                      {e.symbol}
                    </Link>
                  </td>
                )}
                <td className={`py-2.5 pr-3 font-mono text-xs ${showCoin ? "pl-3" : "pl-4 sm:pl-5"}`}>{dateFmt.format(new Date(e.startedAt))}</td>
                <td className="px-3 py-2.5 font-mono text-xs">{formatDuration(e.startedAt, e.endedAt)}</td>
                <td className="px-3 py-2.5 text-right font-mono">
                  {formatPct(e.peakDeviationPct)} <span className="text-xs text-muted">(±{e.peakLevel}%)</span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono">{formatPrice(e.peakPrice)}</td>
                <td className="py-2.5 pl-3 pr-4 text-xs sm:pr-5">
                  {e.endedAt ? <span className="text-muted">Resolved</span> : <span className="font-medium text-accent-text">Ongoing</span>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={showCoin ? 6 : 5} className="px-5 py-10 text-center text-muted">
                  No peg events match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
