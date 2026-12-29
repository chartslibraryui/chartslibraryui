"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, ChartTooltip, useActiveIndex } from "./core/frame.js";
import { divergingStep, sequentialStep } from "./core/scale.js";
import { textWidth, thinLabels, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function Heatmap({ data, row, column, value, format: formatIn, scale = "sequential", center = 0, domain, labels = "auto", columnOrder, rowOrder, cellHeight = 28, height: hProp, ...frame }) {
    const format = useFormat(formatIn);
    const prep = useMemo(() => {
        const issues = [];
        const cellRows = new Map();
        if (!Array.isArray(data) || !data.length)
            return { rowsL: [], colsL: [], cells: new Map(), issues: [{ level: "error", message: "No data to display." }], lo: 0, hi: 1, cellRows };
        const rowsL = rowOrder ? [...rowOrder] : [];
        const colsL = columnOrder ? [...columnOrder] : [];
        const cells = new Map();
        let invalid = 0;
        let dups = 0;
        for (const d of data) {
            const r = String(d?.[row] ?? "");
            const c = String(d?.[column] ?? "");
            if (!rowsL.includes(r))
                rowsL.push(r);
            if (!colsL.includes(c))
                colsL.push(c);
            const n = readNum(d?.[value]);
            if (n.state === "invalid")
                invalid++;
            const k = `${r}\u0000${c}`;
            if (cells.has(k))
                dups++;
            cells.set(k, n.value);
            cellRows.set(k, d);
        }
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "cell value")} ${agree(invalid, "are")} not numbers.` });
        if (dups)
            issues.push({ level: "warning", ...localizedIssue(`${plural(dups, "duplicate cell")}; the last value is shown. Aggregate first.`, `Cellules en double : ${dups}. La dernière valeur est affichée. Regroupez les données au préalable si nécessaire.`, `Doppelte Zellen: ${dups}. Der letzte Wert wird angezeigt. Fassen Sie die Daten bei Bedarf vorher zusammen.`) });
        const vals = [...cells.values()].filter((v) => v !== null);
        const missing = rowsL.length * colsL.length - vals.length;
        if (missing > 0)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "cell")} ${agree(missing, "have")} no data and ${agree(missing, "are")} hatched.`, `Cellules sans données hachurées : ${missing}.`, `Zellen ohne Daten sind schraffiert. Anzahl: ${missing}.`) });
        let lo = domain?.[0] ?? Math.min(...vals);
        let hi = domain?.[1] ?? Math.max(...vals);
        if (!vals.length) {
            lo = 0;
            hi = 1;
        }
        if (domain && vals.some((v) => v < domain[0] || v > domain[1]))
            issues.push({ level: "note", ...localizedIssue("Some values fall outside the colour range and take the end colour.", "Certaines valeurs sont hors de l’échelle de couleurs et prennent la couleur de son extrémité.", "Einige Werte liegen außerhalb der Farbskala und erhalten die Randfarbe.") });
        return { rowsL, colsL, cells, issues, lo, hi, cellRows };
    }, [data, row, column, value, domain, columnOrder, rowOrder]);
    const { rowsL, colsL, cells, lo, hi } = prep;
    const maxAbs = Math.max(Math.abs(lo - center), Math.abs(hi - center));
    const step = (v) => (scale === "diverging" ? divergingStep(v, maxAbs, center) : sequentialStep(v, lo, hi, 7));
    const fill = (v) => (v === null || v === undefined ? "url(#clui-hatch)" : scale === "diverging" ? tokens.div(step(v)) : tokens.seq(step(v)));
    const ink = (v) => (v === null || v === undefined ? "var(--clui-ink-2)" : scale === "diverging" ? tokens.divInk(step(v)) : tokens.seqInk(step(v)));
    const height = hProp ?? rowsL.length * cellHeight + 56;
    const table = {
        columns: [{ key: "__r", label: row }, ...colsL.map((c) => ({ key: c, label: c, align: "right", format: (v) => formatValue(v, format, { context: "table" }) }))],
        rows: rowsL.map((r) => ({ __r: r, ...Object.fromEntries(colsL.map((c) => [c, cells.get(`${r}\u0000${c}`) ?? null])) })),
    };
    const summary = `Heatmap of ${rowsL.length} rows by ${colsL.length} columns, values from ${formatValue(lo, format)} to ${formatValue(hi, format)}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: prep.issues, table: table, summary: summary, children: ({ width }) => (_jsx(HeatGrid, { width: width, height: height, rows: rowsL, cols: colsL, get: (r, c) => cells.get(`${r}\u0000${c}`), getRow: (r, c) => prep.cellRows.get(r + '\u0000' + c), fill: fill, ink: ink, format: format, labels: labels, legend: _jsx(RampLegend, { scale: scale, lo: lo, hi: hi, center: center, format: format }) })) }));
}
export function HeatGrid({ width, height, rows, cols, get, getRow, fill, ink, format: formatIn, labels, legend, rowMeta, rowMetaLabel, colHeader, footerRow }) {
    const format = useFormat(formatIn);
    const L = useWords();
    const n = rows.length * cols.length;
    const { active, setActive, keyProps } = useActiveIndex(n, {
        columns: cols.length,
        describe: (i) => {
            const rowIndex = Math.floor(i / cols.length);
            const colIndex = i % cols.length;
            return { row: getRow?.(rows[rowIndex], cols[colIndex], rowIndex, colIndex) };
        },
    });
    const labelW = Math.min(Math.max(...rows.map((r) => textWidth(r, AXIS_FONT)), footerRow ? textWidth(footerRow.label, AXIS_FONT) * 1.08 : 0, 24) + 18, width * 0.28);
    const metaW = rowMeta ? Math.max(44, Math.max(...rows.map((r, i) => textWidth(rowMeta(r, i), AXIS_FONT))) + 14) : 0;
    const left = labelW + metaW;
    const top = colHeader ? 36 : 22;
    const legendH = legend ? 30 : 0;
    const allRows = footerRow ? rows.length + 1 : rows.length;
    const cellH = Math.max(14, (height - top - legendH - (footerRow ? 6 : 0)) / Math.max(1, allRows));
    const cellW = Math.max(6, (width - left) / Math.max(1, cols.length));
    const gap = cellW > 10 ? 2 : 1;
    const colLabelsKeep = thinLabels(cols.map((_, j) => left + j * cellW + cellW / 2), cols, AXIS_FONT, 6);
    const showLabels = (labels === true || labels === "auto") && cellW >= 34 && cellH >= 18;
    const a = active !== null ? { r: Math.floor(active / cols.length), c: active % cols.length } : null;
    const decimals = useMemo(() => {
        if (format !== undefined)
            return undefined;
        let most = 0;
        for (const [i, r] of rows.entries())
            for (const [j, c] of cols.entries()) {
                const v = get(r, c, i, j);
                if (typeof v !== "number" || !Number.isFinite(v))
                    continue;
                if (Math.abs(v) >= 1000)
                    return undefined;
                most = Math.max(most, (String(Number(v.toFixed(2))).split(".")[1] ?? "").length);
            }
        return most;
    }, [rows, cols, get, format]);
    const cellText = (v) => (v === null || v === undefined ? "" : formatValue(v, format, decimals === undefined ? undefined : { decimals }));
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Heatmap grid. Use arrow keys to move between cells.", ...keyProps, children: [_jsx("defs", { children: _jsxs("pattern", { id: "clui-hatch", width: "6", height: "6", patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)", children: [_jsx("rect", { width: "6", height: "6", style: { fill: "var(--clui-surface)" } }), _jsx("line", { x1: "0", y1: "0", x2: "0", y2: "6", style: { stroke: "var(--clui-grid)" }, strokeWidth: "3" })] }) }), colHeader && (_jsx("text", { x: left, y: 10, className: "clui-annot", children: colHeader })), rowMeta && (_jsx("text", { x: labelW + metaW - 8, y: top - 6, textAnchor: "end", className: "clui-annot", children: rowMetaLabel })), cols.map((c, j) => colLabelsKeep[j] ? (_jsx("text", { x: left + j * cellW + cellW / 2, y: top - 6, textAnchor: "middle", className: "clui-tick", children: truncate(c, Math.max(cellW * 2, 30), AXIS_FONT) }, c)) : null), rows.map((r, i) => (_jsxs("g", { children: [_jsx("text", { x: labelW - 10, y: top + i * cellH + cellH / 2, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(r, labelW - 14, AXIS_FONT) }), rowMeta && (_jsx("text", { x: labelW + metaW - 8, y: top + i * cellH + cellH / 2, dy: "0.32em", textAnchor: "end", className: "clui-tick", children: rowMeta(r, i) })), cols.map((c, j) => {
                                const v = get(r, c, i, j);
                                const x = left + j * cellW;
                                const y = top + i * cellH;
                                const txt = cellText(v);
                                return (_jsxs("g", { onPointerEnter: () => setActive(i * cols.length + j), onPointerLeave: () => setActive(null), children: [_jsx("rect", { x: x + gap / 2, y: y + gap / 2, width: cellW - gap, height: cellH - gap, rx: 2, style: { fill: fill(v) } }), showLabels && txt && textWidth(txt, 10.5) < cellW - 6 && (_jsx("text", { x: x + cellW / 2, y: y + cellH / 2, dy: "0.32em", textAnchor: "middle", style: { fontSize: 10.5, fill: ink(v), fontVariantNumeric: "tabular-nums" }, "aria-hidden": true, children: txt }))] }, c));
                            })] }, i))), footerRow && (_jsxs("g", { children: [_jsx("text", { x: labelW - 10, y: top + rows.length * cellH + 6 + cellH / 2, dy: "0.32em", textAnchor: "end", className: "clui-tick", style: { fill: "var(--clui-ink)", fontWeight: 600 }, children: truncate(footerRow.label, labelW - 12, AXIS_FONT) }), footerRow.values.map((v, j) => {
                                const x = left + j * cellW;
                                const y = top + rows.length * cellH + 6;
                                return (_jsxs("g", { children: [_jsx("rect", { x: x + gap / 2, y: y + gap / 2, width: cellW - gap, height: cellH - gap, rx: 2, style: { fill: v === null ? "transparent" : "var(--clui-grid)" } }), v !== null && showLabels && (_jsx("text", { x: x + cellW / 2, y: y + cellH / 2, dy: "0.32em", textAnchor: "middle", style: { fontSize: 10.5, fontWeight: 600, fill: "var(--clui-ink)" }, children: cellText(v) }))] }, j));
                            })] })), a && (_jsx("rect", { x: left + a.c * cellW, y: top + a.r * cellH, width: cellW, height: cellH, fill: "none", style: { stroke: "var(--clui-ink)" }, strokeWidth: 2, rx: 2, pointerEvents: "none" }))] }), legend && _jsx("div", { style: { position: "absolute", left, bottom: 0 }, children: legend }), a && (_jsx(ChartTooltip, { row: getRow?.(rows[a.r], cols[a.c], a.r, a.c), x: left + a.c * cellW + cellW / 2, y: top + a.r * cellH + cellH / 2, width: width, height: height, data: {
                    title: `${rows[a.r]} · ${cols[a.c]}`,
                    rows: [{ label: L.value, value: get(rows[a.r], cols[a.c], a.r, a.c) == null ? L.noData : formatValue(get(rows[a.r], cols[a.c], a.r, a.c), format, { context: "tooltip" }) }],
                } }))] }));
}
export function RampLegend({ scale, lo, hi, center = 0, format: formatIn, capped = false }) {
    const format = useFormat(formatIn);
    const steps = scale === "diverging" ? [-3, -2, -1, 0, 1, 2, 3] : [1, 2, 3, 4, 5, 6, 7];
    const maxAbs = Math.max(Math.abs(lo - center), Math.abs(hi - center));
    const left = scale === "diverging" ? formatValue(center - maxAbs, format) : formatValue(lo, format);
    const right = scale === "diverging" ? formatValue(center + maxAbs, format) : `${capped ? "≥ " : ""}${formatValue(hi, format)}`;
    return (_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "var(--clui-ink-2)" }, "aria-hidden": true, children: [_jsx("span", { style: { fontVariantNumeric: "tabular-nums" }, children: left }), _jsx("span", { style: { display: "flex", gap: 1 }, children: steps.map((s) => (_jsx("span", { style: { width: 16, height: 10, borderRadius: 2, background: scale === "diverging" ? tokens.div(s) : tokens.seq(s) } }, s))) }), _jsx("span", { style: { fontVariantNumeric: "tabular-nums" }, children: right }), scale === "diverging" && _jsxs("span", { style: { marginLeft: 6 }, children: ["centre ", formatValue(center, format)] })] }));
}
