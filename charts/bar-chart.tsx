"use client";
// bar-chart.tsx · ChartslibraryUI 1.10.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface BarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
  /** Key of the value. */
  y: string;
  /** Name of the measure (tooltip, table). */
  label?: string;
}

/**
 * Columns for one measure across categories or periods. Always starts at zero. Use `highlight` to point at the
 * bars that matter and `partialFrom` to mark an incomplete period.
 */
export function BarChart<T extends object = Row>(props: BarChartProps<T>): ReactElement;
export function BarChart({ y, label, ...props }: BarChartProps) {
  return (
    <BarsChart
      layout="single"
      orientation="vertical"
      summaryName="Column chart"
      {...props}
      series={[{ key: y, label: label ?? y }]}
    />
  );
}
