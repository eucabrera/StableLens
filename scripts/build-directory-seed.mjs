// Turns content/directory/companies.csv into supabase/seed/directory.sql.
// Usage: node scripts/build-directory-seed.mjs
// The SQL upserts by slug, so it can be re-run after editing the CSV.
import { readFileSync, writeFileSync } from "node:fs";

const SRC = new URL("../content/directory/companies.csv", import.meta.url);
const OUT = new URL("../supabase/seed/directory.sql", import.meta.url);

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const endField = () => {
    row.push(field);
    field = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") endField();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      endField();
      rows.push(row);
      row = [];
    } else field += c;
  }
  if (field || row.length) {
    endField();
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const CATEGORIES = new Set(["issuer", "infrastructure", "custody", "payments", "exchange", "defi", "security", "analytics"]);
const str = (v) => (v ? `'${v.replace(/'/g, "''")}'` : "null");
const arr = (v) => {
  const items = v ? v.split(";").map((s) => s.trim()).filter(Boolean) : [];
  return items.length ? `array[${items.map(str).join(", ")}]::text[]` : "'{}'::text[]";
};

export function toSql(rows) {
  const errors = [];
  const values = rows.map((r, i) => {
    const line = i + 2;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug)) errors.push(`line ${line}: bad slug "${r.slug}"`);
    if (!r.name) errors.push(`line ${line}: missing name`);
    if (!CATEGORIES.has(r.category)) errors.push(`line ${line}: bad category "${r.category}"`);
    if (r.country && !/^[A-Z]{2}$/.test(r.country)) errors.push(`line ${line}: country must be an ISO code like US`);
    if (r.founded_year && !/^\d{4}$/.test(r.founded_year)) errors.push(`line ${line}: bad founded_year`);
    return `  (${[
      str(r.slug),
      str(r.name),
      str(r.category),
      str(r.tagline),
      str(r.description),
      str(r.country),
      r.founded_year || "null",
      str(r.website),
      str(r.twitter),
      str(r.logo_url),
      arr(r.chains),
      arr(r.stablecoin_ids),
      arr(r.sources),
      /^(yes|true|1)$/i.test(r.featured) ? "true" : "false",
    ].join(", ")})`;
  });
  if (errors.length) throw new Error(errors.join("\n"));
  return `-- Generated from content/directory/companies.csv by scripts/build-directory-seed.mjs. Do not edit by hand.
-- Run in the Supabase SQL Editor after migration 0006. Safe to re-run: upserts by slug.
insert into directory_entries
  (slug, name, category, tagline, description, country, founded_year, website, twitter, logo_url, chains, stablecoin_ids, sources, featured)
values
${values.join(",\n")}
on conflict (slug) do update set
  name = excluded.name, category = excluded.category, tagline = excluded.tagline, description = excluded.description,
  country = excluded.country, founded_year = excluded.founded_year, website = excluded.website, twitter = excluded.twitter,
  logo_url = excluded.logo_url, chains = excluded.chains, stablecoin_ids = excluded.stablecoin_ids, sources = excluded.sources,
  featured = excluded.featured, status = 'published', updated_at = now();
`;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const rows = parseCsv(readFileSync(SRC, "utf8"));
  writeFileSync(OUT, toSql(rows));
  console.log(`${rows.length} companies → supabase/seed/directory.sql`);
}
