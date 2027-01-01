/**
 * Countries the directory can show, with an approximate center (for the map
 * bubbles) and a region for the region filter.
 */
export const REGIONS = ["Americas", "Europe", "Asia-Pacific", "Middle East & Africa"] as const;
export type Region = (typeof REGIONS)[number];

interface Country {
  name: string;
  lat: number;
  lon: number;
  region: Region;
}

export const COUNTRIES: Record<string, Country> = {
  AE: { name: "United Arab Emirates", lat: 24, lon: 54, region: "Middle East & Africa" },
  AR: { name: "Argentina", lat: -34, lon: -64, region: "Americas" },
  AU: { name: "Australia", lat: -25, lon: 134, region: "Asia-Pacific" },
  BH: { name: "Bahrain", lat: 26.05, lon: 50.55, region: "Middle East & Africa" },
  BM: { name: "Bermuda", lat: 32.3, lon: -64.8, region: "Americas" },
  BR: { name: "Brazil", lat: -10, lon: -52, region: "Americas" },
  BS: { name: "Bahamas", lat: 24.5, lon: -77.5, region: "Americas" },
  CA: { name: "Canada", lat: 56, lon: -100, region: "Americas" },
  CH: { name: "Switzerland", lat: 46.8, lon: 8.2, region: "Europe" },
  CL: { name: "Chile", lat: -33, lon: -71, region: "Americas" },
  CN: { name: "China", lat: 35, lon: 104, region: "Asia-Pacific" },
  CO: { name: "Colombia", lat: 4, lon: -73, region: "Americas" },
  CY: { name: "Cyprus", lat: 35, lon: 33, region: "Europe" },
  DE: { name: "Germany", lat: 51, lon: 10, region: "Europe" },
  DK: { name: "Denmark", lat: 56, lon: 10, region: "Europe" },
  EE: { name: "Estonia", lat: 59, lon: 25, region: "Europe" },
  ES: { name: "Spain", lat: 40, lon: -4, region: "Europe" },
  FI: { name: "Finland", lat: 64, lon: 26, region: "Europe" },
  FR: { name: "France", lat: 46.5, lon: 2.5, region: "Europe" },
  GB: { name: "United Kingdom", lat: 54, lon: -2, region: "Europe" },
  HK: { name: "Hong Kong", lat: 22.3, lon: 114.2, region: "Asia-Pacific" },
  IE: { name: "Ireland", lat: 53, lon: -8, region: "Europe" },
  IL: { name: "Israel", lat: 31.5, lon: 35, region: "Middle East & Africa" },
  IN: { name: "India", lat: 22, lon: 79, region: "Asia-Pacific" },
  IT: { name: "Italy", lat: 42.8, lon: 12.5, region: "Europe" },
  JP: { name: "Japan", lat: 36, lon: 138, region: "Asia-Pacific" },
  KR: { name: "South Korea", lat: 36.5, lon: 128, region: "Asia-Pacific" },
  KY: { name: "Cayman Islands", lat: 19.3, lon: -81.2, region: "Americas" },
  LI: { name: "Liechtenstein", lat: 47.1, lon: 9.5, region: "Europe" },
  LT: { name: "Lithuania", lat: 55.2, lon: 24, region: "Europe" },
  LU: { name: "Luxembourg", lat: 49.8, lon: 6.1, region: "Europe" },
  MT: { name: "Malta", lat: 35.9, lon: 14.4, region: "Europe" },
  MX: { name: "Mexico", lat: 23.5, lon: -102, region: "Americas" },
  NG: { name: "Nigeria", lat: 9, lon: 8, region: "Middle East & Africa" },
  NL: { name: "Netherlands", lat: 52.2, lon: 5.5, region: "Europe" },
  NO: { name: "Norway", lat: 61, lon: 9, region: "Europe" },
  PA: { name: "Panama", lat: 8.5, lon: -80, region: "Americas" },
  PL: { name: "Poland", lat: 52, lon: 19, region: "Europe" },
  PT: { name: "Portugal", lat: 39.5, lon: -8, region: "Europe" },
  SE: { name: "Sweden", lat: 62, lon: 15, region: "Europe" },
  SG: { name: "Singapore", lat: 1.35, lon: 103.8, region: "Asia-Pacific" },
  SV: { name: "El Salvador", lat: 13.8, lon: -88.9, region: "Americas" },
  TH: { name: "Thailand", lat: 15, lon: 101, region: "Asia-Pacific" },
  TR: { name: "Turkey", lat: 39, lon: 35, region: "Middle East & Africa" },
  TW: { name: "Taiwan", lat: 23.7, lon: 121, region: "Asia-Pacific" },
  US: { name: "United States", lat: 39, lon: -98, region: "Americas" },
  VG: { name: "British Virgin Islands", lat: 18.4, lon: -64.6, region: "Americas" },
  ZA: { name: "South Africa", lat: -29, lon: 25, region: "Middle East & Africa" },
};

export function countryName(code: string | null): string | null {
  return code ? (COUNTRIES[code]?.name ?? code) : null;
}

export function regionOf(code: string | null): Region | null {
  return code ? (COUNTRIES[code]?.region ?? null) : null;
}

/** Emoji flag from an ISO alpha-2 code. */
export function flag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
