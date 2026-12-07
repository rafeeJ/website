# rafeejenkins.com monorepo

pnpm workspace. Every app is an Astro site deployed as its own Cloudflare Worker.

```
apps/site/        rafeejenkins.com (+ www): homepage, blog, CV download
apps/<name>/      side projects, each served at <name>.rafeejenkins.com
packages/ui/      shared plain CSS, dark mode, ThemeToggle (@rafee/ui)
templates/app/    starter copied by `pnpm new <name>`
scripts/          new-app.mjs
```

## Toolchain

- Node 24 (`.nvmrc`). Astro 7 needs Node >= 22.23.4, so run `nvm use` first; the system default may be older.
- pnpm through corepack. The version is pinned by `packageManager` in the root `package.json`. Don't use npm or yarn, and don't commit `package-lock.json`.
- Install scripts are allowlisted in `pnpm-workspace.yaml` (`allowBuilds`). If pnpm reports `ERR_PNPM_IGNORED_BUILDS` for a new native dependency, add it there. Don't run the interactive `pnpm approve-builds`.
- This repo uses Wrangler (`wrangler.jsonc`), not the `cf` CLI. Don't run `cf dev`, `cf build` or `cf deploy`.

## How deploys work

**Deploys happen automatically on push. There is no GitHub Actions workflow and there are no deploy secrets.**

Every app is a separate Worker connected to this GitHub repo through Cloudflare **Workers Builds** (Cloudflare's Git integration):

- A push to `main` builds and deploys every app whose watch paths changed (`apps/<app>/*`, `packages/*`, `pnpm-lock.yaml`).
- A push to any other branch uploads a preview version, and the preview URL appears as a GitHub check.
- A failed build never deploys; the previous version stays live.
- Build settings (root directory, commands, watch paths) live in the Cloudflare dashboard, not in this repo. The canonical values are in README.md under "Deploys".

To ship a change:

1. Verify locally:
   ```sh
   pnpm --filter <app> check      # astro check: types + diagnostics
   pnpm --filter <app> build
   cd apps/<app> && pnpm exec wrangler deploy --dry-run
   ```
2. Commit, and push to `main` only when the user asks. That push is the production deploy.
3. Confirm it's live, e.g. `curl -sI https://<host>/`.

Manual deploy (only if the user asks, e.g. when Workers Builds is down): `pnpm --filter <app> run deploy`. It uses the user's own `wrangler login`.

## Adding a new app

1. `pnpm new <name>` creates `apps/<name>`, with the Worker name `rafeejenkins-<name>` and the custom domain `<name>.rafeejenkins.com`. Then run `pnpm install`.
2. Build it, check it, and dry-run the deploy as above. Commit and push.
3. **The user has to connect it in the Cloudflare dashboard once**: Workers & Pages → Create → Import a repository → `rafeeJ/website`, using the settings `pnpm new` printed (also in README.md). An agent can't do this step. Ask the user, and give them those settings.
4. Cloudflare creates the DNS record and certificate on the first deploy.

## Gotchas

- **Custom domains.** `routes` entries with `custom_domain: true` fail to deploy if that hostname already has a DNS record (for example, one left over from older hosting). The user has to delete the conflicting record in the Cloudflare DNS dashboard first.
- **URLs.** Apps use `trailingSlash: "never"` and `build.format: "file"`, so `/blog` is served directly without redirects. Keep this so existing links keep working.
- **Server code.** Pages are prerendered by default. Only files that export `prerender = false` run in the Worker (on the main site, just `src/pages/api/cv.ts`). An app with no server routes deploys as static assets only.
- **Resources.** The Cloudflare adapter is configured with `session: false` and `imageService: "passthrough"`, so no KV namespace or Images binding gets provisioned. Don't remove these unless you need those features.
- **CV download.** `/api/cv` streams Google's public PDF export of a Google Doc (the doc ID is in `cv.ts`). It needs no keys, but the doc must be shared as "Anyone with the link: Viewer". A 502 from that endpoint means the doc isn't public.
- **Secrets.** If an app ever needs one, set it with `pnpm exec wrangler secret put <NAME>` from the app directory; it persists across deploys. Never commit `.dev.vars`.

## Code style

- **No Tailwind.** Use plain modern CSS: custom properties, native nesting, and Astro `<style>` blocks. Shared tokens and components (`.btn`, `.card`, `details.menu`, `dialog.dialog`, `.prose`) live in `packages/ui/src/*.css`. Prefer native HTML (`<details>`, `<dialog>`) over JS UI libraries.
- Use React only for islands that need it (for example, the GitHub calendar). Mount them with `client:only="react"` when they depend on the theme.
- Dark mode is the `dark` class on `<html>`. Include `<ThemeHead />` in `<head>`, and use `@rafee/ui/theme` (`onThemeChange`, `setTheme`) from scripts.
