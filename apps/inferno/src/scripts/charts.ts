/**
 * Small hand-rolled SVG charts. Each render fn redraws its container from scratch at the
 * container's current width, so text stays crisp (no viewBox scaling).
 * Colors come from CSS custom properties on .viz (see index.astro).
 */
import {
  FINAL_WAVE,
  PHASES,
  phaseLabel,
  phaseOf,
  type Attempt,
  type PhaseKey,
} from "../lib/inferno";

export interface ProgressPoint {
  /** 1-based attempt number across the whole history. */
  n: number;
  attempt: Attempt;
  avg: number;
  best: number;
}

const SVG_NS = "http://www.w3.org/2000/svg";

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

/** Whole-number ticks at a round step (1, 2, 5, 10, 20, 50…): at most `maxTicks`, but at least two. */
function niceTicks(lo: number, hi: number, maxTicks: number): number[] {
  const steps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  const ticksFor = (step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
    return out;
  };
  const fits = steps.map(ticksFor).filter((t) => t.length >= 2);
  return (
    fits.find((t) => t.length <= maxTicks) ?? fits[fits.length - 1] ?? [lo]
  );
}

// ---------- Tooltip (one per chart container) ----------

function tooltipFor(container: HTMLElement): {
  show(html: string, x: number, y: number): void;
  hide(): void;
} {
  let tip = container.querySelector<HTMLDivElement>(":scope > .viz-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "viz-tip";
    tip.setAttribute("role", "status");
    tip.hidden = true;
    container.appendChild(tip);
  }
  const el = tip;
  return {
    show(html, x, y) {
      el.innerHTML = html;
      el.hidden = false;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const cw = container.clientWidth;
      // Prefer right of the pointer; flip left near the edge.
      const left = x + 14 + w > cw ? Math.max(0, x - 14 - w) : x + 14;
      el.style.left = `${left}px`;
      el.style.top = `${Math.max(0, y - h - 10)}px`;
    },
    hide() {
      el.hidden = true;
    },
  };
}

function mountSvg(
  container: HTMLElement,
  width: number,
  height: number,
  label: string,
): string {
  // Built as a string; callers append inner markup. Kept separate from the tooltip node.
  container.querySelector(":scope > svg")?.remove();
  return `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" role="img" aria-label="${escapeHtml(label)}">`;
}

function insertSvg(container: HTMLElement, markup: string): SVGSVGElement {
  container.insertAdjacentHTML("afterbegin", markup);
  return container.querySelector(":scope > svg")!;
}

function empty(container: HTMLElement, message: string) {
  container.querySelector(":scope > svg")?.remove();
  container.querySelector(":scope > .viz-empty")?.remove();
  const p = document.createElement("p");
  p.className = "viz-empty";
  p.textContent = message;
  container.insertBefore(p, container.firstChild);
}

function clearEmpty(container: HTMLElement) {
  container.querySelector(":scope > .viz-empty")?.remove();
}

// ---------- Progress over time ----------

/** Y gridlines at the waves where the Inferno changes character. */
const WAVE_TICKS = [1, 33, 50, 63, FINAL_WAVE];

