import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Download, Plus } from "lucide-react";
import type { CSSProperties } from "react";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { ScreensStrip } from "@/components/app-page/screens-strip";
import type { App, AppFaq } from "@/data/apps";
import "@/components/app-page/app-page.css";

type DescSection = {
  heading?: string;
  body: string;
};

type CategoryLike = {
  name: string;
  slug: string;
};

type HowToStep = {
  name: string;
  text: string;
};

type RelatedSeoLink = {
  title: string;
  href: string;
  description: string;
};

type LifestyleAsset = {
  src: string;
  alt: string;
};

type PremiumAppLandingPageProps = {
  app: App;
  category: CategoryLike;
  descSections: DescSection[];
  faqs: AppFaq[];
  howToSteps: HowToStep[];
  relatedApps: App[];
  relatedSeoLinks: RelatedSeoLink[];
  heroUrl: string;
  footerUrl: string;
  devUrl: string;
  jsonLd: unknown;
};

function formatInstalls(raw?: string) {
  const n = parseInt((raw ?? "0").replace(/\D/g, ""), 10) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M+`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K+`;
  if (n > 0) return `${n}+`;
  return "Free";
}

function platformStore(app: App) {
  if (app.platform === "ios") return "App Store";
  if (app.platform === "both") return "App Store and Google Play";
  return "Google Play";
}

function platformLabel(app: App) {
  if (app.platform === "ios") return "iPhone";
  if (app.platform === "both") return "Android and iPhone";
  return "Android";
}

function storeCtaLabel(app: App) {
  if (app.id === "lgv-theory-test") return "Practice on iPhone";
  if (app.platform === "both") return "Get free app";
  return "Free download";
}

function getProofStats(app: App, category: CategoryLike) {
  if (app.id === "lgv-theory-test") {
    return [
      { value: "85/100", label: "Multiple choice" },
      { value: "67/100", label: "Hazard pass mark" },
      { value: "2 parts", label: "Theory test" },
      { value: "UK", label: "Learner focus" },
    ];
  }

  // Plain, verifiable facts only: rating and installs show when the data is real.
  const installs = parseInt((app.playStoreInstalls ?? "0").replace(/\D/g, ""), 10) || 0;
  const de = app.id === "pokewert" && category.name === "Dienstprogramme";
  const stats: { value: string; label: string; href?: string }[] = [
    { value: de ? "Kostenlos" : "Free", label: de ? "Preis" : "Start" },
    { value: platformLabel(app), label: de ? "Plattform" : "Platform" },
  ];
  if (app.rating) stats.push({ value: app.rating.toFixed(1), label: de ? "Bewertung" : "Rating" });
  if (installs >= 100) stats.push({ value: formatInstalls(app.playStoreInstalls), label: "Installs" });
  stats.push({ value: category.name, label: de ? "Kategorie" : "Category", href: `/category/${category.slug}/` });
  return stats;
}

function getFeatures(app: App) {
  if (app.features.length > 0) {
    return app.features.slice(0, 3);
  }

  return [
    {
      title: "Focused workflow",
      description: app.short_description || app.description,
    },
    {
      title: "No account wall",
      description: "Open the app and start with the core tools without a long setup path.",
    },
    {
      title: "Clean repeat use",
      description: `${app.name} keeps the interface practical, fast, and easy to return to.`,
    },
  ];
}

function getLifestyleAssets(app: App): LifestyleAsset[] {
  if (app.id !== "ai-tanning") return [];

  return [
    {
      src: "/generated/ai-tanning-beach-walk.png",
      alt: "Adult women walking along a sunny beach shoreline",
    },
    {
      src: "/generated/ai-tanning-beach-lounge.png",
      alt: "Adult women relaxing on a beach with the ocean behind them",
    },
  ];
}

function getDescriptionSectionLimit(app: App) {
  if (
    app.id === "ai-tanning" ||
    app.id === "dmv-practice-test" ||
    app.id === "hair-cut" ||
    app.id === "gimin" ||
    app.id === "lgv-theory-test" ||
    app.id === "pokewert"
  ) {
    return 6;
  }

  return 3;
}

function getScreensIntro(app: App) {
  if (app.id === "pokewert") {
    return {
      eyebrow: "Kartenwert im Blick",
      title: "Scannen, Wert sehen, Sammlung ordnen.",
      body:
        "PokeWert zeigt Karten, EUR-Werte, Scan-Ergebnisse und Sammlungsaktionen direkt im Produktkontext. Die Screenshots spiegeln den dunklen violetten Scanner-Look der App.",
    };
  }

  if (app.id === "lgv-theory-test") {
    return {
      eyebrow: "UK LGV revision",
      title: "Move from lorry theory search to App Store practice.",
      body:
        "The page now treats screenshots as part of a conversion path: UK learner query, DVSA-style study context, real app screens, and a direct iPhone install action.",
    };
  }

  return {
    eyebrow: "Screens",
    title: "The product stays visible.",
    body:
      "A cleaner page should make the app easier to judge. Real screens, compact proof, and direct store actions do the work without extra decoration.",
  };
}

