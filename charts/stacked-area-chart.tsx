"use client";
// stacked-area-chart.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { SeriesChart, type SeriesChartProps } from "./core/series";

export interface StackedAreaChartProps<T extends object = Row> extends Omit<SeriesChartProps<T>, "zero" | "highlight"> {
  /** Show each series as a share of the total (100% stacked). */
  normalize?: boolean;
}

/**
 * A total over time and what it is made of. Negative values are rejected because they can't be stacked honestly.
 * A missing value in any series leaves a gap for the whole column rather than a misleading total.
 */
export function StackedAreaChart<T extends object = Row>(props: StackedAreaChartProps<T>): ReactElement;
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
