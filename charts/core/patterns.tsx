/**
 * Pattern fills: a texture per series on top of its colour, so series stay apart in print, in greyscale and for
 * readers who can't tell the colours apart. The first series stays solid; the others get diagonal lines, dots,
 * crosses… in the order below. The same texture is drawn in the legend swatch, so the key still matches.
 */
import type { CSSProperties } from "react";
// core/patterns.tsx · ChartslibraryUI 1.14.1 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading

export const PATTERN_KINDS = ["solid", "diagonal", "dots", "horizontal", "cross", "vertical", "back-diagonal", "grid"] as const;
export type PatternKind = (typeof PATTERN_KINDS)[number];

export const patternOf = (index: number): PatternKind => PATTERN_KINDS[index % PATTERN_KINDS.length];

/** The texture's ink: the chart background, so a pattern reads as gaps in the colour in light and dark mode. */
const INK = "var(--clui-surface)";

function marks(kind: PatternKind) {
  switch (kind) {
    case "diagonal":
    case "back-diagonal":
    case "vertical":
      return <path d="M2 -1V7" style={{ stroke: INK, strokeWidth: 1.6 }} />;
    case "horizontal":
      return <path d="M-1 2H7" style={{ stroke: INK, strokeWidth: 1.6 }} />;
    case "dots":
      return <circle cx={3} cy={3} r={1.25} style={{ fill: INK }} />;
    case "cross":
    case "grid":
      return <path d="M3 -1V7M-1 3H7" style={{ stroke: INK, strokeWidth: 1.2 }} />;
    default:
      return null;
  }
}

const ROTATE: Partial<Record<PatternKind, string>> = { diagonal: "rotate(45)", "back-diagonal": "rotate(-45)", cross: "rotate(45)" };

/** One <pattern> per series, ids `${id}-${index}`. Put it inside the chart's <svg>. */
export function PatternDefs({ id, colors }: { id: string; colors: string[] }) {
  return (
    <defs>
      {colors.map((color, i) => (
        <pattern key={i} id={`${id}-${i}`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform={ROTATE[patternOf(i)]}>
          <rect width={6} height={6} style={{ fill: color }} />
          {marks(patternOf(i))}
        </pattern>
      ))}
    </defs>
  );
}

export const patternFill = (id: string, index: number) => (patternOf(index) === "solid" ? null : `url(#${id}-${index})`);

/** The same texture as a CSS background, for legend swatches (HTML, not SVG). */
export function patternBackground(color: string, index: number): CSSProperties {
  const ink = "var(--clui-surface)";
  switch (patternOf(index)) {
    case "diagonal":
      return { background: `repeating-linear-gradient(45deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
    case "back-diagonal":
      return { background: `repeating-linear-gradient(-45deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
    case "horizontal":
      return { background: `repeating-linear-gradient(0deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
    case "vertical":
      return { background: `repeating-linear-gradient(90deg, ${color} 0 3px, ${ink} 3px 4.5px)` };
    case "dots":
      return { background: `radial-gradient(${ink} 1px, transparent 1.3px) 0 0 / 4px 4px, ${color}` };
    case "cross":
    case "grid":
      return {
        background: `repeating-linear-gradient(0deg, transparent 0 3px, ${ink} 3px 4px), repeating-linear-gradient(90deg, ${color} 0 3px, ${ink} 3px 4px)`,
      };
    default:
      return { background: color };
  }
}
