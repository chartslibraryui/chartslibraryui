// core/format.ts · ChartslibraryUI 1.4.0 · MIT License · https://chartslibraryui.com
/**
 * Number and date formatting shared by every chart: axes, tooltips, labels, legends, tables and KPI tiles.
 *
 * Conventions
 * - Percent values are fractions: 0.125 -> "12.5%".
 * - Percentage points ("pp") are given in points: 2.3 -> "+2.3 pp".
 * - Negative numbers use a true minus sign (U+2212).
 * - Compact numbers (1.2K, $4.2M) are used from 10,000 upward in "auto" mode. Tables show full values.
 * - A magnitude unit (m, bn, k...) means the value is already scaled, so it is never re-compacted:
 *   { kind: "currency", unit: "m" } formats 1000 as "$1,000m", never "$1.0Km".
 */

export type FormatKind = "number" | "integer" | "currency" | "percent" | "pp";

export interface FormatSpec {
  kind?: FormatKind;
  /** "auto" (default) compacts from 10,000 up outside tables; true always compacts; false never. */
  compact?: boolean | "auto";
  /** Fixed number of decimals. Overrides the automatic choice. */
  decimals?: number;
  /** ISO 4217 code for kind "currency". Default "USD". */
  currency?: string;
  /** Unit written after the number, e.g. "trips", "ms", "m" (already in millions). */
  unit?: string;
  /** Always show a sign (+/−). Default true for "pp", false otherwise. */
  signed?: boolean;
  /** BCP 47 locale. Default "en-US". */
  locale?: string;
}

export type FormatPreset = FormatKind | "compact" | "currency-compact";
export type FormatInput = FormatPreset | FormatSpec | ((value: number) => string);

/** Where a value is written. Tables show more precision and no auto-compaction. */
export type FormatContext = "axis" | "label" | "tooltip" | "table";

const MINUS = "−";
const MAGNITUDE_UNITS = new Set(["k", "K", "m", "M", "mm", "MM", "bn", "b", "B", "tn", "T"]);
const TIGHT_UNITS = new Set(["x", "×", "%", "‰", "°"]);

/** App-wide format defaults (locale, currency), set once by <ChartsProvider> or setFormatDefaults(). */
export interface FormatDefaults {
  locale?: string;
  currency?: string;
}
let DEFAULTS: FormatDefaults = {};

/** Sets the locale and currency every chart uses unless its format says otherwise. <ChartsProvider> calls this. */
export function setFormatDefaults(d: FormatDefaults) {
  DEFAULTS = { ...d };
}
export const formatDefaults = (): FormatDefaults => DEFAULTS;

const withDefaults = (spec: FormatSpec): FormatSpec => ({
  ...spec,
  locale: spec.locale ?? DEFAULTS.locale,
  currency: spec.currency ?? DEFAULTS.currency,
});

export function resolveFormat(input?: FormatInput): FormatSpec | ((value: number) => string) {
  if (typeof input === "function") return input;
  if (!input) return withDefaults({ kind: "number" });
  if (typeof input === "string") {
    switch (input) {
      case "compact":
        return withDefaults({ kind: "number", compact: true });
      case "currency-compact":
        return withDefaults({ kind: "currency", compact: true });
      default:
        return withDefaults({ kind: input });
    }
  }
  return withDefaults({ kind: "number", ...input });
}

const minorCache = new Map<string, number>();
/** Decimals a currency uses for cents: 2 for USD and EUR, 0 for JPY. */
function currencyDigits(currency = "USD"): number {
  let d = minorCache.get(currency);
  if (d === undefined) {
    try {
      d = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    } catch {
      d = 2;
    }
    minorCache.set(currency, d);
  }
  return d;
}

interface Magnitude {
  divisor: number;
  suffix: string;
}

