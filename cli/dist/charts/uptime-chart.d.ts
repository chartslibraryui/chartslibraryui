import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type FrameProps } from "./core/frame.js";
export type UptimeStatus = "up" | "degraded" | "down" | "none";
export interface UptimeChartProps<T extends object = Row> extends FrameProps<T> {
    onSelect?: FrameProps<T>["onSelect"];
    data: T[];
    label: string;
    x: string;
    value?: string;
    status?: string;
    degradedBelow?: number;
    downBelow?: number;
    target?: number;
}
export declare function UptimeChart<T extends object = Row>(props: UptimeChartProps<T>): ReactElement;
