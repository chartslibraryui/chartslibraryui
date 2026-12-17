"use client";
import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { arrowGlyph, toneOf, toneText, toneWord } from "./core/color.js";
import { formatChange, formatDelta, formatValue } from "./core/format.js";
import { useFormat, useLocale } from "./core/provider.js";
import { Sparkline } from "./sparkline.js";
import { useWords } from "./core/words.js";
export function KpiTile({ label, value, format: formatIn, compare, compareLabel = "vs prior period", favorable = "up", delta: deltaMode, trend, footnote, className, status, words }) {
    const format = useFormat(formatIn);
    const locale = useLocale(format);
    const L = useWords(words);
    const isPercent = typeof format === "object" ? format.kind === "percent" : format === "percent";
    const mode = deltaMode ?? (isPercent ? "absolute" : "both");
    const hasCompare = typeof compare === "number" && Number.isFinite(compare) && typeof value === "number";
    const diff = hasCompare ? value - compare : null;
    const tone = toneOf(diff, favorable);
    const abs = formatDelta(diff, format);
    const rel = hasCompare ? formatChange(value, compare, 1, locale) : "–";
    const deltaText = mode === "absolute" ? abs : mode === "relative" ? rel : mode === "both" ? (rel === "–" ? abs : `${abs} (${rel})`) : "";
    const valueText = formatValue(value, format, { context: "label" });
    const sr = `${label}: ${valueText}${status ? ` (${status})` : ""}.${hasCompare && mode !== "none" ? ` ${deltaText} ${compareLabel}, ${toneWord(tone)}.` : ""}`;
    return (_jsxs("div", { className: ["clui clui-kpi", className].filter(Boolean).join(" "), role: "group", "aria-label": sr, children: [_jsxs("div", { className: "clui-kpi-label", title: label, children: [label, status && _jsxs("span", { style: { marginLeft: 6, color: "var(--clui-ink-3)" }, children: ["\u00B7 ", status === "forecast" ? L.forecast : L.partial] })] }), _jsxs("div", { className: "clui-kpi-foot", children: [_jsxs("div", { style: { minWidth: 0 }, children: [_jsx("div", { className: "clui-kpi-value", "aria-hidden": true, children: valueText }), hasCompare && mode !== "none" && (_jsxs("div", { className: "clui-kpi-delta", "aria-hidden": true, children: [_jsxs("span", { style: { color: toneText(tone), fontWeight: 500 }, children: [arrowGlyph(diff) && _jsx("span", { style: { fontSize: 9, marginRight: 3 }, children: arrowGlyph(diff) }), deltaText] }), _jsx("span", { className: "clui-kpi-delta-muted", children: compareLabel })] }))] }), trend && trend.length > 1 && (_jsx("div", { className: "clui-kpi-spark", style: { width: 84, flexShrink: 0 }, "aria-hidden": true, children: _jsx(Sparkline, { data: trend, height: 30, format: format, label: label }) }))] }), footnote && _jsx("div", { className: "clui-kpi-delta clui-kpi-delta-muted", children: footnote })] }));
}
