import { type ReactElement } from "react";
import { type Favorable } from "./core/color.js";
import { type Row } from "./core/data.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface SlopeChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    label: string;
    from: string;
    to: string;
    fromLabel?: string;
    toLabel?: string;
    format?: FormatInput;
    highlight?: string[];
    favorable?: Favorable;
    zero?: boolean;
}
export declare function SlopeChart<T extends object = Row>(props: SlopeChartProps<T>): ReactElement;
