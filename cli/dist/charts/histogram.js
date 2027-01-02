"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { XLabels, YGrid, axisWidth } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, quantile, readNum } from "./core/data.js";
import { formatValue, tickFormatter } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { barPath } from "./core/path.js";
import { linearScale, niceTicks, valueDomain } from "./core/scale.js";
import { useWords } from "./core/words.js";
import { plural, agree } from "./core/text.js";
const MAX_BINS = 1000;
export function binValues(values, opts) {
    if (!values.length || (opts.binWidth !== undefined && (!Number.isFinite(opts.binWidth) || opts.binWidth <= 0))
        || (opts.bins !== undefined && (!Number.isSafeInteger(opts.bins) || opts.bins <= 0 || opts.bins > MAX_BINS)))
        return [];
    const sorted = [...values].sort((a, b) => a - b);
    const lo = sorted[0];
    const hi = sorted[sorted.length - 1];
    let width = opts.binWidth;
    if (!width) {
        let n = opts.bins;
        if (!n) {
            const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
            const fd = iqr > 0 ? (2 * iqr) / Math.cbrt(sorted.length) : 0;
            n = fd > 0 ? Math.ceil((hi - lo) / fd) : Math.ceil(Math.log2(sorted.length) + 1);
            n = Math.max(5, Math.min(40, n));
        }
        const ticks = niceTicks(lo, hi === lo ? lo + 1 : hi, n);
        width = ticks.length > 1 ? ticks[1] - ticks[0] : 1;
        const max = Math.max(40, opts.bins ?? 0);
        while ((hi - Math.floor(lo / width) * width) / width >= max) {
            const p = 10 ** Math.floor(Math.log10(width));
            const m = width / p;
            width = (m < 1.5 ? 2 : m < 3.5 ? 5 : 10) * p;
        }
    }
    const start = Math.floor(lo / width) * width;
    const count = Math.max(1, Math.ceil((hi - start) / width + 1e-9) + (hi === start ? 1 : 0));
    if (!Number.isFinite(start) || !Number.isFinite(count) || count > MAX_BINS)
        return [];
    const edge = (i) => Number((start + i * width).toPrecision(12));
    const bins = Array.from({ length: count }, (_, i) => ({ x0: edge(i), x1: edge(i + 1), count: 0 }));
    for (const v of values) {
        let i = Math.floor((v - start) / width);
        if (i >= count)
            i = count - 1;
        if (i < 0)
            i = 0;
        if (i < count - 1 && v >= bins[i].x1)
            i++;
        else if (i > 0 && v < bins[i].x0)
            i--;
        bins[i].count++;
    }
    return bins;
}
export function Histogram({ data, value, bins: binCount, binWidth, format: formatIn, marker = "median", countLabel: countLabelProp, height = 260, ...frame }) {
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const countLabel = countLabelProp ?? L.count;
    const { values, issues } = useMemo(() => {
        const issues = [];
        const raw = Array.isArray(data) ? data.map((d) => (typeof d === "object" && d !== null ? d[value ?? "value"] : d)) : [];
        if (!raw.length)
            return { values: [], issues: [{ level: "error", message: "No data to display." }] };
        let missing = 0;
        let invalid = 0;
        const values = [];
        for (const v of raw) {
            const r = readNum(v);
            if (r.state === "missing")
                missing++;
            else if (r.state === "invalid")
                invalid++;
            else
                values.push(r.value);
        }
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "value")} ${agree(invalid, "are")} not numbers.` });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} ${agree(missing, "are")} not counted.`, `Valeurs manquantes exclues : ${missing}.`, `Fehlende Werte ausgeschlossen: ${missing}.`) });
        if (!values.length && !invalid)
            issues.push({ level: "error", message: "No values to bin." });
        else if (values.length < 20)
            issues.push({ level: "warning", ...localizedIssue(`Only ${values.length} observations; a histogram's shape is unreliable this small.`, `L’histogramme repose sur seulement ${values.length} observations. Sa forme est peu fiable.`, `Das Histogramm enthält nur ${values.length} Beobachtungen. Seine Form ist wenig verlässlich.`) });
        return { values, issues };
    }, [data, value]);
    const bins = useMemo(() => binValues(values, { bins: binCount, binWidth }), [values, binCount, binWidth]);
    let binError;
    if (binWidth !== undefined && (!Number.isFinite(binWidth) || binWidth <= 0)) {
        binError = { level: "error", message: "binWidth must be a positive, finite number." };
    }
    else if (binCount !== undefined && (!Number.isSafeInteger(binCount) || binCount <= 0)) {
        binError = { level: "error", message: "bins must be a positive integer." };
    }
    else if ((binCount ?? 0) > MAX_BINS || (values.length > 0 && bins.length === 0)) {
        binError = { level: "error", message: `Too many bins or unrepresentable bin edges. Use fewer than ${MAX_BINS + 1} bins or increase binWidth.` };
    }
    const sorted = useMemo(() => [...values].sort((a, b) => a - b), [values]);
    const mark = marker === "none" || !values.length ? null : marker === "mean" ? values.reduce((a, b) => a + b, 0) / values.length : quantile(sorted, 0.5);
    const table = {
        columns: [
            { key: "range", label: L.range },
            { key: "count", label: countLabel, align: "right" },
        ],
        rows: bins.map((b) => ({ range: `${formatValue(b.x0, format, { context: "table" })} – ${formatValue(b.x1, format, { context: "table" })}`, count: b.count })),
    };
    const peak = bins.reduce((a, b) => (b.count > a.count ? b : a), bins[0] ?? { x0: 0, x1: 0, count: 0 });
    const summary = `Histogram of ${values.length} values in ${bins.length} bins. Most common range ${formatValue(peak.x0, format)} to ${formatValue(peak.x1, format)} (${peak.count}).${mark !== null ? ` ${marker} ${formatValue(mark, format)}.` : ""}`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: binError ? [...issues, binError] : issues, table: table, summary: summary, children: ({ width }) => _jsx(HistPlot, { width: width, height: height, bins: bins, format: format, mark: mark, markLabel: marker, countLabel: countLabel }) }));
}
function HistPlot({ width, height, bins, format, mark, markLabel, countLabel }) {
    const locale = useLocale(format);
    const L = useWords();
    const { active, setActive, keyProps } = useActiveIndex(bins.length);
    const { domain, ticks } = valueDomain(bins.map((b) => b.count), { includeZero: true, ticks: Math.max(2, Math.floor(height / 55)) });
    const fy = tickFormatter({ kind: "integer", locale }, ticks);
    const left = axisWidth(ticks.map(fy));
    const right = width - 8;
    const top = 18;
    const bottom = height - 24;
    const x0 = bins[0]?.x0 ?? 0;
    const x1 = bins[bins.length - 1]?.x1 ?? 1;
    const sx = linearScale([x0, x1], [left, right]);
    const sy = linearScale(domain, [bottom, top]);
    const edges = [...bins.map((b) => b.x0), x1];
    const edgeFmt = tickFormatter(format, edges);
    const onMove = (e) => {
        const v = sx.invert(localPoint(e).x + left);
        setActive(Math.max(0, Math.min(bins.length - 1, bins.findIndex((b) => v >= b.x0 && v < b.x1) === -1 ? bins.length - 1 : bins.findIndex((b) => v >= b.x0 && v < b.x1))));
    };
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Histogram. Use arrow keys to read bins.", ...keyProps, children: [_jsx(YGrid, { ticks: ticks, y: sy, x0: left, x1: right, format: fy }), _jsx(XLabels, { positions: edges.map((e) => sx(e)), labels: edges.map(edgeFmt), y: bottom + 17, anchorEnds: true, x0: left - 8, x1: width }), bins.map((b, i) => {
                        const bx = sx(b.x0) + 1;
                        const w = Math.max(1, sx(b.x1) - sx(b.x0) - 2);
                        const by = sy(b.count);
                        return (_jsx("path", { d: barPath(bx, by, w, Math.max(0, bottom - by), 3, "up"), style: { fill: tokens.series(0) }, className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}` }, i));
                    }), mark !== null && (_jsxs("g", { "aria-hidden": true, children: [_jsx("line", { x1: sx(mark), x2: sx(mark), y1: top - 6, y2: bottom, style: { stroke: "var(--clui-ink)" }, strokeWidth: 1.25, strokeDasharray: "3 3" }), _jsxs("text", { x: sx(mark) + 5, y: top - 6, className: "clui-annot clui-halo", children: [markLabel === "mean" ? L.mean : L.median, " ", formatValue(mark, format)] })] })), _jsx("rect", { x: left, y: 0, width: Math.max(0, right - left), height: bottom, fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && bins[active] && (_jsx(ChartTooltip, { x: sx((bins[active].x0 + bins[active].x1) / 2), y: sy(bins[active].count), width: width, height: height, data: {
                    title: `${formatValue(bins[active].x0, format, { context: "tooltip" })} – ${formatValue(bins[active].x1, format, { context: "tooltip" })}`,
                    rows: [{ label: countLabel, value: formatValue(bins[active].count, { kind: "integer", locale }) }],
                } }))] }));
}
