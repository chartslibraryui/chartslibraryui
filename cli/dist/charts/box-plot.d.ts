import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface BoxPlotProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    group: string;
    value: string;
    format?: FormatInput;
    whisker?: number;
    points?: boolean;
    zero?: boolean;
}
interface Stats {
    name: string;
    n: number;
    q1: number;
    med: number;
    q3: number;
    lo: number;
    hi: number;
    outliers: number[];
    values: number[];
}
export declare function boxStats(name: string, values: number[], whisker?: number): Stats;
export declare function BoxPlot<T extends object = Row>(props: BoxPlotProps<T>): ReactElement;
export {};
