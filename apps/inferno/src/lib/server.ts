/** Server-only helpers for the API routes: auth, row mapping, JSON responses. */
import { env } from "cloudflare:workers";
import type { Attempt } from "./inferno";

export interface AttemptRow {
  id: number;
  attempted_on: string;
  wave: number;
  completed: number;
  tags: string;
  notes: string;
}

export function toAttempt(row: AttemptRow): Attempt {
  return {
    id: row.id,
    attemptedOn: row.attempted_on,
    wave: row.wave,
    completed: row.completed === 1,
    tags: JSON.parse(row.tags) as string[],
    notes: row.notes,
  };
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Writes need `Authorization: Bearer <WRITE_TOKEN>`. With no WRITE_TOKEN set, every write is refused.
 * Returns a 401 response to send back, or null when the caller may write.
 */
export async function requireWriter(
  request: Request,
): Promise<Response | null> {
  const expected = env.WRITE_TOKEN;
  const given = request.headers
    .get("Authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (expected && given && (await sameSecret(given, expected))) return null;
  return json({ error: "Wrong or missing token" }, 401);
}

/** Constant-time comparison; hashing first makes the lengths equal. */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
