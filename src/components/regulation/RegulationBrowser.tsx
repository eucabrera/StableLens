"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { REGIONS, type Region } from "@/lib/directory/countries";
import { STATUSES, STATUS_HINT, STATUS_LABEL, formatEventDate, jFlag, type Jurisdiction, type RegEvent, type RegStatus } from "@/lib/regulation/types";
import { RegulationMap, type RegulationMapProps } from "./RegulationMap";
import { RegStatusBadge } from "./StatusBadge";
import { Timeline } from "./Timeline";

interface Filters {
  status: RegStatus | null;
  region: Region | null;
  timeline: string | null;
}

function parse(params: URLSearchParams): Filters {
  const status = params.get("status");
  const region = params.get("region");
  const timeline = params.get("timeline");
  return {
    status: (STATUSES as readonly string[]).includes(status ?? "") ? (status as RegStatus) : null,
    region: (REGIONS as readonly string[]).includes(region ?? "") ? (region as Region) : null,
    timeline: timeline && /^[A-Z]{2}$/.test(timeline) ? timeline : null,
  };
}

export function RegulationBrowser({
  jurisdictions,
  events,
  map,
}: {
  jurisdictions: Jurisdiction[];
  events: RegEvent[];
  map: Pick<RegulationMapProps, "width" | "height" | "shapes" | "dots">;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() => parse(new URLSearchParams(searchParams.toString())));

  function update(next: Partial<Filters>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    const p = new URLSearchParams();
    if (merged.status) p.set("status", merged.status);
    if (merged.region) p.set("region", merged.region);
    if (merged.timeline) p.set("timeline", merged.timeline);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  const rows = useMemo(
    () => jurisdictions.filter((j) => (!filters.status || j.status === filters.status) && (!filters.region || j.region === filters.region)),
    [jurisdictions, filters.status, filters.region],
  );
  const visible = useMemo(() => new Set(rows.map((j) => j.code)), [rows]);
  const byCode = useMemo(() => Object.fromEntries(jurisdictions.map((j) => [j.code, j])), [jurisdictions]);
  const names = useMemo(() => Object.fromEntries(jurisdictions.map((j) => [j.code, j.name])), [jurisdictions]);
  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<RegStatus, number>;
    for (const j of jurisdictions) if (!filters.region || j.region === filters.region) c[j.status]++;
    return c;
  }, [jurisdictions, filters.region]);

  const chip = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${on ? "border-fg bg-surface-2 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;
  const select = "rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent";

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                title={STATUS_HINT[s]}
                aria-pressed={filters.status === s}
                onClick={() => update({ status: filters.status === s ? null : s })}
                className={chip(filters.status === s)}
              >
                <RegStatusBadge status={s} />
                <span className="font-mono text-muted">{counts[s]}</span>
              </button>
            ))}
          </div>
          <label className="ml-auto flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Region</span>
            <select value={filters.region ?? ""} onChange={(e) => update({ region: (e.target.value || null) as Region | null })} className={select}>
              <option value="">All</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mx-auto w-full max-w-4xl">
          <RegulationMap {...map} jurisdictions={byCode} visible={visible} selected={null} onSelect={(code) => router.push(`/regulation/${code}`)} />
        </div>
        <p className="text-xs text-muted">
          Click a country for details. EU member states share the EU&apos;s MiCA status; small jurisdictions are shown as dots. Grey countries are not
          tracked yet.
        </p>
      </section>

      <section className="flex flex-col gap-3" aria-label="Status by jurisdiction">
        <p className="text-sm text-muted" aria-live="polite">
          <span className="font-mono text-fg">{rows.length}</span> of {jurisdictions.length} jurisdictions
          {filters.status && ` · ${STATUS_LABEL[filters.status]}`}
          {filters.region && ` · ${filters.region}`}
          {(filters.status || filters.region) && (
            <button type="button" onClick={() => update({ status: null, region: null })} className="ml-3 underline hover:text-fg">
              Clear filters
            </button>
          )}
        </p>
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Jurisdiction</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Framework</th>
                <th className="px-4 py-2.5 font-medium">Regulator</th>
                <th className="px-4 py-2.5 font-medium">Effective</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.code} className="border-b border-line last:border-0 hover:bg-surface-2">
                  <td className="px-4 py-2.5">
                    <Link href={`/regulation/${j.code}`} className="font-medium hover:underline">
                      <span aria-hidden="true">{jFlag(j.code)}</span> {j.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <RegStatusBadge status={j.status} />
                  </td>
                  <td className="max-w-xs px-4 py-2.5 text-muted">{j.framework || "—"}</td>
                  <td className="max-w-[14rem] truncate px-4 py-2.5 text-muted" title={j.regulator ?? undefined}>
                    {j.regulator || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">{j.effectiveDate ? formatEventDate(j.effectiveDate) : "—"}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">
                    No jurisdictions match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Timeline events={events} names={names} jurisdiction={filters.timeline} onJurisdiction={(timeline) => update({ timeline })} />
    </div>
  );
}
