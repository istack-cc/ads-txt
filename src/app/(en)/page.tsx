import { AppOrbit } from "@/components/home/app-orbit";
import { Manifesto } from "@/components/home/manifesto";
import { PhoneStory } from "@/components/home/phone-story";
import { PHONE_PRELOAD_SCRIPT } from "@/components/home/phone-preload";
import { ReelCarousel } from "@/components/home/reel-carousel";
import {
  CATEGORIES,
  FEATURED,
  HERO_APPS,
  HOME_APPS,
  INSTALLS,
  LIVE_APPS,
  SECTION_APPS,
  SLIDES,
} from "@/components/home/data";
import { Footer } from "@/components/footer";
import { DEVELOPER_URL, IOS_DEVELOPER_URL } from "@/data/apps";
import { ORGANIZATION } from "@/data/organization";
import {
  generateGraph,
  generateHomePageSchema,
  generateItemListSchema,
  generateOrganizationSchema,
  generateWebSiteSchema,
} from "@/lib/schema";

import type { Metadata } from "next";

const HOME_SHARE_TITLE = "iStack Free Apps - Android & iPhone Tools, No Account";
const HOME_SHARE_DESCRIPTION =
  "Browse 52 free iStack Android and iPhone apps for photos, documents, utilities, fitness, education, and voice tools.";
const HOME_SHARE_IMAGE = {
  url: "/generated/istack-og.png",
  width: 1200,
  height: 630,
  alt: "iStack - 52 free Android and iPhone apps, no account needed",
};

// Branded share card for the homepage only (layout's openGraph is replaced here, so it is repeated in full).
export const metadata: Metadata = {
  openGraph: {
    title: HOME_SHARE_TITLE,
    description: HOME_SHARE_DESCRIPTION,
    type: "website",
    url: "/",
    siteName: "iStack",
    locale: "en_US",
    images: [HOME_SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_SHARE_TITLE,
    description: HOME_SHARE_DESCRIPTION,
    images: [HOME_SHARE_IMAGE],
  },
};

const jsonLd = generateGraph([
  generateOrganizationSchema(),
  generateWebSiteSchema(),
  generateHomePageSchema(),
  generateItemListSchema(FEATURED, "iStack Featured Apps"),
]);

export default function Home() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      <script dangerouslySetInnerHTML={{ __html: PHONE_PRELOAD_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <main id="main-content" className="home-v2">
        <PhoneStory
          heroApps={HERO_APPS}
          sectionApps={SECTION_APPS}
          categories={CATEGORIES}
          totalApps={LIVE_APPS.length}
          installsLabel={INSTALLS}
          avgRating={ORGANIZATION.aggregate_stats.avg_rating}
          playUrl={DEVELOPER_URL}
          iosUrl={IOS_DEVELOPER_URL}
        />
        <ReelCarousel id="screens" slides={SLIDES} />
        <AppOrbit id="shelf" apps={HOME_APPS} categories={CATEGORIES.filter((c) => c.count > 0)} />
        <Manifesto
          apps={HOME_APPS.filter((a) => a.iconUrl).slice(0, 24)}
          totalApps={LIVE_APPS.length}
          installsLabel={INSTALLS}
          avgRating={ORGANIZATION.aggregate_stats.avg_rating}
        />
      </main>

      <Footer />
    </>
  );
}
