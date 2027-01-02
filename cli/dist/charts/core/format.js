const MINUS = "−";
const MAGNITUDE_UNITS = new Set(["k", "K", "m", "M", "mm", "MM", "bn", "b", "B", "tn", "T"]);
const TIGHT_UNITS = new Set(["x", "×", "%", "‰", "°"]);
let DEFAULTS = {};
export function setFormatDefaults(d) {
    DEFAULTS = { ...d };
}
export const formatDefaults = () => DEFAULTS;
const withDefaults = (spec) => ({
    ...spec,
    locale: spec.locale ?? DEFAULTS.locale,
    currency: spec.currency ?? DEFAULTS.currency,
});
function presetSpec(input) {
    if (!input)
        return { kind: "number" };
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
export function resolveFormat(input) {
    if (typeof input === "function")
        return input;
    return withDefaults(presetSpec(input));
}
export function applyFormatDefaults(input, d) {
    if (typeof input === "function" || (!d.locale && !d.currency))
        return input;
    const spec = presetSpec(input);
    return { ...spec, locale: spec.locale ?? d.locale, currency: spec.currency ?? d.currency };
}
const minorCache = new Map();
function currencyDigits(currency = "USD") {
    let d = minorCache.get(currency);
    if (d === undefined) {
        try {
            d = new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
        }
        catch {
            d = 2;
        }
        minorCache.set(currency, d);
    }
    return d;
}
const MAGNITUDES = [
    { divisor: 1e12, suffix: "T" },
    { divisor: 1e9, suffix: "B" },
    { divisor: 1e6, suffix: "M" },
    { divisor: 1e3, suffix: "K" },
];
const magnitudeCache = new Map();
function magnitudesOf(locale = "en-US") {
    let list = magnitudeCache.get(locale);
    if (list)
        return list;
    list = [];
    try {
        const f = new Intl.NumberFormat(locale, { notation: "compact", compactDisplay: "short", maximumFractionDigits: 0 });
        const one = new Intl.NumberFormat(locale).format(1);
        for (let p = 12; p >= 3; p--) {
            const parts = f.formatToParts(10 ** p);
            const at = parts.findIndex((x) => x.type === "compact");
            const int = parts.filter((x) => x.type === "integer").map((x) => x.value).join("");
            if (at < 0 || int !== one)
                continue;
            const lastNum = parts.reduce((k, x, i) => (x.type === "integer" ? i : k), -1);
            const suffix = parts.slice(lastNum + 1, at + 1).map((x) => x.value).join("");
            if (suffix.trim())
                list.push({ divisor: 10 ** p, suffix });
        }
    }
    catch {
        list = [];
    }
    if (!list.length)
        list = MAGNITUDES;
    magnitudeCache.set(locale, list);
    return list;
}
function magnitudeFor(abs, locale) {
    for (const m of magnitudesOf(locale))
        if (abs >= m.divisor * 0.9995)
            return m;
    return { divisor: 1, suffix: "" };
}
function isMagnitudeUnit(unit) {
    return !!unit && MAGNITUDE_UNITS.has(unit);
}
function shouldCompact(spec, abs, context) {
    if (spec.kind === "percent" || spec.kind === "pp")
        return false;
    if (isMagnitudeUnit(spec.unit))
        return false;
    const c = spec.compact ?? "auto";
    if (c === true)
        return abs >= 1000 || context !== "table";
    if (c === false)
        return false;
    return context !== "table" && abs >= 10_000;
}
function defaultDecimals(spec, scaledAbs, compacted, context) {
    if (spec.decimals !== undefined)
        return spec.decimals;
    switch (spec.kind) {
        case "integer":
            return compacted ? (Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1) : 0;
        case "percent":
            return Number.isInteger(scaledAbs) ? 0 : 1;
        case "pp":
            return 1;
        case "currency": {
            if (compacted)
                return Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1;
            if (Number.isInteger(scaledAbs))
                return 0;
            if (context === "table" || context === "tooltip")
                return currencyDigits(spec.currency);
            return scaledAbs >= 100 ? 0 : currencyDigits(spec.currency);
        }
        default: {
            if (compacted)
                return Number.isInteger(scaledAbs) || scaledAbs >= 100 ? 0 : 1;
            if (Number.isInteger(scaledAbs))
                return 0;
            if (context === "table" || context === "tooltip") {
                if (scaledAbs >= 1000)
                    return 0;
                if (scaledAbs >= 100)
                    return 1;
                return 2;
            }
            if (scaledAbs >= 100)
                return 0;
            if (scaledAbs >= 10)
                return 1;
            return 2;
        }
    }
}
function appendUnit(text, unit) {
    if (!unit)
        return text;
    if (TIGHT_UNITS.has(unit) || isMagnitudeUnit(unit))
        return text + unit;
    return `${text} ${unit}`;
}
function intlFormat(scaled, spec, decimals, suffix, trim, significant, signed = false) {
    const locale = spec.locale ?? "en-US";
    const opts = significant
        ? { maximumSignificantDigits: significant }
        : { minimumFractionDigits: trim ? 0 : decimals, maximumFractionDigits: decimals };
    if (signed || scaled < 0)
        opts.signDisplay = "exceptZero";
    if (spec.kind === "currency") {
        opts.style = "currency";
        opts.currency = spec.currency ?? "USD";
    }
    const parts = new Intl.NumberFormat(locale, opts).formatToParts(scaled);
    let lastNumeric = -1;
    parts.forEach((p, i) => {
        if (p.type === "integer" || p.type === "fraction" || p.type === "decimal" || p.type === "group")
            lastNumeric = i;
    });
    let out = "";
    parts.forEach((p, i) => {
        out += p.type === "minusSign" ? MINUS : p.value;
        if (i === lastNumeric)
            out += suffix;
    });
    return out;
}
export function formatValue(value, input, options = {}) {
    if (value === null || value === undefined || typeof value !== "number" || Number.isNaN(value))
        return "–";
    if (!Number.isFinite(value))
        return value > 0 ? "∞" : `${MINUS}∞`;
    const resolved = resolveFormat(input);
    if (typeof resolved === "function")
        return resolved(value);
    const spec = resolved;
    const context = options.context ?? "label";
    const signed = options.signed ?? spec.signed ?? spec.kind === "pp";
    if (value === 0 && spec.decimals === undefined) {
        let z = intlFormat(0, spec, 0, "", true);
        if (spec.kind === "percent")
            z += "%";
        if (spec.kind === "pp")
            z = appendUnit(z, "pp");
        return appendUnit(z, isMagnitudeUnit(spec.unit) ? undefined : spec.unit);
    }
    let scaled = value;
    if (spec.kind === "percent")
        scaled = value * 100;
    const abs = Math.abs(scaled);
    const mag = options.magnitude ?? (shouldCompact(spec, abs, context) ? magnitudeFor(abs, spec.locale) : { divisor: 1, suffix: "" });
    const display = scaled / mag.divisor;
    const decimals = options.decimals ?? defaultDecimals(spec, Math.abs(display), mag.divisor > 1, context);
    const tiny = display !== 0 && Math.abs(display) < 0.5 * 10 ** -decimals && spec.decimals === undefined;
    let text = tiny
        ? intlFormat(display, spec, decimals, mag.suffix, true, 2, signed)
        : intlFormat(display, spec, decimals, mag.suffix, !!options.trim, undefined, signed);
    if (spec.kind === "percent")
        text += "%";
    if (spec.kind === "pp")
        text = appendUnit(text, "pp");
    text = appendUnit(text, spec.unit);
    return text;
}
export function tickFormatter(input, ticks) {
    const resolved = resolveFormat(input);
    if (typeof resolved === "function")
        return resolved;
    const spec = resolved;
    const scale = spec.kind === "percent" ? 100 : 1;
    const maxAbs = Math.max(0, ...ticks.map((t) => Math.abs(t * scale)));
    const mag = shouldCompact(spec, maxAbs, "axis") ? magnitudeFor(maxAbs, spec.locale) : { divisor: 1, suffix: "" };
    const zeroFirst = (fn) => (v) => (v === 0 ? formatValue(0, { ...spec, decimals: undefined }) : fn(v));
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
    const distinct = (d) => new Set(ticks.map((t) => formatValue(t, spec, { context: "axis", magnitude: mag, decimals: d, trim: false }))).size === new Set(ticks).size;
    let decimals = 2;
    while (decimals < 10 && !distinct(decimals))
        decimals++;
    return zeroFirst((v) => formatValue(v, spec, { context: "axis", magnitude: mag, decimals, trim: false }));
}
export function logTickFormatter(input, ticks) {
    const resolved = resolveFormat(input);
    if (typeof resolved === "function")
        return resolved;
    const spec = resolved;
    const scale = spec.kind === "percent" ? 100 : 1;
    const anyCompact = ticks.some((t) => shouldCompact(spec, Math.abs(t * scale), "axis"));
    return (v) => {
        const abs = Math.abs(v * scale);
        const mag = (anyCompact && abs >= 1000 && shouldCompact({ ...spec, compact: spec.compact ?? true }, abs, "axis")) ? magnitudeFor(abs, spec.locale) : { divisor: 1, suffix: "" };
        const shown = (v * scale) / mag.divisor;
        let decimals = 0;
        while (decimals < 10 && Math.abs(Math.round(shown * 10 ** decimals) - shown * 10 ** decimals) > 1e-6)
            decimals++;
        return formatValue(v, spec, { context: "axis", magnitude: mag, decimals });
    };
}
export function labelFormatter(input, values, opts = {}) {
    const resolved = resolveFormat(input);
    const single = (v) => (opts.delta ? formatDelta(v, input) : formatValue(v, input));
    if (typeof resolved === "function")
        return single;
    const spec = resolved;
    if (spec.kind === "percent" || spec.kind === "pp")
        return single;
    const finite = values.filter((v) => typeof v === "number" && Number.isFinite(v));
    const maxAbs = finite.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    if (!maxAbs)
        return single;
    if (!shouldCompact(spec, maxAbs, "label")) {
        if (spec.kind !== "currency" || spec.decimals !== undefined || isMagnitudeUnit(spec.unit) || maxAbs < 100)
            return single;
        return (v) => v === 0 || v === null || v === undefined || !Number.isFinite(v) ? single(v) : formatValue(v, input, { decimals: 0, signed: opts.delta });
    }
    const magnitude = magnitudeFor(maxAbs, spec.locale);
    const decimals = spec.decimals ?? (maxAbs / magnitude.divisor >= 100 ? 0 : 1);
    return (v) => v === 0 || v === null || v === undefined || !Number.isFinite(v) ? single(v) : formatValue(v, input, { magnitude, decimals, signed: opts.delta });
}
export function formatter(input, context = "label") {
    return (v) => formatValue(v, input, { context });
}
export function formatDelta(delta, input, context = "label") {
    const resolved = resolveFormat(input);
    if (typeof resolved === "function") {
        if (delta === null || delta === undefined || Number.isNaN(delta))
            return "–";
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
export function formatChange(current, base, decimals = 1, locale) {
    if (current == null || base == null || !Number.isFinite(current) || !Number.isFinite(base) || base === 0)
        return "–";
    const change = (current - base) / Math.abs(base);
    return formatValue(change, { kind: "percent", decimals, locale }, { signed: true });
}
export function formatShare(share, decimals = 0, locale) {
    if (share === null || share === undefined || Number.isNaN(share))
        return "–";
    if (share > 0 && share * 100 < 0.5 * 10 ** -decimals)
        return `<${formatValue(10 ** -decimals / 100, { kind: "percent", decimals, locale })}`;
    return formatValue(share, { kind: "percent", decimals, locale });
}
export function formatUptime(share, decimals = 2, locale) {
    if (share === null || share === undefined || Number.isNaN(share))
        return "–";
    const unit = 10 ** (decimals + 2);
    return formatShare(Math.floor(share * unit + 1e-6) / unit, decimals, locale);
}
export function localeOf(input) {
    return typeof input === "object" && input ? input.locale : undefined;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateFormats = new Map();
export function datePart(ms, part, locale) {
    const date = new Date(ms);
    if (!Number.isFinite(date.getTime()))
        return "–";
    if (locale && !/^en\b/i.test(locale)) {
        try {
            const key = locale + "|" + part;
            let formatter = dateFormats.get(key);
            if (!formatter) {
                formatter = new Intl.DateTimeFormat(locale, { [part]: "short", timeZone: "UTC" });
                dateFormats.set(key, formatter);
            }
            return formatter.format(date);
        }
        catch {
        }
    }
    return part === "month" ? MONTHS[date.getUTCMonth()] : WEEKDAYS[date.getUTCDay()];
}
export const isClockGrain = (grain) => grain === "second" || grain === "minute" || grain === "hour";
function clock(d, grain) {
    return d.toISOString().slice(11, grain === "second" ? 19 : 16);
}
function localDate(d, locale, grain, style) {
    const key = `${locale}|${grain}|${style}`;
    let f = dateFormats.get(key);
    if (!f) {
        const o = grain === "month"
            ? { month: style === "long" ? "long" : "short", year: style === "long" ? "numeric" : "2-digit" }
            : style === "long"
                ? { day: "numeric", month: "short", year: "numeric" }
                : { day: "numeric", month: "short" };
        f = new Intl.DateTimeFormat(locale, { ...o, timeZone: "UTC" });
        dateFormats.set(key, f);
    }
    return f.format(d);
}
export function formatDate(ms, grain = "day", style = "short", locale) {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime()))
        return "–";
    if (isClockGrain(grain))
        return style === "long" ? `${formatDate(ms, "day", "long", locale)}, ${clock(d, grain)}` : clock(d, grain);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    if (locale && !/^en\b/i.test(locale) && grain !== "year" && grain !== "quarter") {
        try {
            return localDate(d, locale, grain === "week" ? "day" : grain, style);
        }
        catch {
        }
    }
    switch (grain) {
        case "year":
            return String(y);
        case "quarter":
            return `Q${Math.floor(m / 3) + 1} ${y}`;
        case "month":
            return style === "long" ? `${MONTHS[m]} ${y}` : `${MONTHS[m]} ’${String(y).slice(2)}`;
        case "week":
        case "day":
        default:
            return style === "long" ? `${MONTHS[m]} ${d.getUTCDate()}, ${y}` : `${MONTHS[m]} ${d.getUTCDate()}`;
    }
}
