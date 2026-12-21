"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT } from "./core/axis.js";
import { color as tokens, toneOf, toneText } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { barPath } from "./core/path.js";
import { bandScale, linearScale } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function TargetBarChart({ data, x, actual, target, format: formatIn, favorable = "up", actualLabel: actualLabelProp, targetLabel: targetLabelProp, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const actualLabel = actualLabelProp ?? L.actual;
    const targetLabel = targetLabelProp ?? L.target;
    const { rows, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { rows: [], issues: [{ level: "error", message: "No data to display." }] };
        const rows = data.map((r) => {
            const a = readNum(r?.[actual]);
            const t = readNum(r?.[target]);
            if (a.state === "invalid" || t.state === "invalid")
                issues.push({ level: "error", message: `"${r?.[x]}" has a non-numeric value.` });
            return { row: r, name: String(r?.[x] ?? ""), a: a.value, t: t.value };
        });
        if (rows.some((r) => (r.a ?? 0) < 0 || (r.t ?? 0) < 0))
            issues.push({ level: "error", message: "Target charts need values of zero or more. For signed variance use a diverging bar chart." });
        const noTarget = rows.filter((r) => r.t === null).length;
        if (noTarget)
            issues.push({ level: "note", ...localizedIssue(`${plural(noTarget, "item")} ${agree(noTarget, "have")} no target; attainment is not shown for them.`, `Éléments sans objectif : ${noTarget}. Leur taux d’atteinte n’est pas affiché.`, `Elemente ohne Ziel: ${noTarget}. Ihre Zielerreichung wird nicht angezeigt.`) });
        return { rows, issues };
    }, [data, x, actual, target]);
    const height = hProp ?? Math.max(120, rows.length * 44 + 10);
    const legend = [
        { key: "a", label: actualLabel, color: tokens.series(0) },
        { key: "t", label: targetLabel, color: "var(--clui-ink)", shape: "line" },
    ];
    const att = (r) => (r.a !== null && r.t ? r.a / r.t : null);
    const table = {
        columns: [
            { key: "name", label: x },
            { key: "a", label: actualLabel, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "t", label: targetLabel, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "p", label: "Attainment", align: "right", format: (v) => formatValue(v, { kind: "percent", decimals: 0, locale }) },
        ],
        rows: rows.map((r) => ({ ...r, p: att(r) })),
    };
    const summary = `${rows.length} items against target. ${rows
        .map((r) => `${r.name} ${formatValue(att(r), { kind: "percent", decimals: 0, locale })} of target`)
        .join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, legend: legend, children: ({ width }) => _jsx(TargetInner, { width, height, rows, format, favorable, actualLabel, targetLabel, att }) }));
}
function TargetInner(p) {
    const locale = useLocale(p.format);
    const { width, height, rows } = p;
    const { active, setActive, keyProps } = useActiveIndex(rows.length, { describe: (i) => ({ label: String(rows[i].name), row: rows[i].row }) });
    const labelW = Math.min(Math.max(...rows.map((r) => textWidth(r.name, AXIS_FONT)), 20) + 14, width * 0.34);
    const right = width - 120;
    const max = Math.max(1e-9, ...rows.flatMap((r) => [r.a ?? 0, r.t ?? 0])) * 1.04;
    const sx = linearScale([0, max], [labelW, right]);
    const band = bandScale(rows.length, [0, height], { paddingInner: 0.42, paddingOuter: 0.2 });
    const barH = Math.min(18, band.bandwidth);
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Progress to target. Use arrow keys to read items.", ...keyProps, children: [rows.map((r, i) => {
                        const cy = band(i) + band.bandwidth / 2;
                        const y0 = cy - barH / 2;
                        const a = p.att(r);
                        const tone = a === null ? "neutral" : toneOf(a >= 0.9995 ? 1 : -1, p.favorable === "down" ? "down" : "up");
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsx("text", { x: labelW - 10, y: cy, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(r.name, labelW - 14, AXIS_FONT) }), _jsx("rect", { x: labelW, y: y0, width: Math.max(0, right - labelW), height: barH, rx: 3, style: { fill: "var(--clui-grid)" } }), r.a !== null && r.a > 0 && _jsx("path", { d: barPath(labelW, y0, sx(r.a) - labelW, barH, 3, "right"), style: { fill: tokens.series(0) } }), r.t !== null && _jsx("line", { x1: sx(r.t), x2: sx(r.t), y1: y0 - 5, y2: y0 + barH + 5, style: { stroke: "var(--clui-ink)" }, strokeWidth: 2.5 }), _jsx("text", { x: right + 12, y: cy - 6, dy: "0.32em", className: "clui-label", children: formatValue(r.a, p.format) }), a !== null && (_jsxs("text", { x: right + 12, y: cy + 8, dy: "0.32em", className: "clui-annot", style: { fill: toneText(tone) }, children: [formatValue(a, { kind: "percent", decimals: 0, locale }), " of ", formatValue(r.t, p.format)] }))] }, i));
                    }), _jsx("rect", { x: 0, y: 0, width: width, height: height, fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && rows[active] && (_jsx(ChartTooltip, { row: rows[active].row, x: sx(rows[active].a ?? 0), y: band(active) + band.bandwidth / 2, width: width, height: height, data: {
                    title: rows[active].name,
                    rows: [
                        { label: p.actualLabel, value: formatValue(rows[active].a, p.format, { context: "tooltip" }), color: tokens.series(0) },
                        { label: p.targetLabel, value: formatValue(rows[active].t, p.format, { context: "tooltip" }), color: "var(--clui-ink)", shape: "line" },
                        { label: "Attainment", value: formatValue(p.att(rows[active]), { kind: "percent", decimals: 1, locale }), strong: true },
                    ],
                } }))] }));
}
