# chartslibraryui

Install [ChartslibraryUI](https://chartslibraryui.com) React chart components into your project as source files,
and render charts as PNG, SVG or PDF on a server. Zero dependencies for installing. Node 18+.

```bash
npx chartslibraryui add line-chart bar-chart          # free charts from the public registry
npx chartslibraryui add your-pro-chart --from ./chartslibraryui-pro   # Pro, from your download
npx chartslibraryui update --all                      # take new releases, keep your local edits (3-way merge)
npx chartslibraryui list
npx chartslibraryui info pie-chart
```

| Option | Default | |
|---|---|---|
| `--dir <path>` | `components/charts` | Where files are written |
| `--from <path or url>` | `https://chartslibraryui.com/r` | Registry folder or URL |
| `--overwrite` | off | Replace existing files (otherwise your edits are kept) |
| `--dry-run` | off | Show what would be written |

`update` merges each file against the original saved by `add` in `.chartslibraryui/`; on a conflict it keeps your
file, writes `<file>.new` and exits with code 1. Files outside `--dir` (and that folder) are never written. MIT licensed.

## Use free charts in React

For React 18 or 19, install with `npm install chartslibraryui` and import the theme once in your app entry.

```tsx
import { LineChart } from "chartslibraryui";
import "chartslibraryui/styles.css";
```

You can also import from `chartslibraryui/line-chart`. TypeScript definitions come with the package.
For programmatic CLI helpers, use `chartslibraryui/cli`.

## Get chart suggestions from a CSV

```bash
npx chartslibraryui suggest sales.csv
```

Use a local CSV with a header and at least two columns. The command checks up to 2,000 data rows in files up to 50 MB. It prints three chart choices, including at least one free choice, with install commands and short JSX examples. Pro choices are labelled. The command makes no network requests and writes no files.

## Render charts as images (emails, reports)

Needs Playwright next to your project: `npm i -D playwright && npx playwright install chromium`.

```bash
npx chartslibraryui render line-chart --props revenue.json --out revenue.png   # or .svg, .pdf
npx chartslibraryui serve --port 3999                                         # POST /render {chart, props, format}
```

```js
import { createRenderer } from "chartslibraryui/render";
const r = await createRenderer();
const png = await r.render({ chart: "line-chart", props: { data, x: "month", series: ["revenue"] }, format: "png" });
await r.close();
```

Pro charts: add `--pro` with `CLUI_TOKEN` set, or `--bundle ./chartslibraryui-pro.js`.
Guide: https://chartslibraryui.com/docs/server-images
