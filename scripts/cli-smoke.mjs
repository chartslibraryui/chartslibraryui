// Packs the CLI exactly as npm publishes it, installs it into a fresh project, and runs it through npx
// (the node_modules/.bin path users hit). Fails if nothing is printed or no files are written.
// Usage: node scripts/release/cli-smoke.mjs [--from <registry folder or url>]   (default: ./public/r, the local build)
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// the folder that holds cli/: two levels up here, one level up in the public repo (scripts/cli-smoke.mjs)
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const root = ["..", "../.."].map((up) => path.resolve(here, up)).find((dir) => fs.existsSync(path.join(dir, "cli", "package.json")));
const i = process.argv.indexOf("--from");
const from = i > 0 ? process.argv[i + 1] : path.join(root, "public", "r");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clui-smoke-"));
const run = (cmd, cwd) => execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

try {
  const tgz = run(`npm pack "${path.join(root, "cli")}" --silent`, tmp).trim().split(/\r?\n/).pop();
  const proj = path.join(tmp, "proj");
  fs.mkdirSync(proj);
  fs.writeFileSync(path.join(proj, "package.json"), '{"name":"smoke","private":true}');
  run(`npm install "${path.join(tmp, tgz)}" --silent --no-audit --no-fund`, proj);
  const out = run(`npx --no-install chartslibraryui add line-chart bar-chart --from "${from}"`, proj);
  const files = fs.existsSync(path.join(proj, "components/charts")) ? fs.readdirSync(path.join(proj, "components/charts"), { recursive: true }) : [];
  if (!out.trim()) throw new Error("the CLI printed nothing");
  if (!files.includes("line-chart.tsx") || !files.some((f) => String(f).replace(/\\/g, "/") === "core/frame.tsx"))
    throw new Error(`expected chart and core files, got: ${files.join(", ") || "none"}`);
  console.log(`cli smoke ok: ${tgz}, ${files.filter((f) => String(f).endsWith(".tsx") || String(f).endsWith(".ts")).length} source files written`);
} catch (e) {
  console.error(`cli smoke FAILED: ${e.message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
