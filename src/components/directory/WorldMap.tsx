"use client";

import { countryName } from "@/lib/directory/countries";

export interface WorldMapProps {
  land: string;
  points: Record<string, [number, number]>;
  width: number;
  height: number;
  counts: Record<string, number>;
  selected: string | null;
  onSelect: (country: string | null) => void;
}

/** Bubble map: one circle per country, sized by number of companies. Click to filter. */
export function WorldMap({ land, points, width, height, counts, selected, onSelect }: WorldMapProps) {
  const entries = Object.entries(counts)
    .filter(([code]) => points[code])
    .sort((a, b) => b[1] - a[1]); // big bubbles first, small ones drawn on top
  const max = Math.max(1, ...entries.map(([, n]) => n));
  const radius = (n: number) => 5 + 17 * Math.sqrt(n / max);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="group" aria-label="Companies by country">
      <path d={land} fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth={0.5} />
      {entries.map(([code, n]) => {
        const [x, y] = points[code];
        const active = selected === code;
        const label = `${countryName(code)}: ${n} ${n === 1 ? "company" : "companies"}`;
        return (
          <g
            key={code}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={active}
            onClick={() => onSelect(active ? null : code)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(active ? null : code);
              }
            }}
            className="cursor-pointer outline-none [&:focus-visible>circle]:stroke-fg"
          >
            <title>{label}</title>
            <circle
              cx={x}
              cy={y}
              r={radius(n)}
              fill="var(--accent)"
              fillOpacity={selected && !active ? 0.25 : 0.75}
              stroke="var(--surface)"
              strokeWidth={active ? 3 : 1.5}
            />
            {radius(n) >= 11 && (
              <text x={x} y={y} dy="0.35em" textAnchor="middle" className="pointer-events-none fill-white font-mono text-[11px]">
                {n}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
