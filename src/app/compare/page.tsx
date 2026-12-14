import { COMPARISON_ARTICLES } from "@/data/compare";
import { GuideHub, hubMetadata } from "@/components/guide-hub";
import { metaDescription } from "@/lib/seo";

const PATH = "/compare/";
const HEADING = "App comparisons";
const INTRO =
  "Side-by-side comparisons of free iStack apps and the well-known apps people weigh them against, on price, accounts and features.";

export const metadata = hubMetadata(PATH, "Free app comparisons: iStack vs popular apps | iStack", INTRO);

export default function CompareHub() {
  return (
    <GuideHub
      path={PATH}
      heading={HEADING}
      intro={INTRO}
      entries={COMPARISON_ARTICLES.map((a) => ({
        href: `/compare/${a.slug}/`,
        title: a.title,
        summary: metaDescription(a.description, 220),
      }))}
    />
  );
}
