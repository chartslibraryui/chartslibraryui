import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface RadarSeries {
    key: string;
    label?: string;
}
export interface RadarChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    axis: string;
    series: RadarSeries[];
    format?: FormatInput;
    max?: number;
}
export declare function RadarChart<T extends object = Row>(props: RadarChartProps<T>): ReactElement;
