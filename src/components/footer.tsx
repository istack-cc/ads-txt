import { DEVELOPER_URL, IOS_DEVELOPER_URL, SUPPORT_EMAIL } from "@/data/apps";
import { CATEGORIES_LIST } from "@/data/categories";
import { ORGANIZATION } from "@/data/organization";
import "./footer.css";

// Keyword-named links to the most searched app pages (internal linking for search).
const POPULAR_APPS = [
  { name: "Time Warp Scan", href: "/apps/time-warp-scan/" },
  { name: "Color Scanner", href: "/apps/color-picker/" },
  { name: "Font Generator", href: "/apps/font-generator/" },
  { name: "Sticker Maker", href: "/apps/sticker-maker/" },
  { name: "Photo Collage Maker", href: "/apps/photo-collage/" },
  { name: "NFC Card Reader", href: "/apps/nfc-card-reader/" },
  { name: "Pokemon Card Scanner", href: "/apps/pokewert/" },
  { name: "PokeWert auf Deutsch", href: "/de/apps/pokewert/" },
  { name: "Hairstyle Try On", href: "/apps/hair-cut/" },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer id="site-footer" className="ft" aria-label="Site footer">
      <div className="ft-top">
        <p className="ft-line">
          Small, free apps that do one job well. Built and kept up to date by one independent studio.
        </p>
        <nav className="ft-cols" aria-label="Footer navigation">
          <div>
            <h2>Stores</h2>
            <a href={DEVELOPER_URL} target="_blank" rel="noopener noreferrer">Google Play</a>
            <a href={IOS_DEVELOPER_URL} target="_blank" rel="noopener noreferrer">App Store</a>
            <a href="/app-ads.txt">app-ads.txt</a>
          </div>
          <div>
            <h2>Categories</h2>
            {CATEGORIES_LIST.map((c) => (
              <a key={c.id} href={`/category/${c.slug}/`}>{c.name}</a>
            ))}
          </div>
          <div className="ft-pop">
            <h2>Popular</h2>
            {POPULAR_APPS.map((a) => (
              <a key={a.href} href={a.href}>{a.name}</a>
            ))}
          </div>
          <div>
            <h2>Studio</h2>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            <a href="/how-to/">How-to guides</a>
            <a href="/best/">Best app lists</a>
            <a href="/compare/">Comparisons</a>
            <a href="/glossary/">Glossary</a>
            <a href="/privacy/">Privacy</a>
            <a href="/terms/">Terms</a>
          </div>
        </nav>
      </div>
      <p className="ft-name" aria-hidden="true">iStack</p>
      <p className="ft-small">© {year} iStack by {ORGANIZATION.founders_line}. All apps free to start.</p>
    </footer>
  );
}
