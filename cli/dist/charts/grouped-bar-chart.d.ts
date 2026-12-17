import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps } from "./core/bars.js";
export interface GroupedBarChartProps<T extends object = Row> extends BarChartBaseProps<T> {
    orientation?: "vertical" | "horizontal";
}
export declare function GroupedBarChart<T extends object = Row>(props: GroupedBarChartProps<T>): ReactElement;
