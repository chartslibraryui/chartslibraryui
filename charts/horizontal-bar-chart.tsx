"use client";
// horizontal-bar-chart.tsx · ChartslibraryUI 1.10.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface HorizontalBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
  /** Key of the value in each row (the bar length). */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

/**
 * Ranked bars with readable category labels. The default for comparing many items, or items with long names.
 * Height grows with the number of rows unless `height` is set.
 */
export function HorizontalBarChart<T extends object = Row>(props: HorizontalBarChartProps<T>): ReactElement;
export function HorizontalBarChart({ y, label, sort = "desc", ...props }: HorizontalBarChartProps) {
  return (
    <BarsChart
      layout="single"
      orientation="horizontal"
      summaryName="Bar chart"
      sort={sort}
      {...props}
      series={[{ key: y, label: label ?? y }]}
    />
  );
}
