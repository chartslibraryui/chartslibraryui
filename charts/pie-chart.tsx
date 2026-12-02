"use client";
// pie-chart.tsx · ChartslibraryUI 1.3.1 · MIT License · https://chartslibraryui.com

import { DonutChart, type DonutChartProps } from "./donut-chart";

export type PieChartProps = Omit<DonutChartProps, "innerRadius" | "centerLabel" | "centerCaption">;

/**
 * Two to five parts of one whole. If readers need to compare parts precisely, or there are more than five, use a
 * horizontal bar chart: angles are harder to compare than lengths.
 */
export function PieChart({ maxSlices = 5, ...props }: PieChartProps) {
  return <DonutChart {...props} maxSlices={maxSlices} innerRadius={0} centerLabel={null} />;
}
