import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface BurndownChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    remaining?: string;
    completed?: string;
    scope?: string;
    format?: FormatInput;
    unit?: string;
    ideal?: boolean;
    projection?: boolean;
}
export declare function BurndownChart<T extends object = Row>(props: BurndownChartProps<T>): ReactElement;
