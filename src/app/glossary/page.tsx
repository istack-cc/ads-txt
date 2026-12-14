import { GLOSSARY_TERMS } from "@/data/glossary";
import { GuideHub, hubMetadata } from "@/components/guide-hub";
import { metaDescription } from "@/lib/seo";

const PATH = "/glossary/";
const HEADING = "Mobile app glossary";
const INTRO =
  "Plain definitions of the terms behind everyday phone apps, from OCR and NFC to live wallpapers, pedometers and digital signatures.";

export const metadata = hubMetadata(PATH, "Mobile app glossary: OCR, NFC, PDF and more | iStack", INTRO);

export default function GlossaryHub() {
  return (
    <GuideHub
      path={PATH}
      heading={HEADING}
      intro={INTRO}
      entries={[...GLOSSARY_TERMS]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((t) => ({
          href: `/glossary/${t.term}/`,
          title: `What is ${t.name}?`,
          summary: metaDescription(t.definition, 220),
        }))}
    />
  );
}
