/** Minimal scales: linear, band, point and UTC time. Pure functions, no dependencies. */
import type { DateGrain } from "./format";
// core/scale.ts · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

export interface LinearScale {
  (value: number): number;
  domain: [number, number];
  range: [number, number];
  invert(px: number): number;
}

export function linearScale(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 || 1;
  const fn = ((v: number) => r0 + ((v - d0) / span) * (r1 - r0)) as LinearScale;
  fn.domain = domain;
  fn.range = range;
  fn.invert = (px: number) => d0 + ((px - r0) / (r1 - r0 || 1)) * span;
  return fn;
}

function tickStep(min: number, max: number, count: number) {
  const raw = Math.abs(max - min) / Math.max(1, count);
  if (raw === 0 || !Number.isFinite(raw)) return 1;
  const power = Math.floor(Math.log10(raw));
  const base = 10 ** power;
  const err = raw / base;
  const mult = err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
  return mult * base;
}

/** Round numbers covering [min, max], about `count` intervals. */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) {
    if (min === 0) return [0, 1];
    const pad = Math.abs(min) * 0.1;
    return niceTicks(min - pad, max + pad, count);
  }
  if (min > max) [min, max] = [max, min];
  const step = tickStep(min, max, count);
  const start = Math.floor(min / step) * step;
  const stop = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let v = start, i = 0; v <= stop + step / 2 && i < 100; v += step, i++) {
    if (i && v + step === v) break; // the step is below what a number this large can hold
    ticks.push(Number(v.toFixed(decimals)) + 0);
  }
  return ticks.map((t) => (Object.is(t, -0) ? 0 : t));
}

export interface ValueDomainOptions {
  /** Force zero into the domain (required for bars, columns and areas). */
  includeZero?: boolean;
  /** Target number of tick intervals. */
  ticks?: number;
  /** Explicit domain; null entries are computed. */
  domain?: [number | null, number | null];
  /** Keep a nonempty scale when a single fixed bound excludes all observations. */
  ensureSpan?: boolean;
}

/** Compute a nice domain + ticks for a set of values (non-finite values are ignored). */
export function valueDomain(values: number[], opts: ValueDomainOptions = {}) {
  const finite = values.filter((v) => Number.isFinite(v));
  // a loop, not Math.min(...values): spreading 100k+ values overflows the call stack
  let min = finite.length ? Infinity : 0;
  let max = finite.length ? -Infinity : 1;
  for (const v of finite) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (opts.includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  const fixedMin = opts.domain?.[0];
  const fixedMax = opts.domain?.[1];
  if (fixedMin != null) min = fixedMin;
  if (fixedMax != null) max = fixedMax;
  if (opts.ensureSpan && min >= max && fixedMin != null && fixedMax == null) max = min + Math.max(Math.abs(min) * 0.1, 1);
  if (opts.ensureSpan && min >= max && fixedMax != null && fixedMin == null) min = max - Math.max(Math.abs(max) * 0.1, 1);
  const ticks = niceTicks(min, max, opts.ticks ?? 5);
  const lo = fixedMin ?? ticks[0];
  const hi = fixedMax ?? ticks[ticks.length - 1];
  return { domain: [lo, hi] as [number, number], ticks: ticks.filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9) };
}


/** Validate explicit bounds before passing them to a scale. Null leaves that end automatic. */
export function validAxisDomain(domain: [number | null, number | null] | undefined, log = false) {
  if (!domain) return undefined;
  const [lo, hi] = domain;
  if ((lo !== null && (!Number.isFinite(lo) || (log && lo <= 0))) ||
      (hi !== null && (!Number.isFinite(hi) || (log && hi <= 0))) ||
      (lo !== null && hi !== null && lo >= hi)) return undefined;
  return domain;
}

export function outsideAxis(value: number, domain?: [number | null, number | null]) {
  return !!domain && ((domain[0] !== null && value < domain[0]) || (domain[1] !== null && value > domain[1]));
}

