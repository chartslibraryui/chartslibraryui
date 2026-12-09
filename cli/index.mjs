#!/usr/bin/env node
// chartslibraryui: install ChartslibraryUI charts as source files. Zero dependencies, Node 18+.
// Usage: chartslibraryui add <chart...> [--dir components/charts] [--from <folder|url>] [--overwrite] [--dry-run]
//        chartslibraryui list [--from <folder|url>]
//        chartslibraryui info <chart> [--from <folder|url>]
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const VERSION = "1.0.5";
const DEFAULT_REGISTRY = process.env.CHARTSLIBRARYUI_REGISTRY || "https://chartslibraryui.com/r";
const DEFAULT_DIR = "components/charts";
const TARGET_PREFIX = "components/charts/";

const c = process.stdout.isTTY && !process.env.NO_COLOR
  ? { dim: (s) => `\x1b[2m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`, yellow: (s) => `\x1b[33m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m` }
  : { dim: (s) => s, green: (s) => s, yellow: (s) => s, red: (s) => s, bold: (s) => s };

export function parseArgs(argv) {
  const opts = { _: [], dir: DEFAULT_DIR, dirGiven: false, from: DEFAULT_REGISTRY, overwrite: false, dryRun: false, help: false, cwd: process.cwd() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`${a} needs a value`);
      return v;
    };
    if (a === "--dir" || a === "-d") {
      opts.dir = val();
      opts.dirGiven = true;
    }
    else if (a === "--from" || a === "--registry" || a === "-r") opts.from = val();
    else if (a === "--cwd") opts.cwd = val();
    else if (a === "--overwrite" || a === "-o") opts.overwrite = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--version" || a === "-v") opts.version = true;
    else if (a.startsWith("-")) throw new Error(`Unknown option ${a}`);
    else opts._.push(a);
  }
  return opts;
}

const isUrl = (s) => /^https?:\/\//i.test(s);
/** Plain http is only allowed for a registry on this machine (local development). */
const isSecureUrl = (s) => /^https:\/\//i.test(s) || /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(s);
const MAX_BYTES = 5 * 1024 * 1024;
/** Registry text is printed to the terminal: drop control characters so it can't inject escape sequences. */
export const clean = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");
/** npm package names (optionally scoped, optionally @version); anything else is not suggested to the user. */
const NPM_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(@[a-zA-Z0-9.^~<>=*|-]+)?$/;

/** A registry folder may be given as the Pro root (containing r/) or the r/ folder itself. */
function registryBase(from, cwd) {
  if (isUrl(from)) {
    if (!isSecureUrl(from)) throw new Error(`Refusing insecure registry ${from}: use https`);
    return from.replace(/\/$/, "");
  }
  const abs = path.resolve(cwd, from);
  if (fs.existsSync(path.join(abs, "r", "index.json"))) return path.join(abs, "r");
  if (fs.existsSync(path.join(abs, "index.json"))) return abs;
  throw new Error(`No registry found at ${from} (expected index.json or r/index.json)`);
}

/** Dependency references may be full URLs (hosted registry) or bare names (local registry). */
export const refName = (ref) => (isUrl(ref) || ref.endsWith(".json") ? ref.split("/").pop().replace(/\.json$/, "") : ref);

const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/;

async function load(base, name) {
  if (!SAFE_NAME.test(name)) throw new Error(`Invalid chart name "${name}"`);
  if (isUrl(base)) {
    // CLUI_TOKEN (the Pro access key) lets the hosted registry serve Pro charts
    const token = process.env.CLUI_TOKEN;
    let res;
    try {
      res = await fetch(`${base}/${name}.json`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(20000) });
    } catch (e) {
      throw new Error(`Couldn't reach the registry (${base}): ${clean(e?.name === "TimeoutError" ? "timed out after 20 s" : e?.message)}`);
    }
    if (res.status === 404) return null;
    if (res.status === 401 || res.status === 403)
      throw new Error(
        process.env.CLUI_TOKEN
          ? `${name} is a Pro chart and your CLUI_TOKEN wasn't accepted (revoked, mistyped, or no Pro license on that account). Check it under Account → Downloads.`
          : `${name} is a Pro chart. Set your access key first (CLUI_TOKEN=clui_… from Account → Downloads), or install from your Pro download with --from ./chartslibraryui-pro. See https://chartslibraryui.com/docs/installation#pro-charts`,
      );
    if (!res.ok) throw new Error(`Registry request failed: ${res.status} ${clean(res.statusText)} (${base}/${name}.json)`);
    if (res.url && !isSecureUrl(res.url)) throw new Error("Registry redirected to an insecure URL");
    const text = await res.text();
    if (text.length > MAX_BYTES) throw new Error(`Registry response for ${name} is too large`);
    return JSON.parse(text);
  }
  const p = path.join(base, `${name}.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

async function loadIndex(base) {
  const idx = await load(base, "index");
  if (!idx) throw new Error(`Registry index not found at ${base}`);
  return idx;
}

/** Resolve items and their registry dependencies, dependencies first. */
export async function resolve(base, names) {
  const ordered = [];
  const seen = new Map();
  const visit = async (name, from) => {
    if (seen.has(name)) return;
    seen.set(name, null);
    const item = await load(base, name);
    if (!item) {
      const hint = from ? ` (needed by ${from})` : "";
      throw new Error(`"${name}" isn't in this registry${hint}. Pro charts need --from <your Pro download>.`);
    }
    for (const dep of item.registryDependencies ?? []) await visit(refName(dep), name);
    ordered.push(item);
  };
  for (const n of names) await visit(n, null);
  return ordered;
}

