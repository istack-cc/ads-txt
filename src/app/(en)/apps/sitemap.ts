import type { MetadataRoute } from "next";
import { APPS } from "@/data/apps";

export const dynamic = "force-static";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://istack.cc";
const FALLBACK_LASTMOD = "2026-06-09T00:00:00.000Z";

function appLastModified(app: (typeof APPS)[number]) {
  return new Date(app.playStoreUpdatedOn ?? app.release_date ?? FALLBACK_LASTMOD);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const appUrls = APPS.map((app) => ({
    url: `${BASE_URL}/apps/${app.id}/`,
    // English PokeWert page content was updated on Dec 26, 2026.
    lastModified: app.id === "pokewert" ? new Date("2026-12-26T00:00:00.000Z") : appLastModified(app),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [
    ...appUrls,
    {
      url: `${BASE_URL}/de/apps/pokewert/`,
      // German page content was updated on Dec 26, 2026.
      lastModified: new Date("2026-12-26T00:00:00.000Z"),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    },
  ];
}