const MAGNITUDES: Magnitude[] = [
  { divisor: 1e12, suffix: "T" },
  { divisor: 1e9, suffix: "B" },
  { divisor: 1e6, suffix: "M" },
  { divisor: 1e3, suffix: "K" },
];

function magnitudeFor(abs: number): Magnitude {
  for (const m of MAGNITUDES) if (abs >= m.divisor * 0.9995) return m;
  return { divisor: 1, suffix: "" };
}

function isMagnitudeUnit(unit?: string) {
  return !!unit && MAGNITUDE_UNITS.has(unit);
}

function shouldCompact(spec: FormatSpec, abs: number, context: FormatContext) {
  if (spec.kind === "percent" || spec.kind === "pp") return false;
  if (isMagnitudeUnit(spec.unit)) return false;
  const c = spec.compact ?? "auto";
  if (c === true) return abs >= 1000 || context !== "table";
  if (c === false) return false;
  return context !== "table" && abs >= 10_000;
}

function defaultDecimals(spec: FormatSpec, scaledAbs: number, compacted: boolean, context: FormatContext) {
  if (spec.decimals !== undefined) return spec.decimals;
  switch (spec.kind) {
    case "integer":
      return compacted ? (scaledAbs < 100 ? 1 : 0) : 0;
    case "percent":
      return 1;
    case "pp":
      return 1;
    case "currency": {
      // Money keeps its own decimals, so one chart never mixes "€386.6" and "€7.15": cents in tooltips and
      // tables, whole amounts on labels from 100 up, and never a single decimal.
      if (compacted) return scaledAbs < 100 ? 1 : 0;
      if (Number.isInteger(scaledAbs)) return 0;
      if (context === "table" || context === "tooltip") return currencyDigits(spec.currency);
      return scaledAbs >= 100 ? 0 : currencyDigits(spec.currency);
    }
    default: {
      if (compacted) return scaledAbs < 100 ? 1 : 0;
      // whole numbers are written whole: "$40", not "$40.0"
      if (Number.isInteger(scaledAbs)) return 0;
      if (context === "table" || context === "tooltip") {
        if (scaledAbs >= 1000) return 0;
        if (scaledAbs >= 100) return 1;
        return 2;
      }
      if (scaledAbs >= 100) return 0;
      if (scaledAbs >= 10) return 1;
      return 2;
    }
  }
}

function appendUnit(text: string, unit?: string) {
  if (!unit) return text;
  if (TIGHT_UNITS.has(unit) || isMagnitudeUnit(unit)) return text + unit;
  return `${text} ${unit}`;
}

/** Intl formatting with our suffix inserted after the numeric part (handles "4,2 M €" style locales). */
function intlFormat(
  scaled: number,
  spec: FormatSpec,
  decimals: number,
  suffix: string,
  trim: boolean,
  significant?: number,
): string {
  const locale = spec.locale ?? "en-US";
  const opts: Intl.NumberFormatOptions = significant
    ? { maximumSignificantDigits: significant }
    : { minimumFractionDigits: trim ? 0 : decimals, maximumFractionDigits: decimals };
  if (spec.kind === "currency") {
    opts.style = "currency";
    opts.currency = spec.currency ?? "USD";
  }
  const parts = new Intl.NumberFormat(locale, opts).formatToParts(scaled);
  let lastNumeric = -1;
  parts.forEach((p, i) => {
    if (p.type === "integer" || p.type === "fraction" || p.type === "decimal" || p.type === "group") lastNumeric = i;
  });
  let out = "";
  parts.forEach((p, i) => {
    out += p.type === "minusSign" ? MINUS : p.value;
    if (i === lastNumeric) out += suffix;
  });
  return out;
}

export interface FormatOptions {
  context?: FormatContext;
  signed?: boolean;
  /** Force a magnitude (used by axes so every tick shares one suffix). */
  magnitude?: Magnitude;
  decimals?: number;
  /** Drop trailing zeros (axes). */
  trim?: boolean;
}

