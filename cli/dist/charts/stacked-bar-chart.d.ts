import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps } from "./core/bars.js";
export interface StackedBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "pointRanges"> {
    orientation?: "vertical" | "horizontal";
    normalize?: boolean;
    showNet?: boolean;
}
export declare function StackedBarChart<T extends object = Row>(props: StackedBarChartProps<T>): ReactElement;
