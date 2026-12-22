"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatValue, tickFormatter } from "./core/format.js";
import { useFormat } from "./core/provider.js";
import { ChartFrame, localPoint, useActiveIndex } from "./core/frame.js";
import { areaPath, barPath, linePath } from "./core/path.js";
import { bandScale, linearScale, pointScale, valueDomain } from "./core/scale.js";
import { truncate, plural } from "./core/text.js";
export function SmallMultiples({ data, facet, x, value, y: legacyY, kind = "line", format: formatIn, sharedScale = true, minPanelWidth = 180, panelHeight = 90, highlight, order = "data", ...frame }) {
    const y = value ?? legacyY ?? "";
    const format = useFormat(formatIn);
    const { panels, issues, xsAll } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { panels: [], issues: [{ level: "error", message: "No data to display." }], xsAll: [] };
        const map = new Map();
        const xsAll = [];
        let invalid = 0;
        let missing = 0;
        for (const row of data) {
            const f = String(row?.[facet] ?? "");
            const xv = String(row?.[x] ?? "");
            const r = readNum(row?.[y]);
            if (r.state === "invalid")
                invalid++;
            if (r.state === "missing")
                missing++;
            if (!map.has(f))
                map.set(f, new Map());
            map.get(f).set(xv, { value: r.value, row });
            if (!xsAll.includes(xv))
                xsAll.push(xv);
        }
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "value")} in "${y}" are not numbers.` });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} shown as gaps.`, `Valeurs manquantes : ${missing}. La courbe est interrompue.`, `Fehlende Werte: ${missing}. Die Linie ist dort unterbrochen.`) });
        let panels = [...map.entries()].map(([name, m]) => ({ name, xs: xsAll, ys: xsAll.map((xv) => m.get(xv)?.value ?? null), rows: xsAll.map((xv) => m.get(xv)?.row) }));
        if (order !== "data") {
            const last = (p) => [...p.ys].reverse().find((v) => v !== null) ?? -Infinity;
            panels = panels.sort((a, b) => (order === "last-desc" ? last(b) - last(a) : last(a) - last(b)));
        }
        if (!sharedScale)
            issues.push({ level: "note", ...localizedIssue("Each panel has its own y scale; compare shapes, not levels.", "Chaque panneau a sa propre échelle verticale. Comparez les formes plutôt que les niveaux.", "Jedes Feld hat eine eigene Y-Skala. Vergleichen Sie die Formen statt der Niveaus.") });
        return { panels, issues, xsAll };
    }, [data, facet, x, y, order, sharedScale]);
    const table = {
        columns: [{ key: "__x", label: x }, ...panels.map((p) => ({ key: p.name, label: p.name, align: "right", format: (v) => formatValue(v, format, { context: "table" }) }))],
        rows: xsAll.map((xv, i) => ({ __x: xv, ...Object.fromEntries(panels.map((p) => [p.name, p.ys[i]])) })),
    };
    const summary = `Small multiples: ${panels.length} panels of ${y} by ${x}${sharedScale ? " on a shared scale" : ""}.`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: 0, issues: issues, table: table, summary: summary, children: ({ width }) => _jsx(Grid, { width, panels, kind, format, sharedScale, minPanelWidth, panelHeight, highlight }) }));
}
function Grid(p) {
    const periods = p.panels[0]?.xs ?? [];
    const say = (v) => (v === null ? "no data" : formatValue(v, p.format, { context: "tooltip" }));
    const { active: hover, setActive: setHover, keyProps } = useActiveIndex(periods.length, {
        describe: (i) => {
            const row = { x: periods[i], ...Object.fromEntries(p.panels.map((pn) => [pn.name, pn.ys[i]])) };
            const source = p.panels.flatMap((panel) => panel.rows[i] ? [panel.rows[i]] : []);
            return source.length === 1 ? { label: periods[i], row: source[0], details: row } : { label: periods[i], row };
        },
        announce: (i) => `${periods[i]}: ${p.panels.map((pn) => `${pn.name} ${say(pn.ys[i])}`).join(", ")}`,
    });
    const gap = 20;
    const cols = Math.max(1, Math.min(p.panels.length, Math.floor((p.width + gap) / (p.minPanelWidth + gap))));
    const pw = (p.width - gap * (cols - 1)) / cols;
    const all = p.panels.flatMap((pn) => pn.ys.filter((v) => v !== null));
    const shared = valueDomain(all, { includeZero: p.kind !== "line" || Math.min(...all) >= 0, ticks: 2 });
    const hl = p.highlight ? new Set(p.highlight) : null;
    return (_jsx("div", { "data-clui-plot": "", role: "group", "aria-roledescription": "chart", "aria-label": "Small multiples. Use arrow keys to read every panel at one position.", ...keyProps, style: { display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: `18px ${gap}px` }, children: p.panels.map((pn) => {
            const vals = pn.ys.filter((v) => v !== null);
            const dom = p.sharedScale ? shared : valueDomain(vals, { includeZero: p.kind !== "line", ticks: 2 });
            const fmt = tickFormatter(p.format, dom.ticks);
            const top = 4;
            const bottom = p.panelHeight - 16;
            const left = 0;
            const right = pw;
            const sy = linearScale(dom.domain, [bottom, top]);
            const n = pn.xs.length;
            const ps = pointScale(n, [left + 2, right - 2]);
            const band = bandScale(n, [left, right], { paddingInner: 0.25, paddingOuter: 0.05 });
            const cx = (i) => (p.kind === "bar" ? band(i) + band.bandwidth / 2 : ps(i));
            const c = hl && !hl.has(pn.name) ? tokens.context : tokens.series(0);
            const pts = pn.ys.map((v, i) => (v === null ? null : [cx(i), sy(v)]));
            const last = [...pn.ys].reverse().find((v) => v !== null);
            const top2 = dom.ticks[dom.ticks.length - 1];
            return (_jsxs("div", { style: { position: "relative", minWidth: 0 }, children: [_jsxs("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, marginBottom: 4 }, children: [_jsx("span", { style: { fontWeight: 600, color: "var(--clui-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, title: pn.name, children: truncate(pn.name, pw - 70, 12) }), _jsx("span", { style: { color: "var(--clui-ink-2)", fontVariantNumeric: "tabular-nums" }, children: formatValue(hover !== null ? pn.ys[hover] : last, p.format) })] }), _jsxs("svg", { width: pw, height: p.panelHeight, "aria-hidden": true, onPointerMove: (e) => setHover(p.kind === "bar" ? band.indexAt(localPoint(e).x) : ps.indexAt(localPoint(e).x)), onPointerLeave: () => setHover(null), children: [_jsx("line", { x1: left, x2: right, y1: sy(top2) + 0.5, y2: sy(top2) + 0.5, style: { stroke: "var(--clui-grid)" } }), _jsx("text", { x: right, y: sy(top2) - 3, textAnchor: "end", className: "clui-tick", style: { fontSize: 10 }, children: fmt(top2) }), _jsx("line", { x1: left, x2: right, y1: sy(Math.max(dom.domain[0], Math.min(0, dom.domain[1]))) + 0.5, y2: sy(Math.max(dom.domain[0], Math.min(0, dom.domain[1]))) + 0.5, style: { stroke: "var(--clui-axis)" } }), p.kind === "bar"
                                ? pn.ys.map((v, i) => v === null ? null : (_jsx("path", { d: barPath(band(i), sy(Math.max(0, v)), band.bandwidth, Math.abs(sy(v) - sy(0)), 2, v >= 0 ? "up" : "down"), style: { fill: c, opacity: hover !== null && hover !== i ? 0.45 : 1 } }, i)))
                                : (_jsxs(_Fragment, { children: [p.kind === "area" && _jsx("path", { d: areaPath(pts, sy(Math.max(dom.domain[0], 0))), style: { fill: c, opacity: 0.12 } }), _jsx("path", { d: linePath(pts), fill: "none", style: { stroke: c }, strokeWidth: 1.75, strokeLinejoin: "round" })] })), hover !== null && pn.ys[hover] !== null && p.kind !== "bar" && _jsx("circle", { cx: cx(hover), cy: sy(pn.ys[hover]), r: 3.5, style: { fill: c, stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }), hover !== null && _jsx("line", { x1: cx(hover), x2: cx(hover), y1: top, y2: bottom, style: { stroke: "var(--clui-axis)" } }), hover !== null ? (_jsx("text", { x: Math.max(16, Math.min(right - 16, cx(hover))), y: p.panelHeight - 2, textAnchor: "middle", className: "clui-tick", style: { fontSize: 10, fill: "var(--clui-ink)" }, children: pn.xs[hover] })) : (_jsxs(_Fragment, { children: [_jsx("text", { x: 0, y: p.panelHeight - 2, className: "clui-tick", style: { fontSize: 10 }, children: pn.xs[0] }), _jsx("text", { x: right, y: p.panelHeight - 2, textAnchor: "end", className: "clui-tick", style: { fontSize: 10 }, children: pn.xs[n - 1] })] }))] })] }, pn.name));
        }) }));
}
