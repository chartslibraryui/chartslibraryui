"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT, placeEndLabels } from "./core/axis.js";
import { color as tokens, toneOf, toneColor } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatDelta, formatValue } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function SlopeChart({ data, label, from, to, fromLabel = from, toLabel = to, format: formatIn, highlight, favorable = "up", zero = false, height = 320, ...frame }) {
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const { items, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { items: [], issues: [{ level: "error", message: "No data to display." }] };
        const items = [];
        let incomplete = 0;
        for (const row of data) {
            const a = readNum(row?.[from]);
            const b = readNum(row?.[to]);
            if (a.state === "invalid" || b.state === "invalid")
                issues.push({ level: "error", message: `"${row?.[label]}" has a non-numeric value.` });
            else if (a.value === null || b.value === null)
                incomplete++;
            else
                items.push({ row, name: String(row?.[label] ?? ""), a: a.value, b: b.value });
        }
        if (incomplete)
            issues.push({ level: items.length ? "note" : "error", message: items.length ? `${plural(incomplete, "item")} missing a start or end value ${agree(incomplete, "are")} not drawn.` : "Every item is missing a start or end value, so there is nothing to draw." });
        if (items.length > 12)
            issues.push({ level: "warning", ...localizedIssue(`${items.length} items make a slope chart hard to read. Consider a dot plot.`, `Avec ${items.length} éléments, le graphique est difficile à lire. Envisagez un diagramme à points.`, `Mit ${items.length} Elementen ist das Diagramm schwer lesbar. Verwenden Sie bei Bedarf ein Punktdiagramm.`) });
        return { items, issues };
    }, [data, label, from, to]);
    const table = {
        columns: [
            { key: "name", label },
            { key: "a", label: fromLabel, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "b", label: toLabel, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "d", label: L.change, align: "right", format: (v) => formatDelta(v, format, "table") },
        ],
        rows: items.map((d) => ({ name: d.name, a: d.a, b: d.b, d: d.b - d.a })),
    };
    const summary = `Slope chart of ${items.length} items from ${fromLabel} to ${toLabel}. ${items
        .slice(0, 6)
        .map((d) => `${d.name}: ${formatValue(d.a, format)} to ${formatValue(d.b, format)}`)
        .join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(SlopeInner, { width, height, items, format, highlight, favorable, zero, fromLabel, toLabel }) }));
}
function SlopeInner(p) {
    const L = useWords();
    const { width, height, items } = p;
    const { active, setActive, keyProps } = useActiveIndex(items.length, { describe: (i) => ({ label: String(items[i].name), row: items[i].row }) });
    const top = 28;
    const bottom = height - 10;
    const { domain } = valueDomain(items.flatMap((d) => [d.a, d.b]), { includeZero: p.zero, ticks: 4 });
    const sy = linearScale(domain, [bottom, top]);
    const labelText = (d, v) => `${formatValue(v, p.format)}  ${d.name}`;
    const maxLabel = Math.min(width * 0.32, Math.max(...items.map((d) => textWidth(labelText(d, Math.max(d.a, d.b)), AXIS_FONT))) + 8);
    const x0 = maxLabel + 8;
    const x1 = width - maxLabel - 8;
    const hl = p.highlight ? new Set(p.highlight) : null;
    const colorOf = (d) => hl ? (hl.has(d.name) ? tokens.series(0) : tokens.context) : toneColor(toneOf(d.b - d.a, p.favorable));
    const leftYs = placeEndLabels(items.map((d) => sy(d.a)), 13, top, bottom, 60);
    const rightYs = placeEndLabels(items.map((d) => sy(d.b)), 13, top, bottom, 60);
    const showLabel = (d) => !hl || hl.has(d.name) || (leftYs !== null && rightYs !== null);
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Slope chart. Use arrow keys to read items.", ...keyProps, children: [_jsx("line", { x1: x0, x2: x0, y1: top - 6, y2: bottom, style: { stroke: "var(--clui-axis)" } }), _jsx("line", { x1: x1, x2: x1, y1: top - 6, y2: bottom, style: { stroke: "var(--clui-axis)" } }), _jsx("text", { x: x0, y: 12, textAnchor: "middle", className: "clui-label-strong", children: p.fromLabel }), _jsx("text", { x: x1, y: 12, textAnchor: "middle", className: "clui-label-strong", children: p.toLabel }), items.map((d, i) => {
                        const c = colorOf(d);
                        const dim = active !== null && active !== i;
                        const ly = leftYs?.[i] ?? sy(d.a);
                        const ry = rightYs?.[i] ?? sy(d.b);
                        return (_jsxs("g", { className: `clui-mark${dim ? " clui-dim" : ""}`, onPointerEnter: () => setActive(i), onPointerLeave: () => setActive(null), children: [_jsx("line", { x1: x0, x2: x1, y1: sy(d.a), y2: sy(d.b), style: { stroke: c }, strokeWidth: hl && !hl.has(d.name) ? 1.5 : 2, strokeLinecap: "round" }), _jsx("circle", { cx: x0, cy: sy(d.a), r: 4, style: { fill: c, stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }), _jsx("circle", { cx: x1, cy: sy(d.b), r: 4, style: { fill: c, stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }), showLabel(d) && (_jsxs(_Fragment, { children: [_jsx("text", { x: x0 - 10, y: ly, dy: "0.32em", textAnchor: "end", className: "clui-label", children: truncate(labelText(d, d.a), maxLabel, AXIS_FONT) }), _jsx("text", { x: x1 + 10, y: ry, dy: "0.32em", className: "clui-label", children: truncate(`${formatValue(d.b, p.format)}  ${d.name}`, maxLabel, AXIS_FONT) })] })), _jsx("line", { x1: x0, x2: x1, y1: sy(d.a), y2: sy(d.b), stroke: "transparent", strokeWidth: 14 })] }, d.name + i));
                    })] }), active !== null && items[active] && (_jsx(ChartTooltip, { row: items[active].row, x: (x0 + x1) / 2, y: (sy(items[active].a) + sy(items[active].b)) / 2, width: width, height: height, data: {
                    title: items[active].name,
                    rows: [
                        { label: p.fromLabel, value: formatValue(items[active].a, p.format, { context: "tooltip" }) },
                        { label: p.toLabel, value: formatValue(items[active].b, p.format, { context: "tooltip" }) },
                        { label: L.change, value: formatDelta(items[active].b - items[active].a, p.format, "tooltip"), strong: true },
                    ],
                } }))] }));
}
