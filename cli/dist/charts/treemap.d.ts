import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface TreemapProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    value: string;
    group?: string;
    format?: FormatInput;
}
interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}
export declare function squarify(values: number[], box: Rect): Rect[];
export declare function Treemap<T extends object = Row>(props: TreemapProps<T>): ReactElement;
export {};
