import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { parseAttemptInput } from "../../../lib/inferno";
import {
  json,
  readJson,
  requireWriter,
  toAttempt,
  type AttemptRow,
} from "../../../lib/server";

export const prerender = false;

/** Every attempt, oldest first. Public: anyone can see the log. */
export const GET: APIRoute = async () => {
  const { results } = await env.DB.prepare(
    "SELECT id, attempted_on, wave, completed, tags, notes FROM attempts ORDER BY attempted_on, id",
  ).all<AttemptRow>();
  return json(results.map(toAttempt));
};

/** Log a new attempt. */
export const POST: APIRoute = async ({ request }) => {
  const denied = await requireWriter(request);
  if (denied) return denied;

  const parsed = parseAttemptInput(await readJson(request));
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const a = parsed.value;

  const row = await env.DB.prepare(
    `INSERT INTO attempts (attempted_on, wave, completed, tags, notes) VALUES (?, ?, ?, ?, ?)
     RETURNING id, attempted_on, wave, completed, tags, notes`,
  )
    .bind(
      a.attemptedOn,
      a.wave,
      a.completed ? 1 : 0,
      JSON.stringify(a.tags),
      a.notes,
    )
    .first<AttemptRow>();
  return json(toAttempt(row!), 201);
};
