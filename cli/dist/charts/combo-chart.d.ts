import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
import { type Curve } from "./core/path.js";
export interface ComboMeasure {
    key: string;
    label?: string;
    format?: FormatInput;
    type?: "bar" | "line";
    zero?: boolean;
}
export interface ComboChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    top: ComboMeasure;
    bottom: ComboMeasure;
    split?: number;
    layout?: "panels" | "overlay";
}
export interface ComboChartProps<T extends object = Row> {
    series?: ComboSeries[];
    barLayout?: "grouped" | "stacked";
    format?: FormatInput;
    rightFormat?: FormatInput;
    yLabel?: string;
    rightLabel?: string;
}
export interface ComboSeries {
    key: string;
    type: "bar" | "line";
    label?: string;
    axis?: "left" | "right";
    color?: string;
    curve?: Curve;
}
export type ComboSeriesChartProps<T extends object = Row> = Omit<ComboChartProps<T>, "top" | "bottom" | "series"> & {
    top?: never;
    bottom?: never;
    series: ComboSeries[];
};
export declare function ComboChart<T extends object = Row>(props: ComboChartProps<T>): ReactElement;
export declare function ComboChart<T extends object = Row>(props: ComboSeriesChartProps<T>): ReactElement;
