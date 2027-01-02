export type FormatKind = "number" | "integer" | "currency" | "percent" | "pp";
export interface FormatSpec {
    kind?: FormatKind;
    compact?: boolean | "auto";
    decimals?: number;
    currency?: string;
    unit?: string;
    signed?: boolean;
    locale?: string;
}
export type FormatPreset = FormatKind | "compact" | "currency-compact";
export type FormatInput = FormatPreset | FormatSpec | ((value: number) => string);
export type FormatContext = "axis" | "label" | "tooltip" | "table";
export interface FormatDefaults {
    locale?: string;
    currency?: string;
}
export declare function setFormatDefaults(d: FormatDefaults): void;
export declare const formatDefaults: () => FormatDefaults;
export declare function resolveFormat(input?: FormatInput): FormatSpec | ((value: number) => string);
export declare function applyFormatDefaults(input: FormatInput | undefined, d: FormatDefaults): FormatInput | undefined;
interface Magnitude {
    divisor: number;
    suffix: string;
}
export interface FormatOptions {
    context?: FormatContext;
    signed?: boolean;
    magnitude?: Magnitude;
    decimals?: number;
    trim?: boolean;
}
export declare function formatValue(value: number | null | undefined, input?: FormatInput, options?: FormatOptions): string;
export declare function tickFormatter(input: FormatInput | undefined, ticks: number[]): (v: number) => string;
export declare function logTickFormatter(input: FormatInput | undefined, ticks: number[]): (v: number) => string;
export declare function labelFormatter(input: FormatInput | undefined, values: (number | null | undefined)[], opts?: {
    delta?: boolean;
}): (v: number | null | undefined) => string;
export declare function formatter(input: FormatInput | undefined, context?: FormatContext): (v: number | null | undefined) => string;
export declare function formatDelta(delta: number | null | undefined, input?: FormatInput, context?: FormatContext): string;
export declare function formatChange(current: number | null | undefined, base: number | null | undefined, decimals?: number, locale?: string): string;
export declare function formatShare(share: number | null | undefined, decimals?: number, locale?: string): string;
export declare function formatUptime(share: number | null | undefined, decimals?: number, locale?: string): string;
export declare function localeOf(input: FormatInput | undefined): string | undefined;
export type DateGrain = "second" | "minute" | "hour" | "day" | "week" | "month" | "quarter" | "year";
export declare function datePart(ms: number, part: "month" | "weekday", locale?: string): string;
export declare const isClockGrain: (grain?: DateGrain) => grain is "second" | "minute" | "hour";
export declare function formatDate(ms: number, grain?: DateGrain, style?: "short" | "long", locale?: string): string;
export {};
