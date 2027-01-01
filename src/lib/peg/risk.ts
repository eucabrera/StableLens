import type { PegMechanism } from "@/lib/market/types";

/**
 * StableLens risk score (0–100, higher = riskier). Methodology in
 * docs/risk-score.md — keep both in sync.
 */
export interface RiskInput {
  pegMechanism: PegMechanism;
  marketCap: number;
  /** Supply change over 24h in %, or null. */
  supplyChange24hPct: number | null;
  /** Largest |deviation| over 7 days in %, or null without history. */
  maxDeviation7dPct: number | null;
  /** Current deviation in %, used when there is no history yet. */
  currentDeviationPct: number | null;
}

export type RiskBand = "low" | "medium" | "high";

export interface RiskScore {
  score: number;
  band: RiskBand;
  parts: { peg: number; backing: number; size: number; supply: number };
}

const BACKING_POINTS: Record<PegMechanism, number> = {
  "fiat-backed": 0,
  "crypto-backed": 10,
  other: 15,
  algorithmic: 30,
};

export function riskScore(input: RiskInput): RiskScore {
  const dev = Math.abs(input.maxDeviation7dPct ?? input.currentDeviationPct ?? 0);
  // 40 points at a 1% deviation or more, linear below.
  const peg = Math.round(Math.min(40, dev * 40));
  const backing = BACKING_POINTS[input.pegMechanism];
  const size = input.marketCap >= 1e9 ? 0 : input.marketCap >= 1e8 ? 8 : 20;
  const supplyMove = Math.abs(input.supplyChange24hPct ?? 0);
  const supply = supplyMove >= 10 ? 10 : supplyMove >= 3 ? 5 : 0;

  const score = Math.min(100, peg + backing + size + supply);
  const band: RiskBand = score < 20 ? "low" : score <= 45 ? "medium" : "high";
  return { score, band, parts: { peg, backing, size, supply } };
}
