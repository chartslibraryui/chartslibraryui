"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from "react";
import { color as tokens } from "./core/color.js";
import { readNum } from "./core/data.js";
import { formatShare, formatValue, labelFormatter } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { ChartFrame, ChartTooltip, KeySwatch, useActiveIndex } from "./core/frame.js";
import { arcPath } from "./core/path.js";
import { useWords } from "./core/words.js";
import { plural, agree } from "./core/text.js";
export function DonutChart({ data, label, value, format: formatIn, maxSlices = 6, centerLabel, centerCaption, innerRadius = 0.62, highlight, otherLabel: otherLabelProp, height = 240, ...frame }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(frame.words);
    const otherLabel = otherLabelProp ?? L.other;
    const { slices, issues, total } = useMemo(() => {
        const issues = [];
        if (!Array.isArray(data) || data.length === 0)
            return { slices: [], issues: [{ level: "error", message: "No data to display." }], total: 0 };
        const items = [];
        let missing = 0;
        const negatives = [];
        const invalid = [];
        for (const row of data) {
            const name = String(row?.[label] ?? "");
            const r = readNum(row?.[value]);
            if (r.state === "missing")
                missing++;
            else if (r.state === "invalid")
                invalid.push(name);
            else if (r.value < 0)
                negatives.push(name);
            else
                items.push({ row, name, value: r.value });
        }
        if (invalid.length)
            issues.push({ level: "error", message: `Non-numeric values for: ${invalid.slice(0, 3).join(", ")}.` });
        if (negatives.length)
            issues.push({
                level: "error",
                message: `Negative values can't be shown as shares of a whole (${negatives.slice(0, 3).join(", ")}). Use a bar chart.`,
            });
        if (missing)
            issues.push({ level: "warning", message: `${plural(missing, "slice")} with no value ${agree(missing, "are")} left out.` });
        const total = items.reduce((a, b) => a + b.value, 0);
        if (!issues.some((i) => i.level === "error") && total === 0)
            issues.push({ level: "error", message: "All values are zero, so there is no whole to divide." });
        const zeros = items.filter((d) => d.value === 0).length;
        if (zeros)
            issues.push({ level: "note", message: `${plural(zeros, "slice")} ${agree(zeros, "are")} zero and draw nothing.` });
        let kept = items;
        let folded = null;
        if (items.length > maxSlices) {
            const ranked = [...items].sort((a, b) => b.value - a.value);
            const keep = new Set(ranked.slice(0, maxSlices - 1).map((d) => d.name));
            kept = items.filter((d) => keep.has(d.name));
            const rest = items.filter((d) => !keep.has(d.name));
            folded = { name: otherLabel, value: rest.reduce((a, b) => a + b.value, 0) };
            issues.push({
                level: "note",
                message: `${rest.length} smallest slices are combined into "${otherLabel}" (${formatShare(folded.value / (total || 1), 0, locale)}).`,
            });
        }
        const hl = highlight === undefined ? null : new Set(Array.isArray(highlight) ? highlight : [highlight]);
        let slot = 0;
        const slices = kept.map((d) => ({
            ...d,
            share: total ? d.value / total : 0,
            color: hl ? (hl.has(d.name) ? tokens.series(slot++) : tokens.context) : tokens.series(slot++),
        }));
        if (folded)
            slices.push({
                ...folded,
                share: total ? folded.value / total : 0,
                color: tokens.contextSoft,
                folded: items.length - kept.length,
            });
        const raw = slices.map((s) => s.share * 100);
        const pct = raw.map(Math.floor);
        let left = total ? 100 - pct.reduce((a, b) => a + b, 0) : 0;
        raw
            .map((v, i) => ({ i, rem: v - Math.floor(v) }))
            .sort((a, b) => b.rem - a.rem)
            .forEach(({ i }) => {
            if (left > 0) {
                pct[i]++;
                left--;
            }
        });
        slices.forEach((s, i) => (s.pct = pct[i] / 100));
        return { slices, issues, total };
    }, [data, label, value, maxSlices, highlight, otherLabel, locale]);
    const table = {
        columns: [
            { key: "name", label },
            { key: "value", label: value, align: "right", format: (v) => formatValue(v, format, { context: "table" }) },
            { key: "share", label: L.share, align: "right", format: (v) => formatShare(v, 1, locale) },
        ],
        rows: slices.map((s) => ({ name: s.name, value: s.value, share: s.share })),
    };
    const summary = `${innerRadius > 0 ? "Donut" : "Pie"} chart of ${slices.length} parts totalling ${formatValue(total, format)}. ${slices
        .slice(0, 6)
        .map((s) => `${s.name} ${formatShare(s.pct ?? s.share, 0, locale)}`)
        .join(", ")}.`;
    return (_jsx(ChartFrame, { ...frame, height: height, issues: issues, table: table, summary: summary, children: ({ width }) => (_jsx(DonutPlot, { width: width, height: height, slices: slices, total: total, format: format, inner: innerRadius, centerLabel: centerLabel, centerCaption: centerCaption })) }));
}
function DonutPlot({ width, height, slices, total, format, inner, centerLabel, centerCaption, }) {
    const locale = useLocale(format);
    const L = useWords();
    const { active, setActive, keyProps } = useActiveIndex(slices.length, { describe: (i) => ({ label: String(arcs[i].name) }) });
    const stacked = width < 440;
    const size = stacked ? Math.min(width, height) : Math.min(height, width * 0.45);
    const outer = size / 2 - 4;
    const ir = outer * Math.max(0, Math.min(0.9, inner));
    const cx = stacked ? width / 2 : size / 2;
    const cy = size / 2;
    const gap = slices.length > 1 ? 0.012 : 0;
    const arcs = [];
    for (let i = 0, angle = 0; i < slices.length; i++) {
        const sl = slices[i];
        const sweep = sl.share * Math.PI * 2;
        const pad = sweep > gap * 2 ? gap / 2 : 0;
        arcs.push({ ...sl, a0: angle + pad, a1: angle + sweep - pad, mid: angle + sweep / 2 });
        angle += sweep;
    }
    const center = centerLabel === undefined ? formatValue(total, format) : centerLabel;
    return (_jsxs("div", { style: { display: "flex", flexDirection: stacked ? "column" : "row", gap: stacked ? 12 : 28, alignItems: stacked ? "stretch" : "center" }, children: [_jsxs("div", { style: { position: "relative", width: stacked ? width : size, height: size, flexShrink: 0 }, children: [_jsxs("svg", { width: stacked ? width : size, height: size, role: "group", "aria-roledescription": "chart", "aria-label": "Use arrow keys to read each part.", ...keyProps, children: [arcs.map((a, i) => (_jsx("path", { d: arcPath(cx, cy, ir, active === i ? outer + 3 : outer, a.a0, a.a1), style: { fill: a.color }, className: `clui-mark${active !== null && active !== i ? " clui-dim" : ""}`, onPointerEnter: () => setActive(i), onPointerLeave: () => setActive(null) }, a.name + i))), ir > 24 && center !== null && (_jsxs("g", { "aria-hidden": true, children: [_jsx("text", { x: cx, y: cy, dy: centerCaption ? "-0.1em" : "0.35em", textAnchor: "middle", className: "clui-label-strong", style: { fontSize: Math.min(22, ir / 2.6) }, children: center }), centerCaption && (_jsx("text", { x: cx, y: cy, dy: "1.4em", textAnchor: "middle", className: "clui-annot", children: centerCaption }))] }))] }), active !== null && arcs[active] && (_jsx(ChartTooltip, { row: arcs[active].row, x: cx + Math.sin(arcs[active].mid) * outer * 0.8, y: cy - Math.cos(arcs[active].mid) * outer * 0.8, width: stacked ? width : size * 2, height: size, data: {
                            title: arcs[active].name,
                            rows: [
                                { label: L.value, value: formatValue(arcs[active].value, format, { context: "tooltip" }) },
                                { label: L.share, value: formatShare(arcs[active].share, 1, locale) },
                            ],
                            footer: arcs[active].folded ? `${arcs[active].folded} smaller parts combined` : undefined,
                        } }))] }), _jsx("ul", { className: "clui-legend", style: { flexDirection: "column", gap: 6, margin: 0, flex: 1, minWidth: 0 }, "aria-hidden": true, children: arcs.map((a, i, all) => (_jsxs("li", { style: { display: "grid", gridTemplateColumns: "auto 1fr auto auto", gap: 8, alignItems: "center", opacity: active !== null && active !== i ? 0.5 : 1 }, onPointerEnter: () => setActive(i), onPointerLeave: () => setActive(null), children: [_jsx(KeySwatch, { color: a.color }), _jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--clui-ink)" }, title: a.name, children: a.name }), _jsx("span", { style: { fontVariantNumeric: "tabular-nums" }, children: labelFormatter(format, all.map((x) => x.value))(a.value) }), _jsx("span", { style: { fontVariantNumeric: "tabular-nums", minWidth: 36, textAlign: "right", color: "var(--clui-ink)" }, children: formatShare(a.pct ?? a.share, 0, locale) })] }, a.name + i))) })] }));
}
