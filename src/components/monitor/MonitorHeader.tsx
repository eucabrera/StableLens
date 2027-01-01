import Link from "next/link";
import { formatAgo } from "@/lib/format";

/** Shared header for the monitor pages: title, freshness and section tabs. */
export function MonitorHeader({
  title,
  updatedAt,
  hasHistory,
  active,
  back,
}: {
  title: React.ReactNode;
  updatedAt?: string | null;
  hasHistory?: boolean;
  active?: "overview" | "events";
  back?: boolean;
}) {
  const tab = (href: string, label: string, key: "overview" | "events") => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`border-b-2 px-1 pb-2 text-sm ${active === key ? "border-accent font-medium text-fg" : "border-transparent text-muted hover:text-fg"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="flex flex-col gap-3">
      {back && (
        <Link href="/monitor" className="text-sm text-muted hover:text-fg">
          ← Peg monitor
        </Link>
      )}
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        <p className="min-h-5 text-sm text-muted">
          {updatedAt !== undefined && (
            <>
              {updatedAt ? `Prices updated ${formatAgo(updatedAt)}` : "Live prices"} · checked every 5 minutes
              {hasHistory === false && <span className="ml-2">· History and alerts need the database</span>}
            </>
          )}
        </p>
      </div>
      {active && (
        <nav className="flex gap-5 border-b border-line">
          {tab("/monitor", "Live deviations", "overview")}
          {tab("/monitor/events", "Event history", "events")}
        </nav>
      )}
    </div>
  );
}

export function Unavailable() {
  return (
    <p className="rounded-lg border border-line bg-surface p-6 text-muted">
      Peg data is unavailable right now. Please try again in a few minutes.
    </p>
  );
}

export function Skeleton({ blocks = [24, 96] }: { blocks?: number[] }) {
  return (
    <>
      {blocks.map((h, i) => (
        <div key={i} style={{ height: `${h * 4}px` }} className="animate-pulse rounded-lg border border-line bg-surface" />
      ))}
    </>
  );
}
