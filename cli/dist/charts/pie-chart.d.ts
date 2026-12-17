import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type DonutChartProps } from "./donut-chart.js";
export type PieChartProps<T extends object = Row> = Omit<DonutChartProps<T>, "innerRadius" | "centerLabel" | "centerCaption">;
export declare function PieChart<T extends object = Row>(props: PieChartProps<T>): ReactElement;
