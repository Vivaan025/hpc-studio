import type { NextConfig } from "next";

// On GitHub Pages the site lives at https://<user>.github.io/hpc-studio,
// so production builds get a base path. Local `npm run dev` stays at /.
const isPages = process.env.GITHUB_PAGES === "true";

// The public address of the site, with no trailing slash. Canonical tags, the
// sitemap, robots.txt and social preview images are all built from it.
// To move to a custom domain: set NEXT_PUBLIC_SITE_URL in the deploy workflow
// (e.g. https://hpcstudio.dev) and remove the basePath below.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (isPages ? "https://vivaan025.github.io/hpc-studio" : "http://localhost:3000");

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: isPages ? "/hpc-studio" : "",
  env: { NEXT_PUBLIC_SITE_URL: siteUrl },
};

export default nextConfig;