/** Format one value. null/undefined/NaN become an en dash, never "0". */
export function formatValue(value: number | null | undefined, input?: FormatInput, options: FormatOptions = {}): string {
  if (value === null || value === undefined || typeof value !== "number" || Number.isNaN(value)) return "–";
  if (!Number.isFinite(value)) return value > 0 ? "∞" : `${MINUS}∞`;
  const resolved = resolveFormat(input);
  if (typeof resolved === "function") return resolved(value);
  const spec = resolved;
  const context = options.context ?? "label";
  const signed = options.signed ?? spec.signed ?? spec.kind === "pp";

  if (value === 0 && spec.decimals === undefined) {
    // Zero is always written plainly: "0", "$0", "0%", never "$0.0M".
    let z = intlFormat(0, spec, 0, "", true);
    if (spec.kind === "percent") z += "%";
    if (spec.kind === "pp") z = appendUnit(z, "pp");
    return appendUnit(z, isMagnitudeUnit(spec.unit) ? undefined : spec.unit);
  }

  let scaled = value;
  if (spec.kind === "percent") scaled = value * 100;

  const abs = Math.abs(scaled);
  const mag = options.magnitude ?? (shouldCompact(spec, abs, context) ? magnitudeFor(abs) : { divisor: 1, suffix: "" });
  const display = scaled / mag.divisor;
  const decimals = options.decimals ?? defaultDecimals(spec, Math.abs(display), mag.divisor > 1, context);

  // Very small non-zero values must not collapse to "0".
  const tiny = display !== 0 && Math.abs(display) < 0.5 * 10 ** -decimals && spec.decimals === undefined;
  let text = tiny
    ? intlFormat(display, spec, decimals, mag.suffix, true, 2)
    : intlFormat(display, spec, decimals, mag.suffix, !!options.trim);

  // Normalise "−0" / "−0.0"
  if (!/[1-9]/.test(text)) text = text.replace(MINUS, "");

  if (spec.kind === "percent") text += "%";
  if (spec.kind === "pp") text = appendUnit(text, "pp");
  text = appendUnit(text, spec.unit);
  if (signed && value > 0 && /[1-9]/.test(text)) text = `+${text}`;
  return text;
}

/**
 * Build a formatter for a set of axis ticks: one magnitude suffix for the whole axis and the fewest decimals
 * that keep every tick distinct.
 */
export function tickFormatter(input: FormatInput | undefined, ticks: number[]): (v: number) => string {
  const resolved = resolveFormat(input);
  if (typeof resolved === "function") return resolved;
  const spec = resolved;
  const scale = spec.kind === "percent" ? 100 : 1;
  const maxAbs = Math.max(0, ...ticks.map((t) => Math.abs(t * scale)));
  const mag = shouldCompact(spec, maxAbs, "axis") ? magnitudeFor(maxAbs) : { divisor: 1, suffix: "" };
  const zeroFirst = (fn: (v: number) => string) => (v: number) => (v === 0 ? formatValue(0, { ...spec, decimals: undefined }) : fn(v));
  // Ticks are round numbers: they always use the fewest decimals that keep them distinct, even when the
  // format fixes decimals for labels and tooltips ("10 h", not "10.0 h").
  for (let d = 0; d <= 4; d++) {
    const labels = ticks.map((t) => formatValue(t, spec, { context: "axis", magnitude: mag, decimals: d, trim: false }));
    const exact = ticks.every((t) => {
      const s = (t * scale) / mag.divisor;
      return Math.abs(Math.round(s * 10 ** d) - s * 10 ** d) < 1e-6;
    });
    if (new Set(labels).size === labels.length && exact) {
      return zeroFirst((v) => formatValue(v, spec, { context: "axis", magnitude: mag, decimals: d, trim: false }));
    }
  }
  return zeroFirst((v) => formatValue(v, spec, { context: "axis", magnitude: mag, decimals: 2, trim: false }));
}

