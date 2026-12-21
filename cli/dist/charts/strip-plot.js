"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT, XGrid } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, quantile, readNum } from "./core/data.js";
import { formatValue, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function StripPlot({ data, group, value, format: formatIn, median = true, zero = false, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const { groups, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { groups: [], issues: [{ level: "error", message: "No data to display." }] };
        const map = new Map();
        let missing = 0;
        let invalid = 0;
        for (const row of data) {
            const r = readNum(row?.[value]);
            if (r.state === "missing")
                missing++;
            else if (r.state === "invalid")
                invalid++;
            else {
                const g = String(row?.[group] ?? "");
                if (!map.has(g))
                    map.set(g, { values: [], rows: [] });
                const points = map.get(g);
                points.values.push(r.value);
                points.rows.push(row);
            }
        }
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "value")} ${agree(invalid, "are")} not numbers.` });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} ${agree(missing, "are")} not drawn.`, `Valeurs manquantes ignorées : ${missing}.`, `Fehlende Werte wurden ausgelassen. Anzahl: ${missing}.`) });
        return { groups: [...map.entries()].map(([name, group]) => ({ name, ...group })), issues };
    }, [data, group, value]);
    const rowH = 44;
    const height = hProp ?? Math.max(120, groups.length * rowH + 34);
    const all = groups.flatMap((g) => g.values.map((v) => ({ g: g.name, v })));
    const table = {
        columns: [
            { key: "group", label: group },
            { key: "n", label: L.count, align: "right" },
            { key: "median", label: L.median, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "min", label: "Min", align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "max", label: "Max", align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
        ],
        rows: groups.map((g) => {
            const s = [...g.values].sort((a, b) => a - b);
            return { group: g.name, n: s.length, median: quantile(s, 0.5), min: s[0], max: s[s.length - 1] };
        }),
    };
    const summary = `Strip plot of ${all.length} values in ${groups.length} groups. ${table.rows
        .map((r) => `${r.group}: median ${formatValue(r.median, format)}`)
        .join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(StripInner, { width: width, height: height, groups: groups, format: format, median: median, zero: zero }) }));
}
function StripInner({ width, height, groups, format, median, zero }) {
    const L = useWords();
    const pts = useMemo(() => groups.flatMap((g, gi) => g.values.map((v, k) => ({ gi, v, k, j: (((k * 2654435761) >>> 0) % 1000) / 1000 - 0.5 }))), [groups]);
    const order = useMemo(() => pts.map((_p, i) => i).sort((a, b) => pts[a].gi - pts[b].gi || pts[a].v - pts[b].v), [pts]);
    const { active, setActive, keyProps } = useActiveIndex(pts.length, {
        describe: (i) => {
            const point = pts[order[i]];
            return { row: groups[point.gi].rows[point.k] };
        },
    });
    const labelW = Math.min(Math.max(...groups.map((g) => textWidth(g.name, AXIS_FONT)), 30) + 18, width * 0.3);
    const left = labelW;
    const right = width - 12;
    const top = 6;
    const bottom = height - 22;
    const { domain, ticks } = valueDomain(pts.map((p) => p.v), { includeZero: zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
    const fx = tickFormatter(format, ticks);
    const sx = linearScale(domain, [left, right]);
    const rowH = (bottom - top) / Math.max(1, groups.length);
    const cy = (gi) => top + rowH * gi + rowH / 2;
    const r = pts.length > 600 ? 2.5 : 3.5;
    const ap = active !== null ? pts[order[active]] : null;
    const onMove = (e) => {
        const { x, y } = localPoint(e);
        let best = -1;
        let bd = Infinity;
        pts.forEach((p, i) => {
            const dx = sx(p.v) - (x + left);
            const dy = cy(p.gi) + p.j * rowH * 0.6 - (y + top);
            const d = dx * dx + dy * dy;
            if (d < bd) {
                bd = d;
                best = i;
            }
        });
        setActive(bd < 400 ? order.indexOf(best) : null);
    };
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Strip plot. Use arrow keys to step through values.", ...keyProps, children: [_jsx(XGrid, { ticks: ticks, x: sx, y0: top, y1: bottom, format: fx, labelY: bottom + 16 }), groups.map((g, gi) => (_jsx("text", { x: left - 10, y: cy(gi), dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(g.name, left - 14, AXIS_FONT) }, g.name))), pts.map((p, i) => (_jsx("circle", { cx: sx(p.v), cy: cy(p.gi) + p.j * rowH * 0.6, r: r, style: { fill: tokens.series(0), fillOpacity: 0.55, stroke: "var(--clui-surface)" }, strokeWidth: 0.75 }, i))), median &&
                        groups.map((g, gi) => {
                            const m = quantile([...g.values].sort((a, b) => a - b), 0.5);
                            if (!Number.isFinite(m))
                                return null;
                            return _jsx("line", { x1: sx(m), x2: sx(m), y1: cy(gi) - rowH * 0.38, y2: cy(gi) + rowH * 0.38, style: { stroke: "var(--clui-ink)" }, strokeWidth: 2.5, strokeLinecap: "round" }, g.name);
                        }), ap && _jsx("circle", { cx: sx(ap.v), cy: cy(ap.gi) + ap.j * rowH * 0.6, r: r + 3, fill: "none", style: { stroke: "var(--clui-ink)" }, strokeWidth: 1.5 }), _jsx("rect", { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), ap && (_jsx(ChartTooltip, { x: sx(ap.v), y: cy(ap.gi), width: width, height: height, data: { title: groups[ap.gi].name, rows: [{ label: L.value, value: formatValue(ap.v, format, { context: "tooltip" }) }], footer: median ? "Vertical tick = median" : undefined } }))] }));
}
