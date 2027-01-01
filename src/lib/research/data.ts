import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ResearchCategory, ResearchItem } from "./types";

interface Row {
  slug: string;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  category: string;
  tags: string[] | null;
  url: string;
  summary: string | null;
}

/** Curated library items (rows with a slug), newest first. Throws if the database isn't reachable. */
export async function getResearchItems(): Promise<ResearchItem[]> {
  const { data, error } = await createAdminClient()
    .from("research_items")
    .select("slug, title, authors, publisher, year, category, tags, url, summary")
    .not("slug", "is", null)
    .order("year", { ascending: false, nullsFirst: false })
    .order("title");
  if (error) throw error;
  return (data as Row[]).map((r) => ({ ...r, category: r.category as ResearchCategory, tags: r.tags ?? [] }));
}
