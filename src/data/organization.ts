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
  /**
   * The three brothers behind iStack. Kept low-key on purpose: named only in the footer's small copyright line
   * and, as founders, in the structured data.
   */
  founders_line: "Mohamed, Amine and Mahmoud Haizoun",
  founders: [
    {
      id: "mohamed",
      name: "Mohamed Haizoun",
      sameAs: ["https://apps.apple.com/us/developer/mohamed-haizoun/id1788796086", "https://github.com/istackdev"],
    },
    { id: "amine", name: "Amine Haizoun", sameAs: [] as string[] },
    { id: "mahmoud", name: "Mahmoud Haizoun", sameAs: [] as string[] },
  ],
  aggregate_stats: {
    total_apps: 52,
    total_installs: 419000,
    avg_rating: 4.6,
  },
} as const;

export type Organization = typeof ORGANIZATION;
