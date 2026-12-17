import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps, type FloatingBarRange } from "./core/bars.js";
export interface BarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
    y: string;
    label?: string;
}
export interface BarChartProps<T extends object = Row> {
    floating?: FloatingBarRange;
}
export type FloatingBarChartProps<T extends object = Row> = Omit<BarChartProps<T>, "y" | "floating"> & {
    y?: string;
    floating: FloatingBarRange;
};
export declare function BarChart<T extends object = Row>(props: BarChartProps<T>): ReactElement;
export declare function BarChart<T extends object = Row>(props: FloatingBarChartProps<T>): ReactElement;
