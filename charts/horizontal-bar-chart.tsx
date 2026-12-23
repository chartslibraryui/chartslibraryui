"use client";
// horizontal-bar-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps, type FloatingBarRange } from "./core/bars";

export interface HorizontalBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
  /** Key of the value in each row (the bar length). */
  value?: string;
  /** Older name for `value`.
   * @aliasFor value
   */
  y: string;
  /** Name of the value in the legend, tooltip and table. Default: the key. */
  label?: string;
}

// Keep MCP's first declaration stable.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface HorizontalBarChartProps<T extends object = Row> {
  /** Row keys at the two ends of each floating bar. Omit y in this mode. */
  floating?: FloatingBarRange;
}

export type FloatingHorizontalBarChartProps<T extends object = Row> = Omit<HorizontalBarChartProps<T>, "y" | "floating"> & {
  y?: string;
  floating: FloatingBarRange;
};

/**
 * Ranked bars with readable category labels. The default for comparing many items, or items with long names.
 * Height grows with the number of rows unless `height` is set.
 */
export function HorizontalBarChart<T extends object = Row>(props: Omit<HorizontalBarChartProps<T>, "y"> & { value: string; y?: string }): ReactElement;
export function HorizontalBarChart<T extends object = Row>(props: HorizontalBarChartProps<T>): ReactElement;
export function HorizontalBarChart<T extends object = Row>(props: FloatingHorizontalBarChartProps<T>): ReactElement;
export function HorizontalBarChart({ value, y, floating, label, sort = "desc", ...props }: Omit<HorizontalBarChartProps, "y" | "floating"> & { y?: string; floating?: FloatingBarRange }) {
  const key = floating?.high ?? value ?? y ?? "";
  return (
    <BarsChart
      layout="single"
      orientation="horizontal"
      summaryName="Bar chart"
      sort={sort}
      {...props}
      floating={floating}
      series={[{ key, label: label ?? (floating ? "Range" : key) }]}
    />
  );
}
