import { connection } from "next/server";
import { Suspense } from "react";
import { AlertsPanel } from "@/components/monitor/AlertsPanel";
import { MonitorHeader, Skeleton, Unavailable } from "@/components/monitor/MonitorHeader";
import { PegTable } from "@/components/monitor/PegTable";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatInt } from "@/lib/format";
import { coinOptions, eventsStartedWithin, getMonitorData, getUserAlerts } from "@/lib/peg/data";

export default function MonitorPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Suspense
        fallback={
          <>
            <MonitorHeader title="Peg monitor" active="overview" />
            <Skeleton blocks={[28, 120, 60]} />
          </>
        }
      >
        <Monitor />
      </Suspense>
      <RiskMethodology />
    </div>
  );
}

async function Monitor() {
  await connection();
  let data;
  try {
    data = await getMonitorData();
  } catch (err) {
    console.error("monitor data failed", err);
    return (
      <>
        <MonitorHeader title="Peg monitor" active="overview" />
        <Unavailable />
      </>
    );
  }
  const { rows, events, updatedAt, hasHistory } = data;
  const alerts = await getUserAlerts();
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const last24h = eventsStartedWithin(events, 24);

  return (
    <>
      <MonitorHeader title="Peg monitor" updatedAt={updatedAt} hasHistory={hasHistory} active="overview" />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="On peg" value={formatInt(count("ok"))} detail="Within ±0.1% of $1" />
        <StatCard label="Watch" value={formatInt(count("watch"))} detail="Between ±0.1% and ±0.5%" />
        <StatCard label="Off peg" value={formatInt(count("off"))} detail="More than ±0.5% from $1" />
        <StatCard
          label="Peg events, 24h"
          value={hasHistory ? formatInt(last24h) : "—"}
          detail={hasHistory ? "New deviations beyond ±0.1%" : "Needs the database"}
        />
      </div>

      <PegTable rows={rows} />

      {alerts.available && <AlertsPanel alerts={alerts.alerts} coins={coinOptions(rows)} email={alerts.email} />}
    </>
  );
}

function RiskMethodology() {
  return (
    <details id="risk" className="rounded-lg border border-line bg-surface p-4 text-sm sm:p-5">
      <summary className="cursor-pointer font-semibold tracking-tight">How the risk score works</summary>
      <div className="mt-3 flex max-w-3xl flex-col gap-2 text-muted">
        <p>
          A 0–100 score that adds four signals. It is a screening aid built from public market data, not a rating or
          investment advice.
        </p>
        <ul className="list-disc pl-5">
          <li>
            <b className="text-fg">Peg (0–40):</b> largest deviation from $1 over the last 7 days. 40 points at 1% or more.
          </li>
          <li>
            <b className="text-fg">Backing (0–30):</b> fiat-backed 0, crypto-backed 10, other or unclear 15, algorithmic 30.
          </li>
          <li>
            <b className="text-fg">Size (0–20):</b> market cap above $1B 0, $100M–$1B 8, below $100M 20.
          </li>
          <li>
            <b className="text-fg">Supply shock (0–10):</b> supply moved 3–10% in 24h 5, 10% or more 10.
          </li>
        </ul>
        <p>Low: under 20. Medium: 20–45. High: above 45.</p>
      </div>
    </details>
  );
}
