import { connection } from "next/server";
import { Suspense } from "react";
import { EventsTable } from "@/components/monitor/EventsTable";
import { MonitorHeader, Skeleton, Unavailable } from "@/components/monitor/MonitorHeader";
import { getMonitorData } from "@/lib/peg/data";

export default function EventsPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Suspense
        fallback={
          <>
            <MonitorHeader title="Peg monitor" active="events" />
            <Skeleton blocks={[120]} />
          </>
        }
      >
        <Events />
      </Suspense>
    </div>
  );
}

async function Events() {
  await connection();
  let data;
  try {
    data = await getMonitorData();
  } catch (err) {
    console.error("events data failed", err);
    return (
      <>
        <MonitorHeader title="Peg monitor" active="events" />
        <Unavailable />
      </>
    );
  }
  return (
    <>
      <MonitorHeader title="Peg monitor" updatedAt={data.updatedAt} hasHistory={data.hasHistory} active="events" />
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight">Peg events, last 90 days</h2>
          <p className="text-sm text-muted">
            A peg event starts when a monitored stablecoin stays beyond ±0.1% for two checks in a row (about 10 minutes) and ends after 30 minutes back within ±0.05%.
            Recording started when the monitor went live.
          </p>
        </div>
        {data.hasHistory ? (
          <EventsTable events={data.events} />
        ) : (
          <p className="py-8 text-center text-muted">Event history needs the database, which isn&apos;t reachable right now.</p>
        )}
      </section>
    </>
  );
}
