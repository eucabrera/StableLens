import { flag, type Region } from "@/lib/directory/countries";

export const STATUSES = ["in_force", "enacted", "in_progress", "none", "restricted"] as const;
export type RegStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<RegStatus, string> = {
  in_force: "In force",
  enacted: "Enacted",
  in_progress: "In progress",
  none: "No framework",
  restricted: "Restricted",
};

export const STATUS_HINT: Record<RegStatus, string> = {
  in_force: "A stablecoin framework applies today.",
  enacted: "Law or final rules adopted, not yet in force.",
  in_progress: "Bill, draft rules or consultation under way.",
  none: "No stablecoin-specific rules.",
  restricted: "Stablecoins are banned or heavily restricted.",
};

/** Map fill and badge colour per status (CSS variables, so dark mode works). */
export const STATUS_FILL: Record<RegStatus, { color: string; opacity: number }> = {
  in_force: { color: "var(--status-ok)", opacity: 0.9 },
  enacted: { color: "var(--status-ok)", opacity: 0.45 },
  in_progress: { color: "var(--status-watch)", opacity: 0.7 },
  none: { color: "var(--line-strong)", opacity: 1 },
  restricted: { color: "var(--status-off)", opacity: 0.85 },
};

export interface Jurisdiction {
  code: string;
  name: string;
  region: Region;
  status: RegStatus;
  framework: string | null;
  regulator: string | null;
  effectiveDate: string | null;
  summary: string;
  nextStep: string | null;
  url: string | null;
  sources: string[];
  lastReviewed: string | null;
}

export const EVENT_KINDS = ["law", "regulation", "guidance", "consultation", "licensing", "enforcement", "market", "standard"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const KIND_LABEL: Record<EventKind, string> = {
  law: "Law",
  regulation: "Regulation",
  guidance: "Guidance",
  consultation: "Consultation",
  licensing: "Licensing",
  enforcement: "Enforcement",
  market: "Market event",
  standard: "Global standard",
};

export interface RegEvent {
  slug: string;
  date: string;
  precision: "day" | "month";
  jurisdiction: string;
  kind: EventKind;
  title: string;
  description: string | null;
  url: string | null;
}

/** Jurisdiction code for international bodies (FSB, BIS, IMF...). */
export const INTERNATIONAL = "XX";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "18 Jul 2025", or "Jul 2025" when only the month is known. Timezone-free. */
export function formatEventDate(date: string, precision: "day" | "month" = "day"): string {
  const [y, m, d] = date.split("-").map(Number);
  return precision === "month" ? `${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Flag emoji for a jurisdiction; a globe for international bodies. */
export function jFlag(code: string): string {
  return code === INTERNATIONAL ? "🌐" : flag(code);
}
