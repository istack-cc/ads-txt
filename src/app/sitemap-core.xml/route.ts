// Core URLs that don't fit the section sitemaps (home, privacy, terms, research).
// Linked from /sitemap.xml.

export const dynamic = "force-static";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://istack.cc";
const SITE_UPDATED = "2026-12-14T00:00:00.000Z";

const URLS = [
  { loc: "/", changefreq: "weekly", priority: "1.0", lastmod: SITE_UPDATED },
  { loc: "/research/free-app-landscape-2026/", changefreq: "yearly", priority: "0.9", lastmod: "2026-04-19T00:00:00.000Z" },
  { loc: "/privacy/", changefreq: "yearly", priority: "0.3", lastmod: "2026-04-08T00:00:00.000Z" },
  { loc: "/terms/", changefreq: "yearly", priority: "0.3", lastmod: "2026-04-08T00:00:00.000Z" },
];

export function GET() {
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${URLS.map(
  (u) => `  <url>
    <loc>${SITE_URL}${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
).join("\n")}
</urlset>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
