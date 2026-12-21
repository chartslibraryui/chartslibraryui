"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT, XGrid } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, quantile, readNum } from "./core/data.js";
import { formatValue, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { bandScale, linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function boxStats(name, values, whisker = 1.5) {
    const s = [...values].sort((a, b) => a - b);
    const q1 = quantile(s, 0.25);
    const med = quantile(s, 0.5);
    const q3 = quantile(s, 0.75);
    const iqr = q3 - q1;
    const loF = q1 - whisker * iqr;
    const hiF = q3 + whisker * iqr;
    const inside = s.filter((v) => v >= loF && v <= hiF);
    return { name, n: s.length, q1, med, q3, lo: inside[0] ?? q1, hi: inside[inside.length - 1] ?? q3, outliers: s.filter((v) => v < loF || v > hiF), values: s };
}
export function BoxPlot({ data, group, value, format: formatIn, whisker = 1.5, points = false, zero = false, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const { stats, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { stats: [], issues: [{ level: "error", message: "No data to display." }] };
        const map = new Map();
        let invalid = 0;
        let missing = 0;
        for (const r of data) {
            const n = readNum(r?.[value]);
            if (n.state === "invalid")
                invalid++;
            else if (n.value === null)
                missing++;
            else {
                const g = String(r?.[group] ?? "");
                if (!map.has(g))
                    map.set(g, []);
                map.get(g).push(n.value);
            }
        }
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "value")} ${agree(invalid, "are")} not numbers.` });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} ${agree(missing, "are")} not counted.`, `Valeurs manquantes exclues : ${missing}.`, `Fehlende Werte ausgeschlossen: ${missing}.`) });
        const stats = [...map.entries()].map(([g, v]) => boxStats(g, v, whisker));
        const small = stats.filter((s) => s.n < 5);
        if (small.length)
            issues.push({ level: "warning", ...localizedIssue(`${small.map((s) => s.name).join(", ")} ha${small.length === 1 ? "s" : "ve"} fewer than 5 values; show the points instead of a box.`, `Moins de cinq valeurs pour ${small.map((s) => s.name).join(", ")}. Les points remplacent la boîte.`, `Weniger als fünf Werte für ${small.map((s) => s.name).join(", ")}. Statt einer Box erscheinen die Punkte.`) });
        return { stats, issues };
    }, [data, group, value, whisker]);
    const height = hProp ?? Math.max(140, stats.length * 52 + 30);
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = {
        columns: [
            { key: "name", label: group },
            { key: "n", label: "n", align: "right" },
            { key: "lo", label: "Lower whisker", align: "right", format: f },
            { key: "q1", label: "Q1", align: "right", format: f },
            { key: "med", label: L.median, align: "right", format: f },
            { key: "q3", label: "Q3", align: "right", format: f },
            { key: "hi", label: "Upper whisker", align: "right", format: f },
            { key: "o", label: "Outliers", align: "right" },
        ],
        rows: stats.map((s) => ({ ...s, o: s.outliers.length })),
    };
    const summary = `Box plot of ${stats.length} groups. ${stats.map((s) => `${s.name}: median ${formatValue(s.med, format)}, middle half ${formatValue(s.q1, format)} to ${formatValue(s.q3, format)}, n = ${s.n}`).join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(BoxInner, { width, height, stats, format, points, zero }) }));
}
function BoxInner({ width, height, stats, format, points, zero }) {
    const L = useWords();
    const { active, setActive, keyProps } = useActiveIndex(stats.length, { describe: (i) => ({ label: String(stats[i].name) }) });
    const labelW = Math.min(Math.max(...stats.map((s) => textWidth(`${s.name}`, AXIS_FONT)), 30) + 14, width * 0.3);
    const left = labelW;
    const right = width - 14;
    const top = 6;
    const bottom = height - 22;
    const { domain, ticks } = valueDomain(stats.flatMap((s) => [s.values[0], s.values[s.values.length - 1]]), { includeZero: zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
    const ft = tickFormatter(format, ticks);
    const sx = linearScale(domain, [left, right]);
    const band = bandScale(stats.length, [top, bottom], { paddingInner: 0.4, paddingOuter: 0.15 });
    const bh = Math.min(22, band.bandwidth);
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y + top));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Box plot. Use arrow keys to read groups.", ...keyProps, children: [_jsx(XGrid, { ticks: ticks, x: sx, y0: top, y1: bottom, format: ft, labelY: bottom + 16 }), stats.map((s, i) => {
                        const cy = band(i) + band.bandwidth / 2;
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsx("text", { x: labelW - 10, y: cy - 5, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(s.name, labelW - 14, AXIS_FONT) }), _jsxs("text", { x: labelW - 10, y: cy + 9, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fontSize: 10 }, children: ["n = ", s.n] }), points && s.values.map((v, k) => _jsx("circle", { cx: sx(v), cy: cy + ((((k * 2654435761) >>> 0) % 100) / 100 - 0.5) * bh * 1.4, r: 2, style: { fill: tokens.series(0), opacity: 0.25 } }, k)), _jsx("line", { x1: sx(s.lo), x2: sx(s.q1), y1: cy, y2: cy, style: { stroke: "var(--clui-ink-2)" }, strokeWidth: 1.5 }), _jsx("line", { x1: sx(s.q3), x2: sx(s.hi), y1: cy, y2: cy, style: { stroke: "var(--clui-ink-2)" }, strokeWidth: 1.5 }), _jsx("line", { x1: sx(s.lo), x2: sx(s.lo), y1: cy - bh / 4, y2: cy + bh / 4, style: { stroke: "var(--clui-ink-2)" }, strokeWidth: 1.5 }), _jsx("line", { x1: sx(s.hi), x2: sx(s.hi), y1: cy - bh / 4, y2: cy + bh / 4, style: { stroke: "var(--clui-ink-2)" }, strokeWidth: 1.5 }), _jsx("rect", { x: sx(s.q1), y: cy - bh / 2, width: Math.max(1, sx(s.q3) - sx(s.q1)), height: bh, rx: 3, style: { fill: tokens.series(0), fillOpacity: 0.22, stroke: tokens.series(0) }, strokeWidth: 1.5 }), _jsx("line", { x1: sx(s.med), x2: sx(s.med), y1: cy - bh / 2, y2: cy + bh / 2, style: { stroke: "var(--clui-ink)" }, strokeWidth: 2.5 }), s.outliers.map((o, k) => (_jsx("circle", { cx: sx(o), cy: cy, r: 3, style: { fill: "var(--clui-surface)", stroke: "var(--clui-ink-2)" }, strokeWidth: 1.5 }, k)))] }, s.name));
                    }), _jsx("rect", { x: 0, y: top, width: width, height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && stats[active] && (_jsx(ChartTooltip, { x: sx(stats[active].q3), y: band(active) + band.bandwidth / 2, width: width, height: height, data: {
                    title: `${stats[active].name} (n = ${stats[active].n})`,
                    rows: [
                        { label: "Upper whisker", value: formatValue(stats[active].hi, format, { context: "tooltip" }) },
                        { label: "Q3", value: formatValue(stats[active].q3, format, { context: "tooltip" }) },
                        { label: L.median, value: formatValue(stats[active].med, format, { context: "tooltip" }), strong: true },
                        { label: "Q1", value: formatValue(stats[active].q1, format, { context: "tooltip" }) },
                        { label: "Lower whisker", value: formatValue(stats[active].lo, format, { context: "tooltip" }) },
                        { label: "Outliers", value: String(stats[active].outliers.length) },
                    ],
                } }))] }));
}
