"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { formatUsdCompact } from "@/lib/format";
import { apyText, PROJECT_LABEL, YIELD_PROJECTS, poolTokens, type YieldPool, type YieldProject } from "@/lib/yields/types";

type Sort = "apy" | "tvl" | "apyMean30d";
const TVL_OPTIONS = [1e6, 10e6, 100e6];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function YieldsBrowser({ pools }: { pools: YieldPool[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [projects, setProjects] = useState<YieldProject[]>(() =>
    (params.get("protocol") ?? "").split(",").filter((p): p is YieldProject => (YIELD_PROJECTS as readonly string[]).includes(p)),
  );
  const [chain, setChain] = useState(params.get("chain") ?? "");
  const [token, setToken] = useState(params.get("token")?.toUpperCase() ?? "");
  const [singleOnly, setSingleOnly] = useState(params.get("single") === "1");
  const [minTvl, setMinTvl] = useState(Number(params.get("tvl")) || 1e6);
  const [sort, setSort] = useState<Sort>((["apy", "tvl", "apyMean30d"] as const).find((s) => s === params.get("sort")) ?? "tvl");

  function sync(next: Record<string, string | null>) {
    const p = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  const chains = useMemo(() => {
    const tvl = new Map<string, number>();
    for (const p of pools) tvl.set(p.chain, (tvl.get(p.chain) ?? 0) + p.tvlUsd);
    return [...tvl].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  }, [pools]);
  const tokens = useMemo(() => {
    const count = new Map<string, number>();
    for (const p of pools) for (const t of poolTokens(p.symbol)) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [pools]);

  const rows = useMemo(() => {
    const out = pools.filter(
      (p) =>
        (!projects.length || projects.includes(p.project)) &&
        (!chain || p.chain === chain) &&
        (!token || poolTokens(p.symbol).includes(token)) &&
        (!singleOnly || p.exposure === "single") &&
        p.tvlUsd >= minTvl,
    );
    const key = (p: YieldPool) => (sort === "tvl" ? p.tvlUsd : sort === "apy" ? (p.apy ?? -1) : (p.apyMean30d ?? -1));
    return out.sort((a, b) => key(b) - key(a));
  }, [pools, projects, chain, token, singleOnly, minTvl, sort]);

  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;
  const select = "rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent";
  const th = (key: Sort, label: string) => (
    <th className="px-3 py-2.5 text-right font-medium">
      <button
        type="button"
        onClick={() => {
          setSort(key);
          sync({ sort: key === "tvl" ? null : key });
        }}
        className={`uppercase tracking-wide ${sort === key ? "text-fg" : "hover:text-fg"}`}
        aria-pressed={sort === key}
      >
        {label}
        {sort === key ? " ↓" : ""}
      </button>
    </th>
  );

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Protocol">
          {YIELD_PROJECTS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={projects.includes(p)}
              onClick={() => {
                const next = toggle(projects, p);
                setProjects(next);
                sync({ protocol: next.join(",") || null });
              }}
              className={chip(projects.includes(p))}
            >
              {PROJECT_LABEL[p]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Stablecoin</span>
            <select value={token} onChange={(e) => (setToken(e.target.value), sync({ token: e.target.value || null }))} className={select}>
              <option value="">All</option>
              {tokens.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Chain</span>
            <select value={chain} onChange={(e) => (setChain(e.target.value), sync({ chain: e.target.value || null }))} className={select}>
              <option value="">All</option>
              {chains.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Min. TVL</span>
            <select
              value={minTvl}
              onChange={(e) => {
                setMinTvl(Number(e.target.value));
                sync({ tvl: Number(e.target.value) === 1e6 ? null : e.target.value });
              }}
              className={select}
            >
              {TVL_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {formatUsdCompact(v)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={singleOnly}
              onChange={(e) => (setSingleOnly(e.target.checked), sync({ single: e.target.checked ? "1" : null }))}
              className="size-3.5 accent-[var(--accent)]"
            />
            Single-asset only
          </label>
        </div>
      </section>

      <p className="text-sm text-muted" aria-live="polite">
        <span className="font-mono text-fg">{rows.length}</span> of {pools.length} pools
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">Pool</th>
              <th className="px-3 py-2.5 font-medium">Protocol</th>
              <th className="px-3 py-2.5 font-medium">Chain</th>
              {th("apy", "APY")}
              <th className="px-3 py-2.5 text-right font-medium">Base / rewards</th>
              {th("apyMean30d", "30d avg")}
              {th("tvl", "TVL")}
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.pool} className="border-b border-line last:border-0 hover:bg-surface-2">
                <td className="px-3 py-2.5">
                  <Link href={`/tools/yields/${p.pool}`} className="font-medium hover:underline">
                    {p.symbol}
                  </Link>
                  {p.poolMeta && <span className="ml-1.5 text-xs text-muted">{p.poolMeta}</span>}
                </td>
                <td className="px-3 py-2.5 text-muted">{PROJECT_LABEL[p.project]}</td>
                <td className="px-3 py-2.5 text-muted">{p.chain}</td>
                <td className="px-3 py-2.5 text-right font-mono font-medium">{apyText(p.apy)}</td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-muted">
                  {apyText(p.apyBase)} / {apyText(p.apyReward)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-muted">{apyText(p.apyMean30d)}</td>
                <td className="px-3 py-2.5 text-right font-mono">{formatUsdCompact(p.tvlUsd)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-muted">
                  No pools match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
