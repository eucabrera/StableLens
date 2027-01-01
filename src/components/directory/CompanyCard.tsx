import Link from "next/link";
import { countryName, flag } from "@/lib/directory/countries";
import { CATEGORY_LABEL, type Company } from "@/lib/directory/types";
import { CompanyLogo } from "./CompanyLogo";

export function FeaturedBadge() {
  return (
    <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">Featured</span>
  );
}

export function CompanyCard({ company: c, coins }: { company: Company; coins: string[] }) {
  const chains = c.chains.slice(0, 3);
  const more = c.chains.length - chains.length;
  return (
    <Link
      href={`/directory/${c.slug}`}
      className={`group flex flex-col gap-3 rounded-lg border bg-surface p-4 transition-colors hover:border-line-strong ${
        c.featured ? "border-accent ring-1 ring-accent" : "border-line"
      }`}
    >
      <div className="flex items-start gap-3">
        <CompanyLogo name={c.name} logoUrl={c.logoUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-base font-semibold tracking-tight group-hover:underline">{c.name}</h2>
            {c.featured && <FeaturedBadge />}
          </div>
          <p className="text-xs text-muted">
            {CATEGORY_LABEL[c.category]}
            {c.country && (
              <span title={countryName(c.country) ?? undefined}>
                {" · "}
                <span aria-hidden="true">{flag(c.country)}</span> {c.country}
              </span>
            )}
            {c.foundedYear && <> · since {c.foundedYear}</>}
          </p>
        </div>
      </div>
      {c.tagline && <p className="line-clamp-2 text-sm text-muted">{c.tagline}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        {coins.slice(0, 3).map((s) => (
          <span key={s} className="rounded bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] text-accent-text">
            {s}
          </span>
        ))}
        {chains.map((ch) => (
          <span key={ch} className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">
            {ch}
          </span>
        ))}
        {more > 0 && <span className="text-[11px] text-muted">+{more} chains</span>}
      </div>
    </Link>
  );
}
