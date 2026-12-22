"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useId, useMemo, useState } from "react";
import { preparePointRanges, rangeTable, rangeTooltip } from "./point-ranges.js";
import { AXIS_FONT, EventLine, PeriodShade, RefBand, RefLine, XLabels, YGrid, axisWidth, eventRows, placeEndLabels } from "./axis.js";
import { Brush, DEFAULT_PRESETS, presetRange, useBrushRange, usePlotZoom } from "./brush.js";
import { seriesColors, PALETTE_SIZE } from "./color.js";
import { issueMessage, issuePrefix, localizedIssue, checkRows, column, latestRows, liveWindowSize, parseDate, unmatchedNames } from "./data.js";
import { formatDate, formatValue, labelFormatter, logTickFormatter, tickFormatter } from "./format.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, useSeriesToggle, } from "./frame.js";
import { areaPath, isolatedPoints, linePath, reduceToPixels } from "./path.js";
import { linearScale, logDomain, logScale, nearestIndex, pointScale, timeTicks, valueDomain } from "./scale.js";
import { agree, plural, textWidth } from "./text.js";
import { useWords } from "./words.js";
import { useFormat, useLocale } from "./provider.js";
const DAY = 86_400_000;
const END_LABEL_GAP = 17;
function guessGrain(times) {
    if (times.length < 2)
        return "day";
    const step = Math.max(1, Math.floor((times.length - 1) / 4000));
    const gaps = [];
    for (let i = 1; i < times.length; i += step)
        if (times[i] - times[i - 1] > 0)
            gaps.push(times[i] - times[i - 1]);
    gaps.sort((a, b) => a - b);
    const g = gaps[Math.floor(gaps.length / 2)] ?? DAY;
    if (g >= 360 * DAY)
        return "year";
    if (g >= 89 * DAY)
        return "quarter";
    if (g >= 27 * DAY)
        return "month";
    if (g >= 6.5 * DAY)
        return "week";
    return "day";
}
const withZero = ([lo, hi]) => [lo === null ? null : Math.min(0, lo), hi === null ? null : Math.max(0, hi)];
export function normalizeSeries(series) {
    return (series ?? []).map((s) => (typeof s === "string" ? { key: s, label: s } : { ...s, label: s.label ?? s.key }));
}
function indexFrom(xs, times, from) {
    if (from === undefined || from === null)
        return -1;
    if (times) {
        const t = parseDate(from);
        if (t === null)
            return -1;
        return times.findIndex((v) => v >= t);
    }
    return xs.findIndex((v) => String(v) === String(from));
}
export function SeriesChart(props) {
    const format = useFormat(props.format);
    const rightFormat = useFormat(props.rightFormat ?? props.format);
    const L = useWords(props.words);
    const locale = useLocale(format);
    const fdate = (ms, g, s) => formatDate(ms, g, s, locale);
    const xType = props.xType ??
        (Array.isArray(props.data) && props.data.length > 0 && props.data.every((r) => r?.[props.x] instanceof Date) ? "time" : "category");
    const { data: incoming, liveWindow, x, series: seriesInput, xType: _xType, format: _format, curve = "linear", highlight, highlightX, forecastFrom, partialFrom, zero = true, yDomain, yScale = "linear", rightFormat: _rightFormat, rightDomain, rightZero, references = [], pointRanges, markers, endLabels, legend, toggleable, brush, plotZoom, labels, pointLabels: legacyPointLabels, onRangeChange, ranges, events = [], gradient, kind, summaryName, extraIssues, height = 280, ...frame } = props;
    const pointLabels = labels ?? legacyPointLabels;
    const series = useMemo(() => normalizeSeries(seriesInput), [seriesInput]);
    const keys = series.map((s) => s.key);
    const toggle = useSeriesToggle(keys);
    const stacked = kind === "stacked" || kind === "stacked100" || kind === "stream";
    const liveSize = liveWindowSize(liveWindow);
    const [held, setHeld] = useState(null);
    const isLive = !!liveSize;
    const snapshot = isLive ? held : null;
    const data = useMemo(() => snapshot ?? latestRows(incoming, liveSize), [snapshot, incoming, liveSize]);
    const keySig = keys.join("|");
    const prepared = useMemo(() => {
        const issues = checkRows(data, {
            xKey: x,
            valueKeys: keys,
            maxSeries: PALETTE_SIZE,
            allowMissing: true,
        });
        const rows = Array.isArray(data) ? data : [];
        let times = null;
        let order = rows.map((_, i) => i);
        if (xType === "time" && rows.length) {
            const parsed = rows.map((r) => parseDate(r?.[x]));
            const bad = parsed.filter((t) => t === null).length;
            if (bad)
                issues.push({ level: "error", message: `${plural(bad, "row")} ${agree(bad, "have")} an unreadable date in "${x}".` });
            order = order.filter((i) => parsed[i] !== null);
            let sorted = true;
            for (let k = 1; k < order.length; k++)
                if (parsed[order[k]] < parsed[order[k - 1]]) {
                    sorted = false;
                    break;
                }
            if (!sorted)
                order.sort((a, b) => parsed[a] - parsed[b]);
            times = order.map((i) => parsed[i]);
        }
        const sorted = order.map((i) => rows[i]);
        const cols = Object.fromEntries(keys.map((k) => [k, column(sorted, k).values]));
        if (stacked) {
            for (const k of keys) {
                if (cols[k].some((v) => v !== null && v < 0)) {
                    issues.push({
                        level: "error",
                        message: `Stacked areas can't show negative values ("${k}" has some). Use a line chart or stacked bars.`,
                    });
                    break;
                }
            }
        }
        return { issues, rows: sorted, times, cols };
    }, [data, x, keySig, xType, stacked]);
    const { issues, rows: allRows, times: allTimes, cols: allCols } = prepared;
    const nAll = allRows.length;
    const grain = props.grain ?? (allTimes ? guessGrain(allTimes) : "month");
    const xLabelAll = (i) => allTimes ? fdate(allTimes[i], grain, "long") : String(allRows[i]?.[x] ?? "");
    const brushOn = (!!brush || !!ranges) && nAll >= 3;
    const plotZoomOn = !!plotZoom && (kind === "line" || kind === "area") && nAll >= 3;
    const win = useBrushRange(nAll, brushOn || plotZoomOn, onRangeChange && ((r) => onRangeChange({ start: r[0], end: r[1], from: allRows[r[0]]?.[x], to: allRows[r[1]]?.[x] })));
    const setRange = (range) => {
        setHeld(range && (range[0] !== 0 || range[1] !== nAll - 1) ? data : null);
        win.setRange(range);
    };
    const [wa, wb] = win.range;
    const offset = win.zoomed ? wa : 0;
    const { rows, times, cols } = useMemo(() => {
        if (!win.zoomed)
            return { rows: allRows, times: allTimes, cols: allCols };
        return {
            rows: allRows.slice(wa, wb + 1),
            times: allTimes ? allTimes.slice(wa, wb + 1) : null,
            cols: Object.fromEntries(Object.entries(allCols).map(([k, v]) => [k, v.slice(wa, wb + 1)])),
        };
    }, [prepared, win.zoomed, wa, wb]);
    const n = rows.length;
    const xLabel = (i) => xLabelAll(i + offset);
    const toWindow = (i) => (i < 0 || i > wb ? -1 : Math.max(0, i - offset));
    const colors = seriesColors(series, highlight);
    const visible = series.filter((s) => !toggle.hidden.has(s.key));
    const visibleSig = visible.map((s) => s.key).join("|");
    const stack = useMemo(() => {
        if (!stacked)
            return null;
        const bottoms = {};
        const tops = {};
        const totals = [];
        for (let i = 0; i < n; i++) {
            const vals = visible.map((s) => cols[s.key]?.[i] ?? null);
            const broken = vals.some((v) => v === null);
            const total = broken ? null : vals.reduce((a, b) => a + (b ?? 0), 0);
            totals.push(total);
            let acc = 0;
            visible.forEach((s, j) => {
                bottoms[s.key] ??= [];
                tops[s.key] ??= [];
                if (broken || total === null || (kind === "stacked100" && total === 0)) {
                    bottoms[s.key].push(null);
                    tops[s.key].push(null);
                    return;
                }
                const v = kind === "stacked100" ? vals[j] / total : vals[j];
                if (j === 0 && kind === "stream")
                    acc = -total / 2;
                bottoms[s.key].push(acc);
                acc += v;
                tops[s.key].push(acc);
            });
        }
        return { bottoms, tops, totals };
    }, [stacked, kind, n, cols, visibleSig]);
    const yFormat = kind === "stacked100" ? { kind: "percent", decimals: 0 } : format;
    const fIndex = toWindow(indexFrom(allRows.map((r) => r?.[x]), allTimes, forecastFrom));
    const pIndex = toWindow(indexFrom(allRows.map((r) => r?.[x]), allTimes, partialFrom));
    const xIds = allTimes ? [] : allRows.map((r) => String(r?.[x] ?? ""));
    const highlightXKey = String(highlightX);
    const partialKey = String(partialFrom);
    const forecastKey = String(forecastFrom);
    const xIdsKey = xIds.join("|");
    const shownIssues = useMemo(() => allTimes
        ? [...(extraIssues ?? []), ...issues]
        : [
            ...(extraIssues ?? []),
            ...issues,
            ...unmatchedNames("highlightX", x, highlightX, xIds),
            ...unmatchedNames("partialFrom", x, partialFrom, xIds),
            ...unmatchedNames("forecastFrom", x, forecastFrom, xIds),
        ], [issues, extraIssues, x, highlightXKey, partialKey, forecastKey, xIdsKey]);
    const hxIndexes = (highlightX === undefined ? [] : Array.isArray(highlightX) ? highlightX : [highlightX])
        .map((v) => {
        if (allTimes) {
            const t = parseDate(v);
            return t === null ? -1 : allTimes.indexOf(t);
        }
        return allRows.findIndex((r) => String(r?.[x]) === String(v));
    })
        .map((i) => i - offset)
        .filter((i) => i >= 0 && i < n);
    const splitAt = fIndex >= 0 ? fIndex : pIndex >= 0 ? pIndex : -1;
    const findX = (v) => {
        if (allTimes) {
            const t = parseDate(v);
            if (t === null)
                return -1;
            const i = allTimes.findIndex((u) => u >= t);
            return i;
        }
        return allRows.findIndex((r) => String(r?.[x]) === String(v));
    };
    const eventMarks = events
        .map((e) => ({ i: findX(e.x) - offset, label: e.label }))
        .filter((e) => e.i >= 0 && e.i < n);
    const presets = brushOn && ranges && allTimes
        ? (ranges === true ? DEFAULT_PRESETS : ranges)
            .map((k) => ({ label: k === "All" ? L.all : k, range: presetRange(allTimes, k) }))
            .filter((p) => p.range !== null)
        : [];
    const log = yScale === "log" && kind === "line";
    const wantsRight = series.some((s) => s.axis === "right");
    const dual = kind === "line" && wantsRight && series.some((s) => s.axis !== "right");
    const rightKeys = new Set(dual ? series.filter((s) => s.axis === "right").map((s) => s.key) : []);
    const fmtOf = (key) => (rightKeys.has(key) ? rightFormat : format);
    const logIssues = [];
    if (wantsRight && kind !== "line")
        logIssues.push({ level: "warning", ...localizedIssue(`A second y axis needs lines: ${kind} charts stack or fill from one baseline, so every series shares the left axis.`, "Le second axe vertical nécessite des courbes. Toutes les séries partagent l’axe de gauche.", "Eine zweite Y-Achse erfordert Linien. Alle Reihen verwenden die linke Achse.") });
    if (yScale === "log" && kind !== "line")
        logIssues.push({ level: "warning", ...localizedIssue(`A log scale needs lines: ${kind} charts are read from zero, so this one keeps a linear axis.`, "L’échelle logarithmique nécessite des courbes. Ce graphique part de zéro et conserve une échelle linéaire.", "Eine logarithmische Skala erfordert Linien. Das Diagramm beginnt bei null und bleibt linear.") });
    if (log) {
        let bad = 0;
        for (const s of series)
            for (const v of allCols[s.key] ?? [])
                if (v !== null && v <= 0)
                    bad++;
        if (bad)
            logIssues.push({
                level: "warning",
                ...localizedIssue(`${plural(bad, "value")} of zero or below can't sit on a log scale: ${bad === 1 ? "it's" : "they're"} left as gaps.`, `Valeurs nulles ou négatives sur l’échelle logarithmique : ${bad}. Elles sont affichées comme des trous dans la courbe.`, `Nullwerte oder negative Werte auf der Log-Skala: ${bad}. Sie erscheinen als Lücken.`),
            });
    }
    const { bySeries: bounds, issues: rangeIssues } = useMemo(() => preparePointRanges(allRows, series, kind === "line" ? pointRanges : undefined, log), [allRows, series, kind, pointRanges, log]);
    const boundsTable = rangeTable(bounds, L, fmtOf);
    const allValues = [];
    if (stack) {
        for (const k of Object.keys(stack.tops))
            for (const v of stack.tops[k])
                if (v !== null)
                    allValues.push(v);
        if (kind === "stream")
            for (const k of Object.keys(stack.bottoms))
                for (const v of stack.bottoms[k])
                    if (v !== null)
                        allValues.push(v);
    }
    else {
        for (const s of visible)
            if (!rightKeys.has(s.key))
                for (const v of cols[s.key] ?? [])
                    if (v !== null)
                        allValues.push(v);
    }
    const rightValues = [];
    for (const s of visible)
        if (rightKeys.has(s.key))
            for (const v of cols[s.key] ?? [])
                if (v !== null)
                    rightValues.push(v);
    const rangeExtents = [[Infinity, -Infinity], [Infinity, -Infinity]];
    for (const s of visible) {
        const range = bounds.get(s.key);
        if (!range)
            continue;
        const onRight = rightKeys.has(s.key);
        const values = onRight ? rightValues : allValues;
        const extent = rangeExtents[onRight ? 1 : 0];
        for (let i = 0; i < n; i++) {
            const interval = range.points[i + offset]?.interval;
            const v = cols[s.key]?.[i];
            if (!interval || v === null || v === undefined || (log && v <= 0))
                continue;
            values.push(interval[0], interval[1]);
            extent[0] = Math.min(extent[0], interval[0]);
            extent[1] = Math.max(extent[1], interval[1]);
        }
    }
    const includeRanges = (domain, [low, high]) => domain && [domain[0] === null ? null : Math.min(domain[0], low), domain[1] === null ? null : Math.max(domain[1], high)];
    const leftDomain = kind === "stacked100" ? [0, 1] : kind !== "line" && yDomain ? withZero(yDomain) : includeRanges(yDomain, rangeExtents[0]);
    const rightPlotDomain = includeRanges(rightDomain, rangeExtents[1]);
    const countOutside = (values, fixed) => {
        if (!fixed)
            return 0;
        const [min, max] = fixed;
        return values.filter((v) => (!log || v > 0) && ((min !== null && v < min) || (max !== null && v > max))).length;
    };
    const outside = countOutside(allValues, leftDomain) + (dual ? countOutside(rightValues, rightPlotDomain) : 0);
    if (outside)
        logIssues.push({ level: "warning", ...localizedIssue(`${plural(outside, "value")} outside the fixed y axis ${outside === 1 ? "is" : "are"} clipped.`, `Valeurs tronquées hors de l’axe vertical fixe : ${outside}.`, `Werte außerhalb der festen Y-Achse wurden abgeschnitten. Anzahl: ${outside}.`) });
    for (const r of references) {
        allValues.push(r.value);
        if (r.to !== undefined)
            allValues.push(r.to);
    }
    let tableRows;
    const tableData = {
        columns: [
            { key: "__x", label: x },
            ...series.map((s) => ({
                key: s.key,
                label: s.label,
                align: "right",
                format: (v) => formatValue(v, fmtOf(s.key), { context: "table" }),
            })),
            ...boundsTable.columns,
        ],
        get rows() {
            return (tableRows ??= allRows.map((r, i) => ({
                __x: allTimes ? new Date(allTimes[i]).toISOString().slice(0, 10) : r?.[x],
                ...Object.fromEntries(series.map((s) => [s.key, allCols[s.key]?.[i] ?? null])),
                ...boundsTable.cells(i),
            })));
        },
    };
    const legendItems = legend === false || (legend === undefined && series.length < 2)
        ? []
        : series.map((s) => ({
            key: s.key,
            label: rightKeys.has(s.key) ? `${s.label} (${L.rightAxis})` : s.label,
            color: colors[s.key],
            shape: stacked || kind === "area" ? "square" : s.dashed ? "dash" : "line",
        }));
    const rightNames = series.filter((s) => rightKeys.has(s.key)).map((s) => s.label);
    const summary = `${buildSummary(summaryName ?? kind, series, allCols, nAll, xLabelAll, fmtOf)}${log ? " The y axis uses a log scale: each gridline is a multiple of the one below." : ""}${dual ? ` ${rightNames.join(", ")} ${rightNames.length === 1 ? "is" : "are"} read on the right axis, the others on the left.` : ""}`;
    const overview = brushOn
        ? stacked
            ? allRows.map((_, i) => {
                let t = 0;
                for (const s of visible) {
                    const v = allCols[s.key]?.[i] ?? null;
                    if (v === null)
                        return null;
                    t += v;
                }
                return t;
            })
            : (allCols[(visible[0] ?? series[0])?.key] ?? [])
        : [];
    const windowNote = liveSize ? [{
            level: "note",
            ...localizedIssue(win.zoomed ? "The live window is paused. Choose Latest data to resume."
                : `Live window shows up to ${liveSize} latest rows.`, win.zoomed ? "La fenêtre en direct est en pause. Choisissez les dernières données pour reprendre." : "Fenêtre en direct : jusqu’aux " + liveSize + " dernières lignes.", win.zoomed ? "Das Live-Fenster ist pausiert. Wählen Sie die neuesten Daten, um fortzufahren." : "Live-Fenster: bis zu " + liveSize + " aktuelle Zeilen."),
        }] : [];
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: logIssues.length || rangeIssues.length || windowNote.length ? [...shownIssues, ...logIssues, ...rangeIssues, ...windowNote] : shownIssues, table: tableData, summary: summary, legend: legendItems, legendHidden: toggle.hidden, onLegendToggle: (toggleable ?? series.length > 1) ? toggle.toggle : undefined, onLegendHover: toggle.setFocus, children: ({ width }) => (_jsx(SeriesPlot, { width: width, height: height, n: n, times: times, rows: rows, x: x, grain: grain, tickGrain: props.grain, series: series, visible: visible, cols: cols, bounds: bounds, stack: stack, kind: kind, colors: colors, curve: curve, yFormat: yFormat, format: format, allValues: allValues, zero: zero || kind !== "line", log: log, right: dual
                ? {
                    keys: rightKeys,
                    values: rightValues,
                    format: rightFormat,
                    zero: rightZero ?? zero,
                    domain: rightPlotDomain,
                }
                : null, yDomain: leftDomain, clipMarks: outside > 0, references: references, events: eventMarks, markers: markers, endLabels: endLabels, pointLabels: !!pointLabels && (kind === "line" || kind === "area"), showLabelNotes: frame.showNotes !== false && frame.showNotes !== "warnings", fIndex: fIndex, pIndex: pIndex, splitAt: splitAt, xLabel: xLabel, focus: toggle.focus, highlight: highlight, highlightX: hxIndexes, offset: offset, live: isLive, gradient: !!gradient && kind === "area", plotZoom: plotZoomOn ? { count: nAll, range: win.range, zoomed: win.zoomed, onChange: setRange } : null, brush: brushOn
                ? { times: allTimes, values: overview, range: win.range, zoomed: win.zoomed, onChange: setRange, xLabel: xLabelAll, presets }
                : null })) }));
}
function buildSummary(name, series, cols, n, xLabel, fmtOf) {
    if (!n)
        return `${name} chart with no data.`;
    const parts = series.slice(0, 4).map((s) => {
        const format = fmtOf(s.key);
        const vals = (cols[s.key] ?? []).filter((v) => v !== null);
        if (!vals.length)
            return `${s.label}: no values`;
        const first = vals[0];
        const last = vals[vals.length - 1];
        return `${s.label} from ${formatValue(first, format)} to ${formatValue(last, format)} (min ${formatValue(vals.reduce((m, v) => (v < m ? v : m), Infinity), format)}, max ${formatValue(vals.reduce((m, v) => (v > m ? v : m), -Infinity), format)})`;
    });
    return `${name[0].toUpperCase()}${name.slice(1)} chart, ${n} points from ${xLabel(0)} to ${xLabel(n - 1)}. ${parts.join("; ")}.${series.length > 4 ? ` ${series.length - 4} more series in the table view.` : ""} Use arrow keys to read values.`;
}
function SeriesPlot(p) {
    const locale = useLocale(p.format);
    const fdate = (ms, g, s) => formatDate(ms, g, s, locale);
    const L = useWords();
    const { width, height, n, times, cols, stack, kind, colors, curve, visible } = p;
    const pointKeys = useMemo(() => times ?? p.rows.map((row) => row?.[p.x]), [p.rows, p.x, times]);
    const { active, setActive, keyProps } = useActiveIndex(n, {
        pointKeys,
        describe: (i) => ({ index: i + p.offset, label: p.xLabel(i), row: p.rows[i] }),
        onEscape: () => {
            const window = p.plotZoom ?? (p.live ? p.brush : null);
            if (!window?.zoomed)
                return false;
            window.onChange(null);
            return true;
        },
    });
    const gradId = useId().replace(/:/g, "");
    const clipId = `${gradId}-plot`;
    const stacked = !!stack;
    const tickCount = Math.max(2, Math.min(6, Math.floor(height / 50)));
    const { domain, ticks } = p.log
        ? logDomain(p.allValues, { domain: p.yDomain })
        : valueDomain(p.allValues, { includeZero: p.zero, ticks: tickCount, domain: p.yDomain });
    const stream = kind === "stream";
    const fmtTick = stream ? () => "" : p.log ? logTickFormatter(p.yFormat, ticks) : tickFormatter(p.yFormat, ticks);
    const tickLabels = stream ? [] : ticks.map(fmtTick);
    const R = p.right;
    const rd = R
        ? p.log
            ? logDomain(R.values, { domain: R.domain })
            : valueDomain(R.values, { includeZero: R.zero, ticks: tickCount, domain: R.domain })
        : null;
    const fmtRight = R && rd ? (p.log ? logTickFormatter(R.format, rd.ticks) : tickFormatter(R.format, rd.ticks)) : null;
    const rightLabels = rd && fmtRight ? rd.ticks.map(fmtRight) : [];
    const lastIndex = (key) => {
        const vals = stacked ? stack.tops[key] : cols[key];
        for (let i = (vals?.length ?? 0) - 1; i >= 0; i--)
            if (vals[i] !== null && (!p.log || vals[i] > 0))
                return i;
        return -1;
    };
    const wantEnd = !R && (p.endLabels ?? (!p.pointLabels && kind === "line" && visible.length >= 2 && visible.length <= 4 && width >= 420));
    const endLabelWidth = wantEnd
        ? Math.min(146, Math.max(...visible.map((s) => textWidth(s.label, AXIS_FONT))) + 20)
        : 0;
    const forecastLabel = p.fIndex >= 0 || p.pIndex >= 0;
    const top = R ? 26 : forecastLabel ? 20 : 8;
    const bottom = height - 24;
    const left = axisWidth(tickLabels);
    const right = width - (R ? axisWidth(rightLabels) : Math.max(10, endLabelWidth));
    const y = p.log ? logScale(domain, [bottom, top]) : linearScale(domain, [bottom, top]);
    const yR = rd ? (p.log ? logScale(rd.domain, [bottom, top]) : linearScale(rd.domain, [bottom, top])) : y;
    const yOf = (key) => (R?.keys.has(key) ? yR : y);
    const fmtOf = (key) => (R?.keys.has(key) ? R.format : p.format);
    const xs = (() => {
        if (times && times.length) {
            const t0 = times[0];
            const t1 = times[times.length - 1];
            const sx = linearScale([t0, t1 === t0 ? t0 + 1 : t1], [left + 4, right - 4]);
            return times.map((t) => (t1 === t0 ? (left + right) / 2 : sx(t)));
        }
        const ps = pointScale(n, [left, right], Math.min(24, (right - left) / Math.max(2, n) / 2));
        return Array.from({ length: n }, (_, i) => ps(i));
    })();
    const zoom = usePlotZoom(!!p.plotZoom, xs, left, right, p.plotZoom?.range ?? [0, n - 1], p.plotZoom?.count ?? n, p.plotZoom?.onChange);
    const pts = (vals, key) => {
        const sy = key ? yOf(key) : y;
        return (vals ?? []).map((v, i) => (v === null || v === undefined || (p.log && v <= 0) ? null : [xs[i], sy(v)]));
    };
    const values = p.pointLabels ? placePointValues(xs, visible.map((s) => ({
        values: cols[s.key] ?? [], y: yOf(s.key), format: fmtOf(s.key),
    })), { left: left - 3, right: right + (R || wantEnd ? 0 : 6), top, bottom }) : null;
    const rangeBands = visible.map((s) => {
        const range = p.bounds.get(s.key);
        if (!range)
            return null;
        const sy = yOf(s.key);
        const limits = xs.map((_, i) => {
            const v = cols[s.key]?.[i];
            return v === null || v === undefined || (p.log && v <= 0) ? null : range.points[i + p.offset]?.interval ?? null;
        });
        const high = limits.map((bound, i) => bound ? [xs[i], sy(bound[1])] : null);
        const low = limits.map((bound, i) => bound ? [xs[i], sy(bound[0])] : null);
        return (_jsxs("g", { "aria-hidden": true, className: "clui-range-band", children: [_jsx("path", { d: areaPath(high, low, curve), style: { fill: colors[s.key], fillOpacity: 0.19 } }), limits.map((bound, i) => bound && ((!limits[i - 1] && !limits[i + 1]) || bound[0] === bound[1])
                    ? _jsx("line", { x1: xs[i], x2: xs[i], y1: sy(bound[1]) - 1, y2: sy(bound[0]) + 1, strokeWidth: 4, style: { stroke: colors[s.key], opacity: 0.42 } }, i)
                    : null)] }, s.key));
    });
    let xAxis;
    if (times && times.length > 1) {
        const { ticks: tt, grain: tg } = timeTicks(times[0], times[times.length - 1], Math.max(2, Math.floor((right - left) / 80)), p.tickGrain);
        const sx = linearScale([times[0], times[times.length - 1]], [left + 4, right - 4]);
        xAxis = (_jsx(XLabels, { positions: tt.map((t) => sx(t)), labels: tt.map((t) => fdate(t, tg === "week" ? "day" : tg)), maxLabelWidth: p.tickGrain ? Math.max(8, Math.min(120, (right - left - 12) / 2)) : undefined, y: bottom + 17, anchorEnds: true, x0: left - 8, x1: width, ticks: true, tickTop: bottom }));
    }
    else {
        xAxis = (_jsx(XLabels, { positions: xs, labels: p.rows.map((r, i) => (times ? fdate(times[i], p.grain) : String(r?.[p.x] ?? ""))), y: bottom + 17, anchorEnds: true, x0: left - 8, x1: width }));
    }
    const splitX = (idx) => (idx < 0 ? null : idx === 0 ? left : (xs[idx - 1] + xs[idx]) / 2);
    const fx = splitX(p.fIndex);
    const px = splitX(p.pIndex);
    const onMove = (e) => {
        const { x: mx } = localPoint(e);
        const px0 = mx + left;
        setActive(times ? nearestIndex(xs, px0) : nearestIndex(xs, px0));
    };
    const isDim = (key) => p.focus !== null && p.focus !== key;
    const hl = p.highlight === undefined ? null : new Set(Array.isArray(p.highlight) ? p.highlight : [p.highlight]);
    const drawOrder = [...visible].sort((a, b) => Number(hl?.has(a.key) ?? 0) - Number(hl?.has(b.key) ?? 0));
    const showMarkers = p.markers ?? n <= 12;
    const lines = drawOrder.map((s) => {
        const vals = stacked ? stack.tops[s.key] : cols[s.key];
        const all = pts(vals, s.key);
        const c = colors[s.key];
        const isContext = hl !== null && !hl.has(s.key);
        const strokeW = isContext ? 1.5 : 2;
        const reduce = (pts0) => (stacked ? pts0 : reduceToPixels(pts0, right - left));
        const solid = reduce(p.splitAt >= 0 ? all.map((pt, i) => (i < p.splitAt ? pt : null)) : all);
        const dashed = p.splitAt >= 0 ? reduce(all.map((pt, i) => (i >= p.splitAt - 1 ? pt : null))) : [];
        const areaFill = kind === "line"
            ? null
            : stacked
                ? areaPath(all, pts(stack.bottoms[s.key]), curve)
                : areaPath(reduce(all), y(Math.max(domain[0], Math.min(0, domain[1]))), curve);
        const dots = showMarkers ? all : n > (right - left) * 2 ? [] : isolatedPoints(all);
        return (_jsxs("g", { className: `clui-mark${isDim(s.key) ? " clui-dim" : ""}`, children: [areaFill && p.gradient && !stacked ? (_jsxs(_Fragment, { children: [_jsx("defs", { children: _jsxs("linearGradient", { id: `${gradId}-${s.key.replace(/[^\w-]/g, "_")}`, x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0%", style: { stopColor: c, stopOpacity: 0.32 } }), _jsx("stop", { offset: "100%", style: { stopColor: c, stopOpacity: 0.02 } })] }) }), _jsx("path", { d: areaFill, fill: `url(#${gradId}-${s.key.replace(/[^\w-]/g, "_")})`, stroke: "none" })] })) : areaFill ? (_jsx("path", { d: areaFill, style: { fill: c, opacity: stacked ? 0.85 : 0.12 }, stroke: "none" })) : null, stacked && _jsx("path", { d: linePath(solid, curve), style: { stroke: "var(--clui-surface)" }, strokeWidth: 1.5, fill: "none" }), !stacked && (_jsxs(_Fragment, { children: [_jsx("path", { d: linePath(solid, curve), style: { stroke: c }, strokeWidth: strokeW, fill: "none", strokeLinejoin: "round", strokeLinecap: "round", strokeDasharray: s.dashed ? "5 4" : undefined }), dashed.length > 0 && (_jsx("path", { d: linePath(dashed, curve), style: { stroke: c }, strokeWidth: strokeW, fill: "none", strokeDasharray: "4 4", strokeLinecap: "round" }))] })), !stacked &&
                    dots.map((pt, i) => pt ? (_jsx("circle", { cx: pt[0], cy: pt[1], r: 3.5, style: { fill: c, stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }, i)) : null)] }, s.key));
    });
    let endLabelEls = null;
    if (wantEnd && endLabelWidth) {
        const items = visible
            .map((s) => ({ s, i: lastIndex(s.key) }))
            .filter((o) => o.i >= 0)
            .map((o) => {
            const v = stacked ? stack.tops[o.s.key][o.i] : cols[o.s.key][o.i];
            return { ...o, y: yOf(o.s.key)(v) };
        })
            .filter((o) => !p.clipMarks || (o.y >= top && o.y <= bottom));
        const placed = placeEndLabels(items.map((o) => o.y), END_LABEL_GAP, top, bottom, 64);
        if (placed) {
            const moved = items.some((o, k) => Math.abs(placed[k] - o.y) > 3);
            endLabelEls = items.map((o, k) => {
                const x0 = xs[o.i];
                const tx = x0 + (moved ? 14 : 8);
                return (_jsxs("g", { className: isDim(o.s.key) ? "clui-dim" : undefined, children: [moved && (_jsx("path", { d: `M${x0 + 3},${o.y}C${x0 + 8},${o.y} ${x0 + 6},${placed[k]} ${tx - 2},${placed[k]}`, fill: "none", style: { stroke: colors[o.s.key], strokeWidth: 1, opacity: 0.7 } })), _jsx("text", { x: tx, y: placed[k], dy: "0.32em", className: "clui-label clui-halo", children: o.s.label })] }, o.s.key));
            });
        }
    }
    let tip = null;
    if (active !== null && active < n) {
        const order = stacked ? [...visible].reverse() : visible;
        const rows = order.map((s) => {
            const v = cols[s.key]?.[active] ?? null;
            const share = kind === "stacked100" && stack && stack.totals[active] ? (v ?? 0) / stack.totals[active] : null;
            return {
                label: s.label,
                value: formatValue(v, fmtOf(s.key), { context: "tooltip" }),
                note: share !== null ? `(${formatValue(share, { kind: "percent", decimals: 0, locale })})` : undefined,
                color: colors[s.key],
                shape: (stacked || kind === "area" ? "square" : "line"),
            };
        });
        if (stacked && visible.length > 1) {
            rows.push({
                label: L.total,
                value: formatValue(stack.totals[active], p.format, { context: "tooltip" }),
                strong: true,
            });
        }
        for (const s of order)
            rows.push(...rangeTooltip(p.bounds.get(s.key), active + p.offset, L, fmtOf(s.key)));
        const tags = [
            p.fIndex >= 0 && active >= p.fIndex ? L.forecast : null,
            p.pIndex >= 0 && active >= p.pIndex ? "Partial period" : null,
        ].filter(Boolean);
        const anyS = visible.find((s) => {
            const v = stacked ? stack.tops[s.key][active] : cols[s.key]?.[active];
            return v !== null && v !== undefined && (!p.log || v > 0);
        });
        const anyVal = anyS ? (stacked ? stack.tops[anyS.key][active] : cols[anyS.key]?.[active]) : undefined;
        tip = (_jsx(ChartTooltip, { row: p.rows[active], announcementKey: p.live ? pointKeys[active] : undefined, x: xs[active], y: anyS && anyVal !== undefined && anyVal !== null ? yOf(anyS.key)(anyVal) : (top + bottom) / 2, width: width, height: height, data: { title: p.xLabel(active), rows, footer: tags.length ? tags.join(" · ") : undefined } }));
    }
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": `${L.chart}. ${L.useArrowKeys}${zoom.enabled ? " Use plus and minus to zoom and Escape to reset." : ""}`, ...keyProps, onKeyDown: zoom.enabled ? (e) => {
                    if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "−") {
                        if (zoom.keyboard(e.key === "+" || e.key === "=", active))
                            e.preventDefault();
                    }
                    else
                        keyProps.onKeyDown(e);
                } : keyProps.onKeyDown, children: [fx !== null && _jsx(PeriodShade, { x0: fx, x1: right, top: top - 14, bottom: bottom, label: L.forecast }), px !== null && (fx === null || px < fx) && (_jsx(PeriodShade, { x0: px, x1: fx ?? right, top: top - 14, bottom: bottom, label: L.partial, kind: "partial" })), _jsx(YGrid, { ticks: stream ? [] : ticks, y: y, x0: left, x1: right, format: fmtTick }), R && rd && (_jsxs("g", { className: "clui-axis", "aria-hidden": true, children: [rd.ticks.map((t, i) => (_jsx("text", { x: right + 8, y: Math.round(yR(t)) + 0.5, dy: "0.32em", className: "clui-tick", children: rightLabels[i] }, t))), _jsx(AxisTitle, { x: 0, anchor: "start", series: visible.filter((s) => !R.keys.has(s.key)), colors: colors }), _jsx(AxisTitle, { x: width, anchor: "end", series: visible.filter((s) => R.keys.has(s.key)), colors: colors })] })), p.highlightX.map((i) => {
                        const half = n > 1 ? Math.abs((xs[Math.min(n - 1, i + 1)] - xs[Math.max(0, i - 1)]) / (i === 0 || i === n - 1 ? 2 : 4)) : 12;
                        const w = Math.max(10, Math.min(half * 2, 48));
                        return (_jsx("rect", { x: xs[i] - w / 2, y: top, width: w, height: bottom - top, rx: 3, className: "clui-highlight-x", style: { fill: "var(--clui-highlight-bg)", stroke: "var(--clui-highlight-edge)", strokeWidth: 1 }, "aria-hidden": true }, `hx${i}`));
                    }), xAxis, p.references.filter((r) => !p.log || (r.value > 0 && (r.to === undefined || r.to > 0))).map((r, i) => r.to !== undefined ? (_jsx(RefBand, { y0: y(r.value), y1: y(r.to), x0: left, x1: right, label: r.label }, i)) : (_jsx(RefLine, { y: y(r.value), x0: left, x1: right, label: r.label }, i))), (() => {
                        const rowsOf = eventRows(p.events.map((e) => xs[e.i]));
                        return p.events.map((e, k) => (_jsx(EventLine, { x: xs[e.i], top: top, bottom: bottom, label: e.label, right: right, row: rowsOf[k] }, `ev${k}`)));
                    })(), p.clipMarks ? (_jsxs(_Fragment, { children: [_jsx("defs", { children: _jsx("clipPath", { id: clipId, children: _jsx("rect", { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }) }) }), _jsxs("g", { clipPath: `url(#${clipId})`, children: [rangeBands, lines] })] })) : _jsxs(_Fragment, { children: [rangeBands, lines] }), endLabelEls, values && _jsx("g", { "aria-hidden": "true", "data-clui-point-labels": true, children: values.labels.map(({ x, y, text }) => _jsx("text", { x: x, y: y, className: "clui-label clui-halo", textAnchor: "middle", children: text }, `${x}:${y}`)) }), active !== null && active < n && (_jsxs("g", { "aria-hidden": true, clipPath: p.clipMarks ? `url(#${clipId})` : undefined, children: [_jsx("line", { x1: xs[active], x2: xs[active], y1: top, y2: bottom, style: { stroke: "var(--clui-axis)" } }), visible.map((s) => {
                                const v = stacked ? stack.tops[s.key][active] : cols[s.key]?.[active];
                                if (v === null || v === undefined || (p.log && v <= 0))
                                    return null;
                                return (_jsx("circle", { cx: xs[active], cy: yOf(s.key)(v), r: 4.5, style: { fill: colors[s.key], stroke: "var(--clui-surface)" }, strokeWidth: 2 }, s.key));
                            })] })), zoom.selection && (_jsx("rect", { x: zoom.selection[0], y: top, width: zoom.selection[1] - zoom.selection[0], height: bottom - top, className: "clui-skip", "aria-hidden": "true", style: { fill: "var(--clui-highlight-bg)", stroke: "var(--clui-highlight-edge)", pointerEvents: "none" } })), _jsx("rect", { ref: zoom.enabled ? zoom.target : undefined, "data-clui-plot-zoom": zoom.enabled ? "" : undefined, style: zoom.enabled ? { touchAction: "pan-x pan-y" } : undefined, x: left, y: zoom.enabled ? top : 0, width: Math.max(0, right - left + (endLabelWidth ? 0 : 10)), height: zoom.enabled ? bottom - top : bottom, fill: "transparent", onPointerMove: zoom.enabled ? (e) => { if (!zoom.pointerMove(e))
                            onMove(e); } : onMove, onPointerDown: zoom.enabled ? (e) => { if (!zoom.pointerDown(e))
                            onMove(e); } : onMove, onPointerUp: zoom.enabled ? (e) => { zoom.finish(e); if (zoom.selection)
                            setActive(null); } : undefined, onPointerCancel: zoom.enabled ? (e) => zoom.finish(e, true) : undefined, onPointerLeave: (e) => { if ((!p.plotZoom && !p.pointLabels) || e.pointerType !== "touch")
                            setActive(null); } })] }), tip, p.showLabelNotes && !!values?.omitted && (_jsx("div", { className: "clui-foot", children: _jsxs("span", { className: "clui-note", "data-level": "note", children: [issuePrefix("note", L.note, locale), ": ", issueMessage(localizedIssue(`${plural(values.omitted, "point label")} ${agree(values.omitted, "are")} hidden to avoid overlap.`, `Étiquettes masquées pour éviter les chevauchements : ${values.omitted}.`, `Beschriftungen wegen Überlappung ausgeblendet: ${values.omitted}.`), locale)] }) })), p.plotZoom && !p.brush && p.plotZoom.zoomed && (_jsx("div", { className: "clui-brush-row", children: _jsx("button", { type: "button", className: "clui-tool clui-brush-reset", onClick: () => p.plotZoom.onChange(null), children: p.live ? L.latestData : L.resetZoom }) })), p.brush && (_jsxs("div", { className: "clui-brush-row", children: [_jsx(Brush, { n: p.brush.values.length, times: p.brush.times, values: p.brush.values, left: left, right: right, range: p.brush.range, onChange: p.brush.onChange, xLabel: p.brush.xLabel }), p.brush.presets.length > 0 ? (_jsx("div", { className: "clui-ranges", role: "group", "aria-label": L.zoomTo, children: p.brush.presets.map((pr) => {
                            const [a, b] = p.brush.range;
                            const on = pr.range[0] === a && pr.range[1] === b;
                            return (_jsx("button", { type: "button", className: "clui-tool", "aria-pressed": on, onClick: () => p.brush.onChange(pr.range[0] === 0 ? null : pr.range), children: pr.label }, pr.label));
                        }) })) : null, (p.plotZoom || p.live || p.brush.presets.length === 0) && (_jsx("button", { type: "button", className: "clui-tool clui-brush-reset", hidden: !p.brush.zoomed, onClick: () => p.brush.onChange(null), children: p.live ? L.latestData : L.resetZoom }))] }))] }));
}
function placePointValues(xs, series, bounds) {
    const labels = [];
    const columns = new Map();
    let omitted = 0;
    for (const { values, y, format } of series) {
        const display = labelFormatter(format, values);
        values.forEach((value, i) => {
            if (value === null)
                return;
            const x = xs[i];
            const py = y(value);
            if (!Number.isFinite(py) || py < bounds.top || py > bounds.bottom)
                return;
            const text = display(value);
            const half = textWidth(text, 11) / 2 + 3;
            for (const baseline of [py - 7, py + 16]) {
                const box = { left: x - half, right: x + half, top: baseline - 11, bottom: baseline + 3 };
                if (box.left < bounds.left || box.right > bounds.right || box.top < bounds.top || box.bottom > bounds.bottom)
                    continue;
                const first = Math.floor(box.left / 32);
                const last = Math.floor(box.right / 32);
                const buckets = Array.from({ length: last - first + 1 }, (_, j) => first + j);
                if (buckets.some((key) => columns.get(key)?.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)))
                    continue;
                for (const key of buckets) {
                    const bucket = columns.get(key);
                    if (bucket)
                        bucket.push(box);
                    else
                        columns.set(key, [box]);
                }
                labels.push({ x, y: baseline, text });
                return;
            }
            omitted++;
        });
    }
    return { labels, omitted };
}
function AxisTitle({ x, anchor, series, colors }) {
    if (!series.length)
        return null;
    const text = series.map((s) => s.label).join(", ");
    const w = textWidth(text, AXIS_FONT);
    const keyX = anchor === "start" ? x : x - w - 16;
    return (_jsxs("g", { children: [series.length === 1 && _jsx("line", { x1: keyX, x2: keyX + 10, y1: 9, y2: 9, style: { stroke: colors[series[0].key], strokeWidth: 2 } }), _jsx("text", { x: anchor === "start" ? x + (series.length === 1 ? 16 : 0) : x, y: 9, dy: "0.32em", textAnchor: anchor, className: "clui-tick", children: text })] }));
}
