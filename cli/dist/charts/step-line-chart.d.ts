import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import type { LineChartProps } from "./line-chart.js";
export type StepLineChartProps<T extends object = Row> = Omit<LineChartProps<T>, "curve">;
export declare function StepLineChart<T extends object = Row>(props: StepLineChartProps<T>): ReactElement;
