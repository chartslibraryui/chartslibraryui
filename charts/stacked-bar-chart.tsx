"use client";
// stacked-bar-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { BarsChart, type BarChartBaseProps } from "./core/bars";

export interface StackedBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "pointRanges"> {
  /** "vertical" bars (default) or "horizontal" bars for long category names. */
  orientation?: "vertical" | "horizontal";
  /** Show each category as 100% (composition, not size). */
  normalize?: boolean;
  /** Mark the signed net of the visible series and report it in the tooltip and exports. Requires value stacks. */
  showNet?: boolean;
}

/**
 * Totals and what they are made of. Positive parts stack up from zero and negative parts stack down.
 * Only the bottom segment shares a baseline, so put the series compared most often at the bottom.
 */
export function StackedBarChart<T extends object = Row>(props: StackedBarChartProps<T>): ReactElement;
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
