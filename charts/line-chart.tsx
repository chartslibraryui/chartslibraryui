"use client";
// line-chart.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com

import { SeriesChart, type SeriesChartProps } from "./core/series";

export type LineChartProps = SeriesChartProps;

/**
 * Trends over time for one to four series. Missing values break the line (never interpolated).
 *
 * @example
 * <LineChart data={rows} x="month" series={[{ key: "revenue", label: "Revenue" }]} format="currency" />
 */
export function LineChart(props: LineChartProps) {
  return <SeriesChart kind="line" summaryName="line" {...props} />;
}
