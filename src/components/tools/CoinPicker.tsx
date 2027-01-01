"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export interface CoinOption {
  id: string;
  symbol: string;
  name: string;
}

/** Chips for the selected coins plus a select to add more. Updates ?ids= and re-renders on the server. */
export function CoinPicker({ options, selected, max }: { options: CoinOption[]; selected: string[]; max: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const byId = new Map(options.map((o) => [o.id, o]));

  function go(ids: string[]) {
    const p = new URLSearchParams(params.toString());
    p.set("ids", ids.join(","));
    // Keep commas readable in the shareable URL (?ids=1,2,146).
    startTransition(() => router.replace(`${pathname}?${p.toString().replace(/%2C/g, ",")}`, { scroll: false }));
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      {selected.map((id) => (
        <span key={id} className="inline-flex items-center gap-1.5 rounded-full border border-fg bg-surface-2 py-1 pl-3 pr-1.5 text-sm">
          <span className="font-medium">{byId.get(id)?.symbol ?? id}</span>
          {selected.length > 1 && (
            <button
              type="button"
              onClick={() => go(selected.filter((s) => s !== id))}
              aria-label={`Remove ${byId.get(id)?.symbol ?? id}`}
              className="rounded-full px-1.5 text-muted hover:bg-surface hover:text-fg"
            >
              ×
            </button>
          )}
        </span>
      ))}
      {selected.length < max && (
        <select
          value=""
          onChange={(e) => e.target.value && go([...selected, e.target.value])}
          className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-accent"
          aria-label="Add a stablecoin"
        >
          <option value="">+ Add stablecoin…</option>
          {options
            .filter((o) => !selected.includes(o.id))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.symbol} — {o.name}
              </option>
            ))}
        </select>
      )}
      {pending && <span className="text-xs text-muted">Loading…</span>}
    </div>
  );
}
