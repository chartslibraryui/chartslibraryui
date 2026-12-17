import { type FormatInput } from "./core/format.js";
export interface SparklineProps {
    data: (number | null)[];
    height?: number;
    width?: number;
    color?: string;
    area?: boolean;
    endDot?: boolean;
    zero?: boolean;
    label?: string;
    format?: FormatInput;
    className?: string;
}
export declare function Sparkline({ data, height, width: fixed, color, area, endDot, zero, label, format: formatIn, className }: SparklineProps): import("react").JSX.Element;
