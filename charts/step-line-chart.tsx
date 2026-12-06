"use client";
// step-line-chart.tsx · ChartslibraryUI 1.6.0 · MIT License · Updating replaces this file: https://chartslibraryui.com/docs/upgrading

import type { Row } from "./core/data";
import type { ReactElement } from "react";
import { SeriesChart, type SeriesChartProps } from "./core/series";

export type StepLineChartProps<T extends object = Row> = Omit<SeriesChartProps<T>, "curve">;

/**
 * A value that changes on a date and holds until the next change: prices, plan tiers, rates, headcount.
 * Each step is drawn at the point of change ("step after").
 */
export function StepLineChart<T extends object = Row>(props: StepLineChartProps<T>): ReactElement;
export function StepLineChart(props: StepLineChartProps) {
  return <SeriesChart kind="line" summaryName="step line" markers={false} {...props} curve="step" />;
}
