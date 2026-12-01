"use client";
// stacked-bar-chart.tsx · ChartslibraryUI 1.3.0 · MIT License · https://chartslibraryui.com

import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface StackedBarChartProps extends BarChartBaseProps {
  /** "vertical" bars (default) or "horizontal" bars for long category names. */
  orientation?: "vertical" | "horizontal";
  /** Show each category as 100% (composition, not size). */
  normalize?: boolean;
}

/**
 * Totals and what they are made of. Positive parts stack up from zero and negative parts stack down.
 * Only the bottom segment shares a baseline, so put the series compared most often at the bottom.
 */
export function StackedBarChart({ orientation = "vertical", normalize, ...props }: StackedBarChartProps) {
  return (
    <BarsChart
      layout={normalize ? "stacked100" : "stacked"}
      orientation={orientation}
      summaryName={normalize ? "100% stacked bar chart" : "Stacked bar chart"}
      {...props}
    />
  );
}
