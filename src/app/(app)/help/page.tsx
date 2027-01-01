import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ALERT_COOLDOWN_HOURS, CLOSE_AFTER_MINUTES, CLOSE_BELOW_PCT } from "@/lib/peg/detect";
import { PEG_MIN_MARKET_CAP, PEG_THRESHOLDS } from "@/lib/market/summary";
import { EVENT_HISTORY_DAYS } from "@/lib/peg/monitor";

export const metadata: Metadata = {
  title: "Help & FAQ · StableLens",
  description: "What each StableLens section does, where the data comes from and how often it updates.",
};

const thresholds = PEG_THRESHOLDS.map((t) => `±${t}%`).join(", ");

interface Section {
  id: string;
  title: string;
  href: string;
  body: ReactNode;
}

const SECTIONS: Section[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    href: "/dashboard",
    body: (
      <>
        Market cap, circulating supply, 24h volume and peg deviation for every stablecoin with more than $1M in
        supply. Supply, chains and history come from DefiLlama; price and volume from CoinGecko. The data refreshes
        every 5 minutes. Filter and sort the table, open a coin for its history, or export the table as CSV or JSON.
      </>
    ),
  },
  {
    id: "monitor",
    title: "Peg monitor and alerts",
    href: "/monitor",
    body: (
      <>
        Tracks how far each USD stablecoin above ${PEG_MIN_MARKET_CAP / 1e6}M market cap trades from $1, every 5
        minutes. A <strong>peg event</strong> opens when a coin moves beyond ±{PEG_THRESHOLDS[0]}% and closes once it
        stays within ±{CLOSE_BELOW_PCT}% for {CLOSE_AFTER_MINUTES} minutes; the last {EVENT_HISTORY_DAYS} days of
        events are kept. To get emails, open a coin and add an alert at {thresholds}. The same alert isn&apos;t emailed
        twice within {ALERT_COOLDOWN_HOURS} hours.
      </>
    ),
  },
  {
    id: "directory",
    title: "Directory",
    href: "/directory",
    body: (
      <>
        Issuers, infrastructure and custody providers, payment companies, exchanges, DeFi protocols and analytics
        firms in the stablecoin ecosystem, with filters by category, chain and country. Anyone signed in can suggest a new entry or an edit; we review every suggestion
        before it goes live.
      </>
    ),
  },
  {
    id: "regulation",
    title: "Regulation tracker",
    href: "/regulation",
    body: (
      <>
        The status of stablecoin rules by jurisdiction (in force, enacted, in progress, no framework or restricted),
        with a timeline of key events and links to primary sources. Laws change: we check sources regularly and show
        when the tracker was last reviewed. It is a summary, not legal advice.
      </>
    ),
  },
  {
    id: "research",
    title: "Research library",
    href: "/research",
    body: (
      <>
        A curated list of reports, papers and official documents about stablecoins, searchable by text and filterable by
        category, topic and year. Every item links to the original source.
      </>
    ),
  },
  {
    id: "tools",
    title: "Analysis tools",
    href: "/tools",
    body: (
      <>
        <strong>Comparator</strong>: up to 4 stablecoins side by side. <strong>Yield tracker</strong>: stablecoin
        rates on Aave v3, Compound v3 and Curve from DefiLlama, refreshed hourly. <strong>Correlation</strong>: how
        closely prices move together, from CoinGecko hourly prices. <strong>Cross-chain flows</strong>: net change in
        supply per chain for the 10 largest USD stablecoins. <strong>Collateral calculator</strong>: collateral ratio
        and liquidation price for crypto-backed borrowing.
      </>
    ),
  },
];

const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "How often is the data updated?",
    a: "Market data and the peg monitor: every 5 minutes. Yields: every hour. Supply per chain: once a day. Regulation and the research library are reviewed by hand.",
  },
  {
    q: "Why does a price differ from my exchange?",
    a: "We show an aggregated market price from CoinGecko (or DefiLlama when CoinGecko has none). A single exchange can trade a little above or below it, especially for smaller coins.",
  },
  {
    q: "What does the risk score mean?",
    a: (
      <>
        A 0–100 screening score (higher = riskier) built from recent peg deviation, backing type, size and sudden
        supply changes. It is a quick signal from public market data, not a credit rating or investment advice. The{" "}
        <Link href="/monitor" className="underline">
          peg monitor
        </Link>{" "}
        explains the formula.
      </>
    ),
  },
  {
    q: "I set an alert but didn't get an email.",
    a: `Alerts fire only when the deviation crosses your threshold after you set it, and the move must show in two readings in a row, about 5 minutes apart, to filter out noise. Check your spam folder, and that the alert still shows as active on the coin's page.`,
  },
  {
    q: "How do I sign in?",
    a: "With your email. We send a one-time sign-in link: there's no password. Open the link on the same device and browser where you requested it.",
  },
  {
    q: "Can I invite someone?",
    a: "Not yet. During the private beta, access is by invite code. Ask them to join the waitlist from the home page, or tell us through the Feedback button.",
  },
  {
    q: "Is anything here financial or legal advice?",
    a: "No. StableLens summarizes public data and sources to help you understand the stablecoin ecosystem. Always check primary sources before making decisions.",
  },
  {
    q: "How do I report a bug or suggest a feature?",
    a: "Use the Feedback button at the top of every page. Tell us what you were trying to do and what happened; screenshots help, and you can also reply to any email from us.",
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Help &amp; FAQ</h1>
        <p className="text-muted">What each section does, where the data comes from and how often it updates.</p>
      </div>

      <section aria-labelledby="sections" className="flex flex-col gap-3">
        <h2 id="sections" className="text-lg font-semibold tracking-tight">
          The sections
        </h2>
        <div className="grid gap-3">
          {SECTIONS.map((s) => (
            <article key={s.id} id={s.id} className="rounded-lg border border-line bg-surface p-5">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-semibold">{s.title}</h3>
                <Link href={s.href} className="shrink-0 text-sm text-accent-text hover:underline">
                  Open →
                </Link>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="text-lg font-semibold tracking-tight">
          Frequently asked questions
        </h2>
        <div className="divide-y divide-line rounded-lg border border-line bg-surface">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
