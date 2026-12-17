import type { ReactNode } from "react";
import { type Favorable } from "./core/color.js";
import { type FormatInput } from "./core/format.js";
import { type ChartWords } from "./core/words.js";
export interface KpiTileProps {
    words?: Partial<ChartWords>;
    label: string;
    value: number | null | undefined;
    format?: FormatInput;
    compare?: number | null;
    compareLabel?: string;
    favorable?: Favorable;
    delta?: "absolute" | "relative" | "both" | "none";
    trend?: (number | null)[];
    footnote?: ReactNode;
    className?: string;
    status?: "forecast" | "partial";
}
export declare function KpiTile({ label, value, format: formatIn, compare, compareLabel, favorable, delta: deltaMode, trend, footnote, className, status, words }: KpiTileProps): import("react").JSX.Element;
