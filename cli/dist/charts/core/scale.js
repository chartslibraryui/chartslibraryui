export function linearScale(domain, range) {
    const [d0, d1] = domain;
    const [r0, r1] = range;
    const span = d1 - d0 || 1;
    const fn = ((v) => r0 + ((v - d0) / span) * (r1 - r0));
    fn.domain = domain;
    fn.range = range;
    fn.invert = (px) => d0 + ((px - r0) / (r1 - r0 || 1)) * span;
    return fn;
}
function tickStep(min, max, count) {
    const raw = Math.abs(max - min) / Math.max(1, count);
    if (raw === 0 || !Number.isFinite(raw))
        return 1;
    const power = Math.floor(Math.log10(raw));
    const base = 10 ** power;
    const err = raw / base;
    const mult = err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
    return mult * base;
}
export function niceTicks(min, max, count = 5) {
    if (!Number.isFinite(min) || !Number.isFinite(max))
        return [0];
    if (min === max) {
        if (min === 0)
            return [0, 1];
        const pad = Math.abs(min) * 0.1;
        return niceTicks(min - pad, max + pad, count);
    }
    if (min > max)
        [min, max] = [max, min];
    const step = tickStep(min, max, count);
    const start = Math.floor(min / step) * step;
    const stop = Math.ceil(max / step) * step;
    const ticks = [];
    const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
    for (let v = start, i = 0; v <= stop + step / 2 && i < 100; v += step, i++) {
        if (i && v + step === v)
            break;
        ticks.push(Number(v.toFixed(decimals)) + 0);
    }
    return ticks.map((t) => (Object.is(t, -0) ? 0 : t));
}
export function valueDomain(values, opts = {}) {
    const finite = values.filter((v) => Number.isFinite(v));
    let min = finite.length ? Infinity : 0;
    let max = finite.length ? -Infinity : 1;
    for (const v of finite) {
        if (v < min)
            min = v;
        if (v > max)
            max = v;
    }
    if (opts.includeZero) {
        min = Math.min(0, min);
        max = Math.max(0, max);
    }
    const fixedMin = opts.domain?.[0];
    const fixedMax = opts.domain?.[1];
    if (fixedMin != null)
        min = fixedMin;
    if (fixedMax != null)
        max = fixedMax;
    if (opts.ensureSpan && min >= max && fixedMin != null && fixedMax == null)
        max = min + Math.max(Math.abs(min) * 0.1, 1);
    if (opts.ensureSpan && min >= max && fixedMax != null && fixedMin == null)
        min = max - Math.max(Math.abs(max) * 0.1, 1);
    const ticks = niceTicks(min, max, opts.ticks ?? 5);
    const lo = fixedMin ?? ticks[0];
    const hi = fixedMax ?? ticks[ticks.length - 1];
    return { domain: [lo, hi], ticks: ticks.filter((t) => t >= lo - 1e-9 && t <= hi + 1e-9) };
}
export function validAxisDomain(domain, log = false) {
    if (!domain)
        return undefined;
    const [lo, hi] = domain;
    if ((lo !== null && (!Number.isFinite(lo) || (log && lo <= 0))) ||
        (hi !== null && (!Number.isFinite(hi) || (log && hi <= 0))) ||
        (lo !== null && hi !== null && lo >= hi))
        return undefined;
    return domain;
}
export function outsideAxis(value, domain) {
    return !!domain && ((domain[0] !== null && value < domain[0]) || (domain[1] !== null && value > domain[1]));
}
const pow10 = (k) => Number(`1e${k}`);
const STEPS = [1, 2, 5];
export function logScale(domain, range) {
    const [d0, d1] = domain;
    const [r0, r1] = range;
    const l0 = Math.log10(d0);
    const span = Math.log10(d1) - l0 || 1;
    const fn = ((v) => (v > 0 ? r0 + ((Math.log10(v) - l0) / span) * (r1 - r0) : Number.NaN));
    fn.domain = domain;
    fn.range = range;
    fn.invert = (px) => 10 ** (l0 + ((px - r0) / (r1 - r0 || 1)) * span);
    return fn;
}
export function logDomain(values, opts = {}) {
    let min = Infinity;
    let max = -Infinity;
    for (const v of values)
        if (v > 0 && Number.isFinite(v)) {
            if (v < min)
                min = v;
            if (v > max)
                max = v;
        }
    const fixedMin = opts.domain?.[0];
    const fixedMax = opts.domain?.[1];
    if (fixedMin != null && fixedMin > 0)
        min = fixedMin;
    if (fixedMax != null && fixedMax > 0)
        max = fixedMax;
    if (!Number.isFinite(min)) {
        min = opts.ensureSpan && fixedMax != null && fixedMax > 0 ? fixedMax / 10 : 1;
        max = opts.ensureSpan && fixedMax != null && fixedMax > 0 ? fixedMax : 10;
    }
    if (max <= min) {
        if (opts.ensureSpan && fixedMax != null && fixedMax > 0 && fixedMin == null)
            min = fixedMax / 10;
        else
            max = min * 10;
    }
    const down = (v) => {
        const k = Math.floor(Math.log10(v));
        const m = [...STEPS].reverse().find((s) => s * pow10(k) <= v * (1 + 1e-9)) ?? 1;
        return m * pow10(k);
    };
    const up = (v) => {
        const k = Math.floor(Math.log10(v));
        const m = STEPS.find((s) => s * pow10(k) >= v * (1 - 1e-9));
        return m ? m * pow10(k) : pow10(k + 1);
    };
    const lo = fixedMin != null && fixedMin > 0 ? fixedMin : down(min);
    const hi = fixedMax != null && fixedMax > 0 ? fixedMax : up(max);
    const k0 = Math.floor(Math.log10(lo));
    const k1 = Math.ceil(Math.log10(hi));
    const decades = k1 - k0;
    const ticks = [];
    if (decades <= 2) {
        for (let k = k0; k <= k1; k++)
            for (const s of STEPS)
                ticks.push(s * pow10(k));
    }
    else {
        const every = Math.max(1, Math.ceil(decades / 6));
        for (let k = Math.ceil(k0 / every) * every; k <= k1; k += every)
            ticks.push(pow10(k));
    }
    const inside = ticks.filter((t) => t >= lo * (1 - 1e-9) && t <= hi * (1 + 1e-9));
    return { domain: [lo, hi], ticks: inside.length >= 2 ? inside : [lo, hi] };
}
export function bandScale(count, range, opts = {}) {
    const inner = opts.paddingInner ?? 0.25;
    const outer = opts.paddingOuter ?? 0.12;
    const [r0, r1] = range;
    const n = Math.max(1, count);
    const step = (r1 - r0) / Math.max(1, n - inner + outer * 2);
    const bandwidth = step * (1 - inner);
    const start = r0 + step * outer;
    const fn = ((i) => start + i * step);
    fn.bandwidth = Math.max(0, bandwidth);
    fn.step = step;
    fn.count = count;
    fn.indexAt = (px) => Math.max(0, Math.min(count - 1, Math.floor((px - start + (step * inner) / 2) / step)));
    return fn;
}
export function pointScale(count, range, padding = 0) {
    const [r0, r1] = range;
    const n = Math.max(1, count);
    const step = n === 1 ? 0 : (r1 - r0 - padding * 2) / (n - 1);
    const fn = ((i) => (n === 1 ? (r0 + r1) / 2 : r0 + padding + i * step));
    fn.step = step;
    fn.count = count;
    fn.indexAt = (px) => n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((px - r0 - padding) / (step || 1))));
    return fn;
}
export function nearestIndex(sorted, target) {
    if (!sorted.length)
        return -1;
    let lo = 0;
    let hi = sorted.length - 1;
    while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < target)
            lo = mid;
        else
            hi = mid;
    }
    return Math.abs(sorted[lo] - target) <= Math.abs(sorted[hi] - target) ? lo : hi;
}
const DAY = 86_400_000;
const MINUTE = 60_000;
const HOUR = 3_600_000;
const CLOCK = [
    ...[1, 5, 15, 30].map((n) => ({ grain: "second", ms: n * 1000, step: n * 1000, unit: "clock" })),
    ...[1, 5, 15, 30].map((n) => ({ grain: "minute", ms: n * MINUTE, step: n * MINUTE, unit: "clock" })),
    ...[1, 3, 6, 12].map((n) => ({ grain: "hour", ms: n * HOUR, step: n * HOUR, unit: "clock" })),
];
const INTERVALS = [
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
export function timeTicks(min, max, count = 6, grain, clock = false) {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min)
        return { ticks: [min], grain: grain ?? "day" };
    const target = (max - min) / Math.max(1, count);
    if (grain === "second" || grain === "minute" || grain === "hour")
        [clock, grain] = [true, undefined];
    const interval = [...(clock ? CLOCK : []), ...INTERVALS].find((i) => grain ? i.grain === grain : i.ms >= target) ?? INTERVALS[INTERVALS.length - 1];
    const ticks = [];
    const start = new Date(min);
    let cursor;
    if (interval.unit === "clock")
        cursor = new Date(Math.floor(min / interval.step) * interval.step);
    else if (interval.unit === "day") {
        cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
        if (interval.step === 7 || interval.step === 14) {
            const dow = (cursor.getUTCDay() + 6) % 7;
            cursor = new Date(cursor.getTime() - dow * DAY);
        }
    }
    else if (interval.unit === "month") {
        const m = Math.floor(start.getUTCMonth() / interval.step) * interval.step;
        cursor = new Date(Date.UTC(start.getUTCFullYear(), m, 1));
    }
    else {
        const y = Math.floor(start.getUTCFullYear() / interval.step) * interval.step;
        cursor = new Date(Date.UTC(y, 0, 1));
    }
    if (grain) {
        const end = new Date(max);
        const yearSpan = end.getUTCFullYear() - cursor.getUTCFullYear();
        const monthSpan = yearSpan * 12 + end.getUTCMonth() - cursor.getUTCMonth();
        const span = interval.unit === "day" ? (max - cursor.getTime()) / DAY : interval.unit === "month" ? monthSpan : yearSpan;
        const last = Math.floor(span / interval.step);
        const stride = Math.max(1, Math.ceil(last / 499));
        ticks.push(min);
        for (let i = stride; i < last; i += stride) {
            const offset = i * interval.step;
            if (interval.unit === "day")
                ticks.push(cursor.getTime() + offset * DAY);
            else if (interval.unit === "month")
                ticks.push(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + offset, 1));
            else
                ticks.push(Date.UTC(cursor.getUTCFullYear() + offset, 0, 1));
        }
        if (last > 0)
            ticks.push(max);
        return { ticks, grain };
    }
    let guard = 0;
    while (cursor.getTime() <= max && guard++ < 500) {
        if (cursor.getTime() >= min)
            ticks.push(cursor.getTime());
        if (interval.unit === "clock")
            cursor = new Date(cursor.getTime() + interval.step);
        else if (interval.unit === "day")
            cursor = new Date(cursor.getTime() + interval.step * DAY);
        else if (interval.unit === "month")
            cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + interval.step, 1));
        else
            cursor = new Date(Date.UTC(cursor.getUTCFullYear() + interval.step, 0, 1));
    }
    return { ticks, grain: interval.grain };
}
export function sequentialStep(value, min, max, steps = 7) {
    if (!Number.isFinite(value))
        return 0;
    if (max <= min)
        return Math.ceil(steps / 2);
    const t = (value - min) / (max - min);
    return Math.max(1, Math.min(steps, Math.floor(t * steps) + 1));
}
export function divergingStep(value, maxAbs, center = 0) {
    if (!Number.isFinite(value) || maxAbs <= 0)
        return 0;
    const t = (value - center) / maxAbs;
    const a = Math.abs(t);
    const s = a < 1 / 7 ? 0 : a < 3 / 7 ? 1 : a < 5 / 7 ? 2 : 3;
    return t < 0 ? -s : s;
}
