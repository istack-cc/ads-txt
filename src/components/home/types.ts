/** Lean, serialisable app record passed from the server page to client home components. */
export interface HomeApp {
  id: string;
  name: string;
  subtitle: string;
  /** Local or remote square icon URL */
  iconUrl: string;
  /** Portrait phone screenshots (may be empty) */
  screenshots: string[];
  /** Human category name, e.g. "Utilities" */
  categoryName: string;
  /** SEO category id, e.g. "utilities" */
  categoryId: string;
  platform: "android" | "ios" | "both";
  rating?: number;
  installs?: string;
  /** Internal detail page, e.g. /apps/compass/ */
  href: string;
}

export interface HomeCategory {
  id: string;
  name: string;
  slug: string;
  count: number;
}
