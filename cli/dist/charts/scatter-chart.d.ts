import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface ScatterChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    y: string;
    size?: string;
    group?: string;
    name?: string;
    xLabel?: string;
    yLabel?: string;
    xFormat?: FormatInput;
    format?: FormatInput;
    yFormat?: FormatInput;
    sizeFormat?: FormatInput;
    labelPoints?: string[];
    xRef?: number;
    yRef?: number;
    trend?: boolean;
    zero?: boolean;
    highlight?: string[];
}
export interface ScatterChartProps<T extends object = Row> {
    xDomain?: [number | null, number | null];
    yDomain?: [number | null, number | null];
    xScale?: "linear" | "log";
    yScale?: "linear" | "log";
}
export declare function ScatterChart<T extends object = Row>(props: ScatterChartProps<T>): ReactElement;
export declare function linearFit(points: {
    x: number;
    y: number;
}[]): {
    slope: number;
    intercept: number;
    r: number;
} | null;
