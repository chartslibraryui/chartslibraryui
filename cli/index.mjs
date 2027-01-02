#!/usr/bin/env node
// chartslibraryui: install ChartslibraryUI charts as source files. Zero dependencies, Node 18+.
// Usage: chartslibraryui add <chart...> [--dir components/charts] [--from <folder|url>] [--overwrite] [--dry-run]
//        chartslibraryui update <chart...> | --all [--overwrite] [--dry-run]              (merges your local edits)
//        chartslibraryui list [--from <folder|url>]
//        chartslibraryui info <chart> [--from <folder|url>]
//        chartslibraryui suggest <file.csv>                                       (local chart suggestions)
//        chartslibraryui slides <slides.json>                                   (CSV files to PowerPoint, see slides.mjs)
//        chartslibraryui render <chart> --props props.json --out chart.png|svg|pdf   (needs Playwright, see render.mjs)
//        chartslibraryui serve [--port 3999]                                         (HTTP render server)
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const VERSION = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "package.json"), "utf8")).version;
const DEFAULT_REGISTRY = process.env.CHARTSLIBRARYUI_REGISTRY || "https://chartslibraryui.com/r";
const DEFAULT_DIR = "components/charts";
const TARGET_PREFIX = "components/charts/";

const c = process.stdout.isTTY && !process.env.NO_COLOR
  ? { dim: (s) => `\x1b[2m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`, yellow: (s) => `\x1b[33m${s}\x1b[0m`, red: (s) => `\x1b[31m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m` }
  : { dim: (s) => s, green: (s) => s, yellow: (s) => s, red: (s) => s, bold: (s) => s };

