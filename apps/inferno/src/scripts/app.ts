/** Page logic: load attempts, draw stats/charts/log, and the add/edit/unlock dialogs. */
import {
  FINAL_WAVE,
  PRESET_TAGS,
  chronological,
  mean,
  phaseLabel,
  phaseOf,
  rollingMean,
  runningMax,
  tagCounts,
  type Attempt,
  type AttemptInput,
} from "../lib/inferno";
import {
  escapeHtml,
  renderPhaseColumns,
  renderProgress,
  renderTagBars,
  type ProgressPoint,
} from "./charts";

const AVG_WINDOW = 5;
const TOKEN_KEY = "inferno-write-token";

const $ = <T extends Element = HTMLElement>(sel: string) =>
  document.querySelector<T>(sel)!;

const state = {
  attempts: [] as Attempt[],
  range: "all" as "all" | "50" | "20",
  token: localStorage.getItem(TOKEN_KEY),
  editingId: null as number | null,
};

// ---------- API ----------

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (state.token) headers.set("Authorization", `Bearer ${state.token}`);
  if (init.body) headers.set("Content-Type", "application/json");
  return fetch(path, { ...init, headers });
}

async function errorText(res: Response): Promise<string> {
  try {
    return (
      ((await res.json()) as { error?: string }).error ??
      `Request failed (${res.status})`
    );
  } catch {
    return `Request failed (${res.status})`;
  }
}

async function load() {
  const res = await api("/api/attempts");
  if (!res.ok) {
    $("#load-error").textContent =
      `Couldn't load attempts: ${await errorText(res)}`;
    return;
  }
  state.attempts = chronological((await res.json()) as Attempt[]);
  render();
}

// ---------- Derived data ----------

function progressPoints(): ProgressPoint[] {
  const all = state.attempts;
  const waves = all.map((a) => a.wave);
  const avg = rollingMean(waves, AVG_WINDOW);
  const best = runningMax(waves);
  const points = all.map((attempt, i) => ({
    n: i + 1,
    attempt,
    avg: avg[i],
    best: best[i],
  }));
  return state.range === "all" ? points : points.slice(-Number(state.range));
}

// ---------- Render ----------

function render() {
  const editable = Boolean(state.token);
  document.body.classList.toggle("can-edit", editable);
  $("#lock-label").textContent = editable ? "Lock" : "Unlock to edit";

  const points = progressPoints();
  const inRange = points.map((p) => p.attempt);
  renderStats();
  renderProgress($("#chart-progress"), points, AVG_WINDOW);
  renderTagBars($("#chart-tags"), tagCounts(inRange), inRange.length);
  renderPhaseColumns($("#chart-phases"), inRange);
  renderLog(points);
}

function renderStats() {
  const all = state.attempts;
  const waves = all.map((a) => a.wave);
  const capes = all.filter((a) => a.completed).length;
  const pb = all.reduce<Attempt | null>(
    (b, a) => (!b || a.wave > b.wave || (a.completed && !b.completed) ? a : b),
    null,
  );

  const last10 = mean(waves.slice(-10));
  const prev10 = mean(waves.slice(-20, -10));

  $("#stat-attempts").textContent = String(all.length);
  $("#stat-best").textContent = pb
    ? pb.completed
      ? "Cape"
      : String(pb.wave)
    : "–";
  $("#stat-best-sub").textContent = pb
    ? `${phaseLabel(phaseOf(pb))} · ${pb.attemptedOn}`
    : "";
  $("#stat-avg").textContent = last10 === null ? "–" : last10.toFixed(1);
  $("#stat-capes").textContent = String(capes);

  const delta = $("#stat-avg-sub");
  if (last10 !== null && prev10 !== null && waves.length >= 20) {
    const d = last10 - prev10;
    const dir = d > 0.05 ? "up" : d < -0.05 ? "down" : "flat";
    delta.dataset.dir = dir;
    delta.textContent = `${dir === "up" ? "▲ +" : dir === "down" ? "▼ " : "■ "}${d.toFixed(1)} vs previous 10`;
  } else {
    delta.dataset.dir = "flat";
    delta.textContent = waves.length
      ? `over the last ${Math.min(10, waves.length)}`
      : "";
  }
}

function renderLog(points: ProgressPoint[]) {
  const body = $("#log-body");
  $("#log-empty").hidden = points.length > 0;
  body.innerHTML = [...points]
    .reverse()
    .map(({ n, attempt: a }) => {
      const tags = a.tags
        .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
        .join("");
      return `<tr>
        <td class="num">${n}</td>
        <td class="nowrap">${escapeHtml(a.attemptedOn)}</td>
        <td class="num nowrap">${a.completed ? "🔥 Cape" : a.wave}</td>
        <td class="nowrap">${escapeHtml(phaseLabel(phaseOf(a)))}</td>
        <td>${tags}</td>
        <td class="notes">${escapeHtml(a.notes)}</td>
        <td class="edit-col"><button class="btn btn-outline btn-sm" data-edit="${a.id}">Edit</button></td>
      </tr>`;
    })
    .join("");
}

// ---------- Attempt dialog ----------

