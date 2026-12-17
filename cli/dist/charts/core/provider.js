"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useMemo } from "react";
import { applyFormatDefaults, localeOf } from "./format.js";
import { ChartWordsProvider } from "./words.js";
const NONE = {};
const ConfigContext = createContext(NONE);
export function ChartsProvider({ locale, currency, words, children }) {
    const parent = useContext(ConfigContext);
    const loc = locale ?? parent.locale;
    const cur = currency ?? parent.currency;
    const value = useMemo(() => (loc || cur ? { locale: loc, currency: cur } : NONE), [loc, cur]);
    return (_jsx(ConfigContext.Provider, { value: value, children: words ? _jsx(ChartWordsProvider, { words: words, children: children }) : children }));
}
export function useChartsConfig() {
    return useContext(ConfigContext);
}
export function useFormat(input) {
    const cfg = useContext(ConfigContext);
    return useMemo(() => applyFormatDefaults(input, cfg), [input, cfg]);
}
export function useLocale(format) {
    const cfg = useContext(ConfigContext);
    return localeOf(format) ?? cfg.locale;
}
