import { describe, expect, it } from "vitest";
import { flag, regionOf } from "./countries";
import {
  countByCountry,
  directoryFiltersToParams,
  EMPTY_FILTERS,
  filterCompanies,
  matchesQuery,
  parseDirectoryFilters,
  topDirectoryChains,
} from "./filters";
import { normalizeUrl, parseSubmission, slugify } from "./submission";
import type { Company } from "./types";

const co = (slug: string, over: Partial<Company> = {}): Company => ({
  slug,
  name: slug,
  category: "issuer",
  tagline: null,
  description: null,
  country: null,
  foundedYear: null,
  website: null,
  twitter: null,
  logoUrl: null,
  chains: [],
  stablecoinIds: [],
  sources: [],
  featured: false,
  ...over,
});

const circle = co("circle", { name: "Circle", tagline: "Issuer of USDC and EURC", country: "US", foundedYear: 2013, chains: ["Ethereum", "Solana"] });
const sgForge = co("sg-forge", { name: "Société Générale-FORGE", country: "FR", chains: ["Ethereum"] });
const chainalysis = co("chainalysis", { name: "Chainalysis", category: "analytics", country: "US", foundedYear: 2014 });
const aave = co("aave", { name: "Aave", category: "defi", chains: ["Ethereum", "Arbitrum"], featured: true });
const all = [circle, sgForge, chainalysis, aave];

describe("directory filters", () => {
  it("round-trips through URL params and ignores bad values", () => {
    const f = { ...EMPTY_FILTERS, q: "usdc", categories: ["issuer" as const], chains: ["Solana"], country: "US", since: 2010 };
    expect(parseDirectoryFilters(directoryFiltersToParams(f))).toEqual(f);
    expect(parseDirectoryFilters(new URLSearchParams("type=bank,issuer&country=usa&since=99&region=Mars"))).toEqual({
      ...EMPTY_FILTERS,
      categories: ["issuer"],
    });
  });

  it("searches name, description, chains and stablecoin symbols, ignoring accents and case", () => {
    expect(matchesQuery(sgForge, "societe generale")).toBe(true);
    expect(matchesQuery(circle, "eurc issuer")).toBe(true);
    expect(matchesQuery(circle, "eurc tether")).toBe(false);
    expect(matchesQuery(aave, "gho", ["GHO"])).toBe(true);
  });

  it("combines filters and lists featured companies first", () => {
    const slugs = (f: Partial<typeof EMPTY_FILTERS>) => filterCompanies(all, { ...EMPTY_FILTERS, ...f }).map((c) => c.slug);
    expect(slugs({})).toEqual(["aave", "chainalysis", "circle", "sg-forge"]);
    expect(slugs({ categories: ["issuer", "analytics"] })).toEqual(["chainalysis", "circle", "sg-forge"]);
    expect(slugs({ chains: ["Solana", "Arbitrum"] })).toEqual(["aave", "circle"]);
    expect(slugs({ region: "Europe" })).toEqual(["sg-forge"]);
    expect(slugs({ country: "US", since: 2014 })).toEqual(["chainalysis"]);
  });

  it("counts chains and countries", () => {
    expect(topDirectoryChains(all, 2)).toEqual(["Ethereum", "Arbitrum"]);
    expect(countByCountry(all)).toEqual({ US: 2, FR: 1 });
  });
});

describe("countries", () => {
  it("maps regions and flags", () => {
    expect(regionOf("SG")).toBe("Asia-Pacific");
    expect(regionOf("XX")).toBeNull();
    expect(flag("US")).toBe("🇺🇸");
    expect(flag(null)).toBe("");
  });
});

describe("submission", () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(fields)) f.set(k, v);
    return f;
  };
  const valid = { name: "Acme Pay", category: "payments", website: "acme.com", tagline: "Stablecoin payouts for marketplaces" };

  it("slugifies names", () => {
    expect(slugify("Société Générale-FORGE")).toBe("societe-generale-forge");
    expect(slugify("  Trail of Bits & Co. ")).toBe("trail-of-bits-and-co");
  });

  it("normalizes websites", () => {
    expect(normalizeUrl("acme.com")).toBe("https://acme.com/");
    expect(normalizeUrl("http://acme.com/x")).toBe("http://acme.com/x");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
  });

  it("accepts a valid submission", () => {
    const r = parseSubmission(form({ ...valid, country: "MX", founded: "2021", chains: "Ethereum, Solana ,," }), 2027);
    expect(r).toEqual({
      ok: true,
      value: {
        name: "Acme Pay",
        category: "payments",
        website: "https://acme.com/",
        country: "MX",
        foundedYear: 2021,
        chains: ["Ethereum", "Solana"],
        tagline: "Stablecoin payouts for marketplaces",
        description: null,
      },
    });
  });

  it("reports each invalid field", () => {
    const r = parseSubmission(form({ name: "A", category: "bank", website: "nope", country: "XX", founded: "2030", tagline: "short" }), 2027);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["category", "country", "founded", "name", "tagline", "website"]);
  });
});
