"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex, useSeriesToggle } from "./core/frame.js";
import { niceTicks } from "./core/scale.js";
import { truncate, plural, agree } from "./core/text.js";
export function RadarChart({ data, axis, series, format: formatIn, max: maxProp, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const { axes, values, issues } = useMemo(() => {
        const shown = series.slice(0, 3);
        const issues = [];
        if (!Array.isArray(data) || data.length < 3)
            return { axes: [], values: [], issues: [{ level: "error", message: "A radar chart needs at least three axes (rows)." }] };
        if (series.length > 3)
            issues.push({ level: "note", ...localizedIssue(`Only the first three of ${series.length} series are drawn. Use small multiples for more.`, `Seules les trois premières séries sur ${series.length} sont tracées. Utilisez des petits multiples pour en montrer davantage.`, `Nur die ersten drei von ${series.length} Reihen werden gezeichnet. Verwenden Sie für weitere Reihen kleine Mehrfachdiagramme.`) });
        let missing = 0;
        const negAxes = new Set();
        const values = shown.map((s) => data.map((r) => {
            const n = readNum(r?.[s.key]);
            if (n.state === "invalid")
                issues.push({ level: "error", message: `"${r?.[axis]}" has a non-numeric ${s.label ?? s.key}.` });
            if (n.value === null)
                missing++;
            else if (n.value < 0)
                negAxes.add(String(r?.[axis] ?? ""));
            return n.value;
        }));
        if (negAxes.size)
            issues.push({ level: "warning", ...localizedIssue(`Negative values are drawn at the centre (${[...negAxes].slice(0, 4).map((a) => `"${a}"`).join(", ")}${negAxes.size > 4 ? ", …" : ""}).`, `Les valeurs négatives sont tracées au centre (${[...negAxes].slice(0, 4).map((a) => `"${a}"`).join(", ")}${negAxes.size > 4 ? ", …" : ""}).`, `Negative Werte erscheinen in der Mitte (${[...negAxes].slice(0, 4).map((a) => `"${a}"`).join(", ")}${negAxes.size > 4 ? ", …" : ""}).`) });
        const over = maxProp === undefined ? 0 : values.flat().filter((v) => v !== null && v > maxProp).length;
        if (over)
            issues.push({ level: "warning", ...localizedIssue(`${plural(over, "value")} above the maximum of ${formatValue(maxProp, format)} ${agree(over, "are")} drawn at the edge.`, `Valeurs au-dessus du maximum de ${formatValue(maxProp, format)}, tracées au bord : ${over}.`, `Werte über dem Maximum von ${formatValue(maxProp, format)} erscheinen am Rand. Anzahl: ${over}.`) });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} ${agree(missing, "are")} drawn at the centre and marked with a hollow dot.`, `Valeurs manquantes au centre, marquées d’un point creux : ${missing}.`, `Fehlende Werte erscheinen als hohler Punkt in der Mitte. Anzahl: ${missing}.`) });
        return { axes: data.map((r) => String(r?.[axis] ?? "")), values, issues };
    }, [data, axis, series, maxProp, format]);
    const shown = series.slice(0, 3);
    const keys = shown.map((s) => s.key);
    const { hidden, toggle, focus, setFocus } = useSeriesToggle(keys);
    const height = hProp ?? 340;
    const top = Math.max(0, ...values.flat().filter((v) => v !== null));
    const ticks = niceTicks(0, maxProp ?? (top || 1), 4);
    const max = maxProp ?? ticks[ticks.length - 1];
    const legend = shown.map((s, i) => ({ key: s.key, label: s.label ?? s.key, color: tokens.series(i), shape: "line" }));
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = {
        columns: [{ key: "axis", label: axis }, ...shown.map((s) => ({ key: s.key, label: s.label ?? s.key, align: "right", format: f }))],
        rows: axes.map((a, j) => ({ axis: a, ...Object.fromEntries(shown.map((s, i) => [s.key, values[i]?.[j] ?? null])) })),
    };
    const summary = `Radar chart with ${axes.length} axes: ${axes.join(", ")}. ${shown.map((s, i) => `${s.label ?? s.key}: ${axes.map((a, j) => `${a} ${formatValue(values[i]?.[j], format)}`).join(", ")}`).join(". ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, legend: shown.length > 1 ? legend : undefined, legendHidden: hidden, onLegendToggle: toggle, onLegendHover: setFocus, children: ({ width }) => _jsx(Inner, { width, height, data, axes, values, shown, hidden, focus, max, ticks: ticks.filter((t) => t <= max), format }) }));
}
function Inner(p) {
    const { width, height, axes } = p;
    const { active, setActive, keyProps } = useActiveIndex(axes.length, { describe: (i) => ({ label: String(axes[i]), row: p.data[i] }) });
    const cx = width / 2;
    const cy = height / 2;
    const r = Math.max(30, Math.min(width / 2 - 70, height / 2 - 28));
    const n = axes.length;
    const ang = (j) => (j / n) * Math.PI * 2;
    const pt = (j, v) => {
        const rr = (Math.max(0, Math.min(p.max, v ?? 0)) / (p.max || 1)) * r;
        return [cx + rr * Math.sin(ang(j)), cy - rr * Math.cos(ang(j))];
    };
    const ft = tickFormatter(p.format, p.ticks);
    const onMove = (e) => {
        const { x, y } = localPoint(e);
        let a = Math.atan2(x - cx, cy - y);
        if (a < 0)
            a += Math.PI * 2;
        setActive(Math.round(a / ((Math.PI * 2) / n)) % n);
    };
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Radar chart. Use arrow keys to read each axis.", ...keyProps, children: [_jsxs("g", { className: "clui-axis", "aria-hidden": true, children: [p.ticks.filter((t) => t > 0).map((t, k, all) => (_jsxs("g", { children: [_jsx("polygon", { points: axes.map((_, j) => pt(j, t).join(",")).join(" "), style: { fill: "none", stroke: "var(--clui-grid)" } }), k < all.length - 1 && (_jsx("text", { x: cx + 4, y: cy - (t / p.max) * r, dy: "-0.2em", className: "clui-tick", children: ft(t) }))] }, t))), axes.map((a, j) => {
                                const [x, y] = pt(j, p.max);
                                const s = Math.sin(ang(j));
                                return (_jsxs("g", { children: [_jsx("line", { x1: cx, y1: cy, x2: x, y2: y, style: { stroke: "var(--clui-grid)" } }), _jsx("text", { x: cx + (r + 10) * s, y: cy - (r + 10) * Math.cos(ang(j)), dy: "0.32em", textAnchor: Math.abs(s) < 0.2 ? "middle" : s > 0 ? "start" : "end", className: "clui-tick", style: { fill: active === j ? "var(--clui-ink)" : undefined, fontWeight: active === j ? 600 : undefined }, children: truncate(a, 90, 11) })] }, j));
                            })] }), p.shown.map((s, i) => {
                        if (p.hidden.has(s.key))
                            return null;
                        const dim = p.focus !== null && p.focus !== s.key;
                        const pts = axes.map((_, j) => pt(j, p.values[i][j]));
                        return (_jsxs("g", { className: `clui-mark${dim ? " clui-dim" : ""}`, children: [_jsx("polygon", { points: pts.map((q) => q.join(",")).join(" "), style: { fill: tokens.series(i), fillOpacity: 0.12, stroke: tokens.series(i) }, strokeWidth: 2, strokeLinejoin: "round" }), pts.map(([x, y], j) => (_jsx("circle", { cx: x, cy: y, r: active === j ? 4.5 : 3, style: p.values[i][j] === null ? { fill: "var(--clui-surface)", stroke: tokens.series(i) } : { fill: tokens.series(i), stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }, j)))] }, s.key));
                    }), _jsx("rect", { x: 0, y: 0, width: width, height: height, fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && (_jsx(ChartTooltip, { row: p.data[active], x: pt(active, p.max)[0], y: pt(active, p.max)[1], width: width, height: height, data: {
                    title: axes[active],
                    rows: p.shown.filter((s) => !p.hidden.has(s.key)).map((s) => {
                        const i = p.shown.indexOf(s);
                        return { label: s.label ?? s.key, value: formatValue(p.values[i][active], p.format, { context: "tooltip" }), color: tokens.series(i), shape: "line" };
                    }),
                } }))] }));
}
