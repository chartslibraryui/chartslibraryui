"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo } from "react";
import { AXIS_FONT } from "./core/axis.js";
import { color as tokens } from "./core/color.js";
import { localizedIssue, readNum } from "./core/data.js";
import { formatShare, formatValue, labelFormatter, tickFormatter } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, localPoint, useActiveIndex } from "./core/frame.js";
import { barPath } from "./core/path.js";
import { bandScale, linearScale, valueDomain } from "./core/scale.js";
import { textWidth, truncate, plural, agree } from "./core/text.js";
import { useWords } from "./core/words.js";
export function PopulationPyramid({ data, label, left, right, leftLabel, rightLabel, format: formatIn, share = false, order = "bottom-up", labels, showValues: legacyShowValues, height: hProp, ...frame }) {
    const showValues = labels ?? legacyShowValues;
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const prep = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || !data.length)
            return { bands: [], total: 0, issues: [{ level: "error", message: "No data to display." }] };
        let invalid = 0;
        let negative = 0;
        let missing = 0;
        const lefts = data.map((r) => readNum(r?.[left]).value).filter((v) => v !== null);
        const mirrored = lefts.length > 0 && lefts.every((v) => v <= 0) && lefts.some((v) => v < 0);
        const bands = data.map((r) => {
            const read = (k) => {
                const n = readNum(r?.[k]);
                if (n.state === "invalid") {
                    invalid++;
                    return null;
                }
                if (n.value === null) {
                    missing++;
                    return null;
                }
                if (k === left && mirrored)
                    return -n.value;
                if (n.value < 0) {
                    negative++;
                    return null;
                }
                return n.value;
            };
            return { name: String(r?.[label] ?? ""), l: read(left), r: read(right), row: r };
        });
        if (invalid)
            issues.push({ level: "error", message: `${plural(invalid, "value")} in "${left}" or "${right}" are not numbers. Convert to numbers before charting.` });
        if (negative)
            issues.push({ level: "note", ...localizedIssue(`${plural(negative, "negative value")} ${agree(negative, "are")} not drawn; a pyramid shows counts or shares.`, `Valeurs négatives ignorées : ${negative}. Une pyramide montre des nombres ou des parts.`, `Negative Werte wurden ausgelassen. Anzahl: ${negative}. Eine Pyramide zeigt Anzahlen oder Anteile.`) });
        if (missing)
            issues.push({ level: "note", ...localizedIssue(`${plural(missing, "missing value")} ${agree(missing, "are")} left empty, not drawn as zero.`, `Valeurs manquantes laissées vides : ${missing}. Elles ne sont pas traitées comme des zéros.`, `Fehlende Werte bleiben leer. Anzahl: ${missing}. Sie werden nicht als null behandelt.`) });
        const total = bands.reduce((s, b) => s + (b.l ?? 0) + (b.r ?? 0), 0);
        if (mirrored)
            issues.push({ level: "note", ...localizedIssue(`"${left}" holds negative numbers (the mirrored convention); they are drawn as their size.`, `« ${left} » contient des valeurs négatives suivant la convention miroir. Leur valeur absolue est affichée.`, `„${left}“ enthält negative Werte nach der Spiegelkonvention. Ihr Betrag wird dargestellt.`) });
        if (!invalid && total <= 0)
            issues.push({ level: "error", message: "Nothing to draw: every value is zero, missing or negative." });
        return { bands: order === "bottom-up" ? [...bands].reverse() : bands, total, issues };
    }, [data, label, left, right, order]);
    const { bands, total } = prep;
    const lLabel = leftLabel ?? left;
    const rLabel = rightLabel ?? right;
    const shown = (v) => (v === null ? null : share ? (total > 0 ? v / total : 0) : v);
    const fmt = share ? "percent" : format;
    const height = hProp ?? Math.max(160, bands.length * 22 + 36);
    const legend = [
        { key: "l", label: lLabel, color: tokens.series(0), shape: "square" },
        { key: "r", label: rLabel, color: tokens.series(1), shape: "square" },
    ];
    const f = (v) => formatValue(v, format, { context: "table" });
    const table = {
        columns: [
            { key: "name", label },
            { key: "l", label: lLabel, align: "right", format: f },
            { key: "r", label: rLabel, align: "right", format: f },
            { key: "s", label: L.share, align: "right", format: (v) => formatShare(v, 1, locale) },
        ],
        rows: (order === "bottom-up" ? [...bands].reverse() : bands).map((b) => ({ name: b.name, l: b.l, r: b.r, s: total > 0 ? ((b.l ?? 0) + (b.r ?? 0)) / total : null })),
    };
    const sumL = bands.reduce((s, b) => s + (b.l ?? 0), 0);
    const summary = `Population pyramid of ${bands.length} bands. ${lLabel} ${formatValue(sumL, format)} (${formatShare(total > 0 ? sumL / total : 0, 0, locale)}), ${rLabel} ${formatValue(total - sumL, format)} (${formatShare(total > 0 ? (total - sumL) / total : 0, 0, locale)}).`;
    return (_jsx(ChartFrame, { issueFormat: format, ...frame, height: height, issues: prep.issues, table: table, summary: summary, legend: legend, children: ({ width }) => _jsx(Plot, { width, height, bands, shown, fmt, format, lLabel, rLabel, total, showValues: showValues ?? bands.length <= 12 }) }));
}
function Plot(p) {
    const locale = useLocale(p.format);
    const L = useWords();
    const { width, height, bands } = p;
    const { active, setActive, keyProps } = useActiveIndex(bands.length, { describe: (i) => ({ label: bands[i]?.name, row: bands[i]?.row }) });
    const vals = bands.flatMap((b) => [p.shown(b.l), p.shown(b.r)]).filter((v) => v !== null);
    const { domain, ticks } = valueDomain(vals.length ? vals : [0], { includeZero: true, ticks: Math.max(2, Math.floor(width / 220)) });
    const maxV = Math.max(domain[1], 1e-12);
    const lf = labelFormatter(p.fmt, vals);
    const ft = tickFormatter(p.fmt, ticks);
    const colW = Math.min(width * 0.22, Math.max(...bands.map((b) => textWidth(b.name, AXIS_FONT)), 24) + 20);
    const valueW = p.showValues ? Math.max(0, ...vals.map((v) => textWidth(lf(v), AXIS_FONT))) + 8 : 6;
    const cx = width / 2;
    const top = 2;
    const bottom = height - 22;
    const band = bandScale(bands.length, [top, bottom], { paddingInner: 0.18, paddingOuter: 0.06 });
    const half = Math.max(10, cx - colW / 2 - valueW);
    const xr = linearScale([0, maxV], [cx + colW / 2, cx + colW / 2 + half]);
    const xl = linearScale([0, maxV], [cx - colW / 2, cx - colW / 2 - half]);
    const onMove = (e) => setActive(band.indexAt(localPoint(e).y + top));
    const a = active !== null ? bands[active] : null;
    return (_jsxs(_Fragment, { children: [_jsxs("svg", { width: width, height: height, role: "group", "aria-roledescription": "chart", "aria-label": "Population pyramid. Use arrow keys to read bands.", ...keyProps, children: [ticks
                        .filter((t) => t >= 0)
                        .map((t, i) => (_jsx("g", { "aria-hidden": true, children: [xl(t), xr(t)].map((xx, k) => t === 0 && k === 1 ? null : (_jsxs("g", { children: [_jsx("line", { x1: xx, x2: xx, y1: top, y2: bottom, style: { stroke: t === 0 ? "var(--clui-axis)" : "var(--clui-grid)" } }), _jsx("text", { x: xx, y: bottom + 16, textAnchor: "middle", className: "clui-tick", children: ft(t) })] }, k))) }, i))), _jsx("line", { x1: xr(0), x2: xr(0), y1: top, y2: bottom, style: { stroke: "var(--clui-axis)" }, "aria-hidden": true }), bands.map((b, i) => {
                        const y = band(i);
                        const h = band.bandwidth;
                        const lv = p.shown(b.l);
                        const rv = p.shown(b.r);
                        return (_jsxs("g", { className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, children: [_jsx("text", { x: cx, y: y + h / 2, dy: "0.32em", textAnchor: "middle", className: "clui-tick", style: { fill: "var(--clui-ink)" }, children: truncate(b.name, colW - 8, AXIS_FONT) }), lv !== null && lv > 0 && _jsx("path", { d: barPath(xl(lv), y, xl(0) - xl(lv), h, 3, "left"), style: { fill: tokens.series(0) } }), rv !== null && rv > 0 && _jsx("path", { d: barPath(xr(0), y, xr(rv) - xr(0), h, 3, "right"), style: { fill: tokens.series(1) } }), p.showValues && lv !== null && (_jsx("text", { x: xl(lv) - 4, y: y + h / 2, dy: "0.32em", textAnchor: "end", className: "clui-label", children: lf(lv) })), p.showValues && rv !== null && (_jsx("text", { x: xr(rv) + 4, y: y + h / 2, dy: "0.32em", className: "clui-label", children: lf(rv) }))] }, i));
                    }), _jsx("rect", { x: 0, y: top, width: width, height: Math.max(0, bottom - top), fill: "transparent", onPointerMove: onMove, onPointerLeave: () => setActive(null) })] }), a && (_jsx(ChartTooltip, { row: a.row, x: cx, y: band(active) + band.bandwidth / 2, width: width, height: height, data: {
                    title: a.name,
                    rows: [
                        { label: p.lLabel, value: formatValue(a.l, p.format, { context: "tooltip" }), color: tokens.series(0), shape: "square", note: a.l !== null && p.total > 0 ? `(${formatShare(a.l / p.total, 1, locale)})` : undefined },
                        { label: p.rLabel, value: formatValue(a.r, p.format, { context: "tooltip" }), color: tokens.series(1), shape: "square", note: a.r !== null && p.total > 0 ? `(${formatShare(a.r / p.total, 1, locale)})` : undefined },
                        { label: L.total, value: formatValue((a.l ?? 0) + (a.r ?? 0), p.format, { context: "tooltip" }), strong: true },
                    ],
                } }))] }));
}
