import { expect, it } from "vitest";
import { formatDelta, formatValue } from "../../../charts/core/format";

it.each(["fa-IR", "ar-EG", "bn-BD"])("E2A-4 preserves signs and compact suffixes in %s", (locale) => {
  expect(formatValue(-5, { locale })).toContain("−");
  expect(formatDelta(5, { locale })).toContain("+");
  expect(formatValue(-0.1, { locale, decimals: 0 })).not.toContain("−");
  const suffix = new Intl.NumberFormat(locale, { notation: "compact" }).formatToParts(1e6).find((p) => p.type === "compact")?.value;
  expect(formatValue(1e6, { locale, compact: true })).toContain(suffix);
});
