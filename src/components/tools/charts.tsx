"use client";

import { useEffect, useRef } from "react";
import { formatPrice, formatUsdCompact } from "@/lib/format";
import { loadChart, type ChartInstance } from "@/lib/chartjs";
import { useTheme } from "@/lib/useTheme";


/** Series colours (CSS variables): up to 4 series, as the comparator allows. */
export const SERIES_COLORS = ["--chart", "--status-ok", "--fg", "--status-watch"];

export type ValueFormat = "price" | "pct" | "usd";

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const fmt = (f: ValueFormat, v: number) => (f === "price" ? formatPrice(v) : f === "pct" ? `${v.toFixed(2)}%` : formatUsdCompact(v));
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function baseFont() {
  return { family: getComputedStyle(document.body).getPropertyValue("--font-dm-mono") || "monospace", size: 11 };
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-4 rounded" style={{ background: `var(${i.color})` }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Multi-series line chart over time (timestamps in ms). */
export function LineChart({
  times,
  series,
  format,
  height = 280,
  reference,
  label,
}: {
  times: number[];
  series: { label: string; data: (number | null)[] }[];
  format: ValueFormat;
  height?: number;
  /** Dashed horizontal line, e.g. the $1 peg. */
  reference?: number;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();

  useEffect(() => {
    if (!ref.current || theme === null || times.length === 0) return;
    const muted = cssVar("--muted");
    const font = baseFont();
    let chart: ChartInstance | undefined;
    let cancelled = false;
    const canvas = ref.current;
    void loadChart().then((Chart) => {
      if (cancelled) return;
      chart = new Chart(canvas, {
      type: "line",
      data: {
        labels: times,
        datasets: [
          ...series.map((s, i) => ({
            label: s.label,
            data: s.data,
            borderColor: cssVar(SERIES_COLORS[i % SERIES_COLORS.length]),
            borderWidth: 1.75,
            pointRadius: 0,
            pointHoverRadius: 4,
            spanGaps: true,
            tension: 0.15,
          })),
          ...(reference !== undefined
            ? [{ label: "ref", data: times.map(() => reference), borderColor: muted, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, pointHoverRadius: 0 }]
            : []),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            grid: { display: false },
            border: { color: cssVar("--line") },
            ticks: { color: muted, font, maxRotation: 0, autoSkip: true, maxTicksLimit: 7, callback: (_, i) => dayFmt.format(times[i]) },
          },
          y: {
            grid: { color: cssVar("--line") },
            border: { display: false },
            ticks: { color: muted, font, maxTicksLimit: 6, callback: (v) => fmt(format, Number(v)) },
          },
        },
        plugins: {
          tooltip: {
            filter: (item) => item.dataset.label !== "ref",
            callbacks: {
              title: (items) => fullFmt.format(times[items[0].dataIndex]) + " UTC",
              label: (item) => ` ${item.dataset.label}: ${fmt(format, Number(item.raw))}`,
            },
          },
        },
      },
    });
    });
    return () => {
      cancelled = true;
      chart?.destroy();
    };
  }, [times, series, format, reference, theme]);

  return (
    <div style={{ height }} className="relative">
      <canvas ref={ref} role="img" aria-label={label} />
    </div>
  );
}

/** Scatter of price pairs, with the peg marked on both axes. */
export function ScatterChart({
  points,
  xLabel,
  yLabel,
  height = 320,
}: {
  points: { x: number; y: number }[];
  xLabel: string;
  yLabel: string;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();

  useEffect(() => {
    if (!ref.current || theme === null) return;
    const muted = cssVar("--muted");
    const font = baseFont();
    const axis = (title: string) => ({
      grid: { color: cssVar("--line") },
      border: { display: false },
      title: { display: true, text: title, color: muted, font },
      ticks: { color: muted, font, maxTicksLimit: 6, callback: (v: string | number) => formatPrice(Number(v)) },
    });
    let chart: ChartInstance | undefined;
    let cancelled = false;
    const canvas = ref.current;
    void loadChart().then((Chart) => {
      if (cancelled) return;
      chart = new Chart(canvas, {
      type: "scatter",
      data: { datasets: [{ data: points, backgroundColor: `${cssVar("--chart")}66`, pointRadius: 2.5, pointHoverRadius: 5 }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        scales: { x: axis(xLabel), y: axis(yLabel) },
        plugins: {
          tooltip: { callbacks: { label: (item) => ` ${xLabel} ${formatPrice(item.parsed.x)} · ${yLabel} ${formatPrice(item.parsed.y)}` } },
        },
      },
    });
    });
    return () => {
      cancelled = true;
      chart?.destroy();
    };
  }, [points, xLabel, yLabel, theme]);

  return (
    <div style={{ height }} className="relative">
      <canvas ref={ref} role="img" aria-label={`Scatter plot of ${xLabel} against ${yLabel} prices`} />
    </div>
  );
}