/** Map a registry target ("components/charts/core/x.ts") into the chosen dir, refusing path traversal. */
export function targetPath(cwd, dir, target) {
  const rel = target.startsWith(TARGET_PREFIX) ? target.slice(TARGET_PREFIX.length) : path.basename(target);
  const root = path.resolve(cwd, dir);
  const full = path.resolve(root, rel);
  if (!full.startsWith(root + path.sep)) throw new Error(`Refusing to write outside ${dir}: ${clean(target)}`);
  // an existing symlink/junction inside the folder could redirect the write elsewhere
  let cur = root;
  for (const part of path.relative(root, full).split(path.sep)) {
    cur = path.join(cur, part);
    let st = null;
    try {
      st = fs.lstatSync(cur);
    } catch {
      break; // the rest doesn't exist yet
    }
    if (st.isSymbolicLink()) throw new Error(`Refusing to write through a symlink: ${path.relative(cwd, cur)}`);
  }
  return full;
}

/** Vite and other src/ projects keep components under src/: default there unless the project already has components/. */
export function defaultDir(cwd) {
  const has = (p) => fs.existsSync(path.join(cwd, p));
  return has("src") && !has("components") ? `src/${DEFAULT_DIR}` : DEFAULT_DIR;
}

/** compilerOptions.paths["@/*"] from tsconfig/jsconfig (Vite keeps it in tsconfig.app.json), or null. */
export function atAlias(cwd) {
  for (const f of ["tsconfig.json", "tsconfig.app.json", "jsconfig.json"]) {
    const p = path.join(cwd, f);
    if (!fs.existsSync(p)) continue;
    try {
      // JSONC: drop comments and trailing commas
      const text = fs
        .readFileSync(p, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:"'])\/\/.*$/gm, "$1")
        .replace(/,(\s*[}\]])/g, "$1");
      const target = JSON.parse(text)?.compilerOptions?.paths?.["@/*"]?.[0];
      if (typeof target === "string") return target.replace(/^\.\//, "").replace(/\*$/, "");
    } catch {
      // unreadable config: no alias
    }
  }
  return null;
}

/** The import line for the theme: through the @ alias when the project has one, else relative to the entry file. */
export function cssImport(cwd, dir) {
  const css = path.join(dir, "core", "charts.css").split(path.sep).join("/").replace(/^\.?\//, "");
  const alias = atAlias(cwd);
  if (alias !== null && css.startsWith(alias)) return { line: `import "@/${css.slice(alias.length)}";`, where: "your root layout" };
  const entry = ["src/main.tsx", "src/main.jsx", "src/main.ts", "src/index.tsx", "app/layout.tsx", "src/app/layout.tsx"].find((f) => fs.existsSync(path.join(cwd, f)));
  if (!entry) return { line: `import "./${css}";`, where: "your entry file (path relative to it)" };
  let rel = path.relative(path.dirname(path.join(cwd, entry)), path.join(cwd, css)).split(path.sep).join("/");
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return { line: `import "${rel}";`, where: entry };
}

export async function add(opts, log = console.log) {
  if (!opts._.length) throw new Error("Name at least one chart, e.g. chartslibraryui add line-chart");
  if (opts.dirGiven === false) opts.dir = defaultDir(opts.cwd);
  const base = registryBase(opts.from, opts.cwd);
  const items = await resolve(base, opts._);
  const results = { written: [], skipped: [], deps: new Set(), stale: [] };
  for (const item of items) {
    for (const d of item.dependencies ?? []) if (typeof d === "string" && NPM_NAME.test(d)) results.deps.add(d);
    for (const f of item.files ?? []) {
      const dest = targetPath(opts.cwd, opts.dir, f.target);
      const rel = path.relative(opts.cwd, dest).split(path.sep).join("/");
      if (results.written.includes(rel) || results.skipped.includes(rel)) continue;
      if (fs.existsSync(dest) && !opts.overwrite) {
        results.skipped.push(rel);
        // A kept shared-core file that differs from this release means mixed versions (unsupported).
        if (item.name === "core" && fs.readFileSync(dest, "utf8") !== f.content) results.stale.push(rel);
        continue;
      }
      if (!opts.dryRun) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, f.content);
      }
      results.written.push(rel);
    }
  }
  const verb = opts.dryRun ? "Would write" : "Wrote";
  for (const w of results.written) log(`  ${c.green("+")} ${w}`);
  for (const s of results.skipped) log(`  ${c.dim("=")} ${s} ${c.dim("(exists, kept; use --overwrite to replace)")}`);
  log("");
  log(`${verb} ${results.written.length} file${results.written.length === 1 ? "" : "s"}${results.skipped.length ? `, kept ${results.skipped.length} existing` : ""}.`);
  if (results.stale.length) {
    const ver = items.find((i) => i.name === "core")?.meta?.version;
    log(
      c.yellow(
        [
          "",
          `Warning: your core/ differs from the core these charts were built with${ver ? ` (${clean(ver)})` : ""} in ${results.stale.length} file${results.stale.length === 1 ? "" : "s"}:`,
          ...results.stale.map((s) => `  ${s}`),
          "New charts may not work with an older core. Update it (your edits to core/ will be replaced):",
          "  npx chartslibraryui add core --overwrite",
          "See https://chartslibraryui.com/docs/upgrading",
        ].join("\n"),
      ),
    );
  }
  if (results.deps.size) log(c.yellow(`Install npm dependencies: npm install ${[...results.deps].join(" ")}`));
  if (results.written.some((w) => w.endsWith("core/charts.css"))) {
    const { line, where } = cssImport(opts.cwd, opts.dir);
    log(`\nNext: import the theme once, in ${where}:\n  ${c.bold(line)}`);
  }
  return results;
}