const dialog = $<HTMLDialogElement>("#attempt-dialog");
const form = $<HTMLFormElement>("#attempt-form");
const waveInput = $<HTMLInputElement>("#f-wave");
const completedInput = $<HTMLInputElement>("#f-completed");
const tagBox = $("#f-tags");
const customTag = $<HTMLInputElement>("#f-custom-tag");
const deleteBtn = $<HTMLButtonElement>("#f-delete");

/** Presets first, then every tag used before, so custom tags stay one click away. */
function knownTags(): string[] {
  const used = state.attempts.flatMap((a) => a.tags);
  return [...new Set([...PRESET_TAGS, ...used])];
}

function drawTagChips(selected: string[]) {
  const all = [...new Set([...knownTags(), ...selected])];
  tagBox.innerHTML = all
    .map(
      (t) =>
        `<label class="chip"><input type="checkbox" name="tag" value="${escapeHtml(t)}"${selected.includes(t) ? " checked" : ""}/><span>${escapeHtml(t)}</span></label>`,
    )
    .join("");
}

function selectedTags(): string[] {
  return [
    ...tagBox.querySelectorAll<HTMLInputElement>("input[name=tag]:checked"),
  ].map((i) => i.value);
}

function openAttemptDialog(attempt?: Attempt) {
  state.editingId = attempt?.id ?? null;
  $("#attempt-title").textContent = attempt ? "Edit attempt" : "Log an attempt";
  $<HTMLInputElement>("#f-date").value = attempt?.attemptedOn ?? today();
  waveInput.value = attempt ? String(attempt.wave) : "";
  completedInput.checked = attempt?.completed ?? false;
  $<HTMLTextAreaElement>("#f-notes").value = attempt?.notes ?? "";
  customTag.value = "";
  drawTagChips(attempt?.tags ?? []);
  $("#f-error").textContent = "";
  deleteBtn.hidden = !attempt;
  deleteBtn.dataset.armed = "";
  deleteBtn.textContent = "Delete";
  syncCompleted();
  dialog.showModal();
  if (!attempt) waveInput.focus();
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A cape means wave 69; lock the wave field while it's ticked. */
function syncCompleted() {
  if (completedInput.checked) waveInput.value = String(FINAL_WAVE);
  waveInput.readOnly = completedInput.checked;
}
completedInput.addEventListener("change", syncCompleted);

function addCustomTag() {
  const t = customTag.value.trim();
  if (!t) return;
  drawTagChips([...selectedTags(), t]);
  customTag.value = "";
}
$("#f-add-tag").addEventListener("click", addCustomTag);
customTag.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addCustomTag();
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (customTag.value.trim()) addCustomTag();
  const input: AttemptInput = {
    attemptedOn: $<HTMLInputElement>("#f-date").value,
    wave: Number(waveInput.value),
    completed: completedInput.checked,
    tags: selectedTags(),
    notes: $<HTMLTextAreaElement>("#f-notes").value,
  };
  const id = state.editingId;
  const res = await api(id === null ? "/api/attempts" : `/api/attempts/${id}`, {
    method: id === null ? "POST" : "PUT",
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    $("#f-error").textContent = await errorText(res);
    return;
  }
  const saved = (await res.json()) as Attempt;
  state.attempts = chronological(
    id === null
      ? [...state.attempts, saved]
      : state.attempts.map((a) => (a.id === id ? saved : a)),
  );
  dialog.close();
  render();
});

deleteBtn.addEventListener("click", async () => {
  if (!deleteBtn.dataset.armed) {
    deleteBtn.dataset.armed = "1";
    deleteBtn.textContent = "Click again to delete";
    return;
  }
  const id = state.editingId!;
  const res = await api(`/api/attempts/${id}`, { method: "DELETE" });
  if (!res.ok) {
    $("#f-error").textContent = await errorText(res);
    return;
  }
  state.attempts = state.attempts.filter((a) => a.id !== id);
  dialog.close();
  render();
});

$("#f-cancel").addEventListener("click", () => dialog.close());
$("#add-attempt").addEventListener("click", () => openAttemptDialog());
$("#log-body").addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>("[data-edit]")
    ?.dataset.edit;
  const attempt = id && state.attempts.find((a) => a.id === Number(id));
  if (attempt) openAttemptDialog(attempt);
});

// ---------- Unlock dialog ----------

const unlockDialog = $<HTMLDialogElement>("#unlock-dialog");
$("#lock").addEventListener("click", () => {
  if (state.token) {
    state.token = null;
    localStorage.removeItem(TOKEN_KEY);
    render();
    return;
  }
  $<HTMLInputElement>("#u-token").value = "";
  $("#u-error").textContent = "";
  unlockDialog.showModal();
});
$("#u-cancel").addEventListener("click", () => unlockDialog.close());
$<HTMLFormElement>("#unlock-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const token = $<HTMLInputElement>("#u-token").value.trim();
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    $("#u-error").textContent = "That token doesn't work.";
    return;
  }
  state.token = token;
  localStorage.setItem(TOKEN_KEY, token);
  unlockDialog.close();
  render();
});

// ---------- Range filter + resize ----------

document
  .querySelectorAll<HTMLInputElement>("input[name=range]")
  .forEach((radio) => {
    radio.addEventListener("change", () => {
      state.range = radio.value as typeof state.range;
      render();
    });
  });

let resizeFrame = 0;
new ResizeObserver(() => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => state.attempts && render());
}).observe($("#charts"));

load();
