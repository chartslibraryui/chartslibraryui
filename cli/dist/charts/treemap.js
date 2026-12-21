"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare, formatValue, labelFormatter } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { useDrilldown } from "./core/drilldown.js";
import { roundedRect } from "./core/path.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function squarify(values, box) {
    const out = new Array(values.length);
    const order = values.map((v, i) => ({ v, i })).filter((d) => d.v > 0).sort((a, b) => b.v - a.v);
    const total = order.reduce((a, d) => a + d.v, 0);
    if (!total)
        return values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
    const scale = (box.w * box.h) / total;
    let rect = { ...box };
    let row = [];
    const worst = (sum, max, min, side) => Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
    let rowArea = 0;
    const layoutRow = (r) => {
        const s = r.reduce((a, d) => a + d.v * scale, 0);
        if (rect.w >= rect.h) {
            const w = s / rect.h;
            let y = rect.y;
            for (const d of r) {
                const h = (d.v * scale) / w;
                out[d.i] = { x: rect.x, y, w, h };
                y += h;
            }
            rect = { x: rect.x + w, y: rect.y, w: rect.w - w, h: rect.h };
        }
        else {
            const h = s / rect.w;
            let x = rect.x;
            for (const d of r) {
                const w = (d.v * scale) / h;
                out[d.i] = { x, y: rect.y, w, h };
                x += w;
            }
            rect = { x: rect.x, y: rect.y + h, w: rect.w, h: rect.h - h };
        }
    };
    for (const d of order) {
        const side = Math.min(rect.w, rect.h);
        const area = d.v * scale;
        const largest = row.length ? row[0].v * scale : area;
        if (!row.length || worst(rowArea + area, largest, area, side) <= worst(rowArea, largest, row[row.length - 1].v * scale, side)) {
            row.push(d);
            rowArea += area;
        }
        else {
            layoutRow(row);
            row = [d];
            rowArea = area;
        }
    }
    if (row.length)
        layoutRow(row);
    values.forEach((_v, i) => {
        if (!out[i])
            out[i] = { x: box.x, y: box.y, w: 0, h: 0 };
    });
    return out;
}
export function Treemap({ data: rootRows, drilldown, label, value, group, format: formatIn, height = 320, ...frame }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const drill = useDrilldown(rootRows, drilldown, L.all);
    const data = drilldown ? drill.data : rootRows;
    const { nodes, issues, groups, total } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { nodes: [], issues: [{ level: "error", message: "No data to display." }], groups: [], total: 0 };
        const nodes = [];
        const bad = [];
        let skipped = 0;
        for (const row of data) {
            const r = readNum(row?.[value]);
            const name = String(row?.[label] ?? "");
            if (r.state === "invalid" || (r.value !== null && r.value < 0))
                bad.push(name);
            else if (r.value === null || r.value === 0)
                skipped++;
            else
                nodes.push({ row, name, value: r.value, group: group ? String(row?.[group] ?? "Ungrouped") : undefined });
        }
        if (bad.length)
            issues.push({ level: "error", message: `Treemap sizes must be positive numbers. Check: ${bad.slice(0, 3).join(", ")}.` });
        if (skipped)
            issues.push({ level: "note", ...localizedIssue(`${plural(skipped, "item")} with zero or no value ${agree(skipped, "are")} not drawn.`, `Éléments ignorés faute de valeur ou de valeur positive : ${skipped}.`, `Elemente ohne Wert oder mit Wert null wurden ausgelassen. Anzahl: ${skipped}.`) });
        if (!bad.length && !nodes.length)
            issues.push({ level: "error", message: "Nothing to draw: every value is zero or missing." });
        const groups = group ? [...new Set(nodes.map((n) => n.group))] : [];
        if (groups.length > 8)
            issues.push({ level: "warning", ...localizedIssue(`${groups.length} groups exceed the 8-colour palette; extra groups are grey.`, `La palette de huit couleurs ne suffit pas pour ${groups.length} groupes. Les autres sont gris.`, `Die Palette mit acht Farben reicht für ${groups.length} Gruppen nicht aus. Weitere Gruppen sind grau.`) });
        return { nodes, issues, groups, total: nodes.reduce((a, n) => a + n.value, 0) };
    }, [data, label, value, group]);
    const rootGroups = drill.depth && group
        ? [...new Set(rootRows.filter((row) => (readNum(row?.[value]).value ?? 0) > 0).map((row) => String(row?.[group] ?? "Ungrouped")))]
        : groups;
    const groupOrder = groups.every((g) => rootGroups.includes(g)) ? rootGroups : groups;
    const groupColor = (g) => g === undefined ? tokens.series(0) : tokens.series(groupOrder.indexOf(g));
    const groupInk = (g) => g === undefined ? tokens.seriesInk(0) : tokens.seriesInk(groupOrder.indexOf(g));
    const legend = groups.map((g) => ({ key: g, label: g, color: groupColor(g) }));
    const table = {
        columns: [
            ...(group ? [{ key: "group", label: group }] : []),
            { key: "name", label },
            { key: "value", label: value, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "share", label: L.share, align: "right", format: (v) => formatShare(v, 1, locale) },
        ],
        rows: nodes.map((n) => ({ group: n.group, name: n.name, value: n.value, share: n.value / (total || 1) })),
    };
    if (group)
        table.columns = [table.columns[1], table.columns[0], ...table.columns.slice(2)];
    const top = [...nodes].sort((a, b) => b.value - a.value).slice(0, 3);
    const summary = `Treemap of ${nodes.length} items totalling ${formatValue(total, format)}. Largest: ${top
        .map((n) => `${n.name} ${formatShare(n.value / (total || 1), 0, locale)}`)
        .join(", ")}.`;
    const branches = drilldown ? nodes.map((node) => drill.resolve(node.row, node.name)) : undefined;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, legend: legend, crumbs: drill.crumbs, drillBack: drill.depth ? drill.back : undefined, onSelect: branches ? (e) => {
            frame.onSelect?.(e);
            const branch = branches[e.index];
            if (branch)
                drill.open(branch);
        } : frame.onSelect, children: ({ width }) => _jsx(TreemapPlot, { width: width, height: height, nodes: nodes, groups: groups, total: total, format: format, groupColor: groupColor, groupInk: groupInk, grouped: !!group, canSelect: branches ? (i) => !!branches[i] : undefined, back: drill.depth ? drill.back : undefined }) }));
}
function TreemapPlot({ width, height, nodes, groups, total, format, groupColor, groupInk, grouped, canSelect, back, }) {
    const locale = useLocale(format);
    const L = useWords();
    const { active, setActive, selectIndex, keyProps } = useActiveIndex(nodes.length, {
        pointKeys: canSelect ? nodes.map((node) => node.row) : undefined,
        describe: (i) => ({ label: nodes[i].name, row: nodes[i].row }),
        canSelect,
        onEscape: back,
    });
    const GAP = 2;
    const fmtLabel = labelFormatter(format, nodes.map((n) => n.value));
    const rects = new Array(nodes.length);
    if (grouped) {
        const gTotals = groups.map((g) => nodes.filter((n) => n.group === g).reduce((a, n) => a + n.value, 0));
        const gRects = squarify(gTotals, { x: 0, y: 0, w: width, h: height });
        groups.forEach((g, gi) => {
            const idx = nodes.map((n, i) => (n.group === g ? i : -1)).filter((i) => i >= 0);
            const box = gRects[gi];
            const inner = squarify(idx.map((i) => nodes[i].value), { x: box.x + GAP, y: box.y + GAP, w: Math.max(0, box.w - GAP * 2), h: Math.max(0, box.h - GAP * 2) });
            idx.forEach((i, k) => (rects[i] = inner[k]));
        });
    }
    else {
        squarify(nodes.map((n) => n.value), { x: 0, y: 0, w: width, h: height }).forEach((r, i) => (rects[i] = r));
    }
    return (_jsxs(_Fragment, { children: [_jsx("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Treemap. Use arrow keys to read items.", ...keyProps, onClick: canSelect ? undefined : keyProps.onClick, "data-selectable": canSelect ? undefined : keyProps["data-selectable"], children: nodes.map((n, i) => {
                    const r = rects[i];
                    if (!r || r.w <= GAP || r.h <= GAP)
                        return null;
                    const x = r.x + GAP / 2;
                    const y = r.y + GAP / 2;
                    const w = r.w - GAP;
                    const h = r.h - GAP;
                    const fill = groupColor(n.group);
                    const showName = w > 46 && h > 22;
                    const showValue = w > 46 && h > 38;
                    const valueText = fmtLabel(n.value);
                    return (_jsxs("g", { "data-clui-drillable": canSelect?.(i) ? "" : undefined, onClick: canSelect?.(i) ? () => { selectIndex(i); setActive(null); } : undefined, onPointerEnter: () => setActive(i), onPointerLeave: () => setActive(null), children: [_jsx("path", { d: roundedRect(x, y, w, h, 3), style: { fill }, className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}` }), showName && (_jsx("text", { x: x + 7, y: y + 15, style: { fill: groupInk(n.group), fontSize: 11.5, fontWeight: 600 }, "aria-hidden": true, children: truncate(n.name, w - 12, 11.5) })), showValue && textWidth(valueText, 11) < w - 12 && (_jsx("text", { x: x + 7, y: y + 30, style: { fill: groupInk(n.group), fontSize: 11 }, "aria-hidden": true, children: valueText }))] }, i));
                }) }), active !== null && rects[active] && (_jsx(ChartTooltip, { row: nodes[active].row, x: rects[active].x + rects[active].w / 2, y: rects[active].y + rects[active].h / 2, width: width, height: height, data: {
                    title: nodes[active].name,
                    rows: [
                        ...(nodes[active].group ? [{ label: "Group", value: nodes[active].group }] : []),
                        { label: L.value, value: formatValue(nodes[active].value, format, { context: "tooltip" }) },
                        { label: "Share of total", value: formatShare(nodes[active].value / (total || 1), 1, locale) },
                    ],
                } }))] }));
}