export function parseArgs(argv) {
  const opts = { _: [], dir: DEFAULT_DIR, dirGiven: false, from: DEFAULT_REGISTRY, overwrite: false, dryRun: false, all: false, help: false, cwd: process.cwd() };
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
    else if (a === "--all") opts.all = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    // render / serve
    else if (a === "--props" || a === "-p") opts.props = val();
    else if (a === "--data") opts.data = val();
    else if (a === "--out") opts.out = val();
    else if (a === "--format") opts.format = val();
    else if (a === "--width" || a === "-w") opts.width = Number(val());
    else if (a === "--scale") opts.scale = Number(val());
    else if (a === "--theme") opts.theme = val();
    else if (a === "--font") opts.font = val();
    else if (a === "--bundle") opts.bundle = val();
    else if (a === "--pro") opts.pro = true;
    else if (a === "--slides") opts.slides = true;
    else if (a === "--data-dir") opts.dataDir = val();
    else if (a === "--encoding") opts.encoding = val();
    else if (a === "--port") opts.port = Number(val());
    else if (a === "--host") opts.host = val();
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
export const refName = (ref) =>
  isUrl(ref) || ref.endsWith(".json") ? ref.split("/").pop().replace(/\.json$/, "") : ref.replace(/^@chartslibraryui\//, "");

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
          ? `${name} is a Pro chart and your CLUI_TOKEN wasn't accepted (revoked, mistyped, or no Pro license on that account). Check it under Account → Downloads. License details: https://chartslibraryui.com/pricing.`
          : `${name} is a Pro chart. Set your access key first (CLUI_TOKEN=clui_… from Account → Downloads), or install from your Pro download with --from ./chartslibraryui-pro. Setup: https://chartslibraryui.com/docs/installation#pro-charts. License details: https://chartslibraryui.com/pricing.`,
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
  for (const n of names) await visit(refName(n), null);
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

/**
 * Refuses a write whose path, from the project root down, goes through a symlink that leaves the project. A cloned
 * repository can contain such links. Links that stay inside the project are fine; so is a --dir outside it.
 */
export function assertInsideProject(cwd, full) {
  const rel = path.relative(cwd, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return;
  const root = fs.realpathSync(cwd);
  let cur = cwd;
  for (const part of rel.split(path.sep)) {
    cur = path.join(cur, part);
    let st;
    try {
      st = fs.lstatSync(cur);
    } catch {
      return; // the rest doesn't exist yet
    }
    if (!st.isSymbolicLink()) continue;
    let real = null;
    try {
      real = fs.realpathSync(cur);
    } catch {
      // dangling link: writing would create its target
    }
    if (!real || !(real + path.sep).startsWith(root + path.sep))
      throw new Error(`Refusing to write through a symlink that leaves the project: ${relativePath(cwd, cur)}`);
  }
}

/**
 * For the CLI's own files (the base copies, the manifest, <file>.new): refuses any symlink from `from` down to the file,
 * also one that stays inside the project. A cloned repository could point such a link at package.json or .env.
 */
export function assertNoSymlink(cwd, from, full) {
  assertInsideProject(cwd, full);
  let cur = from;
  for (const part of ["", ...path.relative(from, full).split(path.sep)]) {
    cur = path.join(cur, part);
    let st;
    try {
      st = fs.lstatSync(cur);
    } catch {
      return; // the rest doesn't exist yet
    }
    if (st.isSymbolicLink()) throw new Error(`Refusing to write through a symlink: ${relativePath(cwd, cur)}`);
  }
}

/** Vite and other src/ projects keep components under src/: default there unless the project already has components/. */
export function defaultDir(cwd) {
  const has = (p) => fs.existsSync(path.join(cwd, p));
  return has("src") && !has("components") ? `src/${DEFAULT_DIR}` : DEFAULT_DIR;
}

const installDir = (opts) => opts.dirGiven === false ? defaultDir(opts.cwd) : opts.dir ?? defaultDir(opts.cwd);
const relativePath = (from, to) => path.relative(from, to).split(path.sep).join("/");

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
  const css = path.resolve(cwd, dir, "core", "charts.css");
  const entries = ["app/layout", "src/app/layout", "pages/_app", "src/pages/_app", "src/main", "src/index", "main", "index"];
  const entry = entries.flatMap((name) => [".tsx", ".jsx", ".ts", ".js"].map((ext) => name + ext))
    .find((file) => fs.existsSync(path.join(cwd, file)));
  const alias = atAlias(cwd);
  if (alias !== null) {
    const rel = relativePath(path.resolve(cwd, alias), css);
    if (!path.isAbsolute(rel) && !rel.startsWith("../")) {
      return { line: `import ${JSON.stringify("@/" + rel)};`, where: entry ?? "your entry file" };
    }
  }
  const inSrc = fs.existsSync(path.join(cwd, "src"));
  const from = entry ? path.dirname(path.join(cwd, entry)) : (inSrc ? path.join(cwd, "src") : cwd);
  const rel = relativePath(from, css);
  const specifier = rel.startsWith("../") || path.isAbsolute(rel) ? rel : "./" + rel;
  const folder = inSrc ? "inside src/" : "at the project root";
  const where = entry ?? ("an entry file directly " + folder + " (adjust the path for another folder)");
  return { line: `import ${JSON.stringify(specifier)};`, where };
}

// Base store: the exact file each install wrote, so `update` can tell your edits from ours. Kept in
// .chartslibraryui/ at the project root (commit it with your code so teammates can update too).
export const STORE_DIR = ".chartslibraryui";
const outsideProject = (rel) => rel.startsWith("../") || path.isAbsolute(rel);
// A chart installed outside the project (--dir ../ui) gets a folder named after its path: "../" would climb out of base/.
const baseFile = (cwd, rel) => outsideProject(rel)
  ? path.join(cwd, STORE_DIR, "base", "@outside", createHash("sha256").update(rel).digest("hex").slice(0, 16), path.posix.basename(rel))
  : path.join(cwd, STORE_DIR, "base", ...rel.split("/"));
/**
 * Where 1.15.2 and older kept the backup of a chart one level up: beside base/, still in our own folder. Copies from
 * further up landed among the user's files, so they are never read or removed.
 */
function oldBaseFile(cwd, rel) {
  const [up, first, ...rest] = rel.split("/");
  if (up !== ".." || !first || first === ".." || first === "base") return null;
  return path.join(cwd, STORE_DIR, first, ...rest);
}
const manifestFile = (cwd) => path.join(cwd, STORE_DIR, "manifest.json");
function readManifest(cwd) {
  try {
    const m = JSON.parse(fs.readFileSync(manifestFile(cwd), "utf8"));
    return m && typeof m.files === "object" && m.files ? m : { files: {} };
  } catch {
    return { files: {} };
  }
}
export function readBase(cwd, rel) {
  const p = [baseFile(cwd, rel), oldBaseFile(cwd, rel)].find((f) => f && fs.existsSync(f));
  return p ? fs.readFileSync(p, "utf8") : null;
}
// After a conflict, the release it was merged with waits here until you delete <file>.new (= resolved).
const pendingFile = (cwd, rel) => baseFile(cwd, rel) + ".pending";
function saveBases(cwd, entries) {
  if (!entries.length) return;
  const m = readManifest(cwd);
  const store = path.join(cwd, STORE_DIR);
  assertNoSymlink(cwd, store, manifestFile(cwd));
  for (const { rel, content, version } of entries) {
    const p = baseFile(cwd, rel);
    assertNoSymlink(cwd, store, p);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
    fs.rmSync(pendingFile(cwd, rel), { force: true });
    m.files[rel] = { version: version ?? null };
  }
  fs.writeFileSync(manifestFile(cwd), JSON.stringify({ note: "Written by chartslibraryui: the original files, used by `chartslibraryui update` to keep your edits.", files: m.files }, null, 2) + "\n");
}

export async function add(opts, log = console.log) {
  if (!opts._.length) throw new Error("Name at least one chart, e.g. chartslibraryui add line-chart");
  const dir = installDir(opts);
  const base = registryBase(opts.from, opts.cwd);
  const items = await resolve(base, opts._);
  const results = { written: [], skipped: [], deps: new Set(), stale: [] };
  const bases = [];
  for (const item of items) {
    for (const d of item.dependencies ?? []) if (typeof d === "string" && NPM_NAME.test(d)) results.deps.add(d);
    for (const f of item.files ?? []) {
      const dest = targetPath(opts.cwd, dir, f.target);
      const rel = path.relative(opts.cwd, dest).split(path.sep).join("/");
      if (results.written.includes(rel) || results.skipped.includes(rel)) continue;
      if (fs.existsSync(dest) && !opts.overwrite) {
        results.skipped.push(rel);
        // an untouched copy of this exact release can serve as its own base
        if (readBase(opts.cwd, rel) === null && fs.readFileSync(dest, "utf8") === f.content) bases.push({ rel, content: f.content, version: item.meta?.version });
        // A kept shared-core file that differs from this release means mixed versions (unsupported).
        if (item.name === "core" && fs.readFileSync(dest, "utf8") !== f.content) results.stale.push(rel);
        continue;
      }
      if (!opts.dryRun) {
        assertInsideProject(opts.cwd, dest);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, f.content);
      }
      bases.push({ rel, content: f.content, version: item.meta?.version });
      results.written.push(rel);
    }
  }
  if (!opts.dryRun) saveBases(opts.cwd, bases);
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
    const { line, where } = cssImport(opts.cwd, dir);
    log(`\nNext: import the theme once, in ${where}:\n  ${c.bold(line)}`);
  }
  return results;
}

