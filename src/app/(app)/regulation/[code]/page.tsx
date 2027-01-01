import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { NotLegalAdvice, Unavailable } from "@/components/regulation/Header";
import { RegStatusBadge } from "@/components/regulation/StatusBadge";
import { Timeline } from "@/components/regulation/Timeline";
import { getEvents, getJurisdiction } from "@/lib/regulation/data";
import { formatEventDate, jFlag, STATUS_HINT } from "@/lib/regulation/types";

export default function JurisdictionPage({ params }: PageProps<"/regulation/[code]">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link href="/regulation" className="text-sm text-muted hover:text-fg">
        ← Regulation
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Detail params={params} />
      </Suspense>
    </div>
  );
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function Detail({ params }: { params: PageProps<"/regulation/[code]">["params"] }) {
  const { code: raw } = await params;
  await connection();
  const code = raw.toUpperCase();
  let data;
  try {
    data = await Promise.all([getJurisdiction(code), getEvents(code)]);
  } catch (err) {
    console.error("jurisdiction read failed", err);
    return <Unavailable what="regulation tracker" />;
  }
  const [j, events] = data;
  if (!j || !j.summary) notFound();

  const facts: [string, React.ReactNode][] = [
    ["Framework", j.framework],
    ["Regulator", j.regulator],
    ["Effective", j.effectiveDate ? formatEventDate(j.effectiveDate) : null],
    ["Region", j.region],
  ];
  const sources = [...new Set([j.url, ...j.sources].filter((s): s is string => Boolean(s)))];

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">
            <span aria-hidden="true">{jFlag(j.code)}</span> {j.name}
          </h1>
          <span className="rounded-full border border-line bg-surface px-3 py-1">
            <RegStatusBadge status={j.status} />
          </span>
        </div>
        <p className="text-sm text-muted">{STATUS_HINT[j.status]}</p>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 md:col-span-2">
          <p className="leading-relaxed">{j.summary}</p>
          {j.nextStep && (
            <div className="rounded-md border border-line bg-bg p-3 text-sm">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">What&apos;s next</p>
              {j.nextStep}
            </div>
          )}
        </div>
        <dl className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 text-sm">
          {facts.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">{k}</dt>
              <dd>{v || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>

      {events.length > 0 && <Timeline events={events} names={{ [j.code]: j.name }} jurisdiction={null} />}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Sources</h2>
        {sources.length ? (
          <ul className="flex flex-col gap-1.5 text-sm">
            {sources.map((s) => (
              <li key={s}>
                <a href={s} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline">
                  {hostname(s)} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sources for this jurisdiction are still being verified.</p>
        )}
        <NotLegalAdvice reviewed={j.lastReviewed} />
      </section>
    </>
  );
}
