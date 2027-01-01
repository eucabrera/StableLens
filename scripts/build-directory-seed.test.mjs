import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCsv, toSql } from "./build-directory-seed.mjs";

describe("directory seed", () => {
  it("parses quoted CSV fields", () => {
    const rows = parseCsv('slug,name,tagline\r\na,"Acme, Inc.","Says ""hi""\ntwice"\n\n');
    expect(rows).toEqual([{ slug: "a", name: "Acme, Inc.", tagline: 'Says "hi"\ntwice' }]);
  });

  it("escapes SQL and validates rows", () => {
    const sql = toSql([{ slug: "a", name: "O'Brien", category: "issuer", chains: "Ethereum;Solana", featured: "yes" }]);
    expect(sql).toContain("'O''Brien'");
    expect(sql).toContain("array['Ethereum', 'Solana']::text[]");
    expect(sql).toMatch(/, true\)\non conflict/);
    expect(() => toSql([{ slug: "Bad Slug", name: "x", category: "bank", country: "usa" }])).toThrow(/bad slug[\s\S]*bad category[\s\S]*country/);
  });

  it("keeps the committed CSV valid, unique and in sync with the SQL", () => {
    const rows = parseCsv(readFileSync(new URL("../content/directory/companies.csv", import.meta.url), "utf8"));
    expect(rows.length).toBeGreaterThanOrEqual(100);
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    expect(readFileSync(new URL("../supabase/seed/directory.sql", import.meta.url), "utf8")).toBe(toSql(rows));
  });
});
