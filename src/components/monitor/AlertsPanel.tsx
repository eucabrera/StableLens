"use client";

import { useActionState } from "react";
import { createAlert, deleteAlert, type AlertFormState } from "@/app/(app)/monitor/actions";
import { formatAgo } from "@/lib/format";
import type { AlertRow, CoinOption } from "./types";

const THRESHOLDS = [0.1, 0.5, 1];

export function AlertsPanel({
  alerts,
  coins,
  fixedCoin,
  email,
}: {
  alerts: AlertRow[];
  coins: CoinOption[];
  /** On a coin page: the form is for this coin only. */
  fixedCoin?: CoinOption;
  email: string | null;
}) {
  const [state, action, pending] = useActionState<AlertFormState, FormData>(createAlert, {});
  const shown = fixedCoin ? alerts.filter((a) => a.stablecoinId === fixedCoin.id) : alerts;

  return (
    <section id="alerts" className="flex scroll-mt-20 flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{fixedCoin ? `Alerts for ${fixedCoin.symbol}` : "Your alerts"}</h2>
        <p className="text-sm text-muted">
          We email {email ? <span className="font-mono text-fg">{email}</span> : "you"} when a stablecoin moves past the threshold
          you choose, once it has held for two checks (about 10 minutes). One email per depeg, and at most one per alert every 6 hours.
        </p>
      </div>

      <form action={action} className="flex flex-wrap items-end gap-3">
        {fixedCoin ? (
          <input type="hidden" name="stablecoin" value={fixedCoin.id} />
        ) : (
          <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Stablecoin</span>
            <select
              name="stablecoin"
              required
              defaultValue=""
              className="rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
            >
              <option value="" disabled>
                Choose…
              </option>
              {coins.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.symbol} — {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">Threshold</legend>
          <div className="flex rounded-md border border-line p-0.5">
            {THRESHOLDS.map((t, i) => (
              <label key={t} className="cursor-pointer">
                <input type="radio" name="threshold" value={t} defaultChecked={i === 1} className="peer sr-only" />
                <span className="block rounded px-3 py-1.5 font-mono text-xs text-muted peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  ±{t}%
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Add alert"}
        </button>
      </form>
      <p aria-live="polite" className="min-h-5 text-sm">
        {state.error && <span className="text-accent-text">{state.error}</span>}
        {state.ok && <span className="text-good">Alert saved.</span>}
      </p>

      {shown.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {shown.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <span className="font-semibold">{a.symbol}</span> <span className="font-mono text-muted">beyond ±{a.thresholdPct}%</span>
                <span className="ml-2 text-xs text-muted">
                  {a.lastNotifiedAt ? `last email ${formatAgo(a.lastNotifiedAt)}` : "no emails yet"}
                </span>
              </span>
              <form action={deleteAlert}>
                <input type="hidden" name="id" value={a.id} />
                <button className="text-xs text-muted underline hover:text-fg">Remove</button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No alerts yet.</p>
      )}
    </section>
  );
}
