import Link from "next/link";
import "@/components/inner-page/inner-page.css";
import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { SHARE_IMAGE } from "@/lib/seo";
import { generateBreadcrumbListSchema, generateGraph, generateOrganizationSchema } from "@/lib/schema";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://istack.cc";

export type HubEntry = { href: string; title: string; summary: string };

export function hubMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website", siteName: "iStack", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}

export function GuideHub({
  path,
  heading,
  intro,
  entries,
}: {
  path: string;
  heading: string;
  intro: string;
  entries: HubEntry[];
}) {
  const url = `${SITE_URL}${path}`;
  const jsonLd = generateGraph([
    generateOrganizationSchema(),
    {
      "@type": "CollectionPage",
      "@id": `${url}#collection`,
      name: heading,
      description: intro,
      url,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: entries.length,
        itemListElement: entries.map((e, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: e.title,
          url: `${SITE_URL}${e.href}`,
        })),
      },
    },
    generateBreadcrumbListSchema([
      { name: "Home", item: SITE_URL },
      { name: heading, item: url },
    ]),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Nav appsHref="/#apps" />
      <main className="ist-inner">
        <div className="ist-inner-col">
          <nav aria-label="Breadcrumb" className="mb-8">
            <ol
              className="flex flex-wrap items-center gap-1.5 text-xs"
              style={{ color: "var(--muted-foreground)", fontFamily: "var(--font-outfit)" }}
            >
              <li>
                <Link href="/" style={{ color: "var(--accent)" }} className="hover:underline underline-offset-2">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">›</li>
              <li aria-current="page">{heading}</li>
            </ol>
          </nav>

          <h1
            className="mb-4 text-4xl font-semibold leading-tight"
            style={{ fontFamily: "var(--font-display)", color: "var(--foreground)", textWrap: "balance" }}
          >
            {heading}
          </h1>
          <p
            className="mb-10 text-base leading-relaxed"
            style={{ color: "var(--muted-foreground)", fontFamily: "var(--font-outfit)" }}
          >
            {intro}
          </p>

          <ul className="space-y-4">
            {entries.map((e) => (
              <li
                key={e.href}
                className="rounded-2xl border p-5"
                style={{ borderColor: "var(--border)", background: "var(--card)" }}
              >
                <h2
                  className="mb-2 text-lg font-semibold"
                  style={{ fontFamily: "var(--font-display)", color: "var(--foreground)" }}
                >
                  <Link href={e.href} className="hover:underline underline-offset-2">
                    {e.title}
                  </Link>
                </h2>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "var(--muted-foreground)", fontFamily: "var(--font-outfit)" }}
                >
                  {e.summary}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}
