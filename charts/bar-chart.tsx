"use client";
// bar-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps, type FloatingBarRange } from "./core/bars";

export interface BarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
  /** Key of the value. */
  value?: string;
  /** Older name for `value`.
   * @aliasFor value
   */
  y: string;
  /** Name of the measure (tooltip, table). */
  label?: string;
}

// Keep MCP's first declaration stable.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export interface BarChartProps<T extends object = Row> {
  /** Row keys at the two ends of each floating bar. Omit y in this mode. */
  floating?: FloatingBarRange;
}

export type FloatingBarChartProps<T extends object = Row> = Omit<BarChartProps<T>, "y" | "floating"> & {
  y?: string;
  floating: FloatingBarRange;
};

/**
 * Columns for one measure across categories or periods. Always starts at zero. Use `highlight` to point at the
 * bars that matter and `partialFrom` to mark an incomplete period.
 */
export function BarChart<T extends object = Row>(props: Omit<BarChartProps<T>, "y"> & { value: string; y?: string }): ReactElement;
export function BarChart<T extends object = Row>(props: BarChartProps<T>): ReactElement;
export function BarChart<T extends object = Row>(props: FloatingBarChartProps<T>): ReactElement;
export function BarChart({ value, y, floating, label, ...props }: Omit<BarChartProps, "y" | "floating"> & { y?: string; floating?: FloatingBarRange }) {
  const key = floating?.high ?? value ?? y ?? "";
  return (
    <BarsChart
      layout="single"
      orientation="vertical"
      summaryName="Column chart"
      {...props}
      floating={floating}
      series={[{ key, label: label ?? (floating ? "Range" : key) }]}
    />
  );
}
