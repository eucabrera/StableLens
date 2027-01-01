export const CATEGORIES = ["issuer", "infrastructure", "custody", "payments", "exchange", "defi", "security", "analytics"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  issuer: "Issuer",
  infrastructure: "Infrastructure",
  custody: "Custody",
  payments: "Payments",
  exchange: "Exchange",
  defi: "DeFi",
  security: "Security & risk",
  analytics: "Data & analytics",
};

export interface Company {
  slug: string;
  name: string;
  category: Category;
  tagline: string | null;
  description: string | null;
  /** ISO 3166-1 alpha-2, e.g. "US". */
  country: string | null;
  foundedYear: number | null;
  website: string | null;
  twitter: string | null;
  logoUrl: string | null;
  chains: string[];
  /** DefiLlama ids (same as stablecoins.id). */
  stablecoinIds: string[];
  sources: string[];
  featured: boolean;
}
