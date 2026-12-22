import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface SmallMultiplesProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    facet: string;
    x: string;
    value?: string;
    y: string;
    kind?: "line" | "area" | "bar";
    format?: FormatInput;
    sharedScale?: boolean;
    minPanelWidth?: number;
    panelHeight?: number;
    highlight?: string[];
    order?: "data" | "last-desc" | "last-asc";
}
export declare function SmallMultiples<T extends object = Row>(props: Omit<SmallMultiplesProps<T>, "y"> & {
    value: string;
    y?: string;
}): ReactElement;
export declare function SmallMultiples<T extends object = Row>(props: SmallMultiplesProps<T>): ReactElement;
