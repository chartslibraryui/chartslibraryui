import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface LollipopChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    value: string;
    format?: FormatInput;
    sort?: "none" | "asc" | "desc";
    highlight?: string | string[];
    reference?: {
        value: number;
        label: string;
    };
    labels?: boolean;
    showValues?: boolean;
}
export declare function LollipopChart<T extends object = Row>(props: LollipopChartProps<T>): ReactElement;
