import { type ReactNode } from "react";
import { type FormatDefaults, type FormatInput } from "./format.js";
import { type ChartWords } from "./words.js";
export interface ChartsProviderProps {
    locale?: string;
    currency?: string;
    words?: Partial<ChartWords>;
    children: ReactNode;
}
export declare function ChartsProvider({ locale, currency, words, children }: ChartsProviderProps): import("react").JSX.Element;
export declare function useChartsConfig(): FormatDefaults;
export declare function useFormat(input: FormatInput): FormatInput;
export declare function useFormat(input?: FormatInput): FormatInput | undefined;
export declare function useLocale(format?: FormatInput): string | undefined;
