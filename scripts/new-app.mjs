#!/usr/bin/env node
// Usage: pnpm new <name>
// Copies templates/app to apps/<name>, served at <name>.rafeejenkins.com.
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const name = process.argv[2];
if (!name || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) {
  console.error("Usage: pnpm new <name>   (lowercase letters, digits and dashes; becomes <name>.rafeejenkins.com)");
  process.exit(1);
}

const root = new URL("..", import.meta.url).pathname;
const target = join(root, "apps", name);
if (existsSync(target)) {
  console.error(`apps/${name} already exists`);
  process.exit(1);
}

cpSync(join(root, "templates/app"), target, { recursive: true });

const fill = (dir) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) fill(path);
    else writeFileSync(path, readFileSync(path, "utf8").replaceAll("__APP__", name));
  }
};
fill(target);

console.log(`Created apps/${name}

Next:
  pnpm install
  pnpm --filter ${name} dev

To deploy, connect it in Cloudflare once (Workers & Pages → Create → Import a repository):
  Project name     rafeejenkins-${name}
  Root directory   apps/${name}
  Build command    pnpm install --frozen-lockfile && pnpm run build
  Deploy command   pnpm exec wrangler deploy
  Build variable   SKIP_DEPENDENCY_INSTALL=1
  Watch paths      apps/${name}/*, packages/*, pnpm-lock.yaml
Then every push to main deploys https://${name}.rafeejenkins.com`);
