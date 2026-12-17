"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function BarChart({ y, label, ...props }) {
    return (_jsx(BarsChart, { layout: "single", orientation: "vertical", summaryName: "Column chart", ...props, series: [{ key: y, label: label ?? y }] }));
}
