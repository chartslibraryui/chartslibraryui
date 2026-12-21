import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
import { type Drilldown } from "./core/drilldown.js";
export interface DonutChartProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    label: string;
    value: string;
    format?: FormatInput;
    maxSlices?: number;
    centerLabel?: string | null;
    centerCaption?: string;
    innerRadius?: number;
    highlight?: string | string[];
    otherLabel?: string;
}
export interface DonutChartProps<T extends object = Row> {
    drilldown?: Drilldown<T>;
}
export declare function DonutChart<T extends object = Row>(props: DonutChartProps<T>): ReactElement;
