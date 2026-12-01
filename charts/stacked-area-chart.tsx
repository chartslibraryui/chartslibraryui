"use client";
// stacked-area-chart.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com

import { SeriesChart, type SeriesChartProps } from "./core/series";

export interface StackedAreaChartProps extends Omit<SeriesChartProps, "zero" | "highlight"> {
  /** Show each series as a share of the total (100% stacked). */
  normalize?: boolean;
}

/**
 * A total over time and what it is made of. Negative values are rejected because they can't be stacked honestly.
 * A missing value in any series leaves a gap for the whole column rather than a misleading total.
 */
export function StackedAreaChart({ normalize, ...props }: StackedAreaChartProps) {
  return (
    <SeriesChart
      kind={normalize ? "stacked100" : "stacked"}
      summaryName={normalize ? "100% stacked area" : "stacked area"}
      endLabels={false}
      {...props}
      zero
    />
  );
}
