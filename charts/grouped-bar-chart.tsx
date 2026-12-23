"use client";
// grouped-bar-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface GroupedBarChartProps<T extends object = Row> extends BarChartBaseProps<T> {
  /** "vertical" bars (default) or "horizontal" bars for long category names. */
  orientation?: "vertical" | "horizontal";
}

/**
 * Two to four measures side by side per category, e.g. this year vs last year. Past four series the groups get
 * too wide to read; use small multiples instead.
 */
export function GroupedBarChart<T extends object = Row>(props: GroupedBarChartProps<T>): ReactElement;
export function GroupedBarChart({ orientation = "vertical", ...props }: GroupedBarChartProps) {
  return <BarsChart layout="grouped" orientation={orientation} summaryName="Grouped bar chart" {...props} />;
}
