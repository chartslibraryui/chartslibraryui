export {};
// core/format.ts · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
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

/** Locale and currency used when a format doesn't set its own. */
export interface FormatDefaults {
  locale?: string;
  currency?: string;
}
let DEFAULTS: FormatDefaults = {};

/**
 * Process-wide fallback locale and currency, for code outside React (tests, scripts, a single-locale app).
 * In an app, prefer <ChartsProvider locale currency> from ./provider: it's a React context, so pages with
 * different locales and server rendering stay correct.
 */
export function setFormatDefaults(d: FormatDefaults) {
  DEFAULTS = { ...d };
}
export const formatDefaults = (): FormatDefaults => DEFAULTS;

const withDefaults = (spec: FormatSpec): FormatSpec => ({
  ...spec,
  locale: spec.locale ?? DEFAULTS.locale,
  currency: spec.currency ?? DEFAULTS.currency,
});

function presetSpec(input: Exclude<FormatInput, (value: number) => string> | undefined): FormatSpec {
  if (!input) return { kind: "number" };
  if (typeof input === "string") {
    switch (input) {
      case "compact":
        return { kind: "number", compact: true };
      case "currency-compact":
        return { kind: "currency", compact: true };
      default:
        return { kind: input };
    }
  }
  return { kind: "number", ...input };
}

export function resolveFormat(input?: FormatInput): FormatSpec | ((value: number) => string) {
  if (typeof input === "function") return input;
  return withDefaults(presetSpec(input));
}

/**
 * The same format with a locale and currency filled in where it has none (used by ChartsProvider through
 * useFormat). Function formats are returned unchanged.
 */
