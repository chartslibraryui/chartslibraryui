import { type ReactElement } from "react";
import { type Row } from "./core/data.js";
import { type DateGrain } from "./core/format.js";
import { type FrameProps } from "./core/frame.js";
export interface TimelineChartProps<T extends object = Row> extends FrameProps<T> {
    data: T[];
    x?: string;
    date: string;
    end?: string;
    label: string;
    lane?: string;
    today?: string | number | Date;
    grain?: DateGrain;
}
export declare function TimelineChart<T extends object = Row>(props: Omit<TimelineChartProps<T>, "date"> & {
    x: string;
    date?: string;
}): ReactElement;
export declare function TimelineChart<T extends object = Row>(props: TimelineChartProps<T>): ReactElement;
