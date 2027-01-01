import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertsPanel } from "@/components/monitor/AlertsPanel";
import { EventsTable } from "@/components/monitor/EventsTable";
import { MonitorHeader, Skeleton, Unavailable } from "@/components/monitor/MonitorHeader";
import { PegChart, type SeriesPoint } from "@/components/monitor/PegChart";
import { RiskBadge, StatusBadge } from "@/components/monitor/badges";
import { StatCard } from "@/components/dashboard/StatCard";
import { formatPct, formatPrice, formatUsdCompact } from "@/lib/format";
import { getMonitorData, getUserAlerts } from "@/lib/peg/data";
import { getPegSeries } from "@/lib/peg/monitor";

export default function CoinMonitorPage({ params }: PageProps<"/monitor/[id]">) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Suspense
        fallback={
          <>
            <MonitorHeader title="Loading…" back />
            <Skeleton blocks={[28, 90, 60]} />
          </>
        }
      >
        <CoinMonitor params={params} />
      </Suspense>
    </div>
  );
}

async function CoinMonitor({ params }: { params: PageProps<"/monitor/[id]">["params"] }) {
  const { id } = await params;
  await connection();
  let data;
  try {
    data = await getMonitorData({ stablecoinId: id });
  } catch (err) {
    console.error("coin monitor data failed", err);
    return (
      <>
        <MonitorHeader title="Peg monitor" back />
        <Unavailable />
      </>
    );
  }
  const row = data.rows.find((r) => r.id === id);
  if (!row) notFound();

  let series24h: SeriesPoint[] = [];
  let series7d: SeriesPoint[] = [];
  if (data.hasHistory) {
    try {
      [series24h, series7d] = await Promise.all([getPegSeries(id, 24, 5), getPegSeries(id, 168, 60)]);
    } catch (err) {
      console.error("peg series read failed", err);
    }
  }
  const alerts = await getUserAlerts();
  const coin = { id: row.id, symbol: row.symbol, name: row.name };

  return (
    <>
      <MonitorHeader
        back
        updatedAt={data.updatedAt}
        hasHistory={data.hasHistory}
        title={
          <span className="flex flex-wrap items-baseline gap-x-3">
            {row.symbol} <span className="text-lg font-normal text-muted">{row.name}</span>
          </span>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Price" value={formatPrice(row.price)} detail={<StatusBadge status={row.status} />} />
        <StatCard label="Deviation" value={formatPct(row.deviationPct)} detail="From the $1 peg" />
        <StatCard
          label="Max deviation 24h"
          value={row.maxDev24h === null ? "—" : `±${row.maxDev24h.toFixed(2)}%`}
          detail={`Market cap ${formatUsdCompact(row.marketCap)}`}
        />
        <StatCard
          label="Risk score"
          value={
            <>
              {row.risk.score}
              <span className="text-base text-muted"> / 100</span>
            </>
          }
          detail={
            <Link href="/monitor#risk" className="inline-flex items-center gap-2 hover:underline">
              <RiskBadge risk={row.risk} /> How it works
            </Link>
          }
        />
      </div>

      <PegChart series24h={series24h} series7d={series7d} symbol={row.symbol} />

      {data.hasHistory && (
        <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
          <div>
            <h2 className="text-base font-semibold tracking-tight">Peg events, last 90 days</h2>
            <p className="text-sm text-muted">Periods beyond ±0.1% for two checks in a row, closed after 30 minutes back within ±0.05%</p>
          </div>
          <EventsTable events={data.events} showCoin={false} />
        </section>
      )}

      {alerts.available && <AlertsPanel alerts={alerts.alerts} coins={[coin]} fixedCoin={coin} email={alerts.email} />}
    </>
  );
}
