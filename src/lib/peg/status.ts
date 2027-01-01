/** Traffic-light status for a deviation from the peg (shared by server and client). */
export type PegStatus = "ok" | "watch" | "off";

export function pegStatus(deviationPct: number | null): PegStatus | null {
  if (deviationPct === null) return null;
  const abs = Math.abs(deviationPct);
  if (abs <= 0.1) return "ok";
  if (abs <= 0.5) return "watch";
  return "off";
}

export const STATUS_LABEL: Record<PegStatus, string> = {
  ok: "On peg",
  watch: "Watch",
  off: "Off peg",
};

export const STATUS_HINT: Record<PegStatus, string> = {
  ok: "Within ±0.1% of $1",
  watch: "Between ±0.1% and ±0.5%",
  off: "More than ±0.5% from $1",
};
