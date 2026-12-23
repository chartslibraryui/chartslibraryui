export {};
// core/indicators.ts · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/**
 * Technical indicators for price series. Pure functions over closing prices: each returns one value per input row,
 * null where there is not enough history yet (never a made-up zero).
 */

export type Series = (number | null)[];

/** Simple moving average over `period` rows. */
export function sma(values: number[], period: number): Series {
  const out: Series = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

/** Exponential moving average, seeded with the SMA of the first `period` rows. */
export function ema(values: number[], period: number): Series {
  const out: Series = [];
  const k = 2 / (period + 1);
  let prev: number | null = null;
  let seed = 0;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      seed += values[i];
      out.push(null);
    } else if (i === period - 1) {
      seed += values[i];
      prev = seed / period;
      out.push(prev);
    } else {
      prev = values[i] * k + prev! * (1 - k);
      out.push(prev);
    }
  }
  return out;
}

/** Bollinger bands: SMA ± k population standard deviations. */
export function bollinger(values: number[], period = 20, k = 2): { mid: Series; upper: Series; lower: Series } {
  const mid = sma(values, period);
  const upper: Series = [];
  const lower: Series = [];
  for (let i = 0; i < values.length; i++) {
    const m = mid[i];
    if (m === null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    let v = 0;
    for (let j = i - period + 1; j <= i; j++) v += (values[j] - m) ** 2;
    const sd = Math.sqrt(v / period);
    upper.push(m + k * sd);
    lower.push(m - k * sd);
  }
  return { mid, upper, lower };
}

/** Relative strength index (Wilder's smoothing), 0–100. */
export function rsi(values: number[], period = 14): Series {
  const out: Series = values.map(() => null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d > 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  const val = () => (loss === 0 ? (gain === 0 ? 50 : 100) : 100 - 100 / (1 + gain / loss));
  out[period] = val();
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    gain = (gain * (period - 1) + Math.max(0, d)) / period;
    loss = (loss * (period - 1) + Math.max(0, -d)) / period;
    out[i] = val();
  }
  return out;
}

/** MACD: EMA(fast) − EMA(slow), its EMA(signal), and the histogram (macd − signal). */
export function macd(values: number[], fast = 12, slow = 26, signal = 9): { macd: Series; signal: Series; histogram: Series } {
  const f = ema(values, fast);
  const s = ema(values, slow);
  const line: Series = values.map((_, i) => (f[i] === null || s[i] === null ? null : f[i]! - s[i]!));
  const start = line.findIndex((v) => v !== null);
  const sig: Series = values.map(() => null);
  if (start >= 0) {
    const tail = ema(line.slice(start) as number[], signal);
    tail.forEach((v, j) => (sig[start + j] = v));
  }
  const hist: Series = line.map((v, i) => (v === null || sig[i] === null ? null : v - sig[i]!));
  return { macd: line, signal: sig, histogram: hist };
}

/** Indicator names accepted by the candlestick chart: moving averages with their period, bands, oscillators. */
export type Indicator = `sma${number}` | `ema${number}` | "bollinger" | "rsi" | "macd";

export interface OverlayLine {
  key: string;
  label: string;
  values: Series;
  /** Bands are drawn as a light fill between two lines. */
  band?: { upper: Series; lower: Series };
}

/** Parse "sma20" / "ema50" / "bollinger" into price-panel overlays. Unknown names are returned in `unknown`. */
export function priceOverlays(closes: number[], list: Indicator[]): { overlays: OverlayLine[]; unknown: string[] } {
  const overlays: OverlayLine[] = [];
  const unknown: string[] = [];
  for (const name of list) {
    const m = /^(sma|ema)(\d+)$/.exec(name);
    if (m) {
      const p = Number(m[2]);
      if (p < 2) {
        unknown.push(name);
        continue;
      }
      overlays.push({ key: name, label: `${m[1].toUpperCase()} ${p}`, values: m[1] === "sma" ? sma(closes, p) : ema(closes, p) });
    } else if (name === "bollinger") {
      const b = bollinger(closes);
      overlays.push({ key: name, label: "Bollinger 20, 2σ", values: b.mid, band: { upper: b.upper, lower: b.lower } });
    } else if (name !== "rsi" && name !== "macd") unknown.push(name);
  }
  return { overlays, unknown };
}
