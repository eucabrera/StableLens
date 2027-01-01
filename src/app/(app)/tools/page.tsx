import Link from "next/link";
import { TOOLS } from "@/components/tools/ToolHeader";

export const metadata = { title: "Analysis tools · StableLens" };

export default function ToolsPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Analysis tools</h1>
        <p className="max-w-3xl text-sm text-muted">Compare stablecoins, track yields and flows, and size collateralised positions.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="flex h-full flex-col gap-1.5 rounded-lg border border-line bg-surface p-5 hover:border-line-strong">
              <span className="font-semibold">{t.title} →</span>
              <span className="text-sm text-muted">{t.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
