"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useWidth } from "./core/frame.js";
import { linePath, areaPath } from "./core/path.js";
import { linearScale } from "./core/scale.js";
import { formatValue } from "./core/format.js";
import { useFormat } from "./core/provider.js";
export function Sparkline({ data, height = 28, width: fixed, color = "var(--clui-ink-3)", area = false, endDot = true, zero = false, label = "Trend", format: formatIn, className }) {
    const format = useFormat(formatIn);
    const [ref, measured] = useWidth(fixed, 120);
    const width = fixed ?? measured;
    const values = Array.isArray(data) ? data.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)) : [];
    const finite = values.filter((v) => v !== null);
    const first = finite[0];
    const last = finite[finite.length - 1];
    let low = Infinity;
    let high = -Infinity;
    for (const value of finite) {
        low = Math.min(low, value);
        high = Math.max(high, value);
    }
    const aria = finite.length
        ? `${label}: ${finite.length} points, from ${formatValue(first, format)} to ${formatValue(last, format)}, low ${formatValue(low, format)}, high ${formatValue(high, format)}.`
        : `${label}: no data.`;
    let content = null;
    if (width > 0 && finite.length > 0) {
        let lo = low;
        let hi = high;
        if (zero) {
            lo = Math.min(0, lo);
            hi = Math.max(0, hi);
        }
        if (lo === hi) {
            lo -= 1;
            hi += 1;
        }
        const pad = 3;
        const x = linearScale([0, Math.max(1, values.length - 1)], [pad, width - pad]);
        const y = linearScale([lo, hi], [height - pad, pad]);
        const pts = values.map((v, i) => (v === null ? null : [x(i), y(v)]));
        let lastI = -1;
        for (let i = values.length - 1; i >= 0; i--)
            if (values[i] !== null) {
                lastI = i;
                break;
            }
        content = (_jsxs("svg", { width: width, height: height, "aria-hidden": true, style: { display: "block", overflow: "visible" }, children: [area && _jsx("path", { d: areaPath(pts, y(Math.max(lo, Math.min(0, hi))), "linear"), style: { fill: color, opacity: 0.12 } }), _jsx("path", { d: linePath(pts), fill: "none", style: { stroke: color }, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" }), endDot && lastI >= 0 && (_jsx("circle", { cx: x(lastI), cy: y(values[lastI]), r: 3, style: { fill: "var(--clui-s1)", stroke: "var(--clui-surface)" }, strokeWidth: 1.5 }))] }));
    }
    return (_jsx("span", { ref: ref, className: ["clui", className].filter(Boolean).join(" "), role: "img", "aria-label": aria, style: { display: "block", width: fixed ?? "100%", height, minWidth: 40 }, children: content }));
}
