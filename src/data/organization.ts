export const ORGANIZATION = {
  name: "iStack",
  url: "https://istack.cc",
  logo: "https://istack.cc/favicon.ico",
  sameAs: [
    "https://play.google.com/store/apps/developer?id=iStack",
    "https://apps.apple.com/us/developer/mohamed-haizoun/id1788796086",
    "https://github.com/istackdev",
    "https://sites.google.com/view/istack",
  ],
  contact_email: "contact@istack.cc",
  /** The person behind iStack: shown in the footer and manifesto, and as the founder in the structured data. */
  founder: {
    name: "Mohamed Haizoun",
    sameAs: ["https://apps.apple.com/us/developer/mohamed-haizoun/id1788796086", "https://github.com/istackdev"],
  },
  aggregate_stats: {
    total_apps: 52,
    total_installs: 419000,
    avg_rating: 4.6,
  },
} as const;

export type Organization = typeof ORGANIZATION;
