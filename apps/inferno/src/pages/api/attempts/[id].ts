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

function idFrom(param: string | undefined): number | null {
  return param && /^\d+$/.test(param) ? Number(param) : null;
}

/** Replace an attempt. */
export const PUT: APIRoute = async ({ request, params }) => {
  const denied = await requireWriter(request);
  if (denied) return denied;

  const id = idFrom(params.id);
  if (id === null) return json({ error: "Not found" }, 404);

  const parsed = parseAttemptInput(await readJson(request));
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const a = parsed.value;

  const row = await env.DB.prepare(
    `UPDATE attempts SET attempted_on = ?, wave = ?, completed = ?, tags = ?, notes = ? WHERE id = ?
     RETURNING id, attempted_on, wave, completed, tags, notes`,
  )
    .bind(
      a.attemptedOn,
      a.wave,
      a.completed ? 1 : 0,
      JSON.stringify(a.tags),
      a.notes,
      id,
    )
    .first<AttemptRow>();
  return row ? json(toAttempt(row)) : json({ error: "Not found" }, 404);
};

export const DELETE: APIRoute = async ({ request, params }) => {
  const denied = await requireWriter(request);
  if (denied) return denied;

  const id = idFrom(params.id);
  if (id === null) return json({ error: "Not found" }, 404);

  const { meta } = await env.DB.prepare("DELETE FROM attempts WHERE id = ?")
    .bind(id)
    .run();
  return meta.changes
    ? new Response(null, { status: 204 })
    : json({ error: "Not found" }, 404);
};
