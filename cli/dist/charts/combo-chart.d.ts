import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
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
export declare function ComboChart<T extends object = Row>(props: ComboChartProps<T>): ReactElement;
