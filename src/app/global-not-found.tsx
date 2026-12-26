import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter, Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import "@/app/globals.css";
import Link from "next/link";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import "@/components/inner-page/inner-page.css";

const serif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  display: "swap",
});

const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  display: "swap",
});

const text = Inter({
  variable: "--font-text-face",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Page not found | iStack",
  description: "This page does not exist. Browse free iStack apps for Android and iPhone instead.",
  robots: { index: false, follow: true },
};

export default function GlobalNotFound() {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${serif.variable} ${jakarta.variable} ${display.variable} ${text.variable} h-full antialiased`}
    >
      <body
        className="min-h-full flex flex-col bg-background text-foreground"
        suppressHydrationWarning
      >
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
      </body>
    </html>
  );
}
