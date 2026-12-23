"use client";
// core/provider.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

/**
 * App-wide chart settings as a React context: locale and currency for every chart's numbers, and optionally
 * translated words. Wrap your app (or one page) once:
 *
 *   // in app/layout.tsx, with ChartsProvider imported from components/charts/core/provider
 *   <ChartsProvider locale="de-DE" currency="EUR">…</ChartsProvider>
 *
 * Providers nest: an inner one overrides only what it sets. A chart's own `format` (with its own locale or
 * currency) always wins. Safe with server rendering and with several locales on one server.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { applyFormatDefaults, localeOf, type FormatDefaults, type FormatInput } from "./format";
import { ChartWordsProvider, type ChartWords } from "./words";

const NONE: FormatDefaults = {};
const ConfigContext = createContext<FormatDefaults>(NONE);

export interface ChartsProviderProps {
  /** BCP 47 locale for numbers, e.g. "de-DE". Default "en-US". */
  locale?: string;
  /** ISO 4217 code used by "currency" formats, e.g. "EUR". Default "USD". */
  currency?: string;
  /** The charts' own words ("Total", "Forecast", "Table"…), translated. See ChartWordsProvider. */
  words?: Partial<ChartWords>;
  children: ReactNode;
}

export function ChartsProvider({ locale, currency, words, children }: ChartsProviderProps) {
  const parent = useContext(ConfigContext);
  const loc = locale ?? parent.locale;
  const cur = currency ?? parent.currency;
  const value = useMemo<FormatDefaults>(() => (loc || cur ? { locale: loc, currency: cur } : NONE), [loc, cur]);
  return (
    <ConfigContext.Provider value={value}>
      {words ? <ChartWordsProvider words={words}>{children}</ChartWordsProvider> : children}
    </ConfigContext.Provider>
  );
}

/** The locale and currency in effect (from the nearest ChartsProvider), or {} outside one. */
export function useChartsConfig(): FormatDefaults {
  return useContext(ConfigContext);
}

/** A chart's format with the provider's locale and currency filled in where the format doesn't set them. */
export function useFormat(input: FormatInput): FormatInput;
export function useFormat(input?: FormatInput): FormatInput | undefined;
export function useFormat(input?: FormatInput): FormatInput | undefined {
  const cfg = useContext(ConfigContext);
  return useMemo(() => applyFormatDefaults(input, cfg), [input, cfg]);
}

/**
 * The locale for a chart's own numbers (shares, counts, % changes): the one its `format` sets, else the
 * provider's. Undefined means en-US (or setFormatDefaults).
 */
export function useLocale(format?: FormatInput): string | undefined {
  const cfg = useContext(ConfigContext);
  return localeOf(format) ?? cfg.locale;
}
