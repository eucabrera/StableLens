/** Reference minimum collateral ratios. Liquity's are fixed in its contracts. */
export interface CollateralPreset {
  id: string;
  label: string;
  protocol: string;
  collateral: string;
  /** CoinGecko id of the collateral, for the live price. */
  geckoId: string | null;
  /** Minimum collateral ratio in %: below it the position can be liquidated. */
  minRatio: number;
  source: string | null;
}

export const PRESETS: CollateralPreset[] = [
  { id: "liquity-v2-eth", label: "Liquity V2 · ETH → BOLD", protocol: "Liquity V2", collateral: "ETH", geckoId: "ethereum", minRatio: 110, source: "https://docs.liquity.org/v2-faq/borrowing-and-liquidations" },
  { id: "liquity-v2-wsteth", label: "Liquity V2 · wstETH → BOLD", protocol: "Liquity V2", collateral: "wstETH", geckoId: "wrapped-steth", minRatio: 120, source: "https://docs.liquity.org/v2-faq/borrowing-and-liquidations" },
  { id: "liquity-v2-reth", label: "Liquity V2 · rETH → BOLD", protocol: "Liquity V2", collateral: "rETH", geckoId: "rocket-pool-eth", minRatio: 120, source: "https://docs.liquity.org/v2-faq/borrowing-and-liquidations" },
  { id: "custom", label: "Custom", protocol: "Custom", collateral: "Collateral", geckoId: null, minRatio: 150, source: null },
];

export interface CollateralInput {
  amount: number;
  price: number;
  debt: number;
  minRatio: number;
}

export type Health = "liquidatable" | "at-risk" | "healthy";

export interface CollateralResult {
  collateralValue: number;
  /** Collateral value ÷ debt, in %. Null without debt. */
  ratio: number | null;
  /** Largest debt this collateral allows at the minimum ratio. */
  maxDebt: number;
  /** Collateral price at which the ratio hits the minimum. */
  liquidationPrice: number | null;
  /** How far the collateral price can fall before liquidation, in %. */
  dropToLiquidation: number | null;
  health: Health | null;
}

/** Positions within this margin above the minimum ratio are flagged as at risk. */
export const RISK_BUFFER = 1.25;

export function computeCollateral({ amount, price, debt, minRatio }: CollateralInput): CollateralResult {
  const ok = (v: number) => Number.isFinite(v) && v >= 0;
  const collateralValue = ok(amount) && ok(price) ? amount * price : 0;
  const maxDebt = minRatio > 0 ? collateralValue / (minRatio / 100) : 0;
  if (!ok(debt) || debt === 0 || collateralValue === 0) {
    return { collateralValue, ratio: null, maxDebt, liquidationPrice: null, dropToLiquidation: null, health: null };
  }
  const ratio = (collateralValue / debt) * 100;
  const liquidationPrice = (debt * (minRatio / 100)) / amount;
  const dropToLiquidation = Math.max(0, (1 - liquidationPrice / price) * 100);
  const health: Health = ratio < minRatio ? "liquidatable" : ratio < minRatio * RISK_BUFFER ? "at-risk" : "healthy";
  return { collateralValue, ratio, maxDebt, liquidationPrice, dropToLiquidation, health };
}
