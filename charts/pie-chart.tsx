"use client";
// pie-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { DonutChart, type DonutChartProps } from "./donut-chart";

export type PieChartProps<T extends object = Row> = Omit<DonutChartProps<T>, "innerRadius" | "centerLabel" | "centerCaption">;

/**
 * Two to five parts of one whole. If readers need to compare parts precisely, or there are more than five, use a
 * horizontal bar chart: angles are harder to compare than lengths.
 */
export function PieChart<T extends object = Row>(props: PieChartProps<T>): ReactElement;
export function PieChart({ maxSlices = 5, ...props }: PieChartProps) {
  return <DonutChart {...props} maxSlices={maxSlices} innerRadius={0} centerLabel={null} />;
}
