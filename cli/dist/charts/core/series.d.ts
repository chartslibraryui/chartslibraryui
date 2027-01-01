import { type PointRanges } from "./point-ranges.js";
import { type RangePreset } from "./brush.js";
import { type Issue, type Row } from "./data.js";
import { type DateGrain, type FormatInput } from "./format.js";
import { type FrameProps } from "./frame.js";
import { type Curve } from "./path.js";
export interface SeriesDef {
    key: string;
    label?: string;
    color?: string;
    dashed?: boolean;
    axis?: "left" | "right";
}
export type SeriesInput = string | SeriesDef;
export interface Reference {
    value: number;
    to?: number;
    label?: string;
}
export interface ChartEvent {
    x: string | number | Date;
    label?: string;
}
export interface SeriesChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x: string;
    series: SeriesInput[];
    xType?: "category" | "time";
    grain?: DateGrain;
    format?: FormatInput;
    curve?: Curve;
    highlight?: string | string[];
    highlightX?: string | number | Date | (string | number | Date)[];
    forecastFrom?: string | number | Date;
    partialFrom?: string | number | Date;
    zero?: boolean;
    yDomain?: [number | null, number | null];
    yScale?: "linear" | "log";
    rightFormat?: FormatInput;
    rightDomain?: [number | null, number | null];
    rightZero?: boolean;
    references?: Reference[];
    markers?: boolean;
    endLabels?: boolean;
    legend?: boolean;
    toggleable?: boolean;
    brush?: boolean;
    onRangeChange?: (range: SeriesRange) => void;
    ranges?: boolean | RangePreset[];
    events?: ChartEvent[];
    gradient?: boolean;
}
export interface SeriesChartProps<T extends object = Row> {
    liveWindow?: number;
    plotZoom?: boolean;
    labels?: boolean;
    yLabel?: string;
    rightLabel?: string;
    pointLabels?: boolean;
}
export interface SeriesRange {
    start: number;
    end: number;
    from: unknown;
    to: unknown;
}
export type SeriesKind = "line" | "area" | "stacked" | "stacked100" | "stream";
export declare function normalizeSeries(series: SeriesInput[]): SeriesDef[];
export declare function SeriesChart(props: SeriesChartProps & {
    kind: SeriesKind;
    pointRanges?: PointRanges;
    summaryName?: string;
    extraIssues?: Issue[];
}): import("react").JSX.Element;
