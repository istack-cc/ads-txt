export const dynamic = "force-static";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://istack.cc";

const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bingbot",
  "CCBot",
  "Amazonbot",
  "DuckAssistBot",
  "YouBot",
];

// Serves the same robots.txt the robots.ts metadata route produced before the
// site moved to separate English and German root layouts.
export function GET() {
  const lines = ["User-Agent: *", "Allow: /"];
  for (const bot of AI_CRAWLERS) lines.push("", `User-Agent: ${bot}`, "Allow: /");
  lines.push("", `Sitemap: ${SITE_URL}/sitemap.xml`, "");
  return new Response(lines.join("\n"), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