// ---------- log ----------

/** 10^k without floating-point drift (Math.pow(10, -3) is 0.0010000000000000002). */
const pow10 = (k: number) => Number(`1e${k}`);
const STEPS = [1, 2, 5];

/** Base-10 log scale. Only for positive domains; values ≤ 0 map to NaN, so callers draw them as gaps. */
export function logScale(domain: [number, number], range: [number, number]): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const l0 = Math.log10(d0);
  const span = Math.log10(d1) - l0 || 1;
  const fn = ((v: number) => (v > 0 ? r0 + ((Math.log10(v) - l0) / span) * (r1 - r0) : Number.NaN)) as LinearScale;
  fn.domain = domain;
  fn.range = range;
  fn.invert = (px: number) => 10 ** (l0 + ((px - r0) / (r1 - r0 || 1)) * span);
  return fn;
}

/**
 * Domain and ticks for a log axis over the positive values (others are ignored). The domain snaps to 1-2-5 steps
 * around the data; ticks are 1, 2 and 5 per decade over short ranges, powers of ten over longer ones.
 */
export function logDomain(values: number[], opts: { domain?: [number | null, number | null]; ensureSpan?: boolean } = {}) {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values)
    if (v > 0 && Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  const fixedMin = opts.domain?.[0];
  const fixedMax = opts.domain?.[1];
  if (fixedMin != null && fixedMin > 0) min = fixedMin;
  if (fixedMax != null && fixedMax > 0) max = fixedMax;
  if (!Number.isFinite(min)) {
    min = opts.ensureSpan && fixedMax != null && fixedMax > 0 ? fixedMax / 10 : 1;
    max = opts.ensureSpan && fixedMax != null && fixedMax > 0 ? fixedMax : 10;
  }
  if (max <= min) {
    if (opts.ensureSpan && fixedMax != null && fixedMax > 0 && fixedMin == null) min = fixedMax / 10;
    else max = min * 10;
  }
  const down = (v: number) => {
    const k = Math.floor(Math.log10(v));
    const m = [...STEPS].reverse().find((s) => s * pow10(k) <= v * (1 + 1e-9)) ?? 1;
    return m * pow10(k);
  };
  const up = (v: number) => {
    const k = Math.floor(Math.log10(v));
    const m = STEPS.find((s) => s * pow10(k) >= v * (1 - 1e-9));
    return m ? m * pow10(k) : pow10(k + 1);
  };
  const lo = fixedMin != null && fixedMin > 0 ? fixedMin : down(min);
  const hi = fixedMax != null && fixedMax > 0 ? fixedMax : up(max);
  const k0 = Math.floor(Math.log10(lo));
  const k1 = Math.ceil(Math.log10(hi));
  const decades = k1 - k0;
  const ticks: number[] = [];
  if (decades <= 2) {
    for (let k = k0; k <= k1; k++) for (const s of STEPS) ticks.push(s * pow10(k));
  } else {
    const every = Math.max(1, Math.ceil(decades / 6));
    // aligned to multiples of `every`, so 1, 100, 10K, 1M… stay on the axis when it skips decades
    for (let k = Math.ceil(k0 / every) * every; k <= k1; k += every) ticks.push(pow10(k));
  }
  const inside = ticks.filter((t) => t >= lo * (1 - 1e-9) && t <= hi * (1 + 1e-9));
  return { domain: [lo, hi] as [number, number], ticks: inside.length >= 2 ? inside : [lo, hi] };
}

export interface BandScale {
  (index: number): number;
  bandwidth: number;
  step: number;
  count: number;
  /** index of the band that contains px, clamped. */
  indexAt(px: number): number;
}

