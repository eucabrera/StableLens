import type { RiskScore } from "@/lib/peg/risk";
import type { PegStatus } from "@/lib/peg/status";

/** One monitored stablecoin, as sent to the client table. */
export interface MonitorRow {
  id: string;
  symbol: string;
  name: string;
  price: number;
  deviationPct: number;
  status: PegStatus;
  marketCap: number;
  prices24h: number[];
  maxDev24h: number | null;
  risk: RiskScore;
  /** Start of the active peg event, if any. */
  eventSince: string | null;
}

export interface AlertRow {
  id: string;
  stablecoinId: string;
  symbol: string;
  thresholdPct: number;
  lastNotifiedAt: string | null;
}

export interface CoinOption {
  id: string;
  symbol: string;
  name: string;
}
