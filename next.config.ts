import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Needed for the custom 404 page now that English and German pages use separate root layouts.
    globalNotFound: true,
  },
  output: "export",
  trailingSlash: true,
  turbopack: {
    root: process.cwd(),
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "play-lh.googleusercontent.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
