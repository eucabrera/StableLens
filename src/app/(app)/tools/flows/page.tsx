import { Suspense } from "react";
import { connection } from "next/server";
import { FlowsView } from "@/components/tools/FlowsView";
import { Panel, ToolHeader, Unavailable } from "@/components/tools/ToolHeader";
import { computeFlows } from "@/lib/flows/sources";
import { flowCoins, getChainHistory } from "@/lib/flows/store";
import { getMarketData } from "@/lib/market/store";

export const metadata = { title: "Cross-chain flows · StableLens" };

export default function FlowsPage({ searchParams }: PageProps<"/tools/flows">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <ToolHeader
        title="Cross-chain flows"
        subtitle="Net change in stablecoin supply on each chain. Growth comes from new issuance or tokens bridged in; a drop means redemptions or tokens bridged out."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Flows searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Flows({ searchParams }: { searchParams: PageProps<"/tools/flows">["searchParams"] }) {
  const sp = await searchParams;
  await connection();
  const days = sp.days === "30" ? 30 : 7;
  const coinParam = typeof sp.coin === "string" ? sp.coin : "all";
  let data;
  try {
    const market = await getMarketData();
    const tracked = flowCoins(market.coins);
    const coin = tracked.some((c) => c.id === coinParam) ? coinParam : "all";
    const rows = await getChainHistory(coin === "all" ? tracked.map((c) => c.id) : [coin], days);
    data = { tracked, coin, ...computeFlows(rows, days) };
  } catch (err) {
    console.error("flows read failed", err);
    return <Unavailable what="Cross-chain flows" />;
  }
  const { tracked, coin, flows, latest, base } = data;
  return (
    <Panel note="Source: DefiLlama, daily supply per chain for the largest USD stablecoins. This is net supply, not individual bridge transfers: a chain can gain from issuance and lose to bridges on the same day.">
      <FlowsView flows={flows} coin={coin} days={days} coins={tracked.map((c) => ({ id: c.id, symbol: c.symbol }))} latest={latest} base={base} />
    </Panel>
  );
}
