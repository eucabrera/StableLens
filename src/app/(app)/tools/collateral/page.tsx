import { Suspense } from "react";
import { connection } from "next/server";
import { CollateralCalculator } from "@/components/tools/CollateralCalculator";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { PRESETS } from "@/lib/tools/collateral";
import { getSpotPrices } from "@/lib/tools/prices";

export const metadata = { title: "Collateral calculator · StableLens" };

export default function CollateralPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <ToolHeader
        title="Collateral calculator"
        subtitle="Crypto-backed stablecoins are minted against more collateral than they are worth. See your collateral ratio, how much you can borrow and at what price you would be liquidated."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Calculator />
      </Suspense>
    </div>
  );
}

async function Calculator() {
  await connection();
  const prices = await getSpotPrices(PRESETS.flatMap((p) => (p.geckoId ? [p.geckoId] : [])));
  return <CollateralCalculator prices={prices} />;
}