/** Charts installed in the install folder: every registry chart whose main file is there. */
async function installedCharts(base, opts) {
  const idx = await loadIndex(base);
  const dir = installDir(opts);
  return idx.items
    .filter((i) => i.name !== "core" && SAFE_NAME.test(i.name))
    .map((i) => i.name)
    .filter((name) => fs.existsSync(path.join(opts.cwd, dir, `${name}.tsx`)));
}

/**
 * Update charts and keep local edits: three-way merge of the installed original (base store), your file, and the new
 * release. Clean merges are written; conflicts leave your file alone and write <file>.new. Files installed before
 * 1.14 have no base: they're kept unless --overwrite. Everything happens locally; only the registry is downloaded.
 */
export async function update(opts, log = console.log) {
  const base = registryBase(opts.from, opts.cwd);
  let names = opts._;
  if (opts.all) {
    if (names.length) throw new Error("Use either chart names or --all, not both");
    names = await installedCharts(base, opts);
    if (!names.length) throw new Error(`No installed charts found in ${installDir(opts)}`);
  } else if (!names.length) throw new Error("Name the charts to update, or use --all");
  const dir = installDir(opts);
  const items = await resolve(base, names);
  const { merge3 } = await import("./merge.mjs");
  const results = { updated: [], merged: [], unchanged: [], kept: [], added: [], conflicts: [], noBase: [], replaced: [], deps: new Set() };
  const bases = [];
  const seen = new Set();
  for (const item of items) {
    for (const d of item.dependencies ?? []) if (typeof d === "string" && NPM_NAME.test(d)) results.deps.add(d);
    const version = item.meta?.version;
    for (const f of item.files ?? []) {
      const dest = targetPath(opts.cwd, dir, f.target);
      const rel = relativePath(opts.cwd, dest);
      if (seen.has(rel)) continue;
      seen.add(rel);
      const write = (text) => {
        if (opts.dryRun) return;
        assertInsideProject(opts.cwd, dest);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, text);
      };
      const next = { rel, content: f.content, version };
      if (!fs.existsSync(dest)) {
        write(f.content);
        bases.push(next);
        results.added.push(rel);
        continue;
      }
      const mine = fs.readFileSync(dest, "utf8");
      let orig = readBase(opts.cwd, rel);
      // a conflict you resolved (and deleted the .new file for) was against the pending release: merge from there
      const pending = pendingFile(opts.cwd, rel);
      if (fs.existsSync(pending) && !fs.existsSync(dest + ".new")) orig = fs.readFileSync(pending, "utf8");
      if (mine === f.content) {
        if (orig !== f.content) bases.push(next);
        results.unchanged.push(rel);
      } else if (orig === null) {
        if (opts.overwrite) {
          write(f.content);
          bases.push(next);
          results.replaced.push(rel);
        } else results.noBase.push(rel);
      } else if (mine === orig) {
        write(f.content); // no local edits
        bases.push(next);
        results.updated.push(rel);
      } else if (f.content === orig) {
        if (orig !== readBase(opts.cwd, rel)) bases.push(next); // a resolved conflict: the pending release becomes the base
        results.kept.push(rel); // only you changed it
      } else {
        const m = merge3(orig, mine, f.content, { theirsLabel: `chartslibraryui ${clean(version ?? "new version")}` });
        if (m.clean) {
          write(m.text);
          bases.push(next);
          results.merged.push(rel);
        } else {
          if (!opts.dryRun) {
            assertNoSymlink(opts.cwd, dest + ".new", dest + ".new");
            assertNoSymlink(opts.cwd, path.join(opts.cwd, STORE_DIR), pending);
            fs.writeFileSync(dest + ".new", m.text);
            fs.mkdirSync(path.dirname(pending), { recursive: true });
            fs.writeFileSync(pending, f.content);
          }
          results.conflicts.push({ file: rel, ranges: m.conflicts });
        }
      }
    }
  }
  if (!opts.dryRun) saveBases(opts.cwd, bases);
  const would = opts.dryRun ? " (dry run, nothing written)" : "";
  for (const r of results.updated) log(`  ${c.green("~")} ${r}`);
  for (const r of results.added) log(`  ${c.green("+")} ${r}`);
  for (const r of results.merged) log(`  ${c.green("M")} ${r} ${c.dim("(merged with your edits)")}`);
  for (const r of results.kept) log(`  = ${r} ${c.dim("(your edits kept, nothing new in this release)")}`);
  for (const r of results.replaced) log(`  ${c.yellow("!")} ${r} ${c.dim("(replaced, --overwrite)")}`);
  for (const r of results.noBase) log(`  ${c.yellow("?")} ${r} ${c.dim("(kept: installed before 1.14, so local edits can't be told apart)")}`);
  for (const { file, ranges } of results.conflicts) {
    const where = ranges.map((r) => (r.oursEnd >= r.oursStart ? `${r.oursStart}-${r.oursEnd}` : `near ${r.oursStart}`)).join(", ");
    log(`  ${c.red("C")} ${file} ${c.dim(`(conflict at lines ${where}; kept yours, wrote ${file}.new)`)}`);
  }
  log("");
  const n = (k) => results[k].length;
  log(`Updated ${n("updated") + n("added") + n("replaced")}, merged ${n("merged")}, unchanged ${n("unchanged")}, kept with your edits ${n("kept")}, conflicts ${n("conflicts")}${would}.`);
  if (results.noBase.length)
    log(c.yellow(`${n("noBase")} file${n("noBase") === 1 ? "" : "s"} differ from this release and have no install record. Review with git, then replace them:\n  npx chartslibraryui update ${opts.all ? "--all" : names.join(" ")} --overwrite\nFrom then on, updates keep your edits.`));
  if (results.conflicts.length)
    log(c.red("Resolve each conflict: compare your file with its .new copy (both sides are marked <<<<<<< / >>>>>>>), edit your file, delete the .new file, then run update again."));
  if (results.deps.size && (n("added") || n("updated") || n("merged"))) log(c.yellow(`Check npm dependencies: npm install ${[...results.deps].join(" ")}`));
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
  const dir = installDir(opts);
  const files = all.flatMap((i) => (i.files ?? []).map((f) => relativePath(opts.cwd, targetPath(opts.cwd, dir, f.target))));
  log(`Installs: ${[...new Set(files)].map(clean).join(", ")}`);
}

