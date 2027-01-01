"use client";

import { useMemo, useState } from "react";
import { formatUsdCompact } from "@/lib/format";
import { computeCollateral, PRESETS, RISK_BUFFER, type Health } from "@/lib/tools/collateral";

const BUFFER_PCT = Math.round((RISK_BUFFER - 1) * 100);

const HEALTH: Record<Health, { label: string; cls: string; icon: string; hint: string }> = {
  healthy: { label: "Healthy", cls: "text-good", icon: "●", hint: `More than ${BUFFER_PCT}% above the minimum ratio.` },
  "at-risk": {
    label: "At risk",
    cls: "text-[var(--status-watch-text)]",
    icon: "▲",
    hint: `Within ${BUFFER_PCT}% of the minimum ratio: a modest price drop could trigger liquidation.`,
  },
  liquidatable: { label: "Below minimum", cls: "text-accent-text", icon: "■", hint: "Under the minimum collateral ratio: the position can be liquidated." },
};

const usd = (v: number | null) =>
  v === null ? "—" : v >= 1e6 ? formatUsdCompact(v) : `$${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function CollateralCalculator({ prices }: { prices: Record<string, number> }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const preset = PRESETS.find((p) => p.id === presetId)!;
  const [amount, setAmount] = useState("10");
  const [priceInput, setPriceInput] = useState<string | null>(null);
  const [debtInput, setDebtInput] = useState<string | null>(null);
  const [customRatio, setCustomRatio] = useState("150");

  const livePrice = preset.geckoId ? prices[preset.geckoId] : undefined;
  const price = priceInput ?? (livePrice ? livePrice.toFixed(2) : "");
  // Until the user types a debt, default to half the collateral value (a 200% ratio).
  const debt = debtInput ?? String(Math.round((Number(amount) * Number(price)) / 2 / 100) * 100 || "");
  const minRatio = preset.id === "custom" ? Number(customRatio) : preset.minRatio;
  const result = useMemo(
    () => computeCollateral({ amount: Number(amount), price: Number(price), debt: Number(debt), minRatio }),
    [amount, price, debt, minRatio],
  );

  const input = "w-full rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-sm outline-none focus:border-accent";
  const label = "flex flex-col gap-1 text-xs font-medium uppercase tracking-wide text-muted";
  // Gauge: 0 → 3× the minimum ratio.
  const gaugeMax = minRatio * 3;
  const pos = (v: number) => `${Math.min(100, Math.max(0, (v / gaugeMax) * 100))}%`;

  return (
    <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
      <form className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5" onSubmit={(e) => e.preventDefault()}>
        <label className={label}>
          Protocol and collateral
          <select
            value={presetId}
            onChange={(e) => {
              setPresetId(e.target.value);
              setPriceInput(null);
            }}
            className={`${input} font-sans`}
          >
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
                {p.id !== "custom" ? ` (min ${p.minRatio}%)` : ""}
              </option>
            ))}
          </select>
        </label>
        {preset.id === "custom" && (
          <label className={label}>
            Minimum collateral ratio (%)
            <input type="number" min={100} step={1} value={customRatio} onChange={(e) => setCustomRatio(e.target.value)} className={input} />
          </label>
        )}
        <label className={label}>
          {preset.collateral} amount
          <input type="number" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} />
        </label>
        <label className={label}>
          <span>
            {preset.collateral} price (USD)
            {livePrice && priceInput === null && <span className="ml-1 normal-case tracking-normal text-good">· live</span>}
          </span>
          <input
            type="number"
            min={0}
            step="any"
            value={price}
            onChange={(e) => setPriceInput(e.target.value)}
            className={input}
            placeholder="Enter a price"
          />
        </label>
        <label className={label}>
          Stablecoins to borrow (USD)
          <input type="number" min={0} step="any" value={debt} onChange={(e) => setDebtInput(e.target.value)} className={input} />
        </label>
        {priceInput !== null && livePrice && (
          <button type="button" onClick={() => setPriceInput(null)} className="self-start text-xs text-muted underline hover:text-fg">
            Reset to live price ({usd(livePrice)})
          </button>
        )}
      </form>

      <div className="flex flex-col gap-4">
        <div className="rounded-lg border border-line bg-surface p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Collateral ratio</p>
            {result.health && (
              <p className={`text-sm font-medium ${HEALTH[result.health].cls}`}>
                <span aria-hidden="true">{HEALTH[result.health].icon}</span> {HEALTH[result.health].label}
              </p>
            )}
          </div>
          <p className="font-mono text-4xl font-medium" aria-live="polite">
            {result.ratio === null ? "—" : `${result.ratio.toFixed(1)}%`}
          </p>
          <p className="text-sm text-muted">
            Minimum {minRatio}%{result.health && ` · ${HEALTH[result.health].hint}`}
          </p>
          <div className="relative mt-4 h-3 rounded-full bg-surface-2" aria-hidden="true">
            <span className="absolute inset-y-0 left-0 rounded-l-full bg-[var(--status-off)] opacity-30" style={{ width: pos(minRatio) }} />
            <span
              className="absolute inset-y-0 bg-[var(--status-watch)] opacity-30"
              style={{ left: pos(minRatio), width: `calc(${pos(minRatio * RISK_BUFFER)} - ${pos(minRatio)})` }}
            />
            <span className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: pos(minRatio) }} />
            {result.ratio !== null && (
              <span className="absolute -top-1 size-5 -translate-x-1/2 rounded-full border-2 border-surface bg-fg" style={{ left: pos(result.ratio) }} />
            )}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-muted">
            <span>0%</span>
            <span>{gaugeMax}%</span>
          </div>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            ["Collateral value", usd(result.collateralValue)],
            ["Max borrow at minimum ratio", usd(result.maxDebt)],
            ["Liquidation price", result.liquidationPrice === null ? "—" : usd(result.liquidationPrice)],
            ["Price drop to liquidation", result.dropToLiquidation === null ? "—" : `${result.dropToLiquidation.toFixed(1)}%`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-line bg-surface p-4">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted">{k}</dt>
              <dd className="font-mono text-xl">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">
          {preset.source ? (
            <>
              {preset.protocol} minimum ratios from the{" "}
              <a href={preset.source} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline">
                official docs ↗
              </a>
              . Liquity also has a system-wide recovery mode with stricter limits, and fees are not included.{" "}
            </>
          ) : null}
          An estimate for learning, not financial advice.
        </p>
      </div>
    </div>
  );
}
