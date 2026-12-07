// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://rafeejenkins.com",
  // Pages are prerendered to static HTML; only routes with `prerender = false`
  // (the CV endpoint) run in the Worker.
  output: "static",
  // Keep the old Next.js URLs (/blog, /download) with no trailing-slash redirect.
  trailingSlash: "never",
  build: { format: "file" },
  adapter: cloudflare({
    // Images are plain <img>/remote; no need for a Cloudflare Images binding.
    imageService: "passthrough",
  }),
  // No sessions, so the adapter won't provision a KV namespace.
  session: false,
  integrations: [mdx(), react(), sitemap()],
  markdown: {
    shikiConfig: {
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: false,
    },
  },
});
