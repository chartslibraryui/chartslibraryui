"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function DivergingBarChart({ value, y: legacyY, label, sort = "desc", favorable = "up", ...props }) {
    const y = value ?? legacyY ?? "";
    return (_jsx(BarsChart, { layout: "single", orientation: "horizontal", summaryName: "Diverging bar chart", sort: sort, favorable: favorable, ...props, colorBySign: true, series: [{ key: y, label: label ?? y }] }));
}
