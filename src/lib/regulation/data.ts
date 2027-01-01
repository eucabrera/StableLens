import "server-only";
import type { Region } from "@/lib/directory/countries";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventKind, Jurisdiction, RegEvent, RegStatus } from "./types";

const J_COLUMNS = "jurisdiction, name, region, status, framework, regulator, effective_date, summary, next_step, url, sources, last_reviewed";
const E_COLUMNS = "slug, event_date, date_precision, jurisdiction, kind, title, description, url";

interface JRow {
  jurisdiction: string;
  name: string | null;
  region: string | null;
  status: string;
  framework: string | null;
  regulator: string | null;
  effective_date: string | null;
  summary: string | null;
  next_step: string | null;
  url: string | null;
  sources: string[] | null;
  last_reviewed: string | null;
}

interface ERow {
  slug: string;
  event_date: string;
  date_precision: string;
  jurisdiction: string;
  kind: string;
  title: string;
  description: string | null;
  url: string | null;
}

const toJurisdiction = (r: JRow): Jurisdiction => ({
  code: r.jurisdiction,
  name: r.name ?? r.jurisdiction,
  region: (r.region ?? "Europe") as Region,
  status: r.status as RegStatus,
  framework: r.framework,
  regulator: r.regulator,
  effectiveDate: r.effective_date,
  summary: r.summary ?? "",
  nextStep: r.next_step,
  url: r.url,
  sources: r.sources ?? [],
  lastReviewed: r.last_reviewed,
});

const toEvent = (r: ERow): RegEvent => ({
  slug: r.slug,
  date: r.event_date,
  precision: r.date_precision === "month" ? "month" : "day",
  jurisdiction: r.jurisdiction,
  kind: r.kind as EventKind,
  title: r.title,
  description: r.description,
  url: r.url,
});

/** Jurisdictions curated in S6 (rows with a summary), by name. Throws if the database isn't reachable. */
export async function getJurisdictions(): Promise<Jurisdiction[]> {
  const { data, error } = await createAdminClient().from("regulations").select(J_COLUMNS).not("summary", "is", null).order("name");
  if (error) throw error;
  return (data as JRow[]).map(toJurisdiction);
}

export async function getJurisdiction(code: string): Promise<Jurisdiction | null> {
  if (!/^[A-Z]{2}$/.test(code)) return null;
  const { data, error } = await createAdminClient().from("regulations").select(J_COLUMNS).eq("jurisdiction", code).maybeSingle();
  if (error) throw error;
  return data ? toJurisdiction(data as JRow) : null;
}

/** Timeline events, oldest first; only one jurisdiction's when `code` is given. */
export async function getEvents(code?: string): Promise<RegEvent[]> {
  let q = createAdminClient().from("regulatory_events").select(E_COLUMNS);
  if (code) q = q.eq("jurisdiction", code);
  const { data, error } = await q.order("event_date").order("slug");
  if (error) throw error;
  return (data as ERow[]).map(toEvent);
}
