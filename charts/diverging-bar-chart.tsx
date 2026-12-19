"use client";
// diverging-bar-chart.tsx · ChartslibraryUI 1.12.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface DivergingBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series" | "colorBySign"> {
  /** Key of the signed value in each row. */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

/**
 * Positive and negative values either side of zero: change by region, variance by line item, net sentiment.
 * Colour follows `favorable` ("up" or "down"), not the sign, so a fall in cost reads as good.
 */
export function DivergingBarChart<T extends object = Row>(props: DivergingBarChartProps<T>): ReactElement;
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
