/** A price series: [timestamp ms, price]. */
export type Series = [number, number][];

const HOUR = 3_600_000;

/** Last price per hour bucket, keyed by the bucket start. */
function hourly(series: Series): Map<number, number> {
  const m = new Map<number, number>();
  for (const [t, p] of series) if (Number.isFinite(t) && Number.isFinite(p)) m.set(Math.floor(t / HOUR) * HOUR, p);
  return m;
}

/** Pairs of prices at the same hours, within the last `days` days (relative to the latest common hour). */
export function alignPair(a: Series, b: Series, days: number): [number, number][] {
  const ha = hourly(a);
  const hb = hourly(b);
  const common = [...ha.keys()].filter((t) => hb.has(t)).sort((x, y) => x - y);
  if (!common.length) return [];
  const since = common[common.length - 1] - days * 24 * HOUR;
  return common.filter((t) => t > since).map((t) => [ha.get(t)!, hb.get(t)!]);
}

/** Pearson correlation; null with fewer than 3 points or a flat series. */
export function pearson(pairs: [number, number][]): number | null {
  const n = pairs.length;
  if (n < 3) return null;
  let sx = 0, sy = 0;
  for (const [x, y] of pairs) {
    sx += x;
    sy += y;
  }
  const mx = sx / n, my = sy / n;
  let cov = 0, vx = 0, vy = 0;
  for (const [x, y] of pairs) {
    cov += (x - mx) * (y - my);
    vx += (x - mx) ** 2;
    vy += (y - my) ** 2;
  }
  if (vx === 0 || vy === 0) return null;
  return cov / Math.sqrt(vx * vy);
}

/** Plain-language strength for a correlation coefficient. */
export function correlationLabel(r: number | null): string {
  if (r === null) return "Not enough data";
  const a = Math.abs(r);
  const dir = r < 0 ? "negative" : "positive";
  if (a >= 0.7) return `Strong ${dir}`;
  if (a >= 0.4) return `Moderate ${dir}`;
  if (a >= 0.2) return `Weak ${dir}`;
  return "No clear relation";
}

export interface PegStats {
  /** Largest absolute deviation from $1 in the window, in %, signed. */
  maxDeviationPct: number | null;
  /** Share of hours more than 0.5% away from $1, in %. */
  hoursOffPegPct: number | null;
  /** Standard deviation of the price, in %. */
  volatilityPct: number | null;
  points: number;
}

/** Peg statistics for a USD stablecoin over the last `days` days. */
export function pegStats(series: Series, days: number, peg = 1): PegStats {
  const h = [...hourly(series)].sort((a, b) => a[0] - b[0]);
  if (!h.length) return { maxDeviationPct: null, hoursOffPegPct: null, volatilityPct: null, points: 0 };
  const since = h[h.length - 1][0] - days * 24 * HOUR;
  const prices = h.filter(([t]) => t > since).map(([, p]) => p);
  let max = 0;
  let off = 0;
  for (const p of prices) {
    const d = ((p - peg) / peg) * 100;
    if (Math.abs(d) > Math.abs(max)) max = d;
    if (Math.abs(d) > 0.5) off++;
  }
  const mean = prices.reduce((s, p) => s + p, 0) / prices.length;
  const sd = Math.sqrt(prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length);
  return { maxDeviationPct: max, hoursOffPegPct: (off / prices.length) * 100, volatilityPct: (sd / peg) * 100, points: prices.length };
}

/** Evenly thins a list to at most `max` items (for scatter plots). */
export function thin<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const step = items.length / max;
  return Array.from({ length: max }, (_, i) => items[Math.floor(i * step)]);
}
