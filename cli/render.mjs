// Server-side chart images: SVG, PNG and PDF from Node, for emails, reports and scheduled exports.
// The chart is drawn by the real component in headless Chromium (via Playwright, which you install), then exported
// with the same code as the toolbar's "SVG" button, so the file matches what people see on screen.
//
//   import { createRenderer } from "chartslibraryui/render";
//   const r = await createRenderer();                       // free charts, from the public CDN
//   const png = await r.render({ chart: "line-chart", props: { data, x: "month", series: ["revenue"] }, format: "png" });
//   await r.close();
//
// Pro charts: createRenderer({ bundle: "./vendor/chartslibraryui-pro.js" }) or { pro: true } with CLUI_TOKEN set.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const SITE = (process.env.CHARTSLIBRARYUI_SITE || "https://chartslibraryui.com").replace(/\/$/, "");
export const FREE_BUNDLE = `${SITE}/cdn/chartslibraryui.js`;
export const FORMATS = { svg: "image/svg+xml", png: "image/png", pdf: "application/pdf" };
/** Charts use the page's font; a blank page would fall back to a serif, so the renderer sets a clean sans stack. */
export const DEFAULT_FONT = 'Inter, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", "Liberation Sans", sans-serif';

async function loadPlaywright(cwd) {
  const localRequire = createRequire(path.join(path.resolve(cwd), "package.json"));
  const packages = ["playwright", "playwright-core", "@playwright/test"];
  // npx runs this module from its cache, so check the user's project before our own module tree.
  const loaders = [(name) => import(pathToFileURL(localRequire.resolve(name)).href), (name) => import(name)];
  for (const load of loaders) {
    for (const name of packages) {
      try {
        const loaded = await load(name);
        const chromium = loaded.chromium ?? loaded.default?.chromium;
        if (chromium) return chromium;
      } catch {
        // Try the next package or resolution location.
      }
    }
  }
  throw new Error(
    "Drawing charts needs Playwright, installed in this folder:\n" +
      "  npm i -D playwright\nWithout Chrome or Edge on this computer, also run: npx playwright install chromium",
  );
}

