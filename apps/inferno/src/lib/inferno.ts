/** The Inferno domain: attempts, wave phases and "what went wrong" tags. Shared by the API and the page. */

export const FINAL_WAVE = 69;

export interface Attempt {
  id: number;
  /** YYYY-MM-DD */
  attemptedOn: string;
  /** The wave the run ended on; 69 with `completed` for a cape. */
  wave: number;
  completed: boolean;
  tags: string[];
  notes: string;
}

export type AttemptInput = Omit<Attempt, "id">;

/** Where a run ended, coarse enough to compare across attempts. */
export const PHASES = [
  { key: "1-32", label: "Waves 1–32", from: 1, to: 32 },
  { key: "33-49", label: "Waves 33–49", from: 33, to: 49 },
  { key: "50-62", label: "Waves 50–62", from: 50, to: 62 },
  { key: "63-66", label: "Waves 63–66", from: 63, to: 66 },
  { key: "jad", label: "Jad (67)", from: 67, to: 67 },
  { key: "triple-jad", label: "Triple Jad (68)", from: 68, to: 68 },
  { key: "zuk", label: "Zuk (69)", from: 69, to: 69 },
] as const;

export type PhaseKey = (typeof PHASES)[number]["key"] | "cape";

export function phaseOf(
  attempt: Pick<Attempt, "wave" | "completed">,
): PhaseKey {
  if (attempt.completed) return "cape";
  return PHASES.find((p) => attempt.wave >= p.from && attempt.wave <= p.to)!
    .key;
}

export function phaseLabel(key: PhaseKey): string {
  return key === "cape" ? "Cape" : PHASES.find((p) => p.key === key)!.label;
}

/** Suggested "what went wrong" tags. Any other short text is allowed too. */
export const PRESET_TAGS = [
  "Missed prayer flick",
  "Blob",
  "Meleer dig",
  "Ranger/mager stack",
  "Nibblers / pillar",
  "Ran out of supplies",
  "Jad",
  "Healers",
  "Triple Jad",
  "Zuk set",
  "Zuk healers",
  "Misclick",
  "Lag / DC",
  "Gave up",
];

const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 40;
const MAX_NOTES_LENGTH = 4000;

/** Checks an untrusted request body. Returns the clean attempt, or a message saying what's wrong. */
export function parseAttemptInput(
  body: unknown,
): { ok: true; value: AttemptInput } | { ok: false; error: string } {
  if (typeof body !== "object" || body === null)
    return { ok: false, error: "Expected a JSON object" };
  const b = body as Record<string, unknown>;

  const attemptedOn = b.attemptedOn;
  if (typeof attemptedOn !== "string" || !isIsoDate(attemptedOn)) {
    return { ok: false, error: "attemptedOn must be a date like 2026-12-08" };
  }

  const wave = b.wave;
  if (
    typeof wave !== "number" ||
    !Number.isInteger(wave) ||
    wave < 1 ||
    wave > FINAL_WAVE
  ) {
    return {
      ok: false,
      error: `wave must be a whole number from 1 to ${FINAL_WAVE}`,
    };
  }

  const completed = b.completed ?? false;
  if (typeof completed !== "boolean")
    return { ok: false, error: "completed must be true or false" };
  if (completed && wave !== FINAL_WAVE)
    return { ok: false, error: `A completed run ends on wave ${FINAL_WAVE}` };

  const rawTags = b.tags ?? [];
  if (!Array.isArray(rawTags) || !rawTags.every((t) => typeof t === "string")) {
    return { ok: false, error: "tags must be a list of strings" };
  }
  const tags = [...new Set(rawTags.map((t) => t.trim()).filter(Boolean))];
  if (tags.length > MAX_TAGS)
    return { ok: false, error: `At most ${MAX_TAGS} tags` };
  if (tags.some((t) => t.length > MAX_TAG_LENGTH))
    return {
      ok: false,
      error: `Tags are at most ${MAX_TAG_LENGTH} characters`,
    };

  const notes = b.notes ?? "";
  if (typeof notes !== "string")
    return { ok: false, error: "notes must be text" };
  if (notes.length > MAX_NOTES_LENGTH)
    return {
      ok: false,
      error: `Notes are at most ${MAX_NOTES_LENGTH} characters`,
    };

  return {
    ok: true,
    value: { attemptedOn, wave, completed, tags, notes: notes.trim() },
  };
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

/** Oldest first: by date, then by the order they were logged. */
export function chronological(attempts: Attempt[]): Attempt[] {
  return [...attempts].sort(
    (a, b) => a.attemptedOn.localeCompare(b.attemptedOn) || a.id - b.id,
  );
}

export function mean(values: number[]): number | null {
  return values.length
    ? values.reduce((s, v) => s + v, 0) / values.length
    : null;
}

/** Trailing average of the last `window` values at each point (fewer at the start). */
export function rollingMean(values: number[], window: number): number[] {
  return values.map((_, i) =>
    mean(values.slice(Math.max(0, i - window + 1), i + 1))!,
  );
}

/** Best value so far at each point. */
export function runningMax(values: number[]): number[] {
  let best = -Infinity;
  return values.map((v) => (best = Math.max(best, v)));
}

/** How often each tag appears, most frequent first. */
export function tagCounts(
  attempts: Attempt[],
): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const a of attempts)
    for (const t of a.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
