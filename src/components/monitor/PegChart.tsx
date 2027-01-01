"use client";

import { useEffect, useRef, useState } from "react";
import { type Plugin } from "chart.js";
import { formatPct, formatPrice } from "@/lib/format";
import { loadChart, type ChartInstance } from "@/lib/chartjs";
import { useTheme } from "@/lib/useTheme";


export interface SeriesPoint {
  t: string;
  avg: number;
  min: number;
  max: number;
}

type Range = "24h" | "7d";

const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const fullFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZoneName: "short",
});

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const crosshair: Plugin<"line"> = {
  id: "crosshair",
  afterDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements();
    if (!active?.length) return;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = cssVar("--line-strong");
    ctx.beginPath();
    ctx.moveTo(active[0].element.x, chartArea.top);
    ctx.lineTo(active[0].element.x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

/** Price vs the $1 peg, with the min–max range of each bucket shaded. */
export function PegChart({ series24h, series7d, symbol }: { series24h: SeriesPoint[]; series7d: SeriesPoint[]; symbol: string }) {
  const [range, setRange] = useState<Range>("24h");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const points = range === "24h" ? series24h : series7d;

  useEffect(() => {
    if (!canvasRef.current || points.length === 0 || theme === null) return;
    const line = cssVar("--chart");
    const muted = cssVar("--muted");
    const grid = cssVar("--line");
    const font = { family: getComputedStyle(document.body).getPropertyValue("--font-dm-mono") || "monospace", size: 11 };
    const lo = Math.min(...points.map((p) => p.min), 0.998);
    const hi = Math.max(...points.map((p) => p.max), 1.002);
    const pad = (hi - lo) * 0.1;

    let chart: ChartInstance | undefined;
    let cancelled = false;
    const canvas = canvasRef.current;
    void loadChart().then((Chart) => {
      if (cancelled) return;
      chart = new Chart(canvas, {
      type: "line",
      data: {
        labels: points.map((p) => p.t),
        datasets: [
          // Bucket max, filled down to the bucket min (next dataset) as a range band.
          { data: points.map((p) => p.max), borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: "+1", backgroundColor: `${line}22` },
          { data: points.map((p) => p.min), borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, fill: false },
          {
            data: points.map((p) => p.avg),
            borderColor: line,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: line,
            pointHoverBorderColor: cssVar("--surface"),
            pointHoverBorderWidth: 2,
            tension: 0.2,
          },
          // The $1 peg.
          { data: points.map(() => 1), borderColor: muted, borderWidth: 1, borderDash: [4, 4], pointRadius: 0, pointHoverRadius: 0 },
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
            border: { color: grid },
            ticks: {
              color: muted,
              font,
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: 7,
              callback(_, i) {
                const d = new Date(points[i].t);
                return range === "24h" ? timeFmt.format(d) : dayFmt.format(d);
              },
            },
          },
          y: {
            min: lo - pad,
            max: hi + pad,
            grid: { color: grid },
            border: { display: false },
            ticks: { color: muted, font, maxTicksLimit: 6, callback: (v) => `$${Number(v).toFixed(4)}` },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false,
            filter: (item) => item.datasetIndex === 2,
            backgroundColor: cssVar("--fg"),
            titleColor: cssVar("--bg"),
            bodyColor: cssVar("--bg"),
            titleFont: { ...font, weight: "normal" },
            bodyFont: { ...font, size: 12 },
            padding: 10,
            callbacks: {
              title: (items) => fullFmt.format(new Date(points[items[0].dataIndex].t)),
              label: (item) => {
                const p = points[item.dataIndex];
                const lines = [`${formatPrice(p.avg)}  (${formatPct((p.avg - 1) * 100)})`];
                if (p.max - p.min > 0.00005) lines.push(`range ${formatPrice(p.min)} – ${formatPrice(p.max)}`);
                return lines;
              },
            },
          },
        },
      },
      plugins: [crosshair],
    });
    });
    return () => {
      cancelled = true;
      chart?.destroy();
    };
  }, [points, theme, range]);

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Price vs peg</h2>
          <p className="text-sm text-muted">
            {symbol} price (line), range within each {range === "24h" ? "5 minutes" : "hour"} (band) and the $1 peg (dashed)
          </p>
        </div>
        <div role="group" aria-label="Period" className="flex rounded-md border border-line p-0.5">
          {(["24h", "7d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`rounded px-3 py-1 font-mono text-xs ${range === r ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}
            >
              {r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="relative h-72">
        {points.length < 2 ? (
          <p className="flex h-full items-center justify-center text-center text-sm text-muted">
            Not enough history yet. Prices are recorded every 5 minutes.
          </p>
        ) : (
          <canvas ref={canvasRef} role="img" aria-label={`${symbol} price against the $1 peg over the last ${range === "24h" ? "24 hours" : "7 days"}.`} />
        )}
      </div>
    </section>
  );
}
