import { BEST_OF_ARTICLES } from "@/data/best-of";
import { GuideHub, hubMetadata } from "@/components/guide-hub";
import { metaDescription } from "@/lib/seo";

const PATH = "/best/";
const HEADING = "Best free app lists";
const INTRO =
  "Ranked lists of the best free Android apps for one job each, tested on price, account requirements, offline support and privacy.";

export const metadata = hubMetadata(PATH, "Best free Android app lists (2026) | iStack", INTRO);

export default function BestHub() {
  return (
    <GuideHub
      path={PATH}
      heading={HEADING}
      intro={INTRO}
      entries={BEST_OF_ARTICLES.map((a) => ({
        href: `/best/${a.slug}/`,
        title: a.title,
        summary: metaDescription(a.tldr || a.description, 220),
      }))}
    />
  );
}