async function renderCmd(opts, log = console.log) {
  const chart = opts._[0];
  if (!chart || !opts.out || (!opts.props && !opts.data)) {
    throw new Error("Usage: chartslibraryui render <chart> (--props props.json or --data rows.json) --out chart.png (or .svg, .pdf)");
  }
  const read = (f) => {
    try {
      return JSON.parse(fs.readFileSync(path.resolve(opts.cwd, f), "utf8"));
    } catch (e) {
      throw new Error(`Could not read ${clean(f)} as JSON: ${clean(e.message)}`);
    }
  };
  const props = opts.props ? read(opts.props) : {};
  if (opts.data) props.data = read(opts.data);
  const format = (opts.format || path.extname(opts.out).slice(1) || "png").toLowerCase();
  const ending = path.extname(opts.out).slice(1).toLowerCase();
  if (["png", "svg", "pdf"].includes(ending) && ending !== format) throw new Error(`--format ${format} does not match the file ${clean(opts.out)}: use --out with .${format}, or leave --format out.`);
  const { createRenderer } = await import("./render.mjs");
  const r = await createRenderer({ bundle: opts.bundle, pro: opts.pro, cwd: opts.cwd });
  try {
    const { data, width, height, warnings } = await r.renderWithInfo({ chart, props, format, width: opts.width, scale: opts.scale, theme: opts.theme, font: opts.font });
    const out = path.resolve(opts.cwd, opts.out);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, data);
    for (const w of warnings) log(c.yellow(`  ${clean(w)}`));
    // PNG stores the final pixel dimensions in IHDR, after scaling and rounding.
    const [fileWidth, fileHeight] = format === "png"
      ? [data.readUInt32BE(16), data.readUInt32BE(20)]
      : [Math.round(width), Math.round(height)];
    log(`${c.green("wrote")} ${path.relative(opts.cwd, out) || out} (${fileWidth}×${fileHeight} px, ${format})`);
  } finally {
    await r.close();
  }
}

