"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT, XGrid } from "./core/axis.js";
import { color as tokens, toneOf, toneColor } from "./core/color.js";
import { localizedIssue, column } from "./core/data.js";
import { formatDelta, formatValue, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { bandScale, linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function DotPlot({ data, x, value, y: legacyY, compare, label, compareLabel = "Comparison", format: formatIn, sort = "desc", favorable = "up", zero = false, labels, height: hProp, ...frame }) {
    const y = value ?? legacyY ?? "";
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const { rows, issues, cur, cmp } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { rows: [], issues: [{ level: "error", message: "No data to display." }], cur: [], cmp: [] };
        const rows = [...data];
        if (sort !== "none")
            rows.sort((a, b) => ((sort === "asc" ? 1 : -1) * ((a?.[y] ?? -Infinity) - (b?.[y] ?? -Infinity))));
        const c1 = column(rows, y);
        const c2 = compare ? column(rows, compare) : null;
        if (c1.invalid || c2?.invalid)
            issues.push({ level: "error", message: "Some values are not numbers." });
        if (c1.missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(c1.missing, "item")} ${agree(c1.missing, "have")} no value.`, `Éléments sans valeur : ${c1.missing}.`, `Elemente ohne Wert: ${c1.missing}.`) });
        return { rows, issues, cur: c1.values, cmp: c2?.values ?? [] };
    }, [data, y, compare, sort]);
    const n = rows.length;
    const height = hProp ?? Math.max(120, n * 30 + 34);
    const legend = compare
        ? [
            { key: "cur", label: label ?? y, color: tokens.series(0), shape: "dot" },
            { key: "cmp", label: compareLabel, color: "var(--clui-ink-3)", shape: "ring" },
        ]
        : [];
    const table = {
        columns: [
            { key: "x", label: x },
            { key: "v", label: label ?? y, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            ...(compare
                ? [
                    { key: "c", label: compareLabel, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
                    { key: "d", label: L.change, align: "right", format: (v) => formatDelta(v, format, "table") },
                ]
                : []),
        ],
        rows: rows.map((r, i) => ({ x: r?.[x], v: cur[i], c: cmp[i], d: cur[i] !== null && cmp[i] != null ? cur[i] - cmp[i] : null })),
    };
    const summary = `Dot plot of ${label ?? y} for ${n} items${compare ? ` compared with ${compareLabel}` : ""}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, legend: legend, children: ({ width }) => (_jsx(DotInner, { width, height, rows, x, cur, cmp, format, favorable, zero, compare: !!compare, labels: labels ?? n <= 15, label: label ?? y, compareLabel })) }));
}
function DotInner(p) {
    const L = useWords();
    const { width, height, rows, cur, cmp } = p;
    const n = rows.length;
    const { active, setActive, keyProps } = useActiveIndex(n, { describe: (i) => ({ label: String(names[i]), row: rows[i] }) });
    const names = rows.map((r) => String(r?.[p.x] ?? ""));
    const left = Math.min(Math.max(...names.map((s) => textWidth(s, AXIS_FONT)), 20) + 14, width * 0.36);
    const right = width - (p.labels ? 52 : 14);
    const top = 4;
    const bottom = height - 22;
    const vals = [...cur, ...cmp].filter((v) => v !== null && v !== undefined);
    const { domain, ticks } = valueDomain(vals, { includeZero: p.zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
    const fx = tickFormatter(p.format, ticks);
    const sx = linearScale(domain, [left, right]);
    const band = bandScale(n, [top, bottom], { paddingInner: 0, paddingOuter: 0 });
    const cy = (i) => band(i) + band.bandwidth / 2;
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y + top));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Dot plot. Use arrow keys to read items.", ...keyProps, children: [_jsx(XGrid, { ticks: ticks, x: sx, y0: top, y1: bottom, format: fx, labelY: bottom + 16 }), rows.map((_, i) => {
                        const v = cur[i];
                        const c = p.compare ? cmp[i] : null;
                        const tone = c != null && v != null ? toneOf(v - c, p.favorable) : "neutral";
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsxs("text", { x: left - 10, y: cy(i), dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: [truncate(names[i], left - 14, AXIS_FONT), _jsx("title", { children: names[i] })] }), _jsx("line", { x1: left, x2: right, y1: cy(i), y2: cy(i), style: { stroke: "var(--clui-grid)" }, strokeDasharray: "1 3" }), c != null && v != null && _jsx("line", { x1: sx(c), x2: sx(v), y1: cy(i), y2: cy(i), style: { stroke: toneColor(tone) }, strokeWidth: 2 }), c != null && _jsx("circle", { cx: sx(c), cy: cy(i), r: 4.5, style: { fill: "var(--clui-surface)", stroke: "var(--clui-ink-3)" }, strokeWidth: 2 }), v != null && _jsx("circle", { cx: sx(v), cy: cy(i), r: 5, style: { fill: tokens.series(0), stroke: "var(--clui-surface)" }, strokeWidth: 2 }), p.labels && v != null && (_jsx("text", { x: c != null && c > v ? sx(v) - 9 : sx(v) + 9, y: cy(i), dy: "0.32em", textAnchor: c != null && c > v ? "end" : "start", className: "clui-label clui-halo", children: formatValue(v, p.format) }))] }, i));
                    }), _jsx("rect", { x: 0, y: top, width: width, height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && (_jsx(ChartTooltip, { row: rows[active], x: sx(cur[active] ?? domain[0]), y: cy(active), width: width, height: height, data: {
                    title: names[active],
                    rows: [
                        { label: p.label, value: formatValue(cur[active], p.format, { context: "tooltip" }), color: tokens.series(0), shape: "dot" },
                        ...(p.compare
                            ? [
                                { label: p.compareLabel, value: formatValue(cmp[active], p.format, { context: "tooltip" }), color: "var(--clui-ink-3)", shape: "ring" },
                                { label: L.change, value: cur[active] != null && cmp[active] != null ? formatDelta(cur[active] - cmp[active], p.format, "tooltip") : "–", strong: true },
                            ]
                            : []),
                    ],
                } }))] }));
}