export function renderProgress(
  container: HTMLElement,
  points: ProgressPoint[],
  avgWindow: number,
) {
  if (points.length === 0)
    return empty(container, "No attempts yet. Log one to start the chart.");
  clearEmpty(container);

  const width = container.clientWidth;
  const height = 300;
  const m = { top: 14, right: 92, bottom: 30, left: 34 };
  const pw = width - m.left - m.right;
  const ph = height - m.top - m.bottom;

  const nMin = points[0].n;
  const nMax = points[points.length - 1].n;
  const x = (n: number) =>
    m.left + (nMax === nMin ? pw / 2 : ((n - nMin) / (nMax - nMin)) * pw);
  const y = (wave: number) => m.top + ph - (wave / FINAL_WAVE) * ph;

  let s = mountSvg(
    container,
    width,
    height,
    "Wave reached on each attempt, with rolling average and personal best",
  );

  // Grid + y labels
  for (const w of WAVE_TICKS) {
    s += `<line class="grid" x1="${m.left}" x2="${m.left + pw}" y1="${y(w)}" y2="${y(w)}"/>`;
    s += `<text class="tick" x="${m.left - 8}" y="${y(w)}" text-anchor="end" dominant-baseline="middle">${w}</text>`;
  }
  // X ticks: attempt numbers
  for (const t of niceTicks(nMin, nMax, Math.max(2, Math.floor(pw / 70)))) {
    s += `<text class="tick" x="${x(t)}" y="${height - 8}" text-anchor="middle">${t}</text>`;
  }

  // Personal best: step line
  const stepPath = points
    .map((p, i) => {
      const px = x(p.n);
      if (i === 0) return `M${px},${y(p.best)}`;
      return `H${px}V${y(p.best)}`;
    })
    .join("");
  s += `<path class="line best" d="${stepPath}"/>`;

  // Rolling average
  if (points.length > 1) {
    s += `<path class="line avg" d="${points.map((p, i) => `${i ? "L" : "M"}${x(p.n)},${y(p.avg)}`).join("")}"/>`;
  }

  // Attempts: dots (diamond for a cape)
  const r = points.length > 120 ? 3 : 4;
  for (const p of points) {
    const cx = x(p.n);
    const cy = y(p.attempt.wave);
    s += p.attempt.completed
      ? `<path class="dot cape" data-n="${p.n}" d="M${cx},${cy - 7}L${cx + 7},${cy}L${cx},${cy + 7}L${cx - 7},${cy}Z"/>`
      : `<circle class="dot" data-n="${p.n}" cx="${cx}" cy="${cy}" r="${r}"/>`;
  }

  // Direct end labels for the two lines; skipped if they would collide (the legend still names them).
  const last = points[points.length - 1];
  const lx = m.left + pw + 10;
  const yAvg = y(last.avg);
  const yBest = y(last.best);
  if (Math.abs(yAvg - yBest) >= 16) {
    s += `<text class="end-label" x="${lx}" y="${yBest}" dominant-baseline="middle">Best ${fmt(last.best)}</text>`;
    if (points.length > 1)
      s += `<text class="end-label" x="${lx}" y="${yAvg}" dominant-baseline="middle">Avg ${fmt(last.avg)}</text>`;
  } else {
    s += `<text class="end-label" x="${lx}" y="${Math.min(yAvg, yBest)}" dominant-baseline="middle">Best ${fmt(last.best)}</text>`;
  }

  // Hover layer
  s += `<line class="crosshair" y1="${m.top}" y2="${m.top + ph}" visibility="hidden"/>`;
  s += `<rect class="hit" x="${m.left - 10}" y="${m.top}" width="${pw + 20}" height="${ph}"/>`;
  s += `</svg>`;

  const svg = insertSvg(container, s);
  const tip = tooltipFor(container);
  const cross = svg.querySelector<SVGLineElement>(".crosshair")!;
  let active: Element | null = null;

  const nearest = (px: number) => {
    let best = points[0];
    for (const p of points)
      if (Math.abs(x(p.n) - px) < Math.abs(x(best.n) - px)) best = p;
    return best;
  };

  const hit = svg.querySelector(".hit")!;
  hit.addEventListener("pointermove", (e) => {
    const ev = e as PointerEvent;
    const rect = svg.getBoundingClientRect();
    const p = nearest(ev.clientX - rect.left);
    const cx = x(p.n);
    cross.setAttribute("x1", String(cx));
    cross.setAttribute("x2", String(cx));
    cross.setAttribute("visibility", "visible");
    active?.classList.remove("active");
    active = svg.querySelector(`.dot[data-n="${p.n}"]`);
    active?.classList.add("active");
    tip.show(progressTip(p, avgWindow), cx, y(p.attempt.wave));
  });
  hit.addEventListener("pointerleave", () => {
    cross.setAttribute("visibility", "hidden");
    active?.classList.remove("active");
    active = null;
    tip.hide();
  });
}

