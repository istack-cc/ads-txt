import { HOW_TO_ARTICLES } from "@/data/how-to";
import { GuideHub, hubMetadata } from "@/components/guide-hub";
import { metaDescription } from "@/lib/seo";

const PATH = "/how-to/";
const HEADING = "How-to guides";
const INTRO =
  "Step-by-step guides for everyday phone tasks: scanning documents, signing PDFs, stamping photo locations, fancy fonts, workouts and more.";

export const metadata = hubMetadata(PATH, "How-to guides for Android and iPhone apps | iStack", INTRO);

export default function HowToHub() {
  return (
    <GuideHub
      path={PATH}
      heading={HEADING}
      intro={INTRO}
      entries={HOW_TO_ARTICLES.map((a) => ({
        href: `/how-to/${a.slug}/`,
        title: a.title,
        summary: metaDescription(a.description, 220),
      }))}
    />
  );
}