/** Evenly spaced bands for categorical bars. */
export function bandScale(
  count: number,
  range: [number, number],
  opts: { paddingInner?: number; paddingOuter?: number } = {},
): BandScale {
  const inner = opts.paddingInner ?? 0.25;
  const outer = opts.paddingOuter ?? 0.12;
  const [r0, r1] = range;
  const n = Math.max(1, count);
  const step = (r1 - r0) / Math.max(1, n - inner + outer * 2);
  const bandwidth = step * (1 - inner);
  const start = r0 + step * outer;
  const fn = ((i: number) => start + i * step) as BandScale;
  fn.bandwidth = Math.max(0, bandwidth);
  fn.step = step;
  fn.count = count;
  fn.indexAt = (px: number) => Math.max(0, Math.min(count - 1, Math.floor((px - start + (step * inner) / 2) / step)));
  return fn;
}

export interface PointScale {
  (index: number): number;
  step: number;
  count: number;
  indexAt(px: number): number;
}

/** Evenly spaced points for categorical lines (first and last point sit at the edges, with padding). */
export function pointScale(count: number, range: [number, number], padding = 0): PointScale {
  const [r0, r1] = range;
  const n = Math.max(1, count);
  const step = n === 1 ? 0 : (r1 - r0 - padding * 2) / (n - 1);
  const fn = ((i: number) => (n === 1 ? (r0 + r1) / 2 : r0 + padding + i * step)) as PointScale;
  fn.step = step;
  fn.count = count;
  fn.indexAt = (px: number) =>
    n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((px - r0 - padding) / (step || 1))));
  return fn;
}

/** Index of the value in a sorted array nearest to target. */
export function nearestIndex(sorted: number[], target: number): number {
  if (!sorted.length) return -1;
  let lo = 0;
  let hi = sorted.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < target) lo = mid;
    else hi = mid;
  }
  return Math.abs(sorted[lo] - target) <= Math.abs(sorted[hi] - target) ? lo : hi;
}

// ---------- time ----------

const DAY = 86_400_000;
const MINUTE = 60_000;
const HOUR = 3_600_000;

interface TimeInterval {
  grain: DateGrain;
  ms: number;
  step: number;
  unit: "clock" | "day" | "month" | "year";
}

/** Steps within a day, used only when the data has times. */
const CLOCK: TimeInterval[] = [
  ...[1, 5, 15, 30].map((n) => ({ grain: "second" as const, ms: n * 1000, step: n * 1000, unit: "clock" as const })),
  ...[1, 5, 15, 30].map((n) => ({ grain: "minute" as const, ms: n * MINUTE, step: n * MINUTE, unit: "clock" as const })),
  ...[1, 3, 6, 12].map((n) => ({ grain: "hour" as const, ms: n * HOUR, step: n * HOUR, unit: "clock" as const })),
];

const INTERVALS: TimeInterval[] = [
  { grain: "day", ms: DAY, step: 1, unit: "day" },
  { grain: "day", ms: 2 * DAY, step: 2, unit: "day" },
  { grain: "week", ms: 7 * DAY, step: 7, unit: "day" },
  { grain: "week", ms: 14 * DAY, step: 14, unit: "day" },
  { grain: "month", ms: 30 * DAY, step: 1, unit: "month" },
  { grain: "month", ms: 61 * DAY, step: 2, unit: "month" },
  { grain: "quarter", ms: 91 * DAY, step: 3, unit: "month" },
  { grain: "month", ms: 182 * DAY, step: 6, unit: "month" },
  { grain: "year", ms: 365 * DAY, step: 1, unit: "year" },
  { grain: "year", ms: 730 * DAY, step: 2, unit: "year" },
  { grain: "year", ms: 1826 * DAY, step: 5, unit: "year" },
  { grain: "year", ms: 3652 * DAY, step: 10, unit: "year" },
];

