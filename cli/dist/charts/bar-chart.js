"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function BarChart({ value, y, floating, label, ...props }) {
    const key = floating?.high ?? value ?? y ?? "";
    return (_jsx(BarsChart, { layout: "single", orientation: "vertical", summaryName: "Column chart", ...props, floating: floating, series: [{ key, label: label ?? (floating ? "Range" : key) }] }));
}
