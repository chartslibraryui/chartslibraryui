"use client";
// grouped-bar-chart.tsx · ChartslibraryUI 1.0.0 · MIT License · https://chartslibraryui.com

import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface GroupedBarChartProps extends BarChartBaseProps {
  /** "vertical" bars (default) or "horizontal" bars for long category names. */
  orientation?: "vertical" | "horizontal";
}

/**
 * Two to four measures side by side per category, e.g. this year vs last year. Past four series the groups get
 * too wide to read; use small multiples instead.
 */
export function GroupedBarChart({ orientation = "vertical", ...props }: GroupedBarChartProps) {
  return <BarsChart layout="grouped" orientation={orientation} summaryName="Grouped bar chart" {...props} />;
}
