// Turns the regulation and research CSVs into SQL seeds:
//   content/regulation/jurisdictions.csv + events.csv → supabase/seed/regulation.sql
//   content/research/library.csv                      → supabase/seed/research.sql
// Usage: node scripts/build-s6-seeds.mjs
// Both files upsert (by jurisdiction / slug), so they can be re-run after editing the CSVs.
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "./build-directory-seed.mjs";

const file = (p) => new URL(`../${p}`, import.meta.url);

const STATUSES = new Set(["in_force", "enacted", "in_progress", "none", "restricted"]);
const REGIONS = new Set(["Americas", "Europe", "Asia-Pacific", "Middle East & Africa"]);
const KINDS = new Set(["law", "regulation", "guidance", "consultation", "licensing", "enforcement", "market", "standard"]);
const CATEGORIES = new Set(["academic", "policy", "industry", "whitepaper"]);

const str = (v) => (v ? `'${v.replace(/'/g, "''")}'` : "null");
const arr = (v) => {
  const items = v ? v.split(";").map((s) => s.trim()).filter(Boolean) : [];
  return items.length ? `array[${items.map(str).join(", ")}]::text[]` : "'{}'::text[]";
};
const date = (v) => (v ? `date '${v}'` : "null");
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isUrl = (v) => /^https:\/\/\S+$/.test(v);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function check(errors, rows, fn) {
  rows.forEach((r, i) => fn(r, (msg) => errors.push(`line ${i + 2}: ${msg}`)));
  if (errors.length) throw new Error(errors.join("\n"));
}

export function regulationSql(jurisdictions, events) {
  check([], jurisdictions, (r, fail) => {
    if (!/^[A-Z]{2}$/.test(r.jurisdiction)) fail(`bad jurisdiction "${r.jurisdiction}"`);
    if (!r.name) fail("missing name");
    if (!REGIONS.has(r.region)) fail(`bad region "${r.region}"`);
    if (!STATUSES.has(r.status)) fail(`bad status "${r.status}"`);
    if (!r.summary) fail("missing summary");
    if (r.effective_date && !isDate(r.effective_date)) fail("effective_date must be YYYY-MM-DD");
    if (r.last_reviewed && !isDate(r.last_reviewed)) fail("last_reviewed must be YYYY-MM-DD");
    if (r.url && !isUrl(r.url)) fail("url must start with https://");
    if (r.sources && !r.sources.split(";").every((s) => isUrl(s.trim()))) fail("sources must be https URLs separated by ;");
  });
  check([], events, (r, fail) => {
    if (!SLUG.test(r.slug)) fail(`bad slug "${r.slug}"`);
    if (!isDate(r.date)) fail("date must be YYYY-MM-DD");
    if (!["day", "month"].includes(r.date_precision)) fail("date_precision must be day or month");
    if (!/^[A-Z]{2}$/.test(r.jurisdiction)) fail(`bad jurisdiction "${r.jurisdiction}"`);
    if (!KINDS.has(r.kind)) fail(`bad kind "${r.kind}"`);
    if (!r.title) fail("missing title");
    if (r.url && !isUrl(r.url)) fail("url must start with https://");
  });
  const j = jurisdictions.map(
    (r) =>
      `  (${[
        str(r.jurisdiction),
        str(r.name),
        str(r.region),
        str(r.status),
        str(r.framework),
        str(r.regulator),
        date(r.effective_date),
        str(r.summary),
        str(r.next_step),
        str(r.url),
        arr(r.sources),
        date(r.last_reviewed),
      ].join(", ")})`,
  );
  const e = events.map(
    (r) =>
      `  (${[str(r.slug), date(r.date), str(r.date_precision), str(r.jurisdiction), str(r.kind), str(r.title), str(r.description), str(r.url)].join(", ")})`,
  );
  return `-- Generated from content/regulation/*.csv by scripts/build-s6-seeds.mjs. Do not edit by hand.
-- Run in the Supabase SQL Editor after migration 0007. Safe to re-run.
insert into regulations
  (jurisdiction, name, region, status, framework, regulator, effective_date, summary, next_step, url, sources, last_reviewed)
values
${j.join(",\n")}
on conflict (jurisdiction) do update set
  name = excluded.name, region = excluded.region, status = excluded.status, framework = excluded.framework,
  regulator = excluded.regulator, effective_date = excluded.effective_date, summary = excluded.summary,
  next_step = excluded.next_step, url = excluded.url, sources = excluded.sources, last_reviewed = excluded.last_reviewed,
  updated_at = now();

-- The timeline is curated entirely in events.csv: rows removed from the CSV are removed here too.
delete from regulatory_events where slug not in (${events.map((r) => str(r.slug)).join(", ")});
insert into regulatory_events (slug, event_date, date_precision, jurisdiction, kind, title, description, url)
values
${e.join(",\n")}
on conflict (slug) do update set
  event_date = excluded.event_date, date_precision = excluded.date_precision, jurisdiction = excluded.jurisdiction,
  kind = excluded.kind, title = excluded.title, description = excluded.description, url = excluded.url, updated_at = now();
`;
}

export function researchSql(items) {
  check([], items, (r, fail) => {
    if (!SLUG.test(r.slug)) fail(`bad slug "${r.slug}"`);
    if (!r.title) fail("missing title");
    if (!CATEGORIES.has(r.category)) fail(`bad category "${r.category}"`);
    if (r.year && !/^\d{4}$/.test(r.year)) fail("bad year");
    if (!isUrl(r.url)) fail("url must start with https://");
  });
  const v = items.map(
    (r) =>
      `  (${[str(r.slug), str(r.title), str(r.authors), str(r.publisher), r.year || "null", str(r.category), arr(r.tags), str(r.url), str(r.summary)].join(", ")})`,
  );
  return `-- Generated from content/research/library.csv by scripts/build-s6-seeds.mjs. Do not edit by hand.
-- Run in the Supabase SQL Editor after migration 0007. Safe to re-run: upserts by slug.
insert into research_items (slug, title, authors, publisher, year, category, tags, url, summary)
values
${v.join(",\n")}
on conflict (slug) do update set
  title = excluded.title, authors = excluded.authors, publisher = excluded.publisher, year = excluded.year,
  category = excluded.category, tags = excluded.tags, url = excluded.url, summary = excluded.summary, updated_at = now();
`;
}

export function loadS6() {
  const read = (p) => parseCsv(readFileSync(file(p), "utf8"));
  return {
    jurisdictions: read("content/regulation/jurisdictions.csv"),
    events: read("content/regulation/events.csv"),
    library: read("content/research/library.csv"),
  };
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const { jurisdictions, events, library } = loadS6();
  writeFileSync(file("supabase/seed/regulation.sql"), regulationSql(jurisdictions, events));
  writeFileSync(file("supabase/seed/research.sql"), researchSql(library));
  console.log(`${jurisdictions.length} jurisdictions, ${events.length} events → supabase/seed/regulation.sql`);
  console.log(`${library.length} research items → supabase/seed/research.sql`);
}