async function serveCmd(opts, log = console.log) {
  const { startServer } = await import("./serve.mjs");
  const { url } = await startServer({ port: opts.port, host: opts.host, bundle: opts.bundle, pro: opts.pro, font: opts.font, cwd: opts.cwd });
  log(`Render server on ${url}
  POST ${url}/render  {"chart":"line-chart","props":{...},"format":"png"}
  Ctrl+C to stop.`);
}

const HELP = `chartslibraryui ${VERSION}: install chart components as source files, render charts as images

Usage
  chartslibraryui add <chart...>   Install charts (and core/) into your project
  chartslibraryui update <chart...> | --all   Update charts and keep your local edits (three-way merge)
  chartslibraryui list             List available charts
  chartslibraryui info <chart>     Show a chart's files and dependencies
  chartslibraryui suggest <file.csv>  Suggest charts from a local CSV
  chartslibraryui slides <slides.json>  Make PowerPoint slides from CSV files, on this computer
  chartslibraryui render <chart>   Save a chart as PNG, SVG or PDF (for emails and reports)
  chartslibraryui serve            Start an HTTP server that renders charts on request

Options
  --dir <path>        Target folder (default ${DEFAULT_DIR}, or src/${DEFAULT_DIR} in src/ projects)
  --from <path|url>   Registry folder or URL; point at your Pro download for Pro charts
  --cwd <path>        Project folder (default: the current folder)
  --overwrite         Replace existing files (default: keep them)
  --dry-run           Show what would be written
  --all               update: every chart installed in --dir

Slides
  suggest <file or folder> --slides   Column names and ready-made slides, without any cell values
  --data-dir <path>   Folder of the CSV files (default: the folder of slides.json)
  --encoding <name>   CSV encoding, when the automatic choice is wrong (e.g. windows-1250)
  --dry-run           Check the columns and numbers without drawing

Render, serve and slides (need Playwright: npm i -D playwright; Chrome, Edge or its own Chromium draws the charts)
  --props <file>      JSON file with the chart's props (data, x, series, format…)
  --data <file>       JSON rows (sets props.data; can be used without --props)
  --out <file>        Output file; .png, .svg or .pdf picks the format
  --width <px>        Chart layout width (default 800); export adds 16 px on each side
  --scale <n>         PNG pixel ratio (default 2)
  --theme dark        Dark theme (default light)   --font <css>  Font family (default: a sans-serif stack)
  --pro               Pro charts: downloads the licensed bundle with CLUI_TOKEN (variable or .env.local)
  --bundle <file>     Use this chart bundle (e.g. your copy of chartslibraryui-pro.js)
  --port <n>          serve: port (default 3999)   --host <h>  serve: address (default 127.0.0.1)

Examples
  npx chartslibraryui add line-chart bar-chart
  npx chartslibraryui add your-pro-chart --from ./chartslibraryui-pro
  CLUI_TOKEN=clui_… npx chartslibraryui add your-pro-chart   (Pro, with your access key)
  npx chartslibraryui suggest revenue.csv
  npx chartslibraryui render line-chart --props revenue.json --out revenue.png
  npx chartslibraryui slides slides.json --out results.pptx
`;

