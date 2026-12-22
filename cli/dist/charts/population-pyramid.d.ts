import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface PopulationPyramidProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    left: string;
    right: string;
    leftLabel?: string;
    rightLabel?: string;
    format?: FormatInput;
    share?: boolean;
    order?: "bottom-up" | "top-down";
    labels?: boolean;
    showValues?: boolean;
}
export declare function PopulationPyramid<T extends object = Row>(props: PopulationPyramidProps<T>): ReactElement;
