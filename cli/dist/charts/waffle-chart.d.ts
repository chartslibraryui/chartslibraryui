import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface WaffleChartProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    label: string;
    value: string;
    total?: number;
    format?: FormatInput;
    grid?: number;
    remainderLabel?: string;
}
export declare function WaffleChart<T extends object = Row>(props: WaffleChartProps<T>): ReactElement;
