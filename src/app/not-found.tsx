import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import "@/components/inner-page/inner-page.css";

export const metadata: Metadata = {
  title: "Page not found | iStack",
  description: "This page does not exist. Browse free iStack apps for Android and iPhone instead.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <>
      <Nav appsHref="/#apps" />
      <main className="ist-inner">
        <div className="ist-inner-col">
          <h1
            className="mb-4 text-4xl font-semibold leading-tight"
            style={{ fontFamily: "var(--font-display)", color: "var(--foreground)" }}
          >
            Page not found
          </h1>
          <p className="mb-8 text-base" style={{ color: "var(--muted-foreground)", fontFamily: "var(--font-outfit)" }}>
            This page does not exist or has moved. These pages are a good place to start:
          </p>
          <ul className="space-y-2 text-base" style={{ fontFamily: "var(--font-outfit)" }}>
            <li><Link href="/" style={{ color: "var(--accent)" }}>All free iStack apps</Link></li>
            <li><Link href="/how-to/" style={{ color: "var(--accent)" }}>How-to guides</Link></li>
            <li><Link href="/best/" style={{ color: "var(--accent)" }}>Best free app lists</Link></li>
            <li><Link href="/compare/" style={{ color: "var(--accent)" }}>App comparisons</Link></li>
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}
