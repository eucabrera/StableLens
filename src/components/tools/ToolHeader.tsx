import Link from "next/link";

export const TOOLS = [
  { href: "/tools/compare", title: "Stablecoin comparator", blurb: "Up to 4 stablecoins side by side: size, backing, chains, peg history, risk and best yield." },
  { href: "/tools/yields", title: "Yield tracker", blurb: "Stablecoin lending and pool rates on Aave, Compound and Curve, with APY and TVL history." },
  { href: "/tools/correlation", title: "Price correlation", blurb: "How closely stablecoin prices move together over 7, 30 or 90 days, with a scatter plot." },
  { href: "/tools/flows", title: "Cross-chain flows", blurb: "Where stablecoin supply is growing or shrinking, chain by chain, over 7 or 30 days." },
  { href: "/tools/collateral", title: "Collateral calculator", blurb: "Collateral ratio, liquidation price and borrowing room for crypto-backed stablecoins." },
] as const;

export function ToolHeader({ title, subtitle, actions }: { title: string; subtitle: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <Link href="/tools" className="text-sm text-muted hover:text-fg">
        ← Analysis tools
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="max-w-3xl text-sm text-muted">{subtitle}</p>
        </div>
        {actions}
      </div>
    </div>
  );
}

/** Download links for the export API (the API checks the session). */
export function ExportLinks({ dataset, query = "" }: { dataset: string; query?: string }) {
  const href = (format: "csv" | "json") => `/api/export/${dataset}?format=${format}${query ? `&${query}` : ""}`;
  const cls = "rounded-md border border-line-strong bg-surface px-3 py-1.5 text-sm hover:border-fg";
  return (
    <div className="flex gap-2" aria-label="Export">
      <a href={href("csv")} className={cls} download>
        Export CSV
      </a>
      <a href={href("json")} className={cls} download>
        JSON
      </a>
    </div>
  );
}

export function Panel({ title, children, note }: { title?: string; children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 sm:p-5">
      {title && <h2 className="text-base font-semibold tracking-tight">{title}</h2>}
      {children}
      {note && <p className="text-xs text-muted">{note}</p>}
    </section>
  );
}

export function Unavailable({ what }: { what: string }) {
  return <p className="rounded-lg border border-line bg-surface p-6 text-muted">{what} is unavailable right now. Please try again in a few minutes.</p>;
}
