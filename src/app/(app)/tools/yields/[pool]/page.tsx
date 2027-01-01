import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Panel, Unavailable } from "@/components/tools/ToolHeader";
import { YieldHistory } from "@/components/tools/YieldHistory";
import { formatUsdCompact } from "@/lib/format";
import { getYieldHistory, getYieldPool } from "@/lib/yields/store";
import { apyText, poolUrl, PROJECT_LABEL } from "@/lib/yields/types";

export default function PoolPage({ params }: PageProps<"/tools/yields/[pool]">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link href="/tools/yields" className="text-sm text-muted hover:text-fg">
        ← Yield tracker
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Pool params={params} />
      </Suspense>
    </div>
  );
}

async function Pool({ params }: { params: PageProps<"/tools/yields/[pool]">["params"] }) {
  const { pool: id } = await params;
  await connection();
  if (!/^[\w-]{1,80}$/.test(id)) notFound();
  let data;
  try {
    data = await Promise.all([getYieldPool(id), getYieldHistory(id)]);
  } catch (err) {
    console.error("pool read failed", err);
    return <Unavailable what="This pool" />;
  }
  const [pool, history] = data;
  if (!pool) notFound();
  const facts: [string, string][] = [
    ["APY", apyText(pool.apy)],
    ["Base APY", apyText(pool.apyBase)],
    ["Reward APY", apyText(pool.apyReward)],
    ["30-day average", apyText(pool.apyMean30d)],
    ["TVL", formatUsdCompact(pool.tvlUsd)],
    ["Exposure", pool.exposure === "single" ? "Single asset" : "Multiple assets"],
  ];
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">
          {pool.symbol} {pool.poolMeta && <span className="text-xl font-medium text-muted">{pool.poolMeta}</span>}
        </h1>
        <p className="text-sm text-muted">
          {PROJECT_LABEL[pool.project]} on {pool.chain}
        </p>
      </header>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-surface p-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{k}</dt>
            <dd className="font-mono text-lg">{v}</dd>
          </div>
        ))}
      </dl>
      <Panel title="History" note={<>Daily values. <a href={poolUrl(pool.pool)} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline">See this pool on DefiLlama ↗</a></>}>
        <YieldHistory history={history} />
      </Panel>
    </>
  );
}
