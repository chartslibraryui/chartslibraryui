import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface SunburstChartProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    levels: string[];
    value: string;
    format?: FormatInput;
    sort?: boolean;
    centerLabel?: string;
}
export interface SunburstChartProps<T extends object = Row> {
    drilldown?: boolean;
}
export declare function SunburstChart<T extends object = Row>(props: SunburstChartProps<T>): ReactElement;
