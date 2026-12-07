# rafeejenkins.com

Monorepo for [rafeejenkins.com](https://rafeejenkins.com) and the side projects living on its subdomains. Everything is [Astro](https://astro.build) on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/), managed with pnpm workspaces.

```
apps/
  site/            rafeejenkins.com (homepage, blog, CV download)
  <name>/          <name>.rafeejenkins.com — one folder per project
packages/
  ui/              shared CSS (tokens, base, button/card/menu/dialog, prose), dark mode, ThemeToggle
templates/app/     starter copied by `pnpm new`
scripts/           new-app generator
```

## Develop

```sh
nvm use            # Node 24
corepack enable    # provides the pinned pnpm
pnpm install
pnpm dev           # the main site → http://localhost:4321
pnpm --filter <app> dev
```

## New project

```sh
pnpm new cycling   # → apps/cycling, served at cycling.rafeejenkins.com
pnpm install
pnpm --filter cycling dev
```

Then connect it to Cloudflare once (see [Deploys](#deploys)); after that, every push to `main` deploys it, and Cloudflare creates the DNS record + certificate. Each app is its own Worker, so one breaking can't affect the others.

- **Static only** by default (free, no Worker invocations). Add `export const prerender = false` to a page or API route to run it on the server.
- **Data**: add a D1/KV binding in the app's `wrangler.jsonc`.
- **Private**: put the subdomain behind Cloudflare Access.
- **Styling**: plain CSS — import `@rafee/ui/styles.css`, use the CSS variables, and write component styles in Astro `<style>` blocks.

## Deploys

Deploys use [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) (Cloudflare's Git integration), so no GitHub Actions and no secrets. Each app is a separate Worker connected to this repo. To connect an app, go to **Workers & Pages → Create → Import a repository**, pick this repo, and use:

| Setting | Value |
| --- | --- |
| Project name | the `name` in the app's `wrangler.jsonc` (e.g. `rafeejenkins-site`) |
| Root directory | `apps/<app>` |
| Build command | `pnpm install --frozen-lockfile && pnpm run build` |
| Deploy command | `pnpm exec wrangler deploy` |
| Non-production branch deploy command | `pnpm exec wrangler versions upload` |
| Build variable | `SKIP_DEPENDENCY_INSTALL` = `1` (the build command installs the whole workspace instead) |
| Build watch paths → include | `apps/<app>/*`, `packages/*`, `pnpm-lock.yaml` |

Pushes to `main` deploy to production; other branches and PRs get preview URLs, posted as a GitHub check. Node 24 (the build image default) and pnpm (from `packageManager` in the root `package.json`) are picked up automatically.

Manual deploy from your machine: `pnpm --filter <app> run deploy` (uses your `wrangler login`).
