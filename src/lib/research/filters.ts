import { normalize } from "@/lib/directory/filters";
import { RESEARCH_CATEGORIES, topicLabel, type ResearchCategory, type ResearchItem } from "./types";

export interface LibraryFilters {
  q: string;
  categories: ResearchCategory[];
  topic: string | null;
  /** Inclusive lower bound on the publication year. */
  since: number | null;
}

export const EMPTY_LIBRARY_FILTERS: LibraryFilters = { q: "", categories: [], topic: null, since: null };

export function parseLibraryFilters(params: URLSearchParams): LibraryFilters {
  const categories = (params.get("type") ?? "")
    .split(",")
    .filter((c): c is ResearchCategory => (RESEARCH_CATEGORIES as readonly string[]).includes(c));
  const since = Number(params.get("since"));
  return {
    q: params.get("q")?.slice(0, 100) ?? "",
    categories,
    topic: params.get("topic") || null,
    since: Number.isInteger(since) && since >= 1900 && since <= 2100 ? since : null,
  };
}

export function libraryFiltersToParams(f: LibraryFilters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.categories.length) p.set("type", f.categories.join(","));
  if (f.topic) p.set("topic", f.topic);
  if (f.since) p.set("since", String(f.since));
  return p;
}

function haystack(item: ResearchItem): string {
  return normalize([item.title, item.authors, item.publisher, item.summary, item.year, ...item.tags.map(topicLabel)].join(" "));
}

/**
 * Full-text search over title, authors, publisher, summary, year and topics:
 * every word of the query must appear (accents and case ignored).
 */
export function filterLibrary(items: ResearchItem[], f: LibraryFilters): ResearchItem[] {
  const words = normalize(f.q).split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    if (f.categories.length && !f.categories.includes(item.category)) return false;
    if (f.topic && !item.tags.includes(f.topic)) return false;
    if (f.since && (item.year === null || item.year < f.since)) return false;
    if (words.length) {
      const text = haystack(item);
      if (!words.every((w) => text.includes(w))) return false;
    }
    return true;
  });
}

/** Topics ordered by how many items use them. */
export function libraryTopics(items: ResearchItem[]): { topic: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of items) for (const t of i.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
}
