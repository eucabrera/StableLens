import { STATUS_HINT, STATUS_LABEL, type PegStatus } from "@/lib/peg/status";
import type { RiskScore } from "@/lib/peg/risk";

const STATUS_STYLE: Record<PegStatus, { dot: string; text: string; icon: string }> = {
  ok: { dot: "bg-[var(--status-ok)]", text: "text-good", icon: "●" },
  watch: { dot: "bg-[var(--status-watch)]", text: "text-[var(--status-watch-text)]", icon: "▲" },
  off: { dot: "bg-[var(--status-off)]", text: "text-accent-text", icon: "■" },
};

/** Traffic light: color + shape + label, never color alone. */
export function StatusBadge({ status }: { status: PegStatus | null }) {
  if (!status) return <span className="text-muted">—</span>;
  const s = STATUS_STYLE[status];
  return (
    <span title={STATUS_HINT[status]} className={`inline-flex items-center gap-1.5 text-xs font-medium ${s.text}`}>
      <span aria-hidden="true" className={`inline-flex size-4 items-center justify-center rounded-full text-[8px] leading-none text-white ${s.dot}`}>
        {s.icon}
      </span>
      {STATUS_LABEL[status]}
    </span>
  );
}

const RISK_STYLE = {
  low: "border-line text-muted",
  medium: "border-[var(--status-watch)] text-[var(--status-watch-text)]",
  high: "border-accent-text text-accent-text",
} as const;

export function RiskBadge({ risk }: { risk: RiskScore }) {
  const { peg, backing, size, supply } = risk.parts;
  return (
    <span
      title={`Risk ${risk.score}/100 — peg ${peg}, backing ${backing}, size ${size}, supply ${supply}. See "How the risk score works".`}
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-px font-mono text-[10px] uppercase ${RISK_STYLE[risk.band]}`}
    >
      {risk.band} <span className="opacity-70">{risk.score}</span>
    </span>
  );
}

/** 24h price line with the $1 reference. Pure SVG so it renders on the server. */
export function Sparkline({ prices, status }: { prices: number[]; status: PegStatus | null }) {
  if (prices.length < 2) return <span className="text-xs text-muted">No history yet</span>;
  const w = 96;
  const h = 24;
  const lo = Math.min(...prices, 0.999);
  const hi = Math.max(...prices, 1.001);
  const y = (p: number) => h - 2 - ((p - lo) / (hi - lo)) * (h - 4);
  const x = (i: number) => (i / (prices.length - 1)) * w;
  const d = prices.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join("");
  const stroke = status === "off" ? "var(--status-off)" : status === "watch" ? "var(--status-watch)" : "var(--muted)";
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="overflow-visible">
      <line x1={0} x2={w} y1={y(1)} y2={y(1)} stroke="var(--line-strong)" strokeDasharray="2 2" strokeWidth={1} />
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}
