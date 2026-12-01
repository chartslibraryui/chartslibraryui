"use client";
// horizontal-bar-chart.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com

import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface HorizontalBarChartProps extends Omit<BarChartBaseProps, "series"> {
  /** Key of the value in each row (the bar length). */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

/**
 * Ranked bars with readable category labels. The default for comparing many items, or items with long names.
 * Height grows with the number of rows unless `height` is set.
 */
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
