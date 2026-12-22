"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT, XGrid } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue, labelFormatter, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { bandScale, linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function LollipopChart({ data, label, value, format: formatIn, sort = "desc", highlight, reference, labels, showValues: legacyShowValues, height: hProp, ...frame }) {
    const showValues = labels ?? legacyShowValues ?? true;
    const format = useFormat(formatIn);
    const { items, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { items: [], issues: [{ level: "error", message: "No data to display." }] };
        let items = [];
        let skipped = 0;
        for (const r of data) {
            const n = readNum(r?.[value]);
            if (n.state === "invalid")
                issues.push({ level: "error", message: `"${r?.[label]}" has a non-numeric value.` });
            else if (n.value === null)
                skipped++;
            else
                items.push({ row: r, name: String(r?.[label] ?? ""), value: n.value });
        }
        if (skipped)
            issues.push({ level: "note", ...localizedIssue(`${plural(skipped, "item")} without a value ${agree(skipped, "are")} not drawn.`, `Éléments ignorés faute de valeur : ${skipped}.`, `Elemente ohne Wert wurden ausgelassen. Anzahl: ${skipped}.`) });
        if (sort !== "none")
            items = [...items].sort((a, b) => (sort === "desc" ? b.value - a.value : a.value - b.value));
        return { items, issues };
    }, [data, label, value, sort]);
    const hl = highlight ? new Set(Array.isArray(highlight) ? highlight : [highlight]) : null;
    const height = hProp ?? Math.max(120, items.length * 30 + 30);
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = { columns: [{ key: "name", label }, { key: "value", label: value, align: "right", format: f }], rows: items };
    const summary = `Lollipop chart of ${items.length} items. ${items.map((i) => `${i.name} ${formatValue(i.value, format)}`).join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(Inner, { width, height, items, format, hl, reference, showValues }) }));
}
function Inner(p) {
    const L = useWords();
    const { width, height, items } = p;
    const { active, setActive, keyProps } = useActiveIndex(items.length, { describe: (i) => ({ label: String(items[i].name), row: items[i].row }) });
    const labelW = Math.min(Math.max(...items.map((i) => textWidth(i.name, AXIS_FONT)), 20) + 18, width * 0.32);
    const lf = labelFormatter(p.format, items.map((i) => i.value));
    const valueW = p.showValues ? Math.max(...items.map((i) => textWidth(lf(i.value), AXIS_FONT)), 0) + 10 : 8;
    const top = 4;
    const bottom = height - 22;
    const values = items.map((i) => i.value).concat(p.reference ? [p.reference.value] : []);
    const { domain, ticks } = valueDomain(values, { includeZero: true, ticks: Math.max(3, Math.floor((width - labelW - valueW) / 90)) });
    const ft = tickFormatter(p.format, ticks);
    const sx = linearScale(domain, [labelW, width - valueW]);
    const band = bandScale(items.length, [top, bottom], { paddingInner: 0, paddingOuter: 0 });
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y + top));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Lollipop chart. Use arrow keys to read items.", ...keyProps, children: [_jsx(XGrid, { ticks: ticks, x: sx, y0: top, y1: bottom, format: ft, labelY: bottom + 16 }), p.reference && (_jsxs("g", { "aria-hidden": true, children: [_jsx("line", { x1: sx(p.reference.value), x2: sx(p.reference.value), y1: top, y2: bottom, style: { stroke: "var(--clui-ink-2)" }, strokeDasharray: "3 3" }), _jsx("text", { x: sx(p.reference.value) + 4, y: top + 9, className: "clui-label", style: { fill: "var(--clui-ink-2)" }, children: p.reference.label })] })), items.map((it, i) => {
                        const cy = band(i) + band.bandwidth / 2;
                        const on = !p.hl || p.hl.has(it.name);
                        const fill = on ? tokens.series(0) : tokens.context;
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsx("text", { x: labelW - 10, y: cy, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(it.name, labelW - 10, AXIS_FONT) }), _jsx("line", { x1: sx(0), x2: sx(it.value), y1: cy, y2: cy, style: { stroke: fill }, strokeWidth: 2 }), _jsx("circle", { cx: sx(it.value), cy: cy, r: 5, style: { fill, stroke: "var(--clui-surface)" }, strokeWidth: 2 }), p.showValues && (_jsx("text", { x: sx(it.value) + (it.value < 0 ? -9 : 9), y: cy, dy: "0.32em", textAnchor: it.value < 0 ? "end" : "start", className: "clui-label", children: lf(it.value) }))] }, i));
                    }), _jsx("rect", { x: 0, y: top, width: width, height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && items[active] && (_jsx(ChartTooltip, { row: items[active].row, x: sx(items[active].value), y: band(active) + band.bandwidth / 2, width: width, height: height, data: {
                    title: items[active].name,
                    rows: [
                        { label: L.value, value: formatValue(items[active].value, p.format, { context: "tooltip" }), color: tokens.series(0), shape: "dot", strong: true },
                        { label: L.rank, value: `${active + 1} ${L.of} ${items.length}` },
                    ],
                } }))] }));
}