/** Make a single-context formatter. */
/**
 * Formatter for a set of data labels shown together. If the largest label compacts, every label shares its
 * magnitude ("$17.8K, $4.5K, −$0.7K", never "$17.8K, $4,500, −$700"). Percent, pp, magnitude units and
 * function formats fall back to formatting each value on its own. `delta` writes signed differences.
 */
export function labelFormatter(input: FormatInput | undefined, values: (number | null | undefined)[], opts: { delta?: boolean } = {}) {
  const resolved = resolveFormat(input);
  const single = (v: number | null | undefined) => (opts.delta ? formatDelta(v, input) : formatValue(v, input));
  if (typeof resolved === "function") return single;
  const spec = resolved;
  if (spec.kind === "percent" || spec.kind === "pp") return single;
  const finite = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const maxAbs = finite.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!maxAbs || !shouldCompact(spec, maxAbs, "label")) return single;
  const magnitude = magnitudeFor(maxAbs);
  const decimals = spec.decimals ?? (maxAbs / magnitude.divisor >= 100 ? 0 : 1);
  return (v: number | null | undefined) =>
    v === 0 || v === null || v === undefined || !Number.isFinite(v) ? single(v) : formatValue(v, input, { magnitude, decimals, signed: opts.delta });
}

export function formatter(input: FormatInput | undefined, context: FormatContext = "label") {
  return (v: number | null | undefined) => formatValue(v, input, { context });
}

/**
 * Format a difference between two values of the given format.
 * Percent formats express differences in percentage points.
 */
export function formatDelta(delta: number | null | undefined, input?: FormatInput, context: FormatContext = "label") {
  const resolved = resolveFormat(input);
  if (typeof resolved === "function") {
    if (delta === null || delta === undefined || Number.isNaN(delta)) return "–";
    const t = resolved(Math.abs(delta));
    return delta > 0 ? `+${t}` : delta < 0 ? `${MINUS}${t}` : t;
  }
  if (resolved.kind === "percent") {
    return formatValue(delta === null || delta === undefined ? delta : delta * 100, { ...resolved, kind: "pp" }, {
      context,
      signed: true,
    });
  }
  return formatValue(delta, resolved, { context, signed: true });
}

/** Relative change as a signed percentage. Returns "–" when the base is zero or missing. */
export function formatChange(current: number | null | undefined, base: number | null | undefined, decimals = 1) {
  if (current == null || base == null || !Number.isFinite(current) || !Number.isFinite(base) || base === 0) return "–";
  const change = (current - base) / Math.abs(base);
  return formatValue(change, { kind: "percent", decimals }, { signed: true });
}

/** A share of a whole, with "<1%" for tiny non-zero shares rather than a misleading "0%". */
export function formatShare(share: number | null | undefined, decimals = 0) {
  if (share === null || share === undefined || Number.isNaN(share)) return "–";
  if (share > 0 && share * 100 < 0.5 * 10 ** -decimals) return `<${(10 ** -decimals).toString()}%`;
  return formatValue(share, { kind: "percent", decimals });
}

export type DateGrain = "day" | "week" | "month" | "quarter" | "year";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Format a timestamp (ms) in UTC at the given grain. */
export function formatDate(ms: number, grain: DateGrain = "day", style: "short" | "long" = "short"): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "–";
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  switch (grain) {
    case "year":
      return String(y);
    case "quarter":
      return `Q${Math.floor(m / 3) + 1} ${y}`;
    case "month":
      // "Mar ’26", never "Mar 26", which reads as a day
      return style === "long" ? `${MONTHS[m]} ${y}` : `${MONTHS[m]} ’${String(y).slice(2)}`;
    case "week":
    case "day":
    default:
      return style === "long" ? `${MONTHS[m]} ${d.getUTCDate()}, ${y}` : `${MONTHS[m]} ${d.getUTCDate()}`;
  }
}
