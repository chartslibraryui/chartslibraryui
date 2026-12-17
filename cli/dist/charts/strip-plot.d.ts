import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface StripPlotProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    group: string;
    value: string;
    format?: FormatInput;
    median?: boolean;
    zero?: boolean;
}
export declare function StripPlot<T extends object = Row>(props: StripPlotProps<T>): ReactElement;
