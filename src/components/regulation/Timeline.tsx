"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatEventDate, INTERNATIONAL, jFlag, KIND_LABEL, type RegEvent } from "@/lib/regulation/types";

const KIND_DOT: Record<string, string> = {
  law: "bg-[var(--status-ok)]",
  regulation: "bg-[var(--status-ok)]",
  licensing: "bg-[var(--status-ok)]",
  consultation: "bg-[var(--status-watch)]",
  guidance: "bg-[var(--status-watch)]",
  standard: "bg-fg",
  enforcement: "bg-[var(--status-off)]",
  market: "bg-[var(--status-off)]",
};

/**
 * Horizontal, scrollable timeline grouped by year. Opens scrolled to the most recent events.
 * `names` maps jurisdiction codes to display names; events from "XX" are international bodies.
 */
export function Timeline({
  events,
  names,
  jurisdiction,
  onJurisdiction,
}: {
  events: RegEvent[];
  names: Record<string, string>;
  jurisdiction: string | null;
  onJurisdiction?: (code: string | null) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => (jurisdiction ? events.filter((e) => e.jurisdiction === jurisdiction) : events), [events, jurisdiction]);
  const years = useMemo(() => {
    const byYear = new Map<string, RegEvent[]>();
    for (const e of shown) byYear.set(e.date.slice(0, 4), [...(byYear.get(e.date.slice(0, 4)) ?? []), e]);
    return [...byYear];
  }, [shown]);
  const label = (code: string) => (code === INTERNATIONAL ? "International bodies" : (names[code] ?? code));
  const present = [...new Set(events.map((e) => e.jurisdiction))].sort((a, b) => label(a).localeCompare(label(b)));
  const [edges, setEdges] = useState({ start: true, end: true });

  function updateEdges() {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
    updateEdges();
  }, [shown]);

  const scrollBy = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * 480, behavior: "smooth" });
  const arrow = "rounded-md border border-line px-2 py-1 text-sm text-muted hover:text-fg disabled:opacity-40";

  return (
    <section className="flex flex-col gap-3" aria-label="Timeline of regulatory events">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold tracking-tight">Timeline</h2>
          <p className="text-sm text-muted">
            <span className="font-mono text-fg">{shown.length}</span> key events since 2020
          </p>
        </div>
        {onJurisdiction && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Jurisdiction</span>
            <select
              value={jurisdiction ?? ""}
              onChange={(e) => onJurisdiction(e.target.value || null)}
              className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent"
            >
              <option value="">All</option>
              {present.map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="ml-auto flex gap-1.5">
          <button type="button" className={arrow} onClick={() => scrollBy(-1)} disabled={edges.start} aria-label="Earlier events">
            ←
          </button>
          <button type="button" className={arrow} onClick={() => scrollBy(1)} disabled={edges.end} aria-label="Later events">
            →
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-line bg-surface p-6 text-center text-sm text-muted">No events for this jurisdiction yet.</p>
      ) : (
        <div ref={scroller} onScroll={updateEdges} className="overflow-x-auto rounded-lg border border-line bg-surface" tabIndex={0} aria-label="Scrollable timeline">
          <ol className="flex w-max gap-6 p-4">
            {years.map(([year, list]) => (
              <li key={year} className="flex flex-col gap-2">
                <p className="sticky left-4 w-max font-mono text-sm font-medium">{year}</p>
                <ol className="flex gap-3 border-t-2 border-line-strong pt-3">
                  {list.map((e) => (
                    <li key={e.slug} className="relative flex w-60 shrink-0 flex-col gap-1.5 rounded-md border border-line bg-bg p-3">
                      <span aria-hidden="true" className={`absolute -top-[19px] left-3 size-2.5 rounded-full ${KIND_DOT[e.kind] ?? "bg-muted"}`} />
                      <div className="flex items-center justify-between gap-2 text-xs text-muted">
                        <time dateTime={e.date} className="font-mono">
                          {formatEventDate(e.date, e.precision)}
                        </time>
                        <span>{KIND_LABEL[e.kind]}</span>
                      </div>
                      <p className="text-sm font-medium leading-snug">{e.title}</p>
                      {e.description && <p className="line-clamp-4 text-xs leading-relaxed text-muted">{e.description}</p>}
                      <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs">
                        {e.jurisdiction === INTERNATIONAL ? (
                          <span className="text-muted">🌐 International</span>
                        ) : names[e.jurisdiction] ? (
                          <Link href={`/regulation/${e.jurisdiction}`} className="text-muted hover:text-fg hover:underline">
                            {jFlag(e.jurisdiction)} {names[e.jurisdiction]}
                          </Link>
                        ) : (
                          <span className="text-muted">{e.jurisdiction}</span>
                        )}
                        {e.url && (
                          <a href={e.url} target="_blank" rel="noopener noreferrer" className="font-medium text-accent-text hover:underline">
                            Source ↗
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

