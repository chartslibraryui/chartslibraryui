"""Draw ChartslibraryUI charts from Python tables."""
from __future__ import annotations

from collections.abc import Iterator
from datetime import datetime
from difflib import get_close_matches
from inspect import Parameter, Signature, signature
import json
import keyword
import re
from typing import Any, Callable
from warnings import warn

from ._data import callable_error, json_value, rows
from ._html import Chart, META, Theme, options

__version__ = "0.4.1"
_SCHEMAS = META["charts"]
_ALIASES = META["aliases"]
_JS_ONLY = META["js_only"]
_PRO = frozenset(META["pro"])
_MISSING = object()


def _is_iso_date(value: object) -> bool:
    if not isinstance(value, str) or not re.match(r"^\d{4}-\d{2}(?:$|-\d{2}(?:$|[T ]))", value):
        return False
    if len(value) == 7:
        value += "-01"
    try:
        datetime.fromisoformat(value.removesuffix("Z") + ("+00:00" if value.endswith("Z") else ""))
    except ValueError:
        return False
    return True


def _column_references(
    schemas: dict[str, Any], props: dict[str, Any]
) -> dict[str, str]:
    references = {}
    for name, spec in schemas.items():
        value = props.get(spec["js"])
        kind = spec.get("column")
        if value is None or not kind:
            continue
        if kind == "single":
            keys = [value]
        elif kind == "key":
            keys = [value.get("key")] if isinstance(value, dict) else []
        elif isinstance(value, list):
            keys = [item.get("key") if isinstance(item, dict) else item for item in value]
        else:
            keys = []
        for key in keys:
            if isinstance(key, str):
                references.setdefault(key, name)
    return references


def _pro_column_references(props: dict[str, Any]) -> set[str]:
    """Collect possible explicit selectors without shipping a Pro prop schema."""
    def names(value: Any) -> Iterator[str]:
        if isinstance(value, str):
            yield value
        elif isinstance(value, dict):
            for item in value.values():
                yield from names(item)
        elif isinstance(value, list):
            for item in value:
                yield from names(item)

    non_selectors = {"title", "subtitle", "description", "footnote", "source",
                     "theme", "mode", "format", "xType", "height"}
    return {name for key, value in props.items() if key not in non_selectors for name in names(value)}


def _css_width(width: int | str) -> str:
    if type(width) is int and width > 0:
        return f"{width}px"
    if isinstance(width, str) and re.fullmatch(r"(?:[1-9]\d*)(?:\.\d+)?(?:%|px|rem|em|vw)", width):
        return width
    raise ValueError('width must be a positive pixel count or CSS size such as "100%".')


