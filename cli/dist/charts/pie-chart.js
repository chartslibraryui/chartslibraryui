"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { DonutChart } from "./donut-chart.js";
export function PieChart({ maxSlices = 5, ...props }) {
    return _jsx(DonutChart, { ...props, maxSlices: maxSlices, innerRadius: 0, centerLabel: null });
}
