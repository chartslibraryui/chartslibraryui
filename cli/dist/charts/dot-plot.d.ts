import { type ReactElement } from "react";
import { type Favorable } from "./core/color.js";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface DotPlotProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    value?: string;
    y: string;
    compare?: string;
    label?: string;
    compareLabel?: string;
    format?: FormatInput;
    sort?: "none" | "asc" | "desc";
    favorable?: Favorable;
    zero?: boolean;
    labels?: boolean;
}
export declare function DotPlot<T extends object = Row>(props: Omit<DotPlotProps<T>, "y"> & {
    value: string;
    y?: string;
}): ReactElement;
export declare function DotPlot<T extends object = Row>(props: DotPlotProps<T>): ReactElement;
