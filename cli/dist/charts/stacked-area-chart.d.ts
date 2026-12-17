import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type SeriesChartProps } from "./core/series.js";
export interface StackedAreaChartProps<T extends object = Row> extends Omit<SeriesChartProps<T>, "zero" | "highlight"> {
    normalize?: boolean;
}
export declare function StackedAreaChart<T extends object = Row>(props: StackedAreaChartProps<T>): ReactElement;
