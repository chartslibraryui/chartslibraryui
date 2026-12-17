import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FrameProps } from "./core/frame.js";
export interface LikertChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    responses: string[];
    responseLabels?: string[];
    sort?: "none" | "net";
    netLabel?: string;
    showNet?: boolean;
}
export declare function LikertChart<T extends object = Row>(props: LikertChartProps<T>): ReactElement;
