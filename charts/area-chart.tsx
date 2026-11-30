"use client";
// area-chart.tsx · ChartslibraryUI 1.1.0 · MIT License · https://chartslibraryui.com

import { SeriesChart, type SeriesChartProps } from "./core/series";

export type AreaChartProps = Omit<SeriesChartProps, "zero">;

/**
 * A line with a light wash down to zero, for volume over time. The y axis always includes zero.
 * For parts of a total, use StackedAreaChart instead of overlapping areas.
 */
export function AreaChart(props: AreaChartProps) {
  return <SeriesChart kind="area" summaryName="area" curve="monotone" {...props} zero />;
}
