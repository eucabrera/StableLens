import { CATEGORIES, type Category, type Company } from "./types";
import { REGIONS, regionOf, type Region } from "./countries";

export interface DirectoryFilters {
  q: string;
  categories: Category[];
  chains: string[];
  region: Region | null;
  country: string | null;
  /** Founded in or after this year. */
  since: number | null;
}

export const EMPTY_FILTERS: DirectoryFilters = { q: "", categories: [], chains: [], region: null, country: null, since: null };

type Params = { get(name: string): string | null };

const list = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

export function parseDirectoryFilters(params: Params): DirectoryFilters {
  const region = params.get("region");
  const country = params.get("country");
  const since = Number(params.get("since"));
  return {
    q: params.get("q") ?? "",
    categories: list(params.get("type")).filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c)),
    chains: list(params.get("chain")),
    region: (REGIONS as readonly string[]).includes(region ?? "") ? (region as Region) : null,
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    since: Number.isInteger(since) && since >= 1700 && since <= 2100 ? since : null,
  };
}

export function directoryFiltersToParams(f: DirectoryFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.categories.length) p.set("type", f.categories.join(","));
  if (f.chains.length) p.set("chain", f.chains.join(","));
  if (f.region) p.set("region", f.region);
  if (f.country) p.set("country", f.country);
  if (f.since) p.set("since", String(f.since));
  return p;
}

/** Lowercase without accents, for accent-insensitive matching ("tesoreria" finds "Tesorería"). */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Full-text match: every word of the query must appear in the company's searchable text. */
export function matchesQuery(c: Company, q: string, coinSymbols: string[] = []): boolean {
  const words = normalize(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = normalize([c.name, c.tagline, c.description, c.category, c.country, ...c.chains, ...coinSymbols].filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}

export function filterCompanies(
  companies: Company[],
  f: DirectoryFilters,
  symbolsBySlug: Record<string, string[]> = {},
): Company[] {
  return companies
    .filter(
      (c) =>
        matchesQuery(c, f.q, symbolsBySlug[c.slug]) &&
        (f.categories.length === 0 || f.categories.includes(c.category)) &&
        (f.chains.length === 0 || f.chains.some((ch) => c.chains.includes(ch))) &&
        (!f.region || regionOf(c.country) === f.region) &&
        (!f.country || c.country === f.country) &&
        (!f.since || (c.foundedYear !== null && c.foundedYear >= f.since)),
    )
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.name.localeCompare(b.name));
}

/** Most common chains across the directory, for the chain filter. */
export function topDirectoryChains(companies: Company[], n: number): string[] {
  const counts = new Map<string, number>();
  for (const c of companies) for (const ch of c.chains) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([ch]) => ch);
}

export function countByCountry(companies: Company[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of companies) if (c.country) out[c.country] = (out[c.country] ?? 0) + 1;
  return out;
}
