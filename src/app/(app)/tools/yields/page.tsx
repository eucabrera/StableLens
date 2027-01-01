import { Suspense } from "react";
import { connection } from "next/server";
import { ExportLinks, ToolHeader, Unavailable } from "@/components/tools/ToolHeader";
import { YieldsBrowser } from "@/components/tools/YieldsBrowser";
import { formatAgo, formatUsdCompact } from "@/lib/format";
import { getYieldPools } from "@/lib/yields/store";
import { apyText, poolTokens, PROJECT_LABEL } from "@/lib/yields/types";

export const metadata = { title: "Yield tracker · StableLens" };

export default function YieldsPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <ToolHeader
        title="Yield tracker"
        subtitle="Stablecoin rates on Aave v3, Compound v3 and Curve, from DefiLlama. APY includes reward tokens where shown; rates change constantly and carry smart-contract risk."
        actions={<ExportLinks dataset="yields" />}
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Yields />
      </Suspense>
    </div>
  );
}

const HEADLINE = ["USDC", "USDT", "DAI", "USDS", "GHO", "CRVUSD"];

async function Yields() {
  await connection();
  let data;
  try {
    data = await getYieldPools();
  } catch (err) {
    console.error("yields read failed", err);
    return <Unavailable what="The yield tracker" />;
  }
  if (data.pools.length === 0) return <Unavailable what="Yield data" />;
  // Best single-asset rate per headline stablecoin (pools of at least $10M, so tiny pools don't dominate).
  const best = HEADLINE.map((t) => ({
    token: t,
    pool: data.pools
      .filter((p) => p.exposure === "single" && poolTokens(p.symbol).includes(t) && p.tvlUsd >= 10e6 && p.apy !== null)
      .sort((a, b) => (b.apy ?? 0) - (a.apy ?? 0))[0],
  })).filter((b) => b.pool);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {best.map(({ token, pool }) => (
          <div key={token} className="flex flex-col gap-0.5 rounded-lg border border-line bg-surface p-3">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Best {token}</span>
            <span className="font-mono text-xl font-medium">{apyText(pool!.apy)}</span>
            <span className="truncate text-xs text-muted">
              {PROJECT_LABEL[pool!.project]} · {pool!.chain} · {formatUsdCompact(pool!.tvlUsd)}
            </span>
          </div>
        ))}
      </div>
      <YieldsBrowser pools={data.pools} />
      {data.updatedAt && <p className="text-xs text-muted">Updated {formatAgo(data.updatedAt)} · Source: DefiLlama. Not investment advice.</p>}
    </>
  );
}
