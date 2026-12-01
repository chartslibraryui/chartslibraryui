"use client";
// diverging-bar-chart.tsx · ChartslibraryUI 1.2.0 · MIT License · https://chartslibraryui.com

import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface DivergingBarChartProps extends Omit<BarChartBaseProps, "series" | "colorBySign"> {
  /** Key of the signed value in each row. */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

/**
 * Positive and negative values either side of zero: change by region, variance by line item, net sentiment.
 * Colour follows `favorable` ("up" or "down"), not the sign, so a fall in cost reads as good.
 */
export function DivergingBarChart({ y, label, sort = "desc", favorable = "up", ...props }: DivergingBarChartProps) {
  return (
    <BarsChart
      layout="single"
      orientation="horizontal"
      summaryName="Diverging bar chart"
      sort={sort}
      favorable={favorable}
      {...props}
      colorBySign
      series={[{ key: y, label: label ?? y }]}
    />
  );
}
