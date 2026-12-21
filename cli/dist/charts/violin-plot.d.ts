import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface ViolinPlotProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    group: string;
    value: string;
    format?: FormatInput;
    box?: boolean;
    points?: boolean;
    zero?: boolean;
}
export declare function ViolinPlot<T extends object = Row>(props: ViolinPlotProps<T>): ReactElement;
