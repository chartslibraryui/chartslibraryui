"use client";
// diverging-bar-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface DivergingBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series" | "colorBySign"> {
  /** Key of the signed value in each row. */
  value?: string;
  /** Older name for `value`.
   * @aliasFor value
   */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

/**
 * Positive and negative values either side of zero: change by region, variance by line item, net sentiment.
 * Colour follows `favorable` ("up" or "down"), not the sign, so a fall in cost reads as good.
 */
export function DivergingBarChart<T extends object = Row>(props: Omit<DivergingBarChartProps<T>, "y"> & { value: string; y?: string }): ReactElement;
export function DivergingBarChart<T extends object = Row>(props: DivergingBarChartProps<T>): ReactElement;
export function DivergingBarChart({ value, y: legacyY, label, sort = "desc", favorable = "up", ...props }: Omit<DivergingBarChartProps, "y"> & { y?: string }) {
  const y = value ?? legacyY ?? "";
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