function getHowToIntro(app: App) {
  if (app.id === "pokewert") {
    return {
      eyebrow: "So funktioniert es",
      title: "Drei Schritte vom Scan zur Sammlung.",
    };
  }

  if (app.id === "lgv-theory-test") {
    return {
      eyebrow: "Revision funnel",
      title: "Three steps from UK search to LGV practice.",
    };
  }

  return {
    eyebrow: "How it works",
    title: "Three steps, no friction.",
  };
}

function getLandingLabels(app: App, category: CategoryLike) {
  const isGermanPokeWert = app.id === "pokewert" && category.name === "Dienstprogramme";

  if (isGermanPokeWert) {
    return {
      home: "Startseite",
      features: `Was ${app.name} kann`,
      viewScreens: "View screens",
      about: "Über",
      faq: "Häufige Fragen",
      ready: `Bereit für ${app.name}?`,
      readyBody: `Kostenlos im ${platformStore(app)}, mit direktem Einstieg in den Karten-Scanner.`,
      more: `Mehr ${category.name}`,
      seeAll: "Alle anzeigen",
    };
  }

  if (app.id === "lgv-theory-test") {
    return {
      home: "Home",
      features: "What the LGV theory app covers",
      viewScreens: "View screens",
      about: "UK test prep",
      faq: "LGV theory test questions",
      ready: "Ready to revise for your LGV theory test?",
      readyBody:
        "Free to download on the App Store, with a direct iPhone path for UK lorry theory, hazard perception, and Driver CPC study sessions.",
      more: `More ${category.name}`,
      seeAll: "See all",
    };
  }

  return {
    home: "Home",
    features: `What ${app.name} does`,
    viewScreens: "View screens",
    about: "About",
    faq: "Frequently asked questions",
    ready: `Ready to try ${app.name}?`,
    readyBody: `Free on ${platformStore(app)}, with a direct path into the core workflow.`,
    more: `More ${category.name}`,
    seeAll: "See all",
  };
}

function getOfficialSourceLinks(app: App) {
  if (app.id !== "lgv-theory-test") return [];

  return [
    {
      label: "GOV.UK theory test guide",
      href: "https://www.gov.uk/theory-test",
    },
    {
      label: "Book a theory test",
      href: "https://www.gov.uk/book-theory-test",
    },
    {
      label: "The Highway Code",
      href: "https://www.gov.uk/guidance/the-highway-code",
    },
    {
      label: "nidirect driving tests",
      href: "https://www.nidirect.gov.uk/information-and-services/motoring/driving-tests",
    },
  ];
}

/** Long headings get a smaller phone size so they stay within two lines. */
function h2Class(text: string) {
  return text.length > 44 ? "ap-h2 ap-h2--long" : "ap-h2";
}

/** A body-only block that is really a title line (short, no sentence ending). */
function isStandaloneTitle(section: DescSection) {
  const body = section.body.trim();
  return !section.heading && body.length < 70 && !body.includes("\n") && !/[.!?:]$/.test(body);
}

function StoreButton({
  app,
  href,
  tone = "ink",
}: {
  app: App;
  href: string;
  tone?: "ink" | "light";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`ap-store ap-store--${tone}`}
    >
      <Download className="ap-store-icon" aria-hidden="true" />
      <span className="ap-store-text">
        <span className="ap-store-main">{storeCtaLabel(app)}</span>
        <span className="ap-store-sub">{platformStore(app)}</span>
      </span>
    </a>
  );
}

