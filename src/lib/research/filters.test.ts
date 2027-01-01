import { describe, expect, it } from "vitest";
import { filterLibrary, libraryFiltersToParams, libraryTopics, parseLibraryFilters, EMPTY_LIBRARY_FILTERS } from "./filters";
import type { ResearchItem } from "./types";

const item = (over: Partial<ResearchItem>): ResearchItem => ({
  slug: "x",
  title: "Untitled",
  authors: null,
  publisher: null,
  year: 2024,
  category: "academic",
  tags: [],
  url: "https://example.com",
  summary: null,
  ...over,
});

const items = [
  item({ slug: "a", title: "Taming wildcat stablecoins", authors: "Gary Gorton", year: 2023, tags: ["history", "runs"] }),
  item({ slug: "b", title: "Report on stablecoins", publisher: "US Treasury", category: "policy", year: 2021, tags: ["regulation"] }),
  item({ slug: "c", title: "Public information and stablecoin runs", authors: "Iñaki Aldasoro", year: 2024, tags: ["runs"] }),
  item({ slug: "d", title: "Stablecoins dashboard", category: "industry", year: null, tags: ["market-data"] }),
];
const slugs = (r: ResearchItem[]) => r.map((i) => i.slug);

describe("library filters", () => {
  it("searches every word across fields, ignoring accents and case", () => {
    expect(slugs(filterLibrary(items, { ...EMPTY_LIBRARY_FILTERS, q: "inaki runs" }))).toEqual(["c"]);
    expect(slugs(filterLibrary(items, { ...EMPTY_LIBRARY_FILTERS, q: "treasury" }))).toEqual(["b"]);
    expect(slugs(filterLibrary(items, { ...EMPTY_LIBRARY_FILTERS, q: "runs stability" }))).toEqual(["a", "c"]);
  });

  it("filters by category, topic and year (undated items drop out of year filters)", () => {
    expect(slugs(filterLibrary(items, { ...EMPTY_LIBRARY_FILTERS, categories: ["policy", "industry"] }))).toEqual(["b", "d"]);
    expect(slugs(filterLibrary(items, { ...EMPTY_LIBRARY_FILTERS, topic: "runs", since: 2024 }))).toEqual(["c"]);
  });

  it("round-trips through the URL and rejects junk", () => {
    const f = { q: "gorton", categories: ["academic" as const], topic: "runs", since: 2020 };
    expect(parseLibraryFilters(libraryFiltersToParams(f))).toEqual(f);
    expect(parseLibraryFilters(new URLSearchParams("type=blog,policy&since=1066"))).toEqual({ ...EMPTY_LIBRARY_FILTERS, categories: ["policy"] });
  });

  it("orders topics by use", () => {
    expect(libraryTopics(items)[0]).toEqual({ topic: "runs", count: 2 });
  });
});
