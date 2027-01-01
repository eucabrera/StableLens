"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { COUNTRIES, REGIONS, countryName, flag, regionOf, type Region } from "@/lib/directory/countries";
import {
  countByCountry,
  directoryFiltersToParams,
  EMPTY_FILTERS,
  filterCompanies,
  parseDirectoryFilters,
  type DirectoryFilters,
} from "@/lib/directory/filters";
import { CATEGORIES, CATEGORY_LABEL, type Company } from "@/lib/directory/types";
import { CompanyCard } from "./CompanyCard";
import { WorldMap } from "./WorldMap";

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

const SINCE_OPTIONS = [2024, 2022, 2020, 2017, 2010];

export function DirectoryBrowser({
  companies,
  symbolsBySlug,
  chainOptions,
  map,
}: {
  companies: Company[];
  symbolsBySlug: Record<string, string[]>;
  chainOptions: string[];
  map: { land: string; points: Record<string, [number, number]>; width: number; height: number };
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Local state is the source of truth so typing and checkboxes update synchronously;
  // the URL mirrors it (shareable, survives reload) and seeds it on first render.
  const [filters, setFilters] = useState(() => parseDirectoryFilters(new URLSearchParams(searchParams.toString())));
  const [showMap, setShowMap] = useState(true);

  const rows = useMemo(() => filterCompanies(companies, filters, symbolsBySlug), [companies, filters, symbolsBySlug]);
  // Map bubbles follow every filter except country/region, so the map stays a way to pick one.
  const mapCounts = useMemo(
    () => countByCountry(filterCompanies(companies, { ...filters, country: null, region: null }, symbolsBySlug)),
    [companies, filters, symbolsBySlug],
  );
  const countriesPresent = useMemo(
    () => [...new Set(companies.map((c) => c.country).filter((c): c is string => Boolean(c)))].sort((a, b) => (countryName(a) ?? a).localeCompare(countryName(b) ?? b)),
    [companies],
  );
  const noCountry = rows.filter((c) => !c.country).length;

  function update(next: Partial<DirectoryFilters>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    const qs = directoryFiltersToParams(merged).toString();
    // Native history keeps useSearchParams in sync without a server round trip.
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  const active =
    filters.q || filters.categories.length || filters.chains.length || filters.region || filters.country || filters.since;
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;
  const select = "rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent";

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
        <label className="relative block">
          <span className="sr-only">Search companies</span>
          <input
            type="search"
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Search by name, stablecoin, chain or keyword…"
            className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </label>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={filters.categories.includes(cat)}
              onClick={() => update({ categories: toggle(filters.categories, cat) })}
              className={chip(filters.categories.includes(cat))}
            >
              {CATEGORY_LABEL[cat]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Region</span>
            <select
              value={filters.region ?? ""}
              onChange={(e) => update({ region: (e.target.value || null) as Region | null, country: null })}
              className={select}
            >
              <option value="">All</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Country</span>
            <select value={filters.country ?? ""} onChange={(e) => update({ country: e.target.value || null, region: null })} className={select}>
              <option value="">All</option>
              {countriesPresent
                .filter((c) => !filters.region || regionOf(c) === filters.region)
                .map((c) => (
                  <option key={c} value={c}>
                    {flag(c)} {COUNTRIES[c]?.name ?? c}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Founded</span>
            <select value={filters.since ?? ""} onChange={(e) => update({ since: e.target.value ? Number(e.target.value) : null })} className={select}>
              <option value="">Any year</option>
              {SINCE_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y} or later
                </option>
              ))}
            </select>
          </label>
          <details className="relative">
            <summary className={`${select} cursor-pointer list-none`}>
              Chains{filters.chains.length ? ` (${filters.chains.length})` : ""} ▾
            </summary>
            <div className="absolute z-10 mt-1 grid w-64 grid-cols-2 gap-1 rounded-md border border-line bg-surface p-2 shadow-lg">
              {chainOptions.map((ch) => (
                <label key={ch} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-surface-2">
                  <input
                    type="checkbox"
                    checked={filters.chains.includes(ch)}
                    onChange={() => update({ chains: toggle(filters.chains, ch) })}
                    className="size-3.5 accent-[var(--accent)]"
                  />
                  {ch}
                </label>
              ))}
            </div>
          </details>
          {active ? (
            <button type="button" onClick={() => update(EMPTY_FILTERS)} className="pb-2 text-sm text-muted underline hover:text-fg">
              Clear filters
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            aria-expanded={showMap}
            className="ml-auto pb-2 text-sm text-muted hover:text-fg"
          >
            {showMap ? "Hide map" : "Show map"}
          </button>
        </div>

        {showMap && (
          <div className="flex flex-col gap-1 border-t border-line pt-4">
            <div className="mx-auto w-full max-w-3xl">
              <WorldMap {...map} counts={mapCounts} selected={filters.country} onSelect={(country) => update({ country, region: null })} />
            </div>
            <p className="text-xs text-muted">
              Headquarters by country. Click a bubble to filter.
              {noCountry > 0 && ` ${noCountry} of the companies shown have no country on file yet (many protocols are decentralized).`}
            </p>
          </div>
        )}
      </section>

      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted" aria-live="polite">
          <span className="font-mono text-fg">{rows.length}</span> of {companies.length} companies
          {filters.country && ` in ${countryName(filters.country)}`}
          {filters.region && ` in ${filters.region}`}
        </p>
        <Link href="/directory/submit" className="text-sm font-medium text-accent-text hover:underline">
          + Add your company
        </Link>
      </div>

      {rows.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((c) => (
            <CompanyCard key={c.slug} company={c} coins={symbolsBySlug[c.slug] ?? []} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-line bg-surface p-10 text-center text-muted">No companies match these filters.</p>
      )}
    </div>
  );
}
