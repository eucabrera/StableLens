import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadS6, regulationSql, researchSql } from "./build-s6-seeds.mjs";

const J = { jurisdiction: "US", name: "United States", region: "Americas", status: "enacted", summary: "Law's text." };
const E = { slug: "2025-07-us-genius", date: "2025-07-18", date_precision: "day", jurisdiction: "US", kind: "law", title: "Signed" };
const R = { slug: "a-2020-x", title: "X", category: "academic", url: "https://example.com", tags: "runs;reserves", year: "2020" };

describe("S6 seeds", () => {
  it("escapes SQL and writes arrays and dates", () => {
    const sql = regulationSql([{ ...J, effective_date: "2027-01-18", sources: "https://a.gov;https://b.gov" }], [E]);
    expect(sql).toContain("'Law''s text.'");
    expect(sql).toContain("date '2027-01-18'");
    expect(sql).toContain("array['https://a.gov', 'https://b.gov']::text[]");
    expect(sql).toContain("delete from regulatory_events where slug not in ('2025-07-us-genius')");
    expect(researchSql([R])).toContain("array['runs', 'reserves']::text[]");
  });

  it("rejects invalid rows", () => {
    expect(() => regulationSql([{ ...J, status: "done", region: "Mars" }], [E])).toThrow(/bad region[\s\S]*bad status/);
    expect(() => regulationSql([J], [{ ...E, date: "2025-13-40", kind: "rumour" }])).toThrow(/date must[\s\S]*bad kind/);
    expect(() => researchSql([{ ...R, category: "blog", url: "http://x" }])).toThrow(/bad category[\s\S]*https/);
  });

  it("keeps the committed CSVs valid, unique and in sync with the SQL", () => {
    const { jurisdictions, events, library } = loadS6();
    expect(jurisdictions.length).toBeGreaterThanOrEqual(30);
    expect(library.length).toBeGreaterThanOrEqual(50);
    expect(new Set(jurisdictions.map((r) => r.jurisdiction)).size).toBe(jurisdictions.length);
    expect(new Set(events.map((r) => r.slug)).size).toBe(events.length);
    expect(new Set(library.map((r) => r.slug)).size).toBe(library.length);
    const known = new Set([...jurisdictions.map((r) => r.jurisdiction), "XX"]);
    expect(events.filter((e) => !known.has(e.jurisdiction))).toEqual([]);
    const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
    expect(read("supabase/seed/regulation.sql")).toBe(regulationSql(jurisdictions, events));
    expect(read("supabase/seed/research.sql")).toBe(researchSql(library));
  });
});
