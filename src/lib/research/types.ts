export const RESEARCH_CATEGORIES = ["policy", "academic", "industry", "whitepaper"] as const;
export type ResearchCategory = (typeof RESEARCH_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<ResearchCategory, string> = {
  policy: "Policy & official",
  academic: "Academic",
  industry: "Industry & data",
  whitepaper: "Whitepapers & docs",
};

export const TOPIC_LABEL: Record<string, string> = {
  regulation: "Regulation",
  reserves: "Reserves",
  runs: "Runs & stability",
  payments: "Payments",
  "monetary-policy": "Monetary policy",
  banking: "Banking",
  "market-data": "Market data",
  defi: "DeFi",
  "emerging-markets": "Emerging markets",
  history: "History",
  "cross-border": "Cross-border",
  "financial-integrity": "Financial integrity",
};

export const topicLabel = (t: string) => TOPIC_LABEL[t] ?? t;

export interface ResearchItem {
  slug: string;
  title: string;
  authors: string | null;
  publisher: string | null;
  year: number | null;
  category: ResearchCategory;
  tags: string[];
  url: string;
  summary: string | null;
}
