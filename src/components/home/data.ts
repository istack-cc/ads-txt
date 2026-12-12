import type { ReelSlide } from "./reel-carousel";
import type { HomeApp, HomeCategory } from "./types";
import { APPS, FEATURED_APPS, type App } from "@/data/apps";
import { CATEGORIES_LIST } from "@/data/categories";
import { ORGANIZATION } from "@/data/organization";

const UNPUBLISHED_IDS = new Set(["forms"]);
const iosFirst = (a: App, b: App) => Number(b.platform === "ios") - Number(a.platform === "ios");
export const LIVE_APPS = APPS.filter((app) => !UNPUBLISHED_IDS.has(app.id)).sort(iosFirst);
export const FEATURED = FEATURED_APPS.filter((app) => !UNPUBLISHED_IDS.has(app.id)).sort(iosFirst).slice(0, 5);
const CAT_NAME = Object.fromEntries(CATEGORIES_LIST.map((c) => [c.id, c.name]));

function toHome(app: App): HomeApp {
  return {
    id: app.id,
    name: app.name,
    subtitle: app.subtitle,
    iconUrl: app.iconUrl,
    screenshots: app.screenshots ?? [],
    categoryName: CAT_NAME[app.seoCategory] ?? app.category,
    categoryId: app.seoCategory,
    platform: app.platform,
    rating: app.rating,
    installs: app.playStoreInstalls,
    href: `/apps/${app.id}/`,
  };
}

function installsTotal() {
  const total = ORGANIZATION.aggregate_stats.total_installs;
  if (total >= 1_000_000) return `${(total / 1_000_000).toFixed(1)}M+`;
  if (total >= 1_000) return `${Math.round(total / 1_000)}K+`;
  return `${total}+`;
}

export const HOME_APPS = LIVE_APPS.map(toHome);
const WITH_SHOTS = HOME_APPS.filter((a) => a.screenshots.length >= 2);
/* Hero: apps with screens, mixing platforms so the platform chips have something to show. */
const HERO_PICKS = ["photo-collage", "compass", "math-ai", "guitar-tuner", "dmv-practice-test", "teleprompter", "sticker-maker", "speed-test"];
export const HERO_APPS = [
  ...HERO_PICKS.map((id) => WITH_SHOTS.find((a) => a.id === id)).filter((a): a is HomeApp => !!a),
  ...WITH_SHOTS.filter((a) => !HERO_PICKS.includes(a.id)),
].slice(0, 12);
export const SECTION_APPS = ["pdf-scanner", "home-workout", "screen-mirroring"]
  .map((id) => WITH_SHOTS.find((a) => a.id === id))
  .filter((a): a is HomeApp => !!a);
while (SECTION_APPS.length < 3 && WITH_SHOTS[SECTION_APPS.length]) SECTION_APPS.push(WITH_SHOTS[SECTION_APPS.length]);

export const CATEGORIES: HomeCategory[] = CATEGORIES_LIST.map((c) => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  count: LIVE_APPS.filter((app) => app.seoCategory === c.id).length,
}));

/* Reel: one screenshot per app, so every card is a different product. */
export const SLIDES: ReelSlide[] = WITH_SHOTS.slice(0, 18).map((app) => ({
  src: app.screenshots[1] ?? app.screenshots[0],
  alt: `${app.name} screenshot`,
  href: app.href,
  appName: app.name,
  iconUrl: app.iconUrl,
}));

export const INSTALLS = installsTotal();

