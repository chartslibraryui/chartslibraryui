import { type ReactElement } from "react";
import { type Favorable } from "./core/color.js";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface TargetBarChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    actual: string;
    target: string;
    format?: FormatInput;
    favorable?: Favorable;
    actualLabel?: string;
    targetLabel?: string;
}
export declare function TargetBarChart<T extends object = Row>(props: TargetBarChartProps<T>): ReactElement;
