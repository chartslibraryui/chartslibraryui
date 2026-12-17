import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface RadialBarChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    value: string;
    target?: string;
    max?: number;
    format?: FormatInput;
}
export declare function RadialBarChart<T extends object = Row>(props: RadialBarChartProps<T>): ReactElement;
