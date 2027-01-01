import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { RiskBadge } from "@/components/monitor/badges";
import { CoinPicker } from "@/components/tools/CoinPicker";
import { ComparePriceChart } from "@/components/tools/ComparePriceChart";
import { ExportLinks, Panel, ToolHeader, Unavailable } from "@/components/tools/ToolHeader";
import { formatPct, formatPrice, formatUsdCompact } from "@/lib/format";
import { DEFAULT_COMPARE, getComparison, MAX_COMPARE, parseIds, type CompareRow } from "@/lib/tools/compare";
import { apyText, PROJECT_LABEL } from "@/lib/yields/types";

export const metadata = { title: "Stablecoin comparator · StableLens" };

const MECHANISM: Record<string, string> = { "fiat-backed": "Fiat-backed", "crypto-backed": "Crypto-backed", algorithmic: "Algorithmic", other: "Other" };

export default function ComparePage({ searchParams }: PageProps<"/tools/compare">) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      {/* Static header paints with the page shell; the data streams in below. */}
      <ToolHeader title="Stablecoin comparator" subtitle={`Compare up to ${MAX_COMPARE} stablecoins side by side.`} />
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-lg border border-line bg-surface" />}>
        <Compare searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Compare({ searchParams }: { searchParams: PageProps<"/tools/compare">["searchParams"] }) {
  const sp = await searchParams;
  await connection();
  const requested = parseIds(typeof sp.ids === "string" ? sp.ids : null);
  const ids = requested.length ? requested : DEFAULT_COMPARE;
  let data;
  try {
    data = await getComparison(ids);
  } catch (err) {
    console.error("comparison failed", err);
    return <Unavailable what="The comparator" />;
  }
  const { rows, options } = data;
  const selected = rows.map((r) => r.coin.id);

  const metrics: [string, (r: CompareRow) => React.ReactNode, string?][] = [
    ["Price", (r) => formatPrice(r.coin.price)],
    ["Peg deviation now", (r) => formatPct(r.deviationPct, 3)],
    ["Market cap", (r) => formatUsdCompact(r.coin.marketCap)],
    ["Supply change 24h", (r) => formatPct(r.supplyChange24hPct)],
    ["Volume 24h", (r) => formatUsdCompact(r.coin.volume24h)],
    ["Backing", (r) => MECHANISM[r.coin.pegMechanism]],
    ["Peg currency", (r) => r.coin.pegType],
    ["Chains", (r) => (
      <span title={r.coin.chains.join(", ")}>
        <span className="font-mono">{r.coin.chains.length}</span>
        <span className="text-muted"> · {r.coin.chains.slice(0, 3).join(", ")}</span>
      </span>
    )],
    ["Max deviation 30d", (r) => formatPct(r.peg30d?.maxDeviationPct, 2), "Largest hourly distance from $1 in the last 30 days (CoinGecko prices)."],
    ["Max deviation 90d", (r) => formatPct(r.peg90d?.maxDeviationPct, 2)],
    ["Hours >0.5% off peg (90d)", (r) => (r.peg90d ? `${r.peg90d.hoursOffPegPct!.toFixed(1)}%` : "—")],
    ["Peg events 30d", (r) => (r.pegEvents30d === null ? "—" : r.pegEvents30d), "Periods more than 0.1% off peg recorded by the StableLens monitor."],
    ["Risk score", (r) => <RiskBadge risk={r.risk} />],
    ["Best yield", (r) =>
      r.bestYield ? (
        <Link href={`/tools/yields/${r.bestYield.pool}`} className="hover:underline">
          <span className="font-mono">{apyText(r.bestYield.apy)}</span>
          <span className="text-muted"> · {PROJECT_LABEL[r.bestYield.project]} {r.bestYield.chain}</span>
        </Link>
      ) : (
        "—"
      ),
      "Highest single-asset APY among tracked pools with at least $10M TVL.",
    ],
  ];

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CoinPicker options={options} selected={selected} max={MAX_COMPARE} />
        <ExportLinks dataset="compare" query={`ids=${selected.join(",")}`} />
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="w-56 px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted">Metric</th>
              {rows.map((r) => (
                <th key={r.coin.id} className="px-4 py-3 text-left">
                  <span className="text-base font-semibold">{r.coin.symbol}</span>
                  <span className="block text-xs font-normal text-muted">{r.coin.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map(([label, render, hint]) => (
              <tr key={label} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted" title={hint}>
                  {label}
                  {hint && <span className="ml-1 cursor-help text-xs">ⓘ</span>}
                </th>
                {rows.map((r) => (
                  <td key={r.coin.id} className="px-4 py-2.5 font-mono text-[13px] [&_span.text-muted]:font-sans">
                    {render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Panel title="Price history" note="Hourly prices from CoinGecko (6-hour buckets for 90 days). The dashed line is $1.">
        <ComparePriceChart series={rows.map((r) => ({ symbol: r.coin.symbol, data: r.series }))} />
      </Panel>
    </>
  );
}
