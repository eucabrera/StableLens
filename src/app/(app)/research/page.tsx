import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader, Unavailable } from "@/components/regulation/Header";
import { LibraryBrowser } from "@/components/research/LibraryBrowser";
import { getResearchItems } from "@/lib/research/data";

export const metadata = { title: "Research library · StableLens" };

const SUBTITLE = "Curated reading on stablecoins: official reports and laws, academic papers, industry research, live data and protocol docs.";

export default function ResearchPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageHeader title="Research library" subtitle={SUBTITLE} />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Library />
      </Suspense>
    </div>
  );
}

async function Library() {
  await connection();
  let items;
  try {
    items = await getResearchItems();
  } catch (err) {
    console.error("research read failed", err);
    return <Unavailable what="research library" />;
  }
  return <LibraryBrowser items={items} />;
}
