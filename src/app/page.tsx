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
