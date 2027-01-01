import { type PointerEvent } from "react";
export type BrushRange = readonly [start: number, end: number];
export declare function useBrushRange(n: number, enabled: boolean, onChange?: (r: BrushRange) => void): {
    range: BrushRange;
    zoomed: boolean;
    setRange: (r: BrushRange | null) => void;
};
export declare function usePlotZoom(enabled: boolean, points: number[], left: number, right: number, range: BrushRange, count: number, onChange: ((range: BrushRange | null) => void) | undefined): {
    target: import("react").RefObject<SVGRectElement | null>;
    selection: BrushRange | null;
    enabled: boolean;
    pointerDown: (e: PointerEvent<SVGRectElement>) => boolean;
    pointerMove: (e: PointerEvent<SVGRectElement>) => boolean;
    finish: (e: PointerEvent<SVGRectElement>, cancelled?: boolean) => void;
    keyboard: (inward: boolean, active: number | null) => boolean;
};
export type RangePreset = "1W" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "2Y" | "3Y" | "5Y" | "All";
export declare const DEFAULT_PRESETS: RangePreset[];
export declare function presetRange(times: number[], preset: RangePreset): BrushRange | null;
export declare function Brush({ n, times, values, left, right, range, onChange, xLabel, }: {
    n: number;
    times: number[] | null;
    values: (number | null)[];
    left: number;
    right: number;
    range: BrushRange;
    onChange: (r: BrushRange | null) => void;
    xLabel: (i: number) => string;
}): import("react").JSX.Element;
export declare function BrushControls({ times, values, left, right, range, zoomed, onChange, xLabel, presets, reset, showReset }: {
    times: number[] | null;
    values: (number | null)[];
    left: number;
    right: number;
    range: BrushRange;
    zoomed: boolean;
    onChange: (r: BrushRange | null) => void;
    xLabel: (i: number) => string;
    presets: {
        label: string;
        range: BrushRange;
    }[];
    reset: string;
    showReset: boolean;
}): import("react").JSX.Element;
export declare function rangeButtons(times: number[] | null, ranges: boolean | RangePreset[] | undefined, all: string): {
    label: string;
    range: BrushRange;
}[];
