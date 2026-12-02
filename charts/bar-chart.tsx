"use client";
// bar-chart.tsx · ChartslibraryUI 1.3.1 · MIT License · https://chartslibraryui.com

import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface BarChartProps extends Omit<BarChartBaseProps, "series"> {
  /** Key of the value. */
  y: string;
  /** Name of the measure (tooltip, table). */
  label?: string;
}

/**
 * Columns for one measure across categories or periods. Always starts at zero. Use `highlight` to point at the
 * bars that matter and `partialFrom` to mark an incomplete period.
 */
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
