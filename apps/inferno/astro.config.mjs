// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://inferno.rafeejenkins.com",
  // Static by default. For an API route or server-rendered page, add
  // `export const prerender = false` to that file; it then runs in the Worker.
  output: "static",
  trailingSlash: "never",
  build: { format: "file" },
  adapter: cloudflare({ imageService: "passthrough" }),
  session: false,
  // Need React/Svelte/etc. islands? `pnpm astro add react`
});
