"""Generate standalone pages and isolated notebook output."""
from __future__ import annotations

from dataclasses import dataclass, field
from functools import lru_cache
from html import escape
from importlib.resources import files
import json
from pathlib import Path
import re
from typing import Literal
from uuid import uuid4

ASSETS = files(__package__).joinpath("_assets")
META = json.loads(ASSETS.joinpath("charts.json").read_text(encoding="utf-8"))
CDN = f'https://chartslibraryui.com/cdn/{META["version"]}/chartslibraryui.js'
Theme = Literal["light", "dark", "auto"]


@dataclass(frozen=True)
class _ProBundle:
    path: Path
    script: str = field(repr=False)


@dataclass
class Options:
    offline: bool = False
    _pro_bundle: _ProBundle | None = field(default=None, init=False, repr=False)

    @property
    def pro_bundle(self) -> Path | None:
        """Local classic JavaScript bundle from Account > Downloads."""
        return self._pro_bundle.path if self._pro_bundle else None

    @pro_bundle.setter
    def pro_bundle(self, path: str | Path | None) -> None:
        if path is None:
            self._pro_bundle = None
            return
        file = Path(path).expanduser().resolve()
        name = "chartslibraryui-pro.js from Account > Downloads"
        if file.suffix.lower() != ".js":
            raise ValueError(f"Choose the classic JavaScript file {name}.")
        try:
            script = file.read_text(encoding="utf-8-sig")
        except OSError as error:
            raise OSError(f"Could not read the Pro bundle at {str(file)!a}. Choose {name}.") from error
        except UnicodeError as error:
            raise ValueError(f"The Pro bundle must be UTF-8. Download {name} again.") from error
        if not script.startswith("/*! ChartslibraryUI Pro ") or not re.search(
            r"\bvar\s+ChartsLibraryUI\s*=", script
        ):
            raise ValueError(f"This file is not a ChartslibraryUI Pro script. Choose {name}.")
        if "</script" in script.lower():
            raise ValueError(f"This Pro bundle cannot be embedded in HTML. Download {name} again.")
        self._pro_bundle = _ProBundle(file, script)


options = Options()


@lru_cache(maxsize=1)
def _bundle() -> str:
    return ASSETS.joinpath("chartslibraryui.js.txt").read_text(encoding="utf-8")


_STYLE = """
html {color-scheme: light; background: #fff; color: #18181b;}
html.dark {color-scheme: dark; background: #141416; color: #fafafa;}
body {margin: 0; font-family: Inter, "Segoe UI", Roboto, Arial, sans-serif;}
#chart {display: flow-root;}
#status {margin: 12px;}
"""
_DRAW = """
const mount = document.getElementById("chart");
const status = document.getElementById("status");
const {slug, props, width, theme, resize, pro} = JSON.parse(document.getElementById("chart-data").textContent);
mount.style.width = width;
const colors = matchMedia("(prefers-color-scheme: dark)");
const setTheme = () => document.documentElement.classList.toggle(
    "dark", theme === "dark" || (theme === "auto" && colors.matches)
);
setTheme();
if (theme === "auto") colors.addEventListener("change", setTheme);
if (resize) {
    new ResizeObserver(() => {
        parent.postMessage({chartslibraryui: resize, height: Math.ceil(document.body.scrollHeight)}, "*");
    }).observe(document.body);
}
try {
    const api = window.ChartsLibraryUI;
    if (pro && (api?.edition !== "pro" || !api.charts?.includes(slug))) {
        throw new Error("This Pro bundle cannot draw this chart. Download the latest Pro JavaScript bundle from Account > Downloads.");
    }
    if (typeof api?.render !== "function") {
        throw new Error("The chart script could not load. Use offline output if the site is unavailable.");
    }
    api.render(mount, slug, props);
    status.hidden = true;
} catch (error) {
    status.textContent = error.message;
}
"""
_RESIZE = """
const installed = Symbol.for("chartslibraryui.notebook.resize");
if (!window[installed]) {
    window[installed] = true;
    window.addEventListener("message", (event) => {
        const {chartslibraryui: id, height} = event.data || {};
        if (typeof id !== "string" || !/^clui-[0-9a-f]{32}$/.test(id)) return;
        const frame = document.getElementById(id);
        if (frame instanceof HTMLIFrameElement && event.source === frame.contentWindow &&
            Number.isSafeInteger(height) && height > 0) {
            frame.height = String(height);
        }
    });
}
"""


@dataclass(frozen=True)
class Chart:
    """A chart that can be saved or displayed in a notebook or Streamlit."""
    _slug: str
    _json: str
    _width: str
    _height: int | None
    _theme: Theme
    _pro_bundle: _ProBundle | None = field(default=None, repr=False)

    def _document(self, *, offline: bool, resize: str | None = None, outer_width: bool = False) -> str:
        # Keep user strings out of executable JavaScript and script end tags.
        width = "100%" if outer_width else self._width
        pro = self._pro_bundle
        offline = offline or pro is not None
        data = (
            f'{{"slug":{json.dumps(self._slug)},"props":{self._json},'
            f'"theme":{json.dumps(self._theme)},"width":{json.dumps(width)},'
            f'"resize":{json.dumps(resize)},"pro":{json.dumps(pro is not None)}}}'
        ).replace("<", r"\u003c").replace(">", r"\u003e").replace("&", r"\u0026")
        source = "" if offline else f" {CDN}"
        policy = (
            f"default-src 'none'; script-src 'unsafe-inline'{source}; style-src 'unsafe-inline'; "
            "img-src data: blob:; base-uri 'none'; form-action 'none'"
        )
        script = (
            f"<script>{pro.script if pro else _bundle()}</script>" if offline else
            f'<script src="{CDN}" integrity="{META["integrity"]}" crossorigin="anonymous"></script>'
        )
        return (
            f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
            f'<meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
            f'<title>ChartslibraryUI</title><style>{_STYLE}</style></head>'
            f'<body><div id="chart"></div><p id="status" role="status">Loading chart…</p>'
            f'<script type="application/json" id="chart-data">{data}</script>'
            f'{script}<script>{_DRAW}</script></body></html>'
        )

    def to_html(self) -> str:
        """Return a self-contained HTML page that works offline."""
        return self._document(offline=True)

    def save(self, path: str | Path) -> None:
        """Write one UTF-8 HTML file that works offline."""
        Path(path).write_text(self.to_html(), encoding="utf-8")

    def _repr_html_(self) -> str:
        frame_id = "clui-" + uuid4().hex
        doc = escape(self._document(offline=options.offline, resize=frame_id, outer_width=True), quote=True)
        height = (self._height or 300) + 60
        # The real srcdoc also works in a notebook frontend that strips output scripts.
        return (
            f'<iframe id="{frame_id}" title="ChartslibraryUI" sandbox="allow-scripts allow-downloads"'
            f' srcdoc="{doc}" style="width:{self._width};max-width:100%;border:0" height="{height}"></iframe>'
            f'<script>(() => {{{_RESIZE}}})();</script>'
        )
