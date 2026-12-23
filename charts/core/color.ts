export {};
// core/color.ts · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/**
 * Colour roles. Every colour is a CSS variable defined in charts.css, so light/dark and brand changes happen in CSS.
 *
 * Rules
 * - Categorical colours are assigned in a fixed order and never cycled. Past 8 series, extra series are grey.
 * - Emphasis by default: when `highlight` is given, highlighted series take accent colours and the rest are grey.
 * - Good / bad colour follows business direction (`favorable`), not the sign of the number.
 */

export const PALETTE_SIZE = 8;

export const color = {
  series: (i: number) => (i < PALETTE_SIZE ? `var(--clui-s${i + 1})` : "var(--clui-context)"),
  /** Text colour for a label placed inside a fill of series colour i. */
  seriesInk: (i: number) => (i < PALETTE_SIZE ? `var(--clui-s${i + 1}-ink)` : "var(--clui-ink)"),
  accent: "var(--clui-s1)",
  context: "var(--clui-context)",
  contextSoft: "var(--clui-context-soft)",
  ink: "var(--clui-ink)",
  ink2: "var(--clui-ink-2)",
  ink3: "var(--clui-ink-3)",
  grid: "var(--clui-grid)",
  axis: "var(--clui-axis)",
  surface: "var(--clui-surface)",
  good: "var(--clui-good)",
  bad: "var(--clui-bad)",
  goodText: "var(--clui-good-text)",
  badText: "var(--clui-bad-text)",
  /** Status colour for "degraded" / "at risk"; always pair it with a word or a mark, never colour alone. */
  warn: "var(--clui-warn)",
  warnText: "var(--clui-warn-text)",
  neutral: "var(--clui-neutral)",
  total: "var(--clui-total)",
  forecast: "var(--clui-forecast-bg)",
  seq: (step: number) => `var(--clui-seq-${Math.max(1, Math.min(7, step))})`,
  seqInk: (step: number) => `var(--clui-seq-ink-${Math.max(1, Math.min(7, step))})`,
  div: (step: number) => `var(--clui-div-${step < 0 ? `n${Math.min(3, -step)}` : step > 0 ? `p${Math.min(3, step)}` : "0"})`,
  divInk: (step: number) =>
    `var(--clui-div-ink-${step < 0 ? `n${Math.min(3, -step)}` : step > 0 ? `p${Math.min(3, step)}` : "0"})`,
};

export interface SeriesLike {
  key: string;
  color?: string;
}

/**
 * Resolve each series' colour. Colour follows the series' position in the declared list (not its rank or visibility); series with an explicit
 * colour don't use up a slot,
 * so toggling a series never repaints the others.
 */
export function seriesColors(series: SeriesLike[], highlight?: string | string[]): Record<string, string> {
  const hl = highlight === undefined ? null : new Set(Array.isArray(highlight) ? highlight : [highlight]);
  const out: Record<string, string> = {};
  let slot = 0;
  series.forEach((s) => {
    if (s.color) out[s.key] = s.color;
    else if (hl) out[s.key] = hl.has(s.key) ? color.series(slot++) : color.context;
    else out[s.key] = color.series(slot++);
  });
  return out;
}

// ---------- direction ----------

export type Favorable = "up" | "down" | "none";
export type Tone = "good" | "bad" | "neutral";

/** Is this change good? `favorable: "down"` for costs, churn, latency. Zero and "none" are neutral. */
export function toneOf(delta: number | null | undefined, favorable: Favorable = "up"): Tone {
  if (delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0 || favorable === "none")
    return "neutral";
  const up = delta > 0;
  return (favorable === "up") === up ? "good" : "bad";
}

export const toneColor = (tone: Tone) => (tone === "good" ? color.good : tone === "bad" ? color.bad : color.neutral);
export const toneText = (tone: Tone) =>
  tone === "good" ? color.goodText : tone === "bad" ? color.badText : color.ink2;

/** Arrow follows the sign; colour (applied separately) follows `favorable`. */
export const arrowGlyph = (delta: number | null | undefined) =>
  delta === null || delta === undefined || !Number.isFinite(delta) || delta === 0 ? "" : delta > 0 ? "▲" : "▼";

/** Word for screen readers and tables, so tone never depends on colour alone. */
export const toneWord = (tone: Tone) => (tone === "good" ? "favorable" : tone === "bad" ? "unfavorable" : "no change");
