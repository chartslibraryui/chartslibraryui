import { type Favorable } from "./core/color.js";
import { type FormatInput } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface GaugeChartProps extends FrameProps {
    onSelect?: FrameProps["onSelect"];
    value: number | null;
    min?: number;
    max?: number;
    target?: number;
    caption?: string;
    format?: FormatInput;
    favorable?: Favorable;
}
export declare function GaugeChart({ value, min, max: maxProp, target, caption, format: formatIn, favorable, height: hProp, ...frame }: GaugeChartProps): import("react").JSX.Element;
