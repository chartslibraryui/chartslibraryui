import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps } from "./core/bars.js";
export interface HorizontalBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
    y: string;
    label?: string;
}
export declare function HorizontalBarChart<T extends object = Row>(props: HorizontalBarChartProps<T>): ReactElement;