/** Calendar-aligned UTC ticks between min and max (ms). `clock` allows steps within a day. */
export function timeTicks(min: number, max: number, count = 6, grain?: DateGrain, clock = false): { ticks: number[]; grain: DateGrain } {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return { ticks: [min], grain: grain ?? "day" };
  const target = (max - min) / Math.max(1, count);
  if (grain === "second" || grain === "minute" || grain === "hour") [clock, grain] = [true, undefined];
  const interval = [...(clock ? CLOCK : []), ...INTERVALS].find((i) => grain ? i.grain === grain : i.ms >= target) ?? INTERVALS[INTERVALS.length - 1];
  const ticks: number[] = [];
  const start = new Date(min);
  let cursor: Date;
  if (interval.unit === "clock") cursor = new Date(Math.floor(min / interval.step) * interval.step);
  else if (interval.unit === "day") {
    cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    if (interval.step === 7 || interval.step === 14) {
      // align to Monday
      const dow = (cursor.getUTCDay() + 6) % 7;
      cursor = new Date(cursor.getTime() - dow * DAY);
    }
  } else if (interval.unit === "month") {
    const m = Math.floor(start.getUTCMonth() / interval.step) * interval.step;
    cursor = new Date(Date.UTC(start.getUTCFullYear(), m, 1));
  } else {
    const y = Math.floor(start.getUTCFullYear() / interval.step) * interval.step;
    cursor = new Date(Date.UTC(y, 0, 1));
  }
  if (grain) {
    // Count calendar intervals without walking the full range. The plot thins labels that collide.
    const end = new Date(max);
    const yearSpan = end.getUTCFullYear() - cursor.getUTCFullYear();
    const monthSpan = yearSpan * 12 + end.getUTCMonth() - cursor.getUTCMonth();
    const span = interval.unit === "day" ? (max - cursor.getTime()) / DAY : interval.unit === "month" ? monthSpan : yearSpan;
    const last = Math.floor(span / interval.step);
    // Bound the SVG work for very long ranges and retain a label in the first and last interval.
    const stride = Math.max(1, Math.ceil(last / 499));
    ticks.push(min);
    for (let i = stride; i < last; i += stride) {
      const offset = i * interval.step;
      if (interval.unit === "day") ticks.push(cursor.getTime() + offset * DAY);
      else if (interval.unit === "month") ticks.push(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + offset, 1));
      else ticks.push(Date.UTC(cursor.getUTCFullYear() + offset, 0, 1));
    }
    if (last > 0) ticks.push(max);
    return { ticks, grain };
  }

  let guard = 0;
  while (cursor.getTime() <= max && guard++ < 500) {
    if (cursor.getTime() >= min) ticks.push(cursor.getTime());
    if (interval.unit === "clock") cursor = new Date(cursor.getTime() + interval.step);
    else if (interval.unit === "day") cursor = new Date(cursor.getTime() + interval.step * DAY);
    else if (interval.unit === "month")
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + interval.step, 1));
    else cursor = new Date(Date.UTC(cursor.getUTCFullYear() + interval.step, 0, 1));
  }
  return { ticks, grain: interval.grain };
}

// ---------- colour steps ----------

/** Map a value to a sequential step 1..steps (1 = lowest). Equal-width bins between min and max. */
export function sequentialStep(value: number, min: number, max: number, steps = 7): number {
  if (!Number.isFinite(value)) return 0;
  if (max <= min) return Math.ceil(steps / 2);
  const t = (value - min) / (max - min);
  return Math.max(1, Math.min(steps, Math.floor(t * steps) + 1));
}

/** Map a value to a diverging step -3..3 around `center` (0 = within the neutral band). */
export function divergingStep(value: number, maxAbs: number, center = 0): number {
  if (!Number.isFinite(value) || maxAbs <= 0) return 0;
  const t = (value - center) / maxAbs;
  const a = Math.abs(t);
  const s = a < 1 / 7 ? 0 : a < 3 / 7 ? 1 : a < 5 / 7 ? 2 : 3;
  return t < 0 ? -s : s;
}
