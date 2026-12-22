import type { Row } from "./core/data.js";
import type { ReactElement } from "react";
import { type BarChartBaseProps, type FloatingBarRange } from "./core/bars.js";
export interface HorizontalBarChartProps<T extends object = Row> extends Omit<BarChartBaseProps<T>, "series"> {
    value?: string;
    y: string;
    label?: string;
}
export interface HorizontalBarChartProps<T extends object = Row> {
    floating?: FloatingBarRange;
}
export type FloatingHorizontalBarChartProps<T extends object = Row> = Omit<HorizontalBarChartProps<T>, "y" | "floating"> & {
    y?: string;
    floating: FloatingBarRange;
};
export declare function HorizontalBarChart<T extends object = Row>(props: Omit<HorizontalBarChartProps<T>, "y"> & {
    value: string;
    y?: string;
}): ReactElement;
export declare function HorizontalBarChart<T extends object = Row>(props: HorizontalBarChartProps<T>): ReactElement;
export declare function HorizontalBarChart<T extends object = Row>(props: FloatingHorizontalBarChartProps<T>): ReactElement;
