// A small HTTP render server: POST a chart's props, get back PNG, SVG or PDF. Run it next to the app that sends
// emails or builds reports (it listens on 127.0.0.1 by default; put your own auth in front before exposing it).
//
//   npx chartslibraryui serve --port 3999
//   curl -X POST localhost:3999/render -H 'content-type: application/json' \
//     -d '{"chart":"line-chart","props":{"data":[...],"x":"month","series":["revenue"]},"format":"png"}' -o chart.png
//
//   POST /render   JSON body { chart, props, format: "png"|"svg"|"pdf", width, scale, theme }
//   GET  /health   { ok }, with status 503 while the browser is down
import http from "node:http";
import { createRenderer, FORMATS } from "./render.mjs";

const MAX_BODY = 5 * 1024 * 1024;

const isLoopback = (host) => /^(localhost|127(\.\d+){3}|\[?::1\]?)$/i.test(host);

/** Starts the server; resolves with { url, close() }. Options: port, host, bundle, pro, cwd, concurrency, timeoutMs. */
export async function startServer({ port = 3999, host = "127.0.0.1", bundle, pro, font, cwd, concurrency = 4, timeoutMs = 30000, renderer } = {}) {
  const r = renderer ?? (await createRenderer({ bundle, pro, font, cwd }));
  let running = 0;
  const queue = [];
  const slot = () =>
    running < concurrency
      ? (running++, Promise.resolve())
      : new Promise((res) => queue.push(res)).then(() => {
          running++;
        });
  const release = () => {
    running--;
    queue.shift()?.();
  };

  const send = (res, status, body, type = "application/json") => {
    res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
    res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };

  // A web page must not be able to use this server: browsers add Origin, and a page that points its own domain at this
  // computer (DNS rebinding) sends that domain as Host. Programs and curl do neither.
  const local = isLoopback(host);
  const refused = (req) =>
    req.headers.origin !== undefined || (local && !isLoopback(String(req.headers.host ?? "").replace(/:\d+$/, "")));

  const server = http.createServer(async (req, res) => {
    if (refused(req)) return send(res, 403, { error: "Requests from web pages are refused. Call this server from your backend." });
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/health") {
      const ok = r.connected?.() ?? true;
      return send(res, ok ? 200 : 503, { ok });
    }
    if (url.pathname !== "/render") return send(res, 404, { error: "Not found. POST /render or GET /health." });
    if (req.method !== "POST") return send(res, 405, { error: "Use POST with a JSON body." });
    let size = 0;
    const chunks = [];
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_BODY) return send(res, 413, { error: "Body over 5 MB." });
        chunks.push(chunk);
      }
    } catch {
      return send(res, 400, { error: "Could not read the body." });
    }
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return send(res, 400, { error: "The body must be JSON: { chart, props, format }." });
    }
    const format = String(body.format ?? "png").toLowerCase();
    await slot();
    let timer;
    const stop = new AbortController();
    let work;
    try {
      const out = await Promise.race([
        (work = r.renderWithInfo({ signal: stop.signal, chart: body.chart, props: body.props ?? {}, format, width: body.width, scale: body.scale, theme: body.theme, ...(body.font ? { font: body.font } : {}) })),
        new Promise((_, rej) => (timer = setTimeout(() => rej(new Error(`Rendering took over ${timeoutMs / 1000} s.`)), timeoutMs))),
      ]);
      res.setHeader("x-chart-width", String(Math.round(out.width)));
      res.setHeader("x-chart-height", String(Math.round(out.height)));
      // notes the chart shows under itself (e.g. values left out), URL-encoded so any text fits a header
      if (out.warnings.length) res.setHeader("x-chart-warnings", encodeURIComponent(out.warnings.join(" | ")));
      send(res, 200, out.data, FORMATS[format]);
    } catch (e) {
      send(res, 422, { error: String(e?.message ?? e) });
    } finally {
      clearTimeout(timer);
      // After a timeout, close that page first: the next chart starts only when this one is really gone.
      stop.abort();
      await Promise.race([work?.catch(() => {}), new Promise((done) => setTimeout(done, 5000))]);
      release();
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  const addr = server.address();
  const shownHost = host.includes(":") ? `[${host}]` : host;
  return {
    url: `http://${shownHost}:${typeof addr === "object" && addr ? addr.port : port}`,
    async close() {
      await new Promise((res) => server.close(res));
      if (!renderer) await r.close();
    },
  };
}