def chart(
    slug: str,
    data: Any = _MISSING,
    *,
    width: int | str = "100%",
    height: int | None = None,
    theme: Theme = "auto",
    keep_columns: Any = None,
    **props: Any,
) -> Chart:
    """Build a chart by its hyphenated slug. Pro charts use options.pro_bundle.

    Saved output keeps only the columns the chart uses. Pass keep_columns=[...] to keep more.
    """
    for name, value in (("slug", slug), ("width", width), ("height", height), ("theme", theme), ("keep_columns", keep_columns)):
        if callable(value):
            raise callable_error(f"prop {name!a}")
    if not isinstance(slug, str):
        raise TypeError("Use a chart slug such as \"line-chart\".")
    js_only = _JS_ONLY.get(slug, ())
    for name in props:
        if name in js_only:
            raise TypeError(f"Prop {name!a} needs a JavaScript function. See https://chartslibraryui.com/docs/python.")
    pro = slug in _PRO
    bundle = options._pro_bundle if pro else None
    if pro and bundle is None:
        raise ValueError(
            f"{slug} is a Pro chart. Set chartslibraryui.options.pro_bundle to the "
            "chartslibraryui-pro.js file from Account > Downloads. "
            "See https://chartslibraryui.com/pricing for Pro access."
        )
    if not pro and slug not in _SCHEMAS:
        match = get_close_matches(slug, _SCHEMAS, n=1)
        hint = f"Did you mean {match[0]!a}?" if match else "Use a free chart slug."
        raise ValueError(f"Unknown chart {slug!a}. {hint}")
    schema = _SCHEMAS.get(slug)
    if callable(data):
        raise callable_error()
    if schema is not None and data is not _MISSING and "data" not in schema:
        required = ", ".join(name for name, spec in schema.items() if spec["required"])
        raise TypeError(f"{slug} does not accept data. Pass its chart props by name: {required}.")
    if height is not None and (type(height) is not int or height < 0):
        raise ValueError("height must be a non-negative pixel count.")
    if theme not in ("light", "dark", "auto"):
        raise ValueError('theme must be "light", "dark", or "auto".')
    if keep_columns is None:
        extra: set[str] = set()
    elif isinstance(keep_columns, (list, tuple, set, frozenset)) and all(isinstance(c, str) for c in keep_columns):
        extra = set(keep_columns)
    else:
        raise TypeError('keep_columns must be a list of column names, such as ["region"].')
    for canonical, legacy in _ALIASES.get(slug, {}).items():
        if canonical not in props:
            continue
        if props[canonical] is None and legacy in props:
            del props[canonical]
            continue
        props.pop(legacy, None)
        if pro:
            props[legacy] = props.pop(canonical)
    converted = {}
    for name, value in props.items():
        normalized = json_value(value, f"prop {name!a}")
        if schema is None:
            # The downloaded bundle owns the Pro prop definitions. Translate only top-level names.
            python_name = name[:-1] if name.endswith("_") and keyword.iskeyword(name[:-1]) else name
            js_name = re.sub(r"_([a-z0-9])", lambda match: match[1].upper(), python_name)
            if js_name in converted:
                raise TypeError(f"More than one prop maps to {js_name!a}. Pass each prop once.")
        else:
            if name not in schema:
                match = get_close_matches(name, schema, n=1)
                hint = f" Did you mean {match[0]!a}?" if match else " See the chart's help for its props."
                raise TypeError(f"Unknown prop {name!a} for {slug}.{hint}")
            js_name = schema[name]["js"]
        converted[js_name] = normalized
    if height is not None and (schema is None or "height" in schema):
        converted["height"] = height
    columns = None
    references = _column_references(schema, converted) if schema is not None else {}
    if data is not _MISSING:
        if pro:
            used = _pro_column_references(converted)
        elif slug == "sparkline":
            used = None
        else:
            # A free chart reads only the row fields its props name (column props, series keys, point_ranges
            # low/high...), plus the histogram's default "value". tests/test_columns.py covers this.
            used = set(references) | _pro_column_references(converted)
            if slug == "histogram" and "value" not in converted:
                used.add("value")
        # Free charts leave out the columns no prop names, so they never reach the saved HTML or notebook.
        # keep_columns stay in the output but convert like unused columns (a large integer becomes a string).
        values, columns = rows(data, used=used, keep=None if pro or used is None else extra)
        if pro and columns and used is not None and columns - used - extra:
            # Pro charts can read fields no prop names (a waterfall's "kind"), so their rows are kept whole.
            names = ", ".join(ascii(k) for k in sorted(columns - used - extra))
            warn(
                f"Pro chart output keeps every column, including {names}. "
                "Select only the columns the chart needs before sharing the file.",
                stacklevel=3,
            )
        if slug == "sparkline" and columns:
            if len(columns) != 1:
                raise ValueError("Sparkline needs one column. Select a single column or pass a list of values.")
            column, = columns
            values = [row.get(column) for row in values if isinstance(row, dict)]
        converted["data"] = values
    if schema is not None:
        for name, spec in schema.items():
            if converted.get(spec["js"]) is None:
                if legacy := spec.get("required_alias"):
                    raise TypeError(f"Missing required prop {name!a} for {slug}. Pass {name}=... or {legacy}=....")
                if spec["required"]:
                    raise TypeError(f"Missing required prop {name!a} for {slug}. Pass {name}=... to draw it.")
        if columns:
            for column, name in references.items():
                if column not in columns:
                    available = ", ".join(ascii(key) for key in sorted(columns))
                    raise ValueError(f"{name} refers to missing column {column!a}. Available columns: {available}.")
        x = converted.get("x")
        if "x_type" in schema and "xType" not in converted and columns and isinstance(x, str):
            dates = [row.get(x) for row in converted["data"] if isinstance(row, dict) and row.get(x) is not None]
            if dates and all(_is_iso_date(value) for value in dates):
                converted["xType"] = "time"
    return Chart(
        slug,
        json.dumps(converted, allow_nan=False, separators=(",", ":")),
        _css_width(width),
        height,
        theme,
        bundle,
    )


def _chart_function(slug: str) -> Callable[..., Chart]:
    def draw(*args: Any, **props: Any) -> Chart:
        return chart(slug, *args, **props)

    draw.__name__ = draw.__qualname__ = slug.replace("-", "_")
    schema = _SCHEMAS[slug]
    parameters = []
    if "data" in schema:
        default = Parameter.empty if schema["data"]["required"] else ...
        parameters.append(Parameter("data", Parameter.POSITIONAL_OR_KEYWORD, default=default))
    parameters.extend(parameter for parameter in signature(chart).parameters.values()
                      if parameter.kind == Parameter.KEYWORD_ONLY)
    parameters.extend(
        Parameter(name, Parameter.KEYWORD_ONLY, default=Parameter.empty if spec["required"] else ...)
        for name, spec in schema.items() if name not in {"data", "width", "height"}
    )
    draw.__signature__ = Signature(parameters, return_annotation=Chart)
    lines = [f"Draw a {slug.replace('-', ' ')}.", "", "Keyword props:"]
    for name, spec in schema.items():
        required = " (required)" if spec["required"] else ""
        lines.append(f"  {name}{required}: {spec.get('description', spec['type'])}")
    lines.append("  width, height, theme: control the size and appearance of the output.")
    draw.__doc__ = "\n".join(lines)
    return draw


__all__ = ["Chart", "chart", "options"]
for _slug in _SCHEMAS:
    _draw = _chart_function(_slug)
    globals()[_draw.__name__] = _draw
    __all__.append(_draw.__name__)
