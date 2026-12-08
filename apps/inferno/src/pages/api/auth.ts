import type { APIRoute } from "astro";
import { requireWriter } from "../../lib/server";

export const prerender = false;

/** Lets the page check a token before saving it: 204 if it can write, 401 if not. */
export const POST: APIRoute = async ({ request }) =>
  (await requireWriter(request)) ?? new Response(null, { status: 204 });
