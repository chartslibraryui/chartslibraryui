// Minimal static server for the exported site (out/). Resolves clean URLs like a typical static host:
// /charts/line-chart -> out/charts/line-chart.html, /docs -> out/docs.html or out/docs/index.html.
// Usage: node scripts/serve-static.mjs [port=4173] [dir=out]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const port = Number(process.argv[2] || 4173);
const root = path.resolve(process.argv[3] || "out");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

function resolveFile(urlPath) {
  let clean;
  try {
    clean = decodeURIComponent(urlPath.split("?")[0]).replace(/\/+$/, "") || "/";
  } catch {
    return null; // malformed percent-encoding
  }
  const base = path.join(root, clean);
  if (base !== root && !base.startsWith(root + path.sep)) return null;
  for (const p of [base, `${base}.html`, path.join(base, "index.html")])
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  return null;
}

http
  .createServer((req, res) => {
    const file = resolveFile(req.url || "/");
    if (!file) {
      const nf = path.join(root, "404.html");
      res.writeHead(404, { "content-type": types[".html"] });
      return res.end(fs.existsSync(nf) ? fs.readFileSync(nf) : "Not found");
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "127.0.0.1", () => console.log(`serving ${root} on http://localhost:${port}`));
