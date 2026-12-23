"use client";
// area-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { SeriesChart, type SeriesChartProps } from "./core/series";

export type AreaChartProps<T extends object = Row> = Omit<SeriesChartProps<T>, "zero">;

/**
 * A line with a light wash down to zero, for volume over time. The y axis always includes zero.
 * For parts of a total, use StackedAreaChart instead of overlapping areas.
 */
export function AreaChart<T extends object = Row>(props: AreaChartProps<T>): ReactElement;
export function AreaChart(props: AreaChartProps) {
  return <SeriesChart kind="area" summaryName="area" curve="monotone" {...props} zero />;
}