async function list(opts, log = console.log) {
  const base = registryBase(opts.from, opts.cwd);
  const idx = await loadIndex(base);
  const items = idx.items.filter((i) => i.name !== "core");
  const w = Math.max(...items.map((i) => i.name.length));
  for (const i of items) log(`  ${clean(i.name).padEnd(w)}  ${c.dim(clean(i.meta?.tier).padEnd(4))}  ${clean(i.description)}`);
  log(`\n${items.length} charts in ${clean(idx.name ?? "registry")}`);
}

async function info(opts, log = console.log) {
  const name = opts._[0];
  if (!name) throw new Error("Usage: chartslibraryui info <chart>");
  const base = registryBase(opts.from, opts.cwd);
  const item = await load(base, name);
  if (!item) throw new Error(`"${name}" isn't in this registry`);
  log(`${c.bold(clean(item.title))} ${c.dim(`(${clean(item.meta?.tier)})`)}\n${clean(item.description)}\n`);
  log(`Component: ${clean(item.meta?.component)}`);
  log(`Depends on: ${(item.registryDependencies ?? []).map((d) => clean(refName(d))).join(", ") || "nothing"}`);
  const all = await resolve(base, [name]);
  log(`Installs: ${all.flatMap((i) => i.files.map((f) => clean(f.target))).join(", ")}`);
}

const HELP = `chartslibraryui ${VERSION}: install chart components as source files

Usage
  chartslibraryui add <chart...>   Install charts (and core/) into your project
  chartslibraryui list             List available charts
  chartslibraryui info <chart>     Show a chart's files and dependencies

Options
  --dir <path>        Target folder (default ${DEFAULT_DIR}, or src/${DEFAULT_DIR} in src/ projects)
  --from <path|url>   Registry folder or URL; point at your Pro download for Pro charts
  --cwd <path>        Project folder (default: the current folder)
  --overwrite         Replace existing files (default: keep them)
  --dry-run           Show what would be written

Examples
  npx chartslibraryui add line-chart bar-chart
  npx chartslibraryui add waterfall-chart --from ./chartslibraryui-pro
  CLUI_TOKEN=clui_… npx chartslibraryui add waterfall-chart   (Pro, with your access key)
`;

export async function main(argv = process.argv.slice(2), log = console.log) {
  const opts = parseArgs(argv);
  if (opts.version) return log(VERSION);
  const [cmd, ...rest] = opts._;
  opts._ = rest;
  if (opts.help || !cmd || cmd === "help") return log(HELP);
  if (cmd === "add") return add(opts, log);
  if (cmd === "list" || cmd === "ls") return list(opts, log);
  if (cmd === "info") return info(opts, log);
  throw new Error(`Unknown command "${cmd}". Run chartslibraryui --help.`);
}

/** True when run as a program. npx and npm link start us through a symlink (node_modules/.bin), so compare real paths. */
export function isEntry(argv1, moduleUrl) {
  if (!argv1) return false;
  const real = (p) => {
    try {
      return fs.realpathSync(p);
    } catch {
      return path.resolve(p);
    }
  };
  return real(argv1) === real(fileURLToPath(moduleUrl));
}

const invoked = isEntry(process.argv[1], import.meta.url);
if (invoked) {
  main().catch((e) => {
    console.error(c.red(`error: ${e.message}`));
    process.exit(1);
  });
}
