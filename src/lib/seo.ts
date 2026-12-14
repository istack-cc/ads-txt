// Shared search and share-card helpers for page metadata.

export const SHARE_IMAGE = {
  url: "/generated/istack-og.png",
  width: 1200,
  height: 630,
  alt: "iStack - free Android and iPhone apps, no account needed",
};

/**
 * Keep a meta description inside what search results show (about 155 characters).
 * Cuts at the last full sentence that fits, otherwise at a word boundary.
 */
export function metaDescription(text: string, max = 158): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max);
  const sentenceEnd = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (sentenceEnd >= 80) return head.slice(0, sentenceEnd + 1);
  const space = head.lastIndexOf(" ");
  return `${head.slice(0, space > 60 ? space : max - 1).replace(/[,;:\s—-]+$/, "")}…`;
}

type SeoOverride = { title?: string; description?: string };

// Search-result titles and descriptions where the on-page text runs too long for results.
// The visible headline and intro on each page stay as they are.
const OVERRIDES: Record<string, SeoOverride> = {
  "/best/best-free-pdf-scanner-apps-android/": {
    description:
      "The 5 best free PDF scanner apps for Android in 2026, compared on price, OCR, offline use and privacy. No trials, paywalls or forced sign-in.",
  },
  "/best/best-free-step-counter-apps-android/": {
    title: "Best free step counter app for Android (2026): 4 picks",
    description:
      "Looking for the best free step counter app for Android? We compared 4 free pedometer apps on battery use, accounts, offline support and simplicity.",
  },
  "/best/best-free-home-workout-apps-no-equipment/": {
    description:
      "The 4 best free home workout apps for Android with no equipment, compared on price, accounts, program structure and offline support.",
  },
  "/best/best-free-fancy-font-generator-apps/": {
    title: "Best free fancy font generator apps (2026)",
    description:
      "The 4 best free fancy font generators for Instagram bios, TikTok captions and WhatsApp names, compared on speed, offline use and styles.",
  },
  "/compare/pdf-scanner-vs-adobe-scan/": {
    description:
      "iStack PDF Scanner vs Adobe Scan on Android: price, account requirements, OCR and offline scanning compared side by side.",
  },
  "/compare/home-workout-vs-nike-training-club/": {
    title: "Home Workout vs Nike Training Club: free app comparison",
    description:
      "iStack Home Workout vs Nike Training Club: two free no-equipment workout apps for Android compared on programs, accounts and offline use.",
  },
  "/compare/step-counter-vs-google-fit/": {
    title: "Step Counter vs Google Fit: which pedometer to use?",
    description:
      "iStack Step Counter vs Google Fit on Android: a light, instant pedometer against a full health platform. See which one fits your needs.",
  },
  "/compare/font-generator-vs-lingojam/": {
    title: "Font Generator vs LingoJam: fancy text for Instagram",
    description:
      "iStack Font Generator, an Android app, vs LingoJam, a web tool: which makes better fancy Unicode text for Instagram and social media.",
  },
  "/compare/signature-maker-vs-docusign/": {
    title: "Signature Maker vs DocuSign: free PDF signing",
    description:
      "DocuSign vs iStack Signature Maker: when you need legally binding e-signatures, and when a free, no-account Android PDF signer is enough.",
  },
  "/how-to/how-to-add-location-stamps-to-digital-photos/": {
    description:
      "Add GPS coordinates, address, date and time stamps to Android photos with GPS Photo. A visible location stamp for travel, field work or records.",
  },
  "/how-to/how-to-eject-water-from-phone-speaker-with-speaker-cleaner/": {
    title: "How to eject water from your phone speaker",
    description:
      "Speaker Cleaner plays tuned sound frequencies that push water out of your phone speaker in seconds and fix muffled audio after rain or splashes.",
  },
  "/how-to/how-to-make-a-photo-collage-on-android/": {
    title: "How to make a photo collage on Android",
    description:
      "Combine photos into one image with grid layouts, frames and stickers in Photo Collage. Make collages for Instagram, WhatsApp or print in a minute.",
  },
  "/how-to/how-to-make-a-time-warp-camera-effect/": {
    description:
      "Make scan warp videos and freeze-frame distortions on Android with the moving scan line in Time Warp Scan. No separate video editor needed.",
  },
  "/how-to/how-to-prepare-for-the-lgv-theory-test-uk/": {
    description:
      "Prepare for the UK LGV and HGV theory test on iPhone: multiple choice revision, hazard perception practice, Driver CPC parts and GOV.UK booking rules.",
  },
  "/how-to/how-to-scan-documents-with-pdf-scanner/": {
    description:
      "Turn your Android camera into a document scanner with PDF Scanner. Scan paper, receipts and forms into clean PDFs with no account or subscription.",
  },
  "/how-to/how-to-sign-a-pdf-on-android-with-signature-maker/": {
    description:
      "Draw a digital signature and add it to PDF documents on Android with Signature Maker. It takes under a minute, with no printing or scanning.",
  },
  "/how-to/how-to-start-a-home-workout-routine-no-equipment/": {
    description:
      "Start a no-equipment home workout routine with Home Workout: structured full-body plans from beginner to advanced, with no gym or gear needed.",
  },
  "/how-to/how-to-track-daily-steps-with-step-counter/": {
    description:
      "Count your daily steps with Step Counter, which uses the pedometer sensor already in your phone. No wearable needed, just carry your phone.",
  },
  "/how-to/how-to-translate-voice-in-real-time-with-translate-app/": {
    description:
      "Translate speech in real time between dozens of languages with the Translate app. Speak into your phone and hear the translation instantly.",
  },
  "/how-to/how-to-use-cool-fonts-on-instagram-with-font-generator/": {
    description:
      "Make stylish fonts for Instagram bios, WhatsApp status and more with Font Generator. Copy and paste the text anywhere, no special keyboard needed.",
  },
};

export function seoTitle(path: string, fallback: string): string {
  return OVERRIDES[path]?.title ?? fallback;
}

export function seoDescription(path: string, fallback: string): string {
  return OVERRIDES[path]?.description ?? metaDescription(fallback);
}
