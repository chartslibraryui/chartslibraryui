"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { SeriesChart } from "./core/series.js";
export function StepLineChart(props) {
    return _jsx(SeriesChart, { kind: "line", summaryName: "step line", markers: false, ...props, curve: "step" });
}
