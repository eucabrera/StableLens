import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CompanyLogo } from "@/components/directory/CompanyLogo";
import { FeaturedBadge } from "@/components/directory/CompanyCard";
import { DirectoryUnavailable } from "@/components/directory/DirectoryHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { StatusBadge } from "@/components/monitor/badges";
import { formatPct, formatPrice, formatUsdCompact } from "@/lib/format";
import { getLinkedCoins } from "@/lib/directory/coins";
import { countryName, flag } from "@/lib/directory/countries";
import { getCompany } from "@/lib/directory/data";
import { CATEGORY_LABEL } from "@/lib/directory/types";
import { PEG_MIN_MARKET_CAP, pegDeviationPct } from "@/lib/market/summary";
import { pegStatus } from "@/lib/peg/status";

export default function CompanyPage({ params }: PageProps<"/directory/[slug]">) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link href="/directory" className="text-sm text-muted hover:text-fg">
        ← Directory
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Profile params={params} />
      </Suspense>
    </div>
  );
}

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** "DefiLlama · USDC" for DefiLlama stablecoin API links, the hostname otherwise. */
function sourceLabel(url: string, market: Map<string, { symbol: string }>): string {
  const m = url.match(/^https:\/\/stablecoins\.llama\.fi\/stablecoin\/(\d+)$/);
  if (m) return `DefiLlama${market.get(m[1]) ? ` · ${market.get(m[1])!.symbol}` : ""}`;
  return hostname(url);
}

async function Profile({ params }: { params: PageProps<"/directory/[slug]">["params"] }) {
  const { slug } = await params;
  await connection();
  let company;
  try {
    company = await getCompany(slug);
  } catch (err) {
    console.error("company read failed", err);
    return <DirectoryUnavailable />;
  }
  if (!company) notFound();
  const c = company;

  const market = await getLinkedCoins();
  const coins = c.stablecoinIds.map((id) => market.get(id)).filter((x) => x !== undefined);
  const totalCap = coins.reduce((s, x) => s + x.marketCap, 0);
  const prevCap = coins.every((x) => x.marketCapPrevDay) ? coins.reduce((s, x) => s + (x.marketCapPrevDay ?? 0), 0) : null;

  return (
    <>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <CompanyLogo name={c.name} logoUrl={c.logoUrl} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{c.name}</h1>
            {c.featured && <FeaturedBadge />}
          </div>
          {c.tagline && <p className="text-lg text-muted">{c.tagline}</p>}
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-1.5">
              <dt className="text-muted">Type</dt>
              <dd>
                <Link href={`/directory?type=${c.category}`} className="hover:underline">
                  {CATEGORY_LABEL[c.category]}
                </Link>
              </dd>
            </div>
            {c.country && (
              <div className="flex gap-1.5">
                <dt className="text-muted">Headquarters</dt>
                <dd>
                  <Link href={`/directory?country=${c.country}`} className="hover:underline">
                    <span aria-hidden="true">{flag(c.country)}</span> {countryName(c.country)}
                  </Link>
                </dd>
              </div>
            )}
            {c.foundedYear && (
              <div className="flex gap-1.5">
                <dt className="text-muted">Founded</dt>
                <dd className="font-mono">{c.foundedYear}</dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2 pt-1">
            {c.website && (
              <a href={c.website} target="_blank" rel="noopener noreferrer" className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-85">
                {hostname(c.website)} ↗
              </a>
            )}
            {c.twitter && (
              <a href={c.twitter} target="_blank" rel="noopener noreferrer" className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg">
                X / Twitter ↗
              </a>
            )}
          </div>
        </div>
      </header>

      {coins.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            label={coins.length === 1 ? "Stablecoin market cap" : "Combined market cap"}
            value={formatUsdCompact(totalCap)}
            detail={prevCap ? <>{formatPct((totalCap / prevCap - 1) * 100)} in 24h</> : "Market cap, DefiLlama"}
          />
          <StatCard label="Stablecoins" value={coins.length} detail={coins.map((x) => x.symbol).join(", ")} />
          <StatCard label="Chains" value={c.chains.length} detail={c.chains.slice(0, 4).join(", ") + (c.chains.length > 4 ? "…" : "")} />
        </div>
      )}

      {c.description && (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold tracking-tight">About</h2>
          <p className="max-w-3xl leading-relaxed text-muted">{c.description}</p>
        </section>
      )}

      {coins.length > 0 && (
        <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:p-5">
          <h2 className="text-base font-semibold tracking-tight">Stablecoins</h2>
          <div className="-mx-4 overflow-x-auto sm:-mx-5">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-y border-line text-xs text-muted">
                <tr>
                  <th scope="col" className="py-2 pl-4 pr-3 text-left font-medium sm:pl-5">Name</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Price</th>
                  <th scope="col" className="px-3 py-2 text-left font-medium">Peg</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Market cap</th>
                  <th scope="col" className="py-2 pl-3 pr-4 text-right font-medium sm:pr-5">Chains</th>
                </tr>
              </thead>
              <tbody>
                {coins.map((x) => {
                  const dev = pegDeviationPct(x);
                  const monitored = dev !== null && x.marketCap >= PEG_MIN_MARKET_CAP;
                  return (
                    <tr key={x.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pl-4 pr-3 sm:pl-5">
                        <span className="font-semibold">{x.symbol}</span> <span className="text-muted">{x.name}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatPrice(x.price)}</td>
                      <td className="px-3 py-2.5">
                        {monitored ? (
                          <Link href={`/monitor/${x.id}`} className="inline-flex items-center gap-2 hover:underline">
                            <StatusBadge status={pegStatus(dev)} />
                            <span className="font-mono text-xs text-muted">{formatPct(dev)}</span>
                          </Link>
                        ) : (
                          <span className="text-xs text-muted">{dev === null ? `${x.pegType} peg · not monitored` : "Below $10M · not monitored"}</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono">{formatUsdCompact(x.marketCap)}</td>
                      <td className="py-2.5 pl-3 pr-4 text-right font-mono sm:pr-5">{x.chains.length}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {c.chains.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold tracking-tight">Chains</h2>
          <div className="flex flex-wrap gap-1.5">
            {c.chains.map((ch) => (
              <Link key={ch} href={`/directory?chain=${encodeURIComponent(ch)}`} className="rounded border border-line px-2 py-0.5 text-xs text-muted hover:border-line-strong hover:text-fg">
                {ch}
              </Link>
            ))}
          </div>
        </section>
      )}

      <footer className="flex flex-col gap-1 border-t border-line pt-4 text-xs text-muted">
        {c.sources.length > 0 && (
          <p>
            Sources:{" "}
            {c.sources.map((s, i) => (
              <span key={s}>
                {i > 0 && ", "}
                <a href={s} target="_blank" rel="noopener noreferrer" className="underline hover:text-fg">
                  {sourceLabel(s, market)}
                </a>
              </span>
            ))}
            . Market data from DefiLlama and CoinGecko, refreshed every 5 minutes.
          </p>
        )}
        <p>
          Something wrong or missing?{" "}
          <Link href={`/directory/submit?edit=${c.slug}`} className="underline hover:text-fg">
            Suggest an edit
          </Link>
          .
        </p>
      </footer>
    </>
  );
}
