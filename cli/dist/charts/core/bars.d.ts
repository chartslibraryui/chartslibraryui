import { type LabelMode } from "./axis.js";
import { type Favorable } from "./color.js";
import { type Row } from "./data.js";
import { type FormatInput } from "./format.js";
import { type FrameProps } from "./frame.js";
import { type Drilldown } from "./drilldown.js";
import { type Reference, type SeriesInput } from "./series.js";
import { type PointRanges } from "./point-ranges.js";
export interface BarChartBaseProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    series: SeriesInput[];
    format?: FormatInput;
    highlight?: string | string[];
    highlightBy?: string;
    labelMode?: LabelMode;
    sort?: "none" | "asc" | "desc";
    labels?: boolean | "auto";
    partialFrom?: string;
    forecastFrom?: string;
    references?: Reference[];
    pointRanges?: PointRanges;
    colorBySign?: boolean;
    favorable?: Favorable;
    legend?: boolean;
    maxBarSize?: number;
    drilldown?: Drilldown<T>;
    patterns?: boolean;
    height?: number;
}
export interface BarChartBaseProps<T extends object = Row> {
    liveWindow?: number;
    yDomain?: [number | null, number | null];
    yLabel?: string;
}
export type BarLayout = "single" | "grouped" | "stacked" | "stacked100";
export interface FloatingBarRange {
    low: string;
    high: string;
}
type BarsProps = BarChartBaseProps & {
    layout: BarLayout;
    orientation: "vertical" | "horizontal";
    summaryName?: string;
    showNet?: boolean;
    floating?: FloatingBarRange;
};
export declare function BarsChart({ drilldown, ...props }: BarsProps): import("react").JSX.Element;
export {};
