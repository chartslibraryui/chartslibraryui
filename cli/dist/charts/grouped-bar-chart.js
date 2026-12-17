"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { BarsChart } from "./core/bars.js";
export function GroupedBarChart({ orientation = "vertical", ...props }) {
    return _jsx(BarsChart, { layout: "grouped", orientation: orientation, summaryName: "Grouped bar chart", ...props });
}