function progressTip(p: ProgressPoint, avgWindow: number): string {
  const a = p.attempt;
  const result = a.completed ? "Cape!" : `Died on wave ${a.wave}`;
  const tags = a.tags.length
    ? `<div class="tip-tags">${a.tags.map(escapeHtml).join(" · ")}</div>`
    : "";
  const notes = a.notes
    ? `<div class="tip-notes">${escapeHtml(a.notes.length > 160 ? `${a.notes.slice(0, 160)}…` : a.notes)}</div>`
    : "";
  return `<div class="tip-head">#${p.n} · ${escapeHtml(a.attemptedOn)}</div>
    <div class="tip-row"><span class="key key-dot"></span>${result} <span class="muted">(${escapeHtml(phaseLabel(phaseOf(a)))})</span></div>
    <div class="tip-row"><span class="key key-avg"></span>Avg of last ${avgWindow}: ${fmt(p.avg)}</div>
    <div class="tip-row"><span class="key key-best"></span>Best so far: ${fmt(p.best)}</div>
    ${tags}${notes}`;
}

// ---------- Horizontal bars: what went wrong ----------

export function renderTagBars(
  container: HTMLElement,
  rows: { tag: string; count: number }[],
  total: number,
) {
  if (rows.length === 0)
    return empty(
      container,
      "Tag attempts with what went wrong to see patterns here.",
    );
  clearEmpty(container);

  const MAX_ROWS = 8;
  const shown =
    rows.length > MAX_ROWS
      ? [
          ...rows.slice(0, MAX_ROWS - 1),
          {
            tag: "Other",
            count: rows.slice(MAX_ROWS - 1).reduce((s, r) => s + r.count, 0),
          },
        ]
      : rows;

  const width = container.clientWidth;
  const band = 32;
  const barH = 20;
  const labelW = Math.min(150, width * 0.4);
  const m = { top: 4, right: 40, bottom: 4, left: labelW + 8 };
  const height = m.top + m.bottom + band * shown.length;
  const pw = width - m.left - m.right;
  const maxCount = Math.max(...shown.map((r) => r.count));

  let s = mountSvg(container, width, height, "How often each problem came up");
  s += `<line class="grid" x1="${m.left}" x2="${m.left}" y1="${m.top}" y2="${height - m.bottom}"/>`;
  shown.forEach((r, i) => {
    const top = m.top + i * band;
    const cy = top + band / 2;
    const w = Math.max(2, (r.count / maxCount) * pw);
    const y0 = cy - barH / 2;
    // Square at the baseline, 4px rounded at the data end.
    const rad = Math.min(4, w);
    const d = `M${m.left},${y0}H${m.left + w - rad}Q${m.left + w},${y0} ${m.left + w},${y0 + rad}V${y0 + barH - rad}Q${m.left + w},${y0 + barH} ${m.left + w - rad},${y0 + barH}H${m.left}Z`;
    s += `<text class="row-label" x="${labelW}" y="${cy}" text-anchor="end" dominant-baseline="middle">${escapeHtml(truncate(r.tag, 22))}</text>`;
    s += `<path class="bar" data-i="${i}" d="${d}"/>`;
    s += `<text class="value" x="${m.left + w + 6}" y="${cy}" dominant-baseline="middle">${r.count}</text>`;
    s += `<rect class="hit" data-i="${i}" x="0" y="${top}" width="${width}" height="${band}"/>`;
  });
  s += `</svg>`;

  const svg = insertSvg(container, s);
  const tip = tooltipFor(container);
  bindBandHover(svg, tip, (i) => {
    const r = shown[i];
    const pct = total ? Math.round((r.count / total) * 100) : 0;
    return `<div class="tip-head">${escapeHtml(r.tag)}</div><div class="tip-row">${r.count} of ${total} attempts (${pct}%)</div>`;
  });
}

