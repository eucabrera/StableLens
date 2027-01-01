"use client";

import { useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { formatPct, formatUsdCompact } from "@/lib/format";
import type { ChainFlow } from "@/lib/flows/sources";

const PERIODS = [7, 30] as const;

/** Diverging bars: supply added (green, right) or removed (red, left) per chain. */
export function FlowsView({
  flows,
  coin,
  days,
  coins,
  latest,
  base,
}: {
  flows: ChainFlow[];
  coin: string;
  days: number;
  coins: { id: string; symbol: string }[];
  latest: string | null;
  base: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const shown = useMemo(() => flows.filter((f) => f.before !== null).slice(0, 20), [flows]);
  const max = Math.max(1, ...shown.map((f) => Math.abs(f.change)));
  const inflow = shown.filter((f) => f.change > 0).reduce((s, f) => s + f.change, 0);
  const outflow = shown.filter((f) => f.change < 0).reduce((s, f) => s + f.change, 0);

  function go(next: Record<string, string>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) p.set(k, v);
    start(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  }
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-xs ${on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={coin === "all"} onClick={() => go({ coin: "all" })} className={btn(coin === "all")}>
          Top {coins.length} combined
        </button>
        {coins.map((c) => (
          <button key={c.id} type="button" aria-pressed={coin === c.id} onClick={() => go({ coin: c.id })} className={btn(coin === c.id)}>
            {c.symbol}
          </button>
        ))}
        <span className="mx-2 h-5 w-px bg-line" />
        {PERIODS.map((d) => (
          <button key={d} type="button" aria-pressed={days === d} onClick={() => go({ days: String(d) })} className={btn(days === d)}>
            {d} days
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-bg p-6 text-center text-sm text-muted">
          Not enough history yet for this period. The first days of data fill in within a few hours of the update going live.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            {base} → {latest}: <span className="font-mono text-good">+{formatUsdCompact(inflow)}</span> added on growing chains,{" "}
            <span className="font-mono text-accent-text">{formatUsdCompact(outflow)}</span> on shrinking ones.
          </p>
          <ul className="flex flex-col gap-1.5">
            {shown.map((f) => {
              const w = (Math.abs(f.change) / max) * 50;
              const up = f.change >= 0;
              return (
                <li key={f.chain} className="grid grid-cols-[7rem_1fr_9rem] items-center gap-3 text-sm sm:grid-cols-[9rem_1fr_11rem]">
                  <span className="truncate font-medium" title={f.chain}>
                    {f.chain}
                  </span>
                  <span className="relative h-5 rounded bg-surface-2" aria-hidden="true">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
                    <span
                      className="absolute inset-y-0.5 rounded-sm"
                      style={{ [up ? "left" : "right"]: "50%", width: `${w}%`, background: up ? "var(--status-ok)" : "var(--status-off)" }}
                    />
                  </span>
                  <span className="text-right font-mono text-xs">
                    <span className={up ? "text-good" : "text-accent-text"}>
                      {up ? "+" : ""}
                      {formatUsdCompact(f.change)}
                    </span>
                    <span className="text-muted"> ({f.changePct !== null && f.changePct > 1000 ? "new" : formatPct(f.changePct, 1)})</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <details className="text-sm">
            <summary className="cursor-pointer text-muted hover:text-fg">Table view</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left">
                <thead className="text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-1.5 font-medium">Chain</th>
                    <th className="py-1.5 text-right font-medium">Supply {base}</th>
                    <th className="py-1.5 text-right font-medium">Supply {latest}</th>
                    <th className="py-1.5 text-right font-medium">Net change</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs">
                  {flows.map((f) => (
                    <tr key={f.chain} className="border-t border-line">
                      <td className="py-1.5 font-sans">{f.chain}</td>
                      <td className="py-1.5 text-right">{f.before === null ? "—" : formatUsdCompact(f.before)}</td>
                      <td className="py-1.5 text-right">{formatUsdCompact(f.now)}</td>
                      <td className="py-1.5 text-right">{f.before === null ? "—" : formatUsdCompact(f.change)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
