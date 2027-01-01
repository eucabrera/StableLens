import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Welcome · StableLens" };

const STEPS = [
  {
    title: "Get the big picture",
    body: "The dashboard shows market cap, supply and volume for every stablecoin, updated every 5 minutes.",
    href: "/dashboard",
    cta: "Open the dashboard",
  },
  {
    title: "Set a peg alert",
    body: "Open a stablecoin in the peg monitor and choose a threshold (±0.1%, ±0.5% or ±1%). We email you when it's crossed.",
    href: "/monitor",
    cta: "Go to the peg monitor",
  },
  {
    title: "Explore, then tell us what you think",
    body: "Try the directory, regulation tracker and analysis tools. The Feedback button at the top takes a minute and shapes what we build next.",
    href: "/tools",
    cta: "See the analysis tools",
  },
];

export default function WelcomePage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="font-mono text-xs uppercase tracking-wide text-muted">Private beta</p>
        <h1 className="text-3xl font-bold tracking-tight">Welcome to StableLens</h1>
        <p className="text-muted">
          Thanks for testing StableLens early. Things may break: if they do, tell us through the Feedback button and
          we&apos;ll fix them fast.
        </p>
      </div>

      <ol className="flex flex-col gap-3">
        {STEPS.map((s, i) => (
          <li key={s.href} className="flex gap-4 rounded-lg border border-line bg-surface p-5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft font-mono text-sm font-bold text-accent-text">
              {i + 1}
            </span>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-semibold">{s.title}</h2>
              <p className="text-sm text-muted">{s.body}</p>
              <Link href={s.href} className="text-sm font-medium text-accent-text hover:underline">
                {s.cta} →
              </Link>
            </div>
          </li>
        ))}
      </ol>

      <p className="text-sm text-muted">
        New to stablecoins or not sure what a number means? The{" "}
        <Link href="/help" className="font-medium text-accent-text hover:underline">
          Help &amp; FAQ
        </Link>{" "}
        explains every section and where the data comes from.
      </p>
    </div>
  );
}
