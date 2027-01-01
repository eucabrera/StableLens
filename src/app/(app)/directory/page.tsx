import { Suspense } from "react";
import { connection } from "next/server";
import { DirectoryBrowser } from "@/components/directory/DirectoryBrowser";
import { DirectoryHeader, DirectoryUnavailable } from "@/components/directory/DirectoryHeader";
import { getLinkedCoins, symbolsBySlug } from "@/lib/directory/coins";
import { getCompanies } from "@/lib/directory/data";
import { topDirectoryChains } from "@/lib/directory/filters";
import { getMapGeometry, MAP_HEIGHT, MAP_WIDTH } from "@/lib/directory/map";

const SUBTITLE = "Issuers, infrastructure, custodians, payments, exchanges, DeFi protocols, security firms and data providers in the stablecoin ecosystem.";

export default function DirectoryPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <Suspense
        fallback={
          <>
            <DirectoryHeader subtitle={SUBTITLE} />
            <div className="h-64 animate-pulse rounded-lg border border-line bg-surface" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-40 animate-pulse rounded-lg border border-line bg-surface" />
              ))}
            </div>
          </>
        }
      >
        <Directory />
      </Suspense>
    </div>
  );
}

async function Directory() {
  await connection();
  let companies;
  try {
    companies = await getCompanies();
  } catch (err) {
    console.error("directory read failed", err);
    return (
      <>
        <DirectoryHeader subtitle={SUBTITLE} />
        <DirectoryUnavailable />
      </>
    );
  }
  const coins = await getLinkedCoins();
  const map = getMapGeometry();

  return (
    <>
      <DirectoryHeader subtitle={SUBTITLE} />
      <DirectoryBrowser
        companies={companies}
        symbolsBySlug={symbolsBySlug(companies, coins)}
        chainOptions={topDirectoryChains(companies, 16)}
        map={{ ...map, width: MAP_WIDTH, height: MAP_HEIGHT }}
      />
    </>
  );
}
