import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Category, Company } from "./types";

const COLUMNS =
  "slug, name, category, tagline, description, country, founded_year, website, twitter, logo_url, chains, stablecoin_ids, sources, featured";

interface Row {
  slug: string;
  name: string;
  category: string;
  tagline: string | null;
  description: string | null;
  country: string | null;
  founded_year: number | null;
  website: string | null;
  twitter: string | null;
  logo_url: string | null;
  chains: string[] | null;
  stablecoin_ids: string[] | null;
  sources: string[] | null;
  featured: boolean | null;
}

function toCompany(r: Row): Company {
  return {
    slug: r.slug,
    name: r.name,
    category: r.category as Category,
    tagline: r.tagline,
    description: r.description,
    country: r.country,
    foundedYear: r.founded_year,
    website: r.website,
    twitter: r.twitter,
    logoUrl: r.logo_url,
    chains: r.chains ?? [],
    stablecoinIds: r.stablecoin_ids ?? [],
    sources: r.sources ?? [],
    featured: Boolean(r.featured),
  };
}

/** Published companies, featured first. Throws if the database isn't reachable. */
export async function getCompanies(): Promise<Company[]> {
  const { data, error } = await createAdminClient()
    .from("directory_entries")
    .select(COLUMNS)
    .eq("status", "published")
    .not("slug", "is", null)
    .order("featured", { ascending: false })
    .order("name");
  if (error) throw error;
  return (data as Row[]).map(toCompany);
}

export async function getCompany(slug: string): Promise<Company | null> {
  const { data, error } = await createAdminClient()
    .from("directory_entries")
    .select(COLUMNS)
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data ? toCompany(data as Row) : null;
}

export function isDirectoryConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
