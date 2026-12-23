"use client";
// line-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { PointRanges } from "./core/point-ranges";
import type { ReactElement } from "react";
import { SeriesChart, type SeriesChartProps } from "./core/series";

export type LineChartProps<T extends object = Row> = SeriesChartProps<T> & {
  /** Absolute lower and upper row keys by series key, shown as a shaded band. */
  pointRanges?: PointRanges;
};

/**
 * Trends over time for one to four series. Missing values break the line (never interpolated).
 *
 * @example
 * <LineChart data={rows} x="month" series={[{ key: "revenue", label: "Revenue" }]} format="currency" />
 */
export function LineChart<T extends object = Row>(props: LineChartProps<T>): ReactElement;
export function LineChart(props: LineChartProps) {
  return <SeriesChart kind="line" summaryName="line" {...props} />;
}