export function applyFormatDefaults(input: FormatInput | undefined, d: FormatDefaults): FormatInput | undefined {
  if (typeof input === "function" || (!d.locale && !d.currency)) return input;
  const spec = presetSpec(input);
  return { ...spec, locale: spec.locale ?? d.locale, currency: spec.currency ?? d.currency };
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

const magnitudeCache = new Map<string, Magnitude[]>();

/**
 * The locale's own short magnitudes, read from Intl's compact notation: K/M/B/T in English, Mio./Mrd. in German
 * (no thousands), 万/億/兆 in Japanese, L/Cr in Indian English. Falls back to K/M/B/T.
 */
function magnitudesOf(locale = "en-US"): Magnitude[] {
  let list = magnitudeCache.get(locale);
  if (list) return list;
  list = [];
  try {
    const f = new Intl.NumberFormat(locale, { notation: "compact", compactDisplay: "short", maximumFractionDigits: 0 });
    const one = new Intl.NumberFormat(locale).format(1);
    for (let p = 12; p >= 3; p--) {
      const parts = f.formatToParts(10 ** p);
      const at = parts.findIndex((x) => x.type === "compact");
      const int = parts.filter((x) => x.type === "integer").map((x) => x.value).join("");
      if (at < 0 || int !== one) continue;
      const lastNum = parts.reduce((k, x, i) => (x.type === "integer" ? i : k), -1);
      const suffix = parts.slice(lastNum + 1, at + 1).map((x) => x.value).join("");
      if (suffix.trim()) list.push({ divisor: 10 ** p, suffix });
    }
  } catch {
    list = [];
  }
  if (!list.length) list = MAGNITUDES;
  magnitudeCache.set(locale, list);
  return list;
}

function magnitudeFor(abs: number, locale?: string): Magnitude {
  for (const m of magnitudesOf(locale)) if (abs >= m.divisor * 0.9995) return m;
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
      return compacted ? (Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1) : 0;
    case "percent":
      // "80%" and "100%", not "80.0%"; fractions keep one decimal
      return Number.isInteger(scaledAbs) ? 0 : 1;
    case "pp":
      return 1;
    case "currency": {
      // Money keeps its own decimals, so one chart never mixes "€386.6" and "€7.15": cents in tooltips and
      // tables, whole amounts on labels from 100 up, and never a single decimal.
      if (compacted) return Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1;
      if (Number.isInteger(scaledAbs)) return 0;
      if (context === "table" || context === "tooltip") return currencyDigits(spec.currency);
      return scaledAbs >= 100 ? 0 : currencyDigits(spec.currency);
    }
    default: {
      if (compacted) return Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1;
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
  signed = false,
): string {
  const locale = spec.locale ?? "en-US";
  const opts: Intl.NumberFormatOptions = significant
    ? { maximumSignificantDigits: significant }
    : { minimumFractionDigits: trim ? 0 : decimals, maximumFractionDigits: decimals };
  // Use the rounded value and localized digits when deciding whether to show a sign.
  if (signed || scaled < 0) opts.signDisplay = "exceptZero";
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
  const mag = options.magnitude ?? (shouldCompact(spec, abs, context) ? magnitudeFor(abs, spec.locale) : { divisor: 1, suffix: "" });
  const display = scaled / mag.divisor;
  const decimals = options.decimals ?? defaultDecimals(spec, Math.abs(display), mag.divisor > 1, context);

  // Very small non-zero values must not collapse to "0".
  const tiny = display !== 0 && Math.abs(display) < 0.5 * 10 ** -decimals && spec.decimals === undefined;
  let text = tiny
    ? intlFormat(display, spec, decimals, mag.suffix, true, 2, signed)
    : intlFormat(display, spec, decimals, mag.suffix, !!options.trim, undefined, signed);

  if (spec.kind === "percent") text += "%";
  if (spec.kind === "pp") text = appendUnit(text, "pp");
  text = appendUnit(text, spec.unit);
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
  const mag = shouldCompact(spec, maxAbs, "axis") ? magnitudeFor(maxAbs, spec.locale) : { divisor: 1, suffix: "" };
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
  // No exact short form (8.10004B): still give every tick its own label.
  const distinct = (d: number) => new Set(ticks.map((t) => formatValue(t, spec, { context: "axis", magnitude: mag, decimals: d, trim: false }))).size === new Set(ticks).size;
  let decimals = 2;
  while (decimals < 10 && !distinct(decimals)) decimals++;
  return zeroFirst((v) => formatValue(v, spec, { context: "axis", magnitude: mag, decimals, trim: false }));
}

/**
 * Tick formatter for a log axis: ticks span decades, so each one gets its own magnitude ("1", "100", "1K", "1M")
 * instead of one shared unit. Once any tick compacts, 1,000 and up compact too, so the axis reads 1K, 10K, 100K.
 */
export function logTickFormatter(input: FormatInput | undefined, ticks: number[]): (v: number) => string {
  const resolved = resolveFormat(input);
  if (typeof resolved === "function") return resolved;
  const spec = resolved;
  const scale = spec.kind === "percent" ? 100 : 1;
  const anyCompact = ticks.some((t) => shouldCompact(spec, Math.abs(t * scale), "axis"));
  return (v: number) => {
    const abs = Math.abs(v * scale);
    const mag = (anyCompact && abs >= 1000 && shouldCompact({ ...spec, compact: spec.compact ?? true }, abs, "axis")) ? magnitudeFor(abs, spec.locale) : { divisor: 1, suffix: "" };
    // Ticks are 1, 2 or 5 times a power of ten: show just enough decimals for this one (0.5 never reads "1").
    const shown = (v * scale) / mag.divisor;
    let decimals = 0;
    while (decimals < 10 && Math.abs(Math.round(shown * 10 ** decimals) - shown * 10 ** decimals) > 1e-6) decimals++;
    return formatValue(v, spec, { context: "axis", magnitude: mag, decimals });
  };
}

/**
 * Formatter for a set of data labels shown together. If the largest label compacts, every label shares its
 * magnitude ("$17.8K, $4.5K, −$0.7K", never "$17.8K, $4,500, −$700"). Money labels share their decimals too:
 * once any label is $100 or more, all are whole ("+€65" next to "−€761", never "+€64.82"); exact amounts stay
 * in the tooltip and table. Percent, pp, magnitude units and function formats fall back to formatting each
 * value on its own. `delta` writes signed differences.
 */
export function labelFormatter(input: FormatInput | undefined, values: (number | null | undefined)[], opts: { delta?: boolean } = {}) {
  const resolved = resolveFormat(input);
  const single = (v: number | null | undefined) => (opts.delta ? formatDelta(v, input) : formatValue(v, input));
  if (typeof resolved === "function") return single;
  const spec = resolved;
  if (spec.kind === "percent" || spec.kind === "pp") return single;
  const finite = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const maxAbs = finite.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (!maxAbs) return single;
  if (!shouldCompact(spec, maxAbs, "label")) {
    if (spec.kind !== "currency" || spec.decimals !== undefined || isMagnitudeUnit(spec.unit) || maxAbs < 100) return single;
    // one decimals rule for every money label in the set
    return (v: number | null | undefined) =>
      v === 0 || v === null || v === undefined || !Number.isFinite(v) ? single(v) : formatValue(v, input, { decimals: 0, signed: opts.delta });
  }
  const magnitude = magnitudeFor(maxAbs, spec.locale);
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
export function formatChange(current: number | null | undefined, base: number | null | undefined, decimals = 1, locale?: string) {
  if (current == null || base == null || !Number.isFinite(current) || !Number.isFinite(base) || base === 0) return "–";
  const change = (current - base) / Math.abs(base);
  return formatValue(change, { kind: "percent", decimals, locale }, { signed: true });
}

/** A share of a whole, with "<1%" for tiny non-zero shares rather than a misleading "0%". */
export function formatShare(share: number | null | undefined, decimals = 0, locale?: string) {
  if (share === null || share === undefined || Number.isNaN(share)) return "–";
  if (share > 0 && share * 100 < 0.5 * 10 ** -decimals) return `<${formatValue(10 ** -decimals / 100, { kind: "percent", decimals, locale })}`;
  return formatValue(share, { kind: "percent", decimals, locale });
}

/** An uptime share, rounded down: 99.996% reads "99.99%", and only a perfect record reads "100.00%". */
export function formatUptime(share: number | null | undefined, decimals = 2, locale?: string) {
  if (share === null || share === undefined || Number.isNaN(share)) return "–";
  const unit = 10 ** (decimals + 2);
  return formatShare(Math.floor(share * unit + 1e-6) / unit, decimals, locale);
}

/** The locale a format sets, if any. */
export function localeOf(input: FormatInput | undefined): string | undefined {
  return typeof input === "object" && input ? input.locale : undefined;
}

export type DateGrain = "second" | "minute" | "hour" | "day" | "week" | "month" | "quarter" | "year";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateFormats = new Map<string, Intl.DateTimeFormat>();

/** A short month or weekday name at a UTC date. English keeps the historic labels. */
export function datePart(ms: number, part: "month" | "weekday", locale?: string): string {
  const date = new Date(ms);
  if (!Number.isFinite(date.getTime())) return "–";
  if (locale && !/^en\b/i.test(locale)) {
    try {
      const key = locale + "|" + part;
      let formatter = dateFormats.get(key);
      if (!formatter) {
        formatter = new Intl.DateTimeFormat(locale, { [part]: "short", timeZone: "UTC" });
        dateFormats.set(key, formatter);
      }
      return formatter.format(date);
    } catch {
      // Invalid locale: use the default labels.
    }
  }
  return part === "month" ? MONTHS[date.getUTCMonth()] : WEEKDAYS[date.getUTCDay()];
}

/** Grains below a day, which need a time next to the date. */
export const isClockGrain = (grain?: DateGrain) => grain === "second" || grain === "minute" || grain === "hour";

/** "14:00" or "14:00:05", on the 24-hour clock in every language. */
function clock(d: Date, grain: DateGrain): string {
  return d.toISOString().slice(11, grain === "second" ? 19 : 16);
}

function localDate(d: Date, locale: string, grain: DateGrain, style: "short" | "long"): string {
  const key = `${locale}|${grain}|${style}`;
  let f = dateFormats.get(key);
  if (!f) {
    const o: Intl.DateTimeFormatOptions =
      grain === "month"
        ? { month: style === "long" ? "long" : "short", year: style === "long" ? "numeric" : "2-digit" }
        : style === "long"
          ? { day: "numeric", month: "short", year: "numeric" }
          : { day: "numeric", month: "short" };
    f = new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" });
    dateFormats.set(key, f);
  }
  return f.format(d);
}

/**
 * Format a calendar timestamp (ms, read in UTC) at the given grain. English keeps its own short forms ("Mar ’26",
 * never "Mar 26", which reads as a day); other locales use Intl ("Mär. 26", "26年3月").
 */
export function formatDate(ms: number, grain: DateGrain = "day", style: "short" | "long" = "short", locale?: string): string {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "–";
  if (isClockGrain(grain)) return style === "long" ? `${formatDate(ms, "day", "long", locale)}, ${clock(d, grain)}` : clock(d, grain);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (locale && !/^en\b/i.test(locale) && grain !== "year" && grain !== "quarter") {
    try {
      return localDate(d, locale, grain === "week" ? "day" : grain, style);
    } catch {
      // unknown locale: fall through to English
    }
  }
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
