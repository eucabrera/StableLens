import { Suspense } from "react";
import { connection } from "next/server";
import { NotLegalAdvice, PageHeader, Unavailable } from "@/components/regulation/Header";
import { RegulationBrowser } from "@/components/regulation/RegulationBrowser";
import { getEvents, getJurisdictions } from "@/lib/regulation/data";
import { getRegulationMapGeometry } from "@/lib/regulation/map";

export const metadata = { title: "Regulation · StableLens" };

const SUBTITLE = "Where stablecoin rules stand in 30 key jurisdictions, with a timeline of the milestones since 2020.";

export default function RegulationPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <PageHeader title="Regulation" subtitle={SUBTITLE} />
      <Suspense
        fallback={
          <>
            <div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />
            <div className="h-64 animate-pulse rounded-lg border border-line bg-surface" />
          </>
        }
      >
        <Regulation />
      </Suspense>
    </div>
  );
}

async function Regulation() {
  await connection();
  let data;
  try {
    data = await Promise.all([getJurisdictions(), getEvents()]);
  } catch (err) {
    console.error("regulation read failed", err);
    return <Unavailable what="regulation tracker" />;
  }
  const [jurisdictions, events] = data;
  const reviewed = jurisdictions.map((j) => j.lastReviewed).filter(Boolean).sort().at(-1);
  return (
    <>
      <RegulationBrowser jurisdictions={jurisdictions} events={events} map={getRegulationMapGeometry()} />
      <NotLegalAdvice reviewed={reviewed} />
    </>
  );
}