/** Playwright's own Chromium, or else the Chrome or Edge that is already on this computer, so nothing else has to be downloaded. */
export async function launchBrowser(chromium, launch) {
  try {
    return await chromium.launch(launch ?? {});
  } catch (error) {
    if (launch?.executablePath || launch?.channel || !/Executable doesn't exist|playwright install/i.test(String(error?.message))) throw error;
    for (const channel of ["chrome", "msedge"]) {
      try {
        return await chromium.launch({ ...launch, channel });
      } catch {
        // not installed: try the next one
      }
    }
    throw new Error("No browser to draw the charts with. Install Chrome or Edge, or run: npx playwright install chromium");
  }
}

/** The Pro access key: the CLUI_TOKEN variable, or that line in .env.local or .env of the project. It is never printed. */
export function accessKey(cwd = process.cwd()) {
  if (process.env.CLUI_TOKEN) return process.env.CLUI_TOKEN;
  for (const name of [".env.local", ".env"]) {
    try {
      const line = /^\s*(?:export\s+)?CLUI_TOKEN\s*=\s*["']?([^\s"'#]+)/m.exec(fs.readFileSync(path.join(cwd, name), "utf8"));
      if (line) return line[1];
    } catch {
      // no such file
    }
  }
  return undefined;
}

/** The bundle's JavaScript: a local file, a URL, or (pro: true) the licensed Pro bundle with your access key. */
export async function loadBundle({ bundle, pro = false, cwd = process.cwd(), token = accessKey(cwd) } = {}) {
  if (bundle && !/^https?:\/\//i.test(bundle)) return fs.readFileSync(path.resolve(cwd, bundle), "utf8");
  let url = bundle || FREE_BUNDLE;
  const headers = {};
  if (pro && !bundle) {
    if (!token) throw new Error("Pro charts need your access key: put CLUI_TOKEN=clui_… in .env.local in this folder (the key is under Account → Downloads), or pass --bundle <chartslibraryui-pro.js>.");
    url = `${SITE}/api/pro/download?file=cdn-js`;
    headers.authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      // not JSON
    }
    throw new Error(`Could not load the chart bundle from ${url}: ${msg}`);
  }
  return res.text();
}

/**
 * One headless browser, reused for every render (start it once per process; each render takes ~100-300 ms).
 * Options: bundle (path or URL), pro (download the Pro bundle with CLUI_TOKEN), cwd (project folder), launch (Playwright launch options).
 */
export async function createRenderer(opts = {}) {
  const chromium = await loadPlaywright(opts.cwd ?? process.cwd());
  const code = await loadBundle(opts);
  let browser = await launchBrowser(chromium, opts.launch);
  let starting;
  // A browser that crashed is started again, once, for the next chart.
  const ready = async () => {
    if (browser.isConnected()) return browser;
    starting ??= launchBrowser(chromium, opts.launch).then((b) => (browser = b)).finally(() => (starting = undefined));
    return starting;
  };
  let closed = false;

  /**
   * render({ chart, props, format = "png", width = 800, scale = 2, theme = "light", font })
   * → Buffer (png, pdf) or string (svg). Props are JSON: format functions can't cross into the browser, use the
   * format objects instead ({ kind: "currency", currency: "EUR" }). Throws with the chart's own message if it can't
   * be drawn; non-blocking notes (e.g. "2 values … left as gaps") come back in `warnings` via renderWithInfo().
   */
  async function renderWithInfo({ chart, props = {}, format = "png", width = 800, scale = 2, theme = "light", font = opts.font ?? DEFAULT_FONT, signal }) {
    if (closed) throw new Error("This renderer is closed.");
    if (!Object.hasOwn(FORMATS, format)) throw new Error(`format must be svg, png or pdf (got "${format}")`);
    if (typeof chart !== "string" || !/^[a-z0-9-]+$/.test(chart)) throw new Error('chart must be a slug like "line-chart"');
    const w = Math.max(200, Math.min(4000, Math.round(Number(width) || 800)));
    const s = Math.max(1, Math.min(4, Number(scale) || 2));
    const context = await (await ready()).newContext({ viewport: { width: w + 40, height: 800 }, deviceScaleFactor: s, colorScheme: theme === "dark" ? "dark" : "light" });
    const stop = () => void context.close().catch(() => {});
    signal?.addEventListener("abort", stop, { once: true });
    try {
      signal?.throwIfAborted();
      const page = await context.newPage();
      // only the bundle runs: no network for the page itself (data comes in props)
      await page.route("**/*", (r) => r.abort());
      const dark = theme === "dark" ? ' class="dark"' : "";
      await page.setContent(`<!doctype html><html${dark}><head><meta charset="utf-8"></head><body style="margin:0;font-family:${String(font).replace(/[<>"]/g, "")}"><div id="c" style="width:${w}px"></div></body></html>`);
      await page.addScriptTag({ content: code });
      const info = await page
        .evaluate(
        async ({ chart, props }) => {
          const api = window.ChartsLibraryUI;
          if (!api?.toSvg) throw new Error("This chart bundle is too old to export images: use version 1.8.0 or later.");
          api.render("#c", chart, { ...props, toolbar: false });
          const until = Date.now() + 10000;
          // tables and KPI tiles are HTML and never have an <svg>
          while (!document.querySelector("#c figure.clui svg, #c figure.clui table:not(.clui-sr *), #c .clui-kpi-value, #c .clui-message") && Date.now() < until) await new Promise((r) => setTimeout(r, 20));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          await document.fonts.ready;
          if (!document.querySelector("#c figure.clui svg, #c figure.clui table:not(.clui-sr *), #c .clui-kpi-value, #c .clui-message")) return { error: "nothing was drawn within 10 seconds." };
          const blocked = document.querySelector("#c .clui-message");
          if (blocked) return { error: [...blocked.querySelectorAll(".clui-message-title, li")].map((n) => n.textContent.trim()).join(" ") || blocked.textContent.trim() };
          const warnings = [...document.querySelectorAll("#c .clui-note[data-level]")].map((n) => n.textContent.trim()).filter(Boolean);
          return { ...api.toSvg("#c"), warnings };
        },
          { chart, props },
        )
        // keep the chart's own message, not Playwright's wrapper and the bundle's stack
        .catch((e) => ({ error: String(e?.message ?? e).replace(/^page\.evaluate: (Error: )?/, "").split("\n")[0] }));
      if (info.error) throw new Error(`${chart}: ${info.error}`);
      const { svg, width: iw, height: ih, warnings } = info;
      if (format === "svg") return { data: svg, width: iw, height: ih, warnings };
      await page.setViewportSize({ width: Math.ceil(iw), height: Math.ceil(ih) });
      await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0}svg{display:block}</style></head><body>${svg}</body></html>`);
      const data =
        format === "png"
          ? await page.screenshot({ clip: { x: 0, y: 0, width: iw, height: ih }, type: "png" })
          : await page.pdf({ width: `${iw}px`, height: `${ih}px`, printBackground: true, pageRanges: "1", margin: { top: "0", right: "0", bottom: "0", left: "0" } });
      return { data, width: iw, height: ih, warnings };
    } finally {
      signal?.removeEventListener("abort", stop);
      await context.close();
    }
  }

  return {
    renderWithInfo,
    /** False after the browser crashed or closed; the next render starts it again. */
    connected: () => !closed && browser.isConnected(),
    async render(o) {
      return (await renderWithInfo(o)).data;
    },
    async close() {
      closed = true;
      await browser.close();
    },
  };
}
