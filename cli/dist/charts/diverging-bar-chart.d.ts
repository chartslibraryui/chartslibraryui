import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps } from "./core/bars.js";
export interface DivergingBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series" | "colorBySign"> {
    value?: string;
    y: string;
    label?: string;
}
export declare function DivergingBarChart<T extends object = Row>(props: Omit<DivergingBarChartProps<T>, "y"> & {
    value: string;
    y?: string;
}): ReactElement;
export declare function DivergingBarChart<T extends object = Row>(props: DivergingBarChartProps<T>): ReactElement;
