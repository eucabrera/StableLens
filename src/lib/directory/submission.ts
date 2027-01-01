import { CATEGORIES, type Category } from "./types";
import { COUNTRIES } from "./countries";

export interface Submission {
  name: string;
  category: Category;
  website: string;
  country: string | null;
  foundedYear: number | null;
  chains: string[];
  tagline: string;
  description: string | null;
}

export type SubmissionResult = { ok: true; value: Submission } | { ok: false; errors: Record<string, string> };

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function normalizeUrl(raw: string): string | null {
  const v = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(v);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Validates the "Add your company" form. Pure, so it is unit-tested. */
export function parseSubmission(form: FormData, thisYear = new Date().getUTCFullYear()): SubmissionResult {
  const errors: Record<string, string> = {};
  const name = text(form.get("name"));
  const category = text(form.get("category"));
  const website = normalizeUrl(text(form.get("website")));
  const country = text(form.get("country")) || null;
  const foundedRaw = text(form.get("founded"));
  const founded = foundedRaw ? Number(foundedRaw) : null;
  const tagline = text(form.get("tagline"));
  const description = text(form.get("description")) || null;
  const chains = text(form.get("chains"))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);

  if (name.length < 2 || name.length > 80) errors.name = "Enter the company name.";
  else if (!slugify(name)) errors.name = "Use letters or numbers in the name.";
  if (!(CATEGORIES as readonly string[]).includes(category)) errors.category = "Choose a type.";
  if (!website) errors.website = "Enter a valid website, like example.com.";
  if (country && !COUNTRIES[country]) errors.country = "Choose a country from the list.";
  if (founded !== null && (!Number.isInteger(founded) || founded < 1700 || founded > thisYear)) errors.founded = `Enter a year between 1700 and ${thisYear}.`;
  if (tagline.length < 10 || tagline.length > 160) errors.tagline = "Describe the company in 10–160 characters.";
  if (description && description.length > 2000) errors.description = "Keep the description under 2,000 characters.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { name, category: category as Category, website: website!, country, foundedYear: founded, chains, tagline, description },
  };
}
