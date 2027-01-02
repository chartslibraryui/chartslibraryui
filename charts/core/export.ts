export {};
// core/export.ts · ChartslibraryUI 1.17.0 · MIT License · Update with npx chartslibraryui update to keep your edits: https://chartslibraryui.com/docs/upgrading
/**
 * Chart image export: turns a rendered chart (its <figure>) into one standalone SVG, then optionally a PNG.
 * Works for every chart, including the parts drawn in HTML (title, legend, KPI tiles, notes): each SVG is copied with
 * its computed styles inlined, each HTML text is placed as <text> at its on-screen position, and HTML boxes with a
 * background (legend swatches, bars made of divs) become <rect>s. The toolbar, built-in hover overlays and
 * screen-reader-only text are left out. A visible custom tooltip is included.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

const SVG_PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "letter-spacing",
  "text-anchor",
  "dominant-baseline",
  "paint-order",
  "stop-color",
  "stop-opacity",
  "visibility",
];

// Buttons are controls, not content, except legend entries: they're buttons when series can be toggled, and an
// exported chart needs its legend (hidden series stay out). A sortable table header is a button too: its text is the
// column name, so only its sort arrow is left out.
const SKIP =
  ".clui-toolbar, .clui-tooltip:not([data-export]), .clui-sr, .clui-brush-row, [aria-hidden='true'].clui-skip, script, style, button:not(.clui-legend-btn, th button), th button > [aria-hidden], .clui-legend-btn[data-off]";

function skip(el: Element) {
  return el.matches(SKIP);
}

function visible(cs: CSSStyleDeclaration) {
  return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) !== 0;
}

/** Copy of an SVG element tree with every computed presentation style written inline (classes and CSS vars resolved). */
function inlineSvg(src: SVGSVGElement): SVGSVGElement {
  const copy = src.cloneNode(true) as SVGSVGElement;
  const a = [src, ...src.querySelectorAll("*")];
  const b = [copy, ...copy.querySelectorAll("*")];
  a.forEach((el, i) => {
    const out = b[i] as SVGElement;
    const cs = getComputedStyle(el);
    if (cs.display === "none") {
      out.remove();
      return;
    }
    const style = SVG_PROPS.map((p) => {
      const v = cs.getPropertyValue(p);
      return v ? `${p}:${v}` : "";
    })
      .filter(Boolean)
      .join(";");
    out.setAttribute("style", style);
    out.removeAttribute("class");
    out.removeAttribute("tabindex");
  });
  return copy;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rel(r: DOMRect, origin: DOMRect): Box {
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Lines of a (possibly wrapped) text node: words grouped by their on-screen row. */
function textLines(node: Text): { text: string; rect: DOMRect }[] {
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== "function") {
    // no per-word layout (old browsers, test DOMs): place the whole text at its element's box
    const r = node.parentElement?.getBoundingClientRect();
    return r ? [{ text: node.data.trim().replace(/\s+/g, " "), rect: r }] : [];
  }
  const raw = node.data;
  const lines: { text: string; rect: DOMRect }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  let cur: { text: string; left: number; top: number; right: number; bottom: number } | null = null;
  while ((m = re.exec(raw))) {
    range.setStart(node, m.index);
    range.setEnd(node, m.index + m[0].length);
    const r = range.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    if (cur && Math.abs(r.top - cur.top) < r.height / 2) {
      cur.text += " " + m[0];
      cur.right = r.right;
      cur.bottom = Math.max(cur.bottom, r.bottom);
    } else {
      if (cur) lines.push({ text: cur.text, rect: new DOMRect(cur.left, cur.top, cur.right - cur.left, cur.bottom - cur.top) });
      cur = { text: m[0], left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
  }
  if (cur) lines.push({ text: cur.text, rect: new DOMRect(cur.left, cur.top, cur.right - cur.left, cur.bottom - cur.top) });
  return lines;
}

function hasPaint(cs: CSSStyleDeclaration) {
  const bg = cs.backgroundColor;
  const bgOn = bg && bg !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(bg);
  const border = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none" && !/rgba\([^)]*,\s*0\)$/.test(cs.borderTopColor);
  return { bgOn, border };
}

/** The chart inside `figure` as a standalone SVG string (width/height in CSS px). */
export function chartToSvg(figure: HTMLElement): { svg: string; width: number; height: number } {
  const origin = figure.getBoundingClientRect();
  const fcs = getComputedStyle(figure);
  const surface = fcs.getPropertyValue("--clui-surface").trim() || (fcs.backgroundColor !== "rgba(0, 0, 0, 0)" ? fcs.backgroundColor : "#ffffff");
  const pad = 16;
  const parts: string[] = [];
  let maxBottom = 0;
  const grow = (b: Box) => (maxBottom = Math.max(maxBottom, b.y + b.h));

  const walk = (el: Element) => {
    if (skip(el)) return;
    const cs = getComputedStyle(el);
    if (!visible(cs)) return;
    if (el instanceof HTMLCanvasElement && el.hasAttribute("data-clui-scatter-canvas")) {
      const b = rel(el.getBoundingClientRect(), origin);
      grow(b);
      parts.push(`<image href="${el.toDataURL("image/png")}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="none"/>`);
      return;
    }
    if (el instanceof SVGSVGElement) {
      const b = rel(el.getBoundingClientRect(), origin);
      const copy = inlineSvg(el);
      copy.setAttribute("x", String(b.x));
      copy.setAttribute("y", String(b.y));
      copy.setAttribute("width", String(b.w));
      copy.setAttribute("height", String(b.h));
      copy.removeAttribute("role");
      grow(b);
      parts.push(new XMLSerializer().serializeToString(copy));
      return;
    }
    if (el !== figure) {
      const { bgOn, border } = hasPaint(cs);
      if (bgOn || border) {
        const b = rel(el.getBoundingClientRect(), origin);
        if (b.w > 0 && b.h > 0) {
          grow(b);
          const rx = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, b.h / 2, b.w / 2);
          const fill = bgOn ? cs.backgroundColor : "none";
          const stroke = border ? `stroke="${cs.borderTopColor}" stroke-width="${parseFloat(cs.borderTopWidth)}"` : "";
          parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${rx}" fill="${fill}" ${stroke} opacity="${cs.opacity}"/>`);
        }
      }
    }
    // Legend symbol of a dashed line: a repeating gradient of 4 px colour and 3 px gap (LegendKey in frame.tsx)
    const dash = cs.backgroundImage.startsWith("repeating-linear-gradient") && /(?:rgba?|color|oklch|oklab|lab|lch|hsla?)\([^)]*\)|#[0-9a-f]+/i.exec(cs.backgroundImage);
    if (dash) {
      const b = rel(el.getBoundingClientRect(), origin);
      for (let x = 0; x < b.w; x += 7) parts.push(`<rect x="${b.x + x}" y="${b.y}" width="${Math.min(4, b.w - x)}" height="${b.h}" fill="${dash[0]}"/>`);
    }
    if (el instanceof HTMLTableCellElement && parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== "none") {
      const b = rel(el.getBoundingClientRect(), origin);
      parts.push(`<rect x="${b.x}" y="${b.y + b.h - 1}" width="${b.w}" height="1" fill="${cs.borderBottomColor}"/>`);
    }
    for (const child of el.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const t = child as Text;
        if (!t.data.trim()) continue;
        const font = `font-family:${cs.fontFamily.replace(/"/g, "'")};font-size:${cs.fontSize};font-weight:${cs.fontWeight};font-style:${cs.fontStyle}`;
        for (const line of textLines(t)) {
          const b = rel(line.rect, origin);
          grow(b);
          parts.push(
            `<text x="${b.x}" y="${b.y + b.h / 2}" dominant-baseline="central" style="${font};fill:${cs.color};opacity:${cs.opacity}">${esc(line.text)}</text>`,
          );
        }
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child as Element);
    }
  };
  walk(figure);

  // crop to the drawn content (the figure can be wider than the chart when it has a fixed width)
  // a plot wider than its card (it scrolls sideways) is exported whole
  const width = Math.ceil(Math.max(origin.width, ...[...figure.querySelectorAll("svg")].filter((s) => !s.closest("button, .clui-sr")).map((s) => s.getBoundingClientRect().right - origin.left))) + pad * 2;
  // drop empty space left by parts that are not exported (brush, toolbar row)
  const height = Math.ceil(Math.min(origin.height, maxBottom || origin.height)) + pad * 2;
  const svg =
    `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="${surface}"/>` +
    `<g transform="translate(${pad},${pad})">${parts.join("")}</g></svg>`;
  return { svg, width, height };
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** PNG of the chart at `scale`× (2 = sharp on retina screens and in slides). */
export function chartToPng(figure: HTMLElement, scale = 2): Promise<Blob> {
  const { svg, width, height } = chartToSvg(figure);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas is not available"));
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png");
    };
    img.onerror = () => reject(new Error("PNG export failed"));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}

/** Download the chart in `figure` as an SVG or PNG file. */
export async function downloadChart(figure: HTMLElement, kind: "svg" | "png", name = "chart") {
  if (kind === "svg") {
    save(new Blob([chartToSvg(figure).svg], { type: "image/svg+xml" }), `${name}.svg`);
    return;
  }
  save(await chartToPng(figure), `${name}.png`);
}
