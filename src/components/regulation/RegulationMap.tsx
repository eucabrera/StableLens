"use client";

import { STATUS_FILL, STATUS_LABEL, type Jurisdiction, type RegStatus } from "@/lib/regulation/types";

export interface RegulationMapProps {
  width: number;
  height: number;
  shapes: { id: string; name: string; code: string | null; d: string }[];
  dots: { code: string; x: number; y: number }[];
  jurisdictions: Record<string, Pick<Jurisdiction, "name" | "status">>;
  /** Jurisdictions hidden by the current filters are drawn faded. */
  visible: Set<string>;
  selected: string | null;
  onSelect: (code: string) => void;
}

/** Choropleth: tracked jurisdictions coloured by status; EU members share the EU status; small ones are dots. */
export function RegulationMap({ width, height, shapes, dots, jurisdictions, visible, selected, onSelect }: RegulationMapProps) {
  const interactive = (code: string | null) => (code && jurisdictions[code] ? code : null);
  const props = (code: string) => {
    const j = jurisdictions[code];
    const label = `${j.name}: ${STATUS_LABEL[j.status]}`;
    return {
      role: "button",
      tabIndex: 0,
      "aria-label": label,
      onClick: () => onSelect(code),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(code);
        }
      },
      className: "cursor-pointer outline-none hover:opacity-80 focus-visible:[&>*]:stroke-fg",
      label,
    };
  };
  const fill = (status: RegStatus, code: string) => {
    const f = STATUS_FILL[status];
    return { fill: f.color, fillOpacity: visible.has(code) ? f.opacity : f.opacity * 0.25 };
  };
  // EU member shapes are one keyboard target: only the first gets tabIndex.
  const firstEu = shapes.find((s) => s.code === "EU")?.id;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="group" aria-label="Stablecoin regulation by jurisdiction">
      {shapes.map((s) => {
        const code = interactive(s.code);
        if (!code) return <path key={s.id} d={s.d} fill="var(--surface-2)" stroke="var(--line-strong)" strokeWidth={0.4} />;
        const { label, ...p } = props(code);
        const tabIndex = code === "EU" && s.id !== firstEu ? -1 : 0;
        return (
          <g key={s.id} {...p} tabIndex={tabIndex}>
            <title>{code === "EU" ? `${s.name} (EU) — ${label}` : label}</title>
            <path
              d={s.d}
              {...fill(jurisdictions[code].status, code)}
              stroke={selected === code ? "var(--fg)" : "var(--surface)"}
              strokeWidth={selected === code ? 1.5 : 0.5}
            />
          </g>
        );
      })}
      {dots.map(({ code, x, y }) => {
        if (!jurisdictions[code]) return null;
        const { label, ...p } = props(code);
        return (
          <g key={code} {...p}>
            <title>{label}</title>
            <circle cx={x} cy={y} r={5} {...fill(jurisdictions[code].status, code)} stroke={selected === code ? "var(--fg)" : "var(--surface)"} strokeWidth={1.5} />
          </g>
        );
      })}
    </svg>
  );
}
