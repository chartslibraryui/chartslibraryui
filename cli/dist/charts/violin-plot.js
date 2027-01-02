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
const SAMPLES = 64;
const MIN_FOR_SHAPE = 8;
function density(sorted) {
    const n = sorted.length;
    const lo = sorted[0];
    const hi = sorted[n - 1];
    if (hi <= lo)
        return [];
    const mean = sorted.reduce((a, b) => a + b, 0) / n;
    const sd = Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1));
    const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
    const spread = Math.min(sd || Infinity, iqr / 1.34 || Infinity);
    const h = 0.9 * (Number.isFinite(spread) && spread > 0 ? spread : (hi - lo) / 4) * n ** -0.2;
    const out = [];
    let peak = 0;
    for (let k = 0; k <= SAMPLES; k++) {
        const x = lo + ((hi - lo) * k) / SAMPLES;
        let d = 0;
        for (const v of sorted)
            d += Math.exp(-0.5 * ((x - v) / h) ** 2);
        out.push([x, d]);
        if (d > peak)
            peak = d;
    }
    return peak > 0 ? out.map(([x, d]) => [x, d / peak]) : [];
}
export function ViolinPlot({ data, group, value, format: formatIn, box = true, points = false, zero = false, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const L = useWords(frame.words);
    const { groups, issues } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { groups: [], issues: [{ level: "error", message: "No data to display." }] };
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
        const groups = [...map.entries()].map(([name, vals]) => {
            const s = [...vals].sort((a, b) => a - b);
            return {
                name,
                n: s.length,
                min: s[0],
                q1: quantile(s, 0.25),
                med: quantile(s, 0.5),
                q3: quantile(s, 0.75),
                max: s[s.length - 1],
                values: s,
                curve: s.length >= MIN_FOR_SHAPE ? density(s) : [],
            };
        });
        const small = groups.filter((g) => g.n < MIN_FOR_SHAPE);
        if (small.length)
            issues.push({
                level: "note",
                ...localizedIssue(`${small.map((g) => g.name).join(", ")} ha${small.length === 1 ? "s" : "ve"} fewer than ${MIN_FOR_SHAPE} values, so ${small.length === 1 ? "it is" : "they are"} drawn as points, not a shape.`, `Moins de ${MIN_FOR_SHAPE} valeurs pour ${small.map((g) => g.name).join(", ")}. Les points remplacent la forme.`, `Weniger als ${MIN_FOR_SHAPE} Werte für ${small.map((g) => g.name).join(", ")}. Statt einer Form erscheinen Punkte.`),
            });
        const same = groups.filter((g) => g.n >= MIN_FOR_SHAPE && g.min === g.max);
        if (same.length)
            issues.push({ level: "note", ...localizedIssue(`Every value is the same in ${same.map((g) => g.name).join(", ")}, so there is no shape to draw.`, `Toutes les valeurs sont identiques dans ${same.map((g) => g.name).join(", ")}. Il n’y a pas de forme à tracer.`, `In ${same.map((g) => g.name).join(", ")} sind alle Werte gleich. Es gibt keine Form zum Zeichnen.`) });
        if (groups.length && !invalid)
            issues.push({ level: "note", ...localizedIssue("Each violin is scaled to its own peak: compare shapes, not widths.", "Chaque violon est mis à l’échelle de son propre maximum. Comparez les formes plutôt que les largeurs.", "Jede Violine wird auf ihr eigenes Maximum skaliert. Vergleichen Sie die Formen statt der Breiten.") });
        return { groups, issues };
    }, [data, group, value]);
    const height = hProp ?? Math.max(160, groups.length * 64 + 30);
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = {
        columns: [
            { key: "name", label: group },
            { key: "n", label: "n", align: "right" },
            { key: "min", label: "Min", align: "right", format: f },
            { key: "q1", label: "Q1", align: "right", format: f },
            { key: "med", label: L.median, align: "right", format: f },
            { key: "q3", label: "Q3", align: "right", format: f },
            { key: "max", label: "Max", align: "right", format: f },
        ],
        rows: groups.map(({ name, n, min, q1, med, q3, max }) => ({ name, n, min, q1, med, q3, max })),
    };
    const summary = `Violin plot of ${groups.length} groups. ${groups
        .map((g) => `${g.name}: median ${formatValue(g.med, format)}, middle half ${formatValue(g.q1, format)} to ${formatValue(g.q3, format)}, range ${formatValue(g.min, format)} to ${formatValue(g.max, format)}, n = ${g.n}`)
        .join("; ")}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(Violins, { width, height, groups, format, box, points, zero }) }));
}
function Violins({ width, height, groups, format, box, points, zero }) {
    const L = useWords();
    const { active, setActive, keyProps } = useActiveIndex(groups.length, { describe: (i) => ({ label: String(groups[i].name) }) });
    const labelW = Math.min(Math.max(...groups.map((g) => textWidth(`${g.name}`, AXIS_FONT)), 30) + 14, width * 0.3);
    const left = labelW;
    const right = width - 14;
    const top = 6;
    const bottom = height - 22;
    const { domain, ticks } = valueDomain(groups.flatMap((g) => [g.min, g.max]), { includeZero: zero, ticks: Math.max(3, Math.floor((right - left) / 90)) });
    const ft = tickFormatter(format, ticks);
    const sx = linearScale(domain, [left, right]);
    const band = bandScale(groups.length, [top, bottom], { paddingInner: 0.18, paddingOuter: 0.08 });
    const half = Math.min(30, band.bandwidth / 2);
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y + top));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Violin plot. Use arrow keys to read groups.", ...keyProps, children: [_jsx(XGrid, { ticks: ticks, x: sx, y0: top, y1: bottom, format: ft, labelY: bottom + 16 }), groups.map((g, i) => {
                        const cy = band(i) + band.bandwidth / 2;
                        const shape = g.curve.length
                            ? `M${g.curve.map(([v, d]) => `${sx(v).toFixed(1)},${(cy - d * half).toFixed(1)}`).join("L")}L${[...g.curve]
                                .reverse()
                                .map(([v, d]) => `${sx(v).toFixed(1)},${(cy + d * half).toFixed(1)}`)
                                .join("L")}Z`
                            : null;
                        const showPoints = points || !shape;
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsx("text", { x: labelW - 10, y: cy - 5, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(g.name, labelW - 14, AXIS_FONT) }), _jsxs("text", { x: labelW - 10, y: cy + 9, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fontSize: 10 }, children: ["n = ", g.n] }), shape && _jsx("path", { d: shape, style: { fill: tokens.series(0), fillOpacity: 0.22, stroke: tokens.series(0) }, strokeWidth: 1.5, strokeLinejoin: "round" }), showPoints &&
                                    (g.min === g.max ? g.values.slice(0, 1) : g.values).map((v, k) => (_jsx("circle", { cx: sx(v), cy: cy + ((((k * 2654435761) >>> 0) % 100) / 100 - 0.5) * (shape ? half * 0.6 : half * 0.8), r: shape ? 1.8 : 3, style: { fill: tokens.series(0), opacity: shape ? 0.35 : 0.85 } }, k))), box && g.n >= 2 && (_jsxs(_Fragment, { children: [_jsx("line", { x1: sx(g.q1), x2: sx(g.q3), y1: cy, y2: cy, style: { stroke: "var(--clui-ink)" }, strokeWidth: 5, strokeLinecap: "round" }), _jsx("circle", { cx: sx(g.med), cy: cy, r: 3.5, style: { fill: "var(--clui-surface)", stroke: "var(--clui-ink)" }, strokeWidth: 1.5 })] }))] }, g.name));
                    }), _jsx("rect", { x: 0, y: top, width: width, height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), active !== null && groups[active] && (_jsx(ChartTooltip, { x: sx(groups[active].q3), y: band(active) + band.bandwidth / 2, width: width, height: height, data: {
                    title: `${groups[active].name} (n = ${groups[active].n})`,
                    rows: [
                        { label: "Max", value: formatValue(groups[active].max, format, { context: "tooltip" }) },
                        { label: "Q3", value: formatValue(groups[active].q3, format, { context: "tooltip" }) },
                        { label: L.median, value: formatValue(groups[active].med, format, { context: "tooltip" }), strong: true },
                        { label: "Q1", value: formatValue(groups[active].q1, format, { context: "tooltip" }) },
                        { label: "Min", value: formatValue(groups[active].min, format, { context: "tooltip" }) },
                    ],
                } }))] }));
}
