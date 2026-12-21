import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface HistogramProps<T extends object = Row> extends FrameProps {
    onSelect?: FrameProps["onSelect"];
    data: (number | null)[] | T[];
    value?: string;
    bins?: number;
    binWidth?: number;
    format?: FormatInput;
    marker?: "median" | "mean" | "none";
    countLabel?: string;
}
interface Bin {
    x0: number;
    x1: number;
    count: number;
}
export declare function binValues(values: number[], opts: {
    bins?: number;
    binWidth?: number;
}): Bin[];
export declare function Histogram<T extends object = Row>(props: HistogramProps<T>): ReactElement;
export {};