// ---------- Columns: where runs end ----------

export function renderPhaseColumns(
  container: HTMLElement,
  attempts: Attempt[],
) {
  if (attempts.length === 0) return empty(container, "Nothing to show yet.");
  clearEmpty(container);

  const keys: PhaseKey[] = [...PHASES.map((p) => p.key), "cape"];
  const short: Record<PhaseKey, string> = {
    "1-32": "1–32",
    "33-49": "33–49",
    "50-62": "50–62",
    "63-66": "63–66",
    jad: "Jad",
    "triple-jad": "3×Jad",
    zuk: "Zuk",
    cape: "Cape",
  };
  // On narrow screens the wave ranges collide; name them by where they start instead.
  const shorter: Partial<Record<PhaseKey, string>> = {
    "1-32": "1+",
    "33-49": "33+",
    "50-62": "50+",
    "63-66": "63+",
  };
  const counts = keys.map(
    (k) => attempts.filter((a) => phaseOf(a) === k).length,
  );

  const width = container.clientWidth;
  const height = 220;
  const m = { top: 22, right: 4, bottom: 28, left: 4 };
  const pw = width - m.left - m.right;
  const ph = height - m.top - m.bottom;
  const slot = pw / keys.length;
  const colW = Math.min(24, slot * 0.6);
  const maxCount = Math.max(1, ...counts);
  const base = m.top + ph;

  let s = mountSvg(
    container,
    width,
    height,
    "Number of attempts ending in each part of the Inferno",
  );
  s += `<line class="grid" x1="${m.left}" x2="${m.left + pw}" y1="${base}" y2="${base}"/>`;
  keys.forEach((k, i) => {
    const cx = m.left + slot * i + slot / 2;
    const h = (counts[i] / maxCount) * ph;
    if (counts[i] > 0) {
      const x0 = cx - colW / 2;
      const top = base - h;
      const rad = Math.min(4, h);
      const d = `M${x0},${base}V${top + rad}Q${x0},${top} ${x0 + rad},${top}H${x0 + colW - rad}Q${x0 + colW},${top} ${x0 + colW},${top + rad}V${base}Z`;
      s += `<path class="bar${k === "cape" ? " cape" : ""}" data-i="${i}" d="${d}"/>`;
    }
    s += `<text class="value" x="${cx}" y="${base - h - 6}" text-anchor="middle">${counts[i]}</text>`;
    s += `<text class="tick" x="${cx}" y="${height - 8}" text-anchor="middle">${slot < 46 ? (shorter[k] ?? short[k]) : short[k]}</text>`;
    s += `<rect class="hit" data-i="${i}" x="${cx - slot / 2}" y="${m.top}" width="${slot}" height="${height - m.top}"/>`;
  });
  s += `</svg>`;

  const svg = insertSvg(container, s);
  const tip = tooltipFor(container);
  bindBandHover(svg, tip, (i) => {
    const pct = Math.round((counts[i] / attempts.length) * 100);
    return `<div class="tip-head">${escapeHtml(phaseLabel(keys[i]))}</div><div class="tip-row">${counts[i]} of ${attempts.length} attempts (${pct}%)</div>`;
  });
}

function bindBandHover(
  svg: SVGSVGElement,
  tip: ReturnType<typeof tooltipFor>,
  html: (i: number) => string,
) {
  let active: Element | null = null;
  svg.querySelectorAll<SVGRectElement>(".hit").forEach((hit) => {
    const i = Number(hit.dataset.i);
    hit.addEventListener("pointermove", (e) => {
      const rect = svg.getBoundingClientRect();
      active?.classList.remove("active");
      active = svg.querySelector(`.bar[data-i="${i}"]`);
      active?.classList.add("active");
      tip.show(html(i), e.clientX - rect.left, e.clientY - rect.top);
    });
    hit.addEventListener("pointerleave", () => {
      active?.classList.remove("active");
      active = null;
      tip.hide();
    });
  });
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
