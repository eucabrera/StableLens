"use client";

import { useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { EMPTY_LIBRARY_FILTERS, filterLibrary, libraryFiltersToParams, libraryTopics, parseLibraryFilters, type LibraryFilters } from "@/lib/research/filters";
import { CATEGORY_LABEL, RESEARCH_CATEGORIES, topicLabel, type ResearchItem } from "@/lib/research/types";

const SINCE_OPTIONS = [2026, 2025, 2023, 2020];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function LibraryBrowser({ items }: { items: ResearchItem[] }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState(() => parseLibraryFilters(new URLSearchParams(searchParams.toString())));
  const rows = useMemo(() => filterLibrary(items, filters), [items, filters]);
  const topics = useMemo(() => libraryTopics(items), [items]);
  const counts = useMemo(() => {
    const base = filterLibrary(items, { ...filters, categories: [] });
    return Object.fromEntries(RESEARCH_CATEGORIES.map((c) => [c, base.filter((i) => i.category === c).length]));
  }, [items, filters]);

  function update(next: Partial<LibraryFilters>) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    const qs = libraryFiltersToParams(merged).toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  const active = filters.q || filters.categories.length || filters.topic || filters.since;
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs ${on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;
  const select = "rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent";

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
        <label className="block">
          <span className="sr-only">Search the library</span>
          <input
            type="search"
            value={filters.q}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Search titles, authors, publishers and summaries…"
            className="w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
          {RESEARCH_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={filters.categories.includes(c)}
              onClick={() => update({ categories: toggle(filters.categories, c) })}
              className={chip(filters.categories.includes(c))}
            >
              {CATEGORY_LABEL[c]} <span className="font-mono opacity-70">{counts[c]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Topic</span>
            <select value={filters.topic ?? ""} onChange={(e) => update({ topic: e.target.value || null })} className={select}>
              <option value="">All topics</option>
              {topics.map(({ topic, count }) => (
                <option key={topic} value={topic}>
                  {topicLabel(topic)} ({count})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Published</span>
            <select value={filters.since ?? ""} onChange={(e) => update({ since: e.target.value ? Number(e.target.value) : null })} className={select}>
              <option value="">Any year</option>
              {SINCE_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y} or later
                </option>
              ))}
            </select>
          </label>
          {active ? (
            <button type="button" onClick={() => update(EMPTY_LIBRARY_FILTERS)} className="pb-2 text-sm text-muted underline hover:text-fg">
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      <p className="text-sm text-muted" aria-live="polite">
        <span className="font-mono text-fg">{rows.length}</span> of {items.length} resources
      </p>

      {rows.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.slug} className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span className="rounded border border-line px-1.5 py-px uppercase tracking-wide">{CATEGORY_LABEL[r.category]}</span>
                <span className="font-mono">{r.year ?? "Live"}</span>
              </div>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold leading-snug hover:underline">
                {r.title} <span className="text-muted">↗</span>
              </a>
              <p className="text-xs text-muted">{[r.authors, r.publisher !== r.authors ? r.publisher : null].filter(Boolean).join(" · ")}</p>
              {r.summary && <p className="text-sm leading-relaxed">{r.summary}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                {r.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => update({ topic: filters.topic === t ? null : t })}
                    aria-pressed={filters.topic === t}
                    className={`rounded px-1.5 py-0.5 text-[11px] ${filters.topic === t ? "bg-fg text-bg" : "bg-surface-2 text-muted hover:text-fg"}`}
                  >
                    {topicLabel(t)}
                  </button>
                ))}
                <span className="ml-auto text-[11px] text-muted">{hostname(r.url)}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-line bg-surface p-10 text-center text-muted">No resources match these filters.</p>
      )}
    </div>
  );
}