export async function main(argv = process.argv.slice(2), log = console.log) {
  const opts = parseArgs(argv);
  if (opts.version) return log(VERSION);
  const [cmd, ...rest] = opts._;
  opts._ = rest;
  if (opts.help || !cmd || cmd === "help") return log(HELP);
  if (cmd === "add") return add(opts, log);
  if (cmd === "update" || cmd === "upgrade") {
    const r = await update(opts, log);
    if (r.conflicts.length) process.exitCode = 1;
    return r;
  }
  if (cmd === "list" || cmd === "ls") return list(opts, log);
  if (cmd === "info") return info(opts, log);
  if (cmd === "suggest") {
    if (rest.length !== 1) throw new Error("Usage: chartslibraryui suggest <file.csv> [--slides], or suggest <folder> --slides for every CSV in a folder");
    const { suggestFile } = await import("./suggest.mjs");
    return suggestFile(rest[0], opts.cwd, log, { slides: opts.slides, encoding: opts.encoding });
  }
  if (cmd === "slides") {
    const { slidesCmd } = await import("./slides.mjs");
    return slidesCmd(opts, log);
  }
  if (cmd === "render") return renderCmd(opts, log);
  if (cmd === "serve") return serveCmd(opts, log);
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
    process.exitCode = 1; // process.exit() here can abort on Windows while a stream is still closing
  });
}