export function PremiumAppLandingPage({
  app,
  category,
  descSections,
  faqs,
  howToSteps,
  relatedApps,
  relatedSeoLinks,
  heroUrl,
  footerUrl,
  devUrl,
  jsonLd,
}: PremiumAppLandingPageProps) {
  const screenshots = app.screenshots ?? [];
  const heroScreens = screenshots.slice(0, 3);
  const stripImages = screenshots.map((src, index) => ({
    src,
    alt: `${app.name} screenshot ${index + 1}`,
  }));
  const stats = getProofStats(app, category);
  const features = getFeatures(app);
  const lifestyleAssets = getLifestyleAssets(app);
  const screensIntro = getScreensIntro(app);
  const howToIntro = getHowToIntro(app);
  const labels = getLandingLabels(app, category);
  const officialSourceLinks = getOfficialSourceLinks(app);
  const sections = (descSections.length ? descSections : [{ body: app.description }]).slice(
    0,
    getDescriptionSectionLimit(app)
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <a href="#main-content" className="ap-skip">
        Skip to main content
      </a>
      <Nav />

      <main id="main-content" className="ap">
        {/* Hero: identity, plain facts, one primary action, real screens */}
        <section className="ap-hero" aria-labelledby="ap-title">
          <div className="ap-wrap ap-hero-grid">
            <div className="ap-hero-copy">
              <nav aria-label="Breadcrumb" className="ap-crumbs ap-in" style={{ "--d": 0 } as CSSProperties}>
                <ol>
                  <li>
                    <Link href="/">{labels.home}</Link>
                  </li>
                  <li>
                    <Link href={`/category/${category.slug}/`}>{category.name}</Link>
                  </li>
                  <li aria-current="page">{app.name}</li>
                </ol>
              </nav>

              <Image
                src={app.iconUrl}
                alt={`${app.name} icon`}
                width={88}
                height={88}
                className="ap-icon ap-in"
                style={{ "--d": 1 } as CSSProperties}
                priority
                unoptimized
              />
              <h1 id="ap-title" className={`ap-h1 ap-in${app.name.length > 18 ? " ap-h1--long" : ""}${app.name.length > 26 ? " ap-h1--xlong" : ""}`} style={{ "--d": 2 } as CSSProperties}>
                {app.name}
              </h1>
              <p className="ap-sub ap-in" style={{ "--d": 3 } as CSSProperties}>
                {app.subtitle}
              </p>
              <p className="ap-lede ap-in" style={{ "--d": 4 } as CSSProperties}>
                {app.short_description || app.description}
              </p>

              <dl className="ap-facts ap-in" style={{ "--d": 5 } as CSSProperties}>
                {stats.map((stat) => (
                  <div key={stat.label}>
                    <dt>{stat.label}</dt>
                    <dd>{stat.href ? <Link href={stat.href}>{stat.value}</Link> : stat.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="ap-actions ap-in" style={{ "--d": 6 } as CSSProperties}>
                <StoreButton app={app} href={heroUrl} />
                <a href="#screens" className="ap-textlink">
                  {labels.viewScreens}
                </a>
              </div>
            </div>

            <div className="ap-hero-media ap-in" style={{ "--d": 3 } as CSSProperties}>
              {heroScreens.length > 0 ? (
                <div className={`ap-hero-screens ap-hero-screens--${heroScreens.length}`}>
                  {heroScreens.map((src, index) => (
                    <Image
                      key={src}
                      src={src}
                      alt={`${app.name} screenshot ${index + 1}`}
                      width={360}
                      height={760}
                      className="ap-hero-shot"
                      priority={index === 0}
                      unoptimized
                    />
                  ))}
                </div>
              ) : (
                <Image
                  src={app.iconUrl}
                  alt={`${app.name} icon`}
                  width={168}
                  height={168}
                  className="ap-hero-icon"
                  unoptimized
                />
              )}
            </div>
          </div>
        </section>

        {/* Screenshot strip */}
        <section id="screens" className="ap-section ap-section--screens" aria-labelledby="ap-screens">
          <div className="ap-wrap ap-head" data-reveal>
            <h2 id="ap-screens" className={h2Class(screensIntro.title)}>{screensIntro.title}</h2>
            <p className="ap-kicker">{screensIntro.eyebrow}</p>
            <p className="ap-body">{screensIntro.body}</p>
          </div>
          {stripImages.length > 0 && <ScreensStrip images={stripImages} />}
        </section>

        {/* Key features, plain text */}
        <section id="proof" className="ap-section" aria-labelledby="ap-features">
          <div className="ap-wrap">
            <h2 id="ap-features" className={h2Class(labels.features)} data-reveal>{labels.features}</h2>
            <ul className="ap-cols">
              {features.map((feature) => (
                <li key={feature.title} data-reveal>
                  <h3 className="ap-h3">{feature.title}</h3>
                  <p className="ap-body">{feature.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {lifestyleAssets.length > 0 && (
          <section className="ap-section" aria-labelledby="ap-lifestyle">
            <div className="ap-wrap ap-split">
              <div className="ap-head" data-reveal>
                <h2 id="ap-lifestyle" className="ap-h2">Plan sun time with a calmer visual story.</h2>
                <p className="ap-kicker">Beach-ready</p>
                <p className="ap-body">
                  The page now pairs the app screenshots with warm lifestyle assets that match the UV, SPF,
                  and tanning use case without crowding the product UI.
                </p>
              </div>
              <div className="ap-photos">
                {lifestyleAssets.map((asset) => (
                  <Image
                    key={asset.src}
                    src={asset.src}
                    alt={asset.alt}
                    width={1536}
                    height={1024}
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 100vw"
                    data-reveal
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* How it works */}
        <section className="ap-section ap-section--mint" aria-labelledby="ap-howto">
          <div className="ap-wrap">
            <div className="ap-head" data-reveal>
              <h2 id="ap-howto" className={h2Class(howToIntro.title)}>{howToIntro.title}</h2>
              <p className="ap-kicker">{howToIntro.eyebrow}</p>
            </div>
            <ol className="ap-cols">
              {howToSteps.map((step) => (
                <li key={step.name} data-reveal>
                  <h3 className="ap-h3">{step.name}</h3>
                  <p className="ap-body">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* About: long description */}
        <section className="ap-section" aria-labelledby="ap-about">
          <div className="ap-wrap ap-split">
            <div className="ap-head ap-sticky" data-reveal>
              <h2 id="ap-about" className="ap-h2">{app.name}</h2>
              <p className="ap-kicker">
                {labels.about} ·{" "}
                <a href={devUrl} target="_blank" rel="noopener noreferrer" className="ap-link">
                  iStack
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </p>
            </div>
            <div className="ap-prose">
              {sections.map((section, index) =>
                isStandaloneTitle(section) ? (
                  <h3 key={index} className="ap-h3 ap-prose-title" data-reveal>
                    {section.body}
                  </h3>
                ) : (
                  <div key={index} data-reveal>
                    {section.heading && <h3 className="ap-h3">{section.heading}</h3>}
                    <p className="ap-body">{section.body}</p>
                  </div>
                )
              )}
              {officialSourceLinks.length > 0 && (
                <div data-reveal>
                  <h3 className="ap-h3">Official checks</h3>
                  <p className="ap-body">
                    Confirm current test rules, booking steps, fees, documents, and pass requirements with official UK sources before relying on any revision app.
                  </p>
                  <ul className="ap-inline-links">
                    {officialSourceLinks.map((link) => (
                      <li key={link.href}>
                        <a href={link.href} target="_blank" rel="noopener noreferrer" className="ap-link">
                          {link.label}
                          <ArrowUpRight aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>

        {relatedSeoLinks.length > 0 && (
          <section className="ap-section" aria-labelledby="ap-guides">
            <div className="ap-wrap">
              <h2 id="ap-guides" className="ap-h2" data-reveal>Related guides</h2>
              <ul className="ap-rows">
                {relatedSeoLinks.map((link) => (
                  <li key={link.href} data-reveal>
                    <Link href={link.href} className="ap-row">
                      <span className="ap-row-title">{link.title}</span>
                      <span className="ap-row-desc">{link.description}</span>
                      <ArrowUpRight className="ap-row-arrow" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* FAQ: native details, readable without JS */}
        <section id="faq" className="ap-section" aria-labelledby="ap-faq">
          <div className="ap-wrap ap-split">
            <div className="ap-head ap-sticky" data-reveal>
              <h2 id="ap-faq" className="ap-h2">{labels.faq}</h2>
            </div>
            <div className="ap-faq">
              {faqs.map((faq) => (
                <details key={faq.question} data-reveal>
                  <summary>
                    <h3>{faq.question}</h3>
                    <Plus className="ap-faq-icon" aria-hidden="true" />
                  </summary>
                  <p className="ap-body">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {relatedApps.length > 0 && (
          <section className="ap-section ap-section--related" aria-labelledby="ap-more">
            <div className="ap-wrap">
              <div className="ap-related-head" data-reveal>
                <h2 id="ap-more" className="ap-h2 ap-h2--sm">{labels.more}</h2>
                <Link href={`/category/${category.slug}/`} className="ap-link">
                  {labels.seeAll}
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </div>
              <ul className="ap-related">
                {relatedApps.slice(0, 6).map((related) => (
                  <li key={related.id}>
                    <Link href={`/apps/${related.id}/`} className="ap-related-item">
                      <Image
                        src={related.iconUrl}
                        alt={`${related.name} icon`}
                        width={56}
                        height={56}
                        unoptimized
                      />
                      <span>{related.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* Closing call to action */}
        <section className="ap-cta" aria-labelledby="ap-ready">
          <div className="ap-wrap ap-cta-inner" data-reveal>
            <div>
              <h2 id="ap-ready" className={h2Class(labels.ready)}>{labels.ready}</h2>
              <p className="ap-cta-body">{labels.readyBody}</p>
            </div>
            <StoreButton app={app} href={footerUrl} tone="light" />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
