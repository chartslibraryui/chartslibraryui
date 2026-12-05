# chartslibraryui

Install [ChartslibraryUI](https://chartslibraryui.com) React chart components into your project as source files.
Zero dependencies. Node 18+.

```bash
npx chartslibraryui add line-chart bar-chart          # free charts from the public registry
npx chartslibraryui add waterfall-chart --from ./chartslibraryui-pro   # Pro, from your download
npx chartslibraryui list
npx chartslibraryui info pie-chart
```

| Option | Default | |
|---|---|---|
| `--dir <path>` | `components/charts` | Where files are written |
| `--from <path or url>` | `https://chartslibraryui.com/r` | Registry folder or URL |
| `--overwrite` | off | Replace existing files (otherwise your edits are kept) |
| `--dry-run` | off | Show what would be written |

Files outside `--dir` are never written. MIT licensed.
