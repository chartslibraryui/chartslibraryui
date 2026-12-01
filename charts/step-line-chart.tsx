"use client";
// step-line-chart.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com

import { SeriesChart, type SeriesChartProps } from "./core/series";

export type StepLineChartProps = Omit<SeriesChartProps, "curve">;

/**
 * A value that changes on a date and holds until the next change: prices, plan tiers, rates, headcount.
 * Each step is drawn at the point of change ("step after").
 */
export function StepLineChart(props: StepLineChartProps) {
  return <SeriesChart kind="line" summaryName="step line" markers={false} {...props} curve="step" />;
}
