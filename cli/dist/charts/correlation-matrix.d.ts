import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FrameProps } from "./core/frame.js";
export interface CorrelationMatrixProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    columns: string[];
    labels?: Record<string, string>;
    method?: "pearson" | "spearman";
    triangle?: "lower" | "full";
    decimals?: number;
}
export declare function CorrelationMatrix<T extends object = Row>(props: CorrelationMatrixProps<T>): ReactElement;
