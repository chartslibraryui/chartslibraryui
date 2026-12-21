import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FrameProps } from "./core/frame.js";
export interface ConfusionMatrixProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    actual: string;
    predicted: string;
    count?: string;
    classes?: string[];
    normalize?: "row" | "none";
}
export declare function ConfusionMatrix<T extends object = Row>(props: ConfusionMatrixProps<T>): ReactElement;
