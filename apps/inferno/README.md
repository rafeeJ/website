# inferno

An OSRS Inferno attempt log at [inferno.rafeejenkins.com](https://inferno.rafeejenkins.com): log the wave each run ended on, tag what went wrong, add notes, and chart progress over time.

- **Page**: static (`src/pages/index.astro` + `src/scripts/`), charts are hand-rolled SVG.
- **API**: `src/pages/api/` runs in the Worker, backed by D1 (`DB` binding, schema in `migrations/`).
- **Writes** (add / edit / delete) need `Authorization: Bearer <WRITE_TOKEN>`. The page asks for the token via **Unlock to edit** and keeps it in localStorage. Reading the log is public.

## Local

```sh
cp .dev.vars.example .dev.vars        # sets WRITE_TOKEN=change-me
pnpm --filter inferno db:migrate:local
pnpm --filter inferno dev
```

## First deploy

1. Connect the Worker in Cloudflare as described in the root README (project name `rafeejenkins-inferno`, root `apps/inferno`).
2. The first `wrangler deploy` creates the `inferno` D1 database. Then apply the schema and set the token:

   ```sh
   cd apps/inferno
   pnpm run db:migrate:remote
   pnpm exec wrangler secret put WRITE_TOKEN   # use a long random string
   ```

New migrations go in `migrations/` (`pnpm exec wrangler d1 migrations create inferno <name>`) and need `db:migrate:remote` after merging.
