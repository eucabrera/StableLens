import { Suspense } from "react";
import { connection } from "next/server";
import { CoinPicker } from "@/components/tools/CoinPicker";
import { CorrelationView } from "@/components/tools/CorrelationView";
import { Panel, ToolHeader, Unavailable } from "@/components/tools/ToolHeader";
import { getMarketData } from "@/lib/market/store";
import { getPriceSeries } from "@/lib/tools/prices";

export const metadata = { title: "Price correlation · StableLens" };

const MAX = 6;
const DEFAULT = ["1", "2", "209", "146"]; // USDT, USDC, USDS, USDe

export default function CorrelationPage({ searchParams }: PageProps<"/tools/correlation">) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <ToolHeader
        title="Price correlation"
        subtitle="Do stablecoin prices wobble together? A high correlation means two coins tend to drift from the peg at the same time, so they add less diversification."
      />
      <Suspense fallback={<div className="h-[28rem] animate-pulse rounded-lg border border-line bg-surface" />}>
        <Correlation searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Correlation({ searchParams }: { searchParams: PageProps<"/tools/correlation">["searchParams"] }) {
  const sp = await searchParams;
  await connection();
  let market;
  try {
    market = await getMarketData();
  } catch (err) {
    console.error("market read failed", err);
    return <Unavailable what="Price correlation" />;
  }
  const raw = typeof sp.ids === "string" ? sp.ids.split(",") : [];
  const byId = new Map(market.coins.map((c) => [c.id, c]));
  let ids = [...new Set(raw)].filter((id) => byId.get(id)?.geckoId).slice(0, MAX);
  if (ids.length < 2) ids = DEFAULT.filter((id) => byId.get(id)?.geckoId);
  if (ids.length < 2) ids = market.coins.filter((c) => c.geckoId).slice(0, 4).map((c) => c.id);
  const coins = ids.map((id) => byId.get(id)!);
  const series = await Promise.all(coins.map((c) => getPriceSeries(c.geckoId!)));
  const options = market.coins.filter((c) => c.geckoId).slice(0, 60).map((c) => ({ id: c.id, symbol: c.symbol, name: c.name }));

  return (
    <>
      <CoinPicker options={options} selected={ids} max={MAX} />
      <Panel note="Prices from CoinGecko, hourly, last 90 days at most. Correlation measures co-movement, not causation; for coins that hold their peg tightly, tiny price noise dominates.">
        <CorrelationView coins={coins.map((c, i) => ({ symbol: c.symbol, series: series[i] }))} />
      </Panel>
    </>
  );
}
