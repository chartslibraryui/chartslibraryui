"""Convert tables and nested chart values without importing dataframe libraries."""
from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from itertools import repeat
import math
from numbers import Integral, Real
from typing import Any, Union
from uuid import UUID
from warnings import warn

JSON = Union[None, bool, int, float, str, list["JSON"], dict[str, "JSON"]]
MAX_EXACT_INT = 2 ** 53


class _UnsupportedValue(TypeError):
    pass


def callable_error(location: str = "chart data") -> TypeError:
    return TypeError(
        f'Functions cannot be passed to the browser in {location}. Use plain values or an object '
        'such as {"kind": "currency", "currency": "EUR"} for formatting. '
        'Callbacks need JavaScript. See https://chartslibraryui.com/docs/python.'
    )


def column_names(keys: Iterable[Any], location: str = "chart data") -> list[str]:
    names = list(keys)
    if any(isinstance(key, tuple) for key in names):
        raise ValueError(f"Multi-level columns in {location} are not supported. Flatten them to single string names.")
    for key in names:
        if not isinstance(key, str):
            raise TypeError(
                f"Column names in {location} must be strings. To rename {key!a} and other pandas "
                "columns, use df.columns = df.columns.astype(str)."
            )
    if len(set(names)) != len(names):
        raise ValueError(f"Duplicate column names in {location}. Give every column a unique name.")
    return names


def _is_library_type(value: Any, library: str, *names: str) -> bool:
    return any(
        cls.__name__ in names and cls.__module__.partition(".")[0] == library
        for cls in type(value).__mro__
    )


def _is_column(value: Any) -> bool:
    if isinstance(value, Sequence) and not isinstance(value, (str, bytes, bytearray)):
        return True
    library = type(value).__module__.partition(".")[0]
    if library == "numpy":
        return getattr(value, "ndim", None) == 1
    # Subclasses can live in an application's module.
    return _is_library_type(value, "pandas", "Series", "Index") or _is_library_type(value, "polars", "Series")


def json_value(value: Any, location: str = "chart data", *, unused: bool = False) -> JSON:
    if callable(value):
        raise callable_error(location)
    if value is None or isinstance(value, (str, bool)):
        return value

    value_type = type(value)
    library = value_type.__module__.partition(".")[0]
    if library == "pandas":
        if value_type.__name__ in {"NAType", "NaTType"}:
            return None
        if value_type.__name__ == "Period":
            return str(value)
    if isinstance(value, datetime):
        if value.utcoffset() is None and not any(
            (value.hour, value.minute, value.second, value.microsecond, getattr(value, "nanosecond", 0))
        ):
            return value.date().isoformat()
        return value.isoformat()
    if isinstance(value, (date, time)):
        return value.isoformat()
    if isinstance(value, (UUID, timedelta)):
        return str(value)
    if library == "numpy":
        # datetime64[ns].item() is an integer; use a datetime unit first.
        dtype = getattr(value, "dtype", None)
        if dtype is not None and dtype.kind in {"M", "m"}:
            kind = "datetime64" if dtype.kind == "M" else "timedelta64"
            return json_value(value.astype(f"{kind}[us]").item(), location, unused=unused)
        if dtype is not None and dtype.kind == "b":
            return bool(value)
    if isinstance(value, Decimal):
        if not value.is_finite():
            return None
        if value != value.to_integral_value():
            value = float(value)
    if isinstance(value, (Integral, Decimal)):
        if not -MAX_EXACT_INT <= value <= MAX_EXACT_INT:
            if unused:
                return str(value)
            raise ValueError(f"An integer beyond 2^53 in {location} loses browser precision. Use a string or rescale it.")
        return int(value)
    if isinstance(value, Real):
        number = float(value)
        return number if math.isfinite(number) else None
    if isinstance(value, Mapping):
        return {
            key: json_value(value[key], location, unused=unused)
            for key in column_names(value, location)
        }
    if _is_column(value):
        return [json_value(item, location, unused=unused) for item in value]
    type_name = value_type.__name__.encode("ascii", "backslashreplace").decode("ascii")
    raise _UnsupportedValue(f"Cannot use {type_name} in {location}. Use a JSON value, number or date.")


def _pandas_records(frame: Any) -> tuple[list[str], Iterable[tuple[Any, ...]]]:
    names = column_names(frame.columns)
    named_levels = [(position, name) for position, name in enumerate(frame.index.names) if name is not None]
    index_names = column_names(name for _, name in named_levels)
    if set(index_names).intersection(names):
        raise ValueError("A named index conflicts with a column. Rename the index or the column.")
    records = frame.itertuples(index=False, name=None) if names else repeat((), len(frame))
    if not named_levels:
        return names, records
    index_values = frame.index if frame.index.nlevels > 1 else ((key,) for key in frame.index)
    return index_names + names, (
        tuple(key[position] for position, _ in named_levels) + values
        for key, values in zip(index_values, records)
    )


def _dict_records(value: Mapping) -> tuple[list[str], Iterable[tuple[Any, ...]]]:
    names = column_names(value)
    columns = list(value.values())
    indexes = []
    for name, column in zip(names, columns):
        if callable(column):
            raise callable_error(f"column {name!a}")
        if not _is_column(column):
            raise TypeError(f"A dict of columns needs a sequence of values. Check column {name!a}.")
        if _is_library_type(column, "pandas", "Series"):
            indexes.append((name, column.index))
    if indexes:
        first_name, first_index = indexes[0]
        for name, index in indexes[1:]:
            if not first_index.equals(index):
                raise ValueError(
                    f"Pandas Series in columns {first_name!a} and {name!a} have different indexes. "
                    "Align them before plotting, or pass lists to pair by position."
                )
    if len({len(column) for column in columns}) > 1:
        raise ValueError("Column lengths differ. Give every column the same number of rows.")
    return names, zip(*columns)


def _records_json(
    records: Iterable[Iterable[tuple[str, Any]]], columns: set[str], used: set[str] | None, keep: set[str] | None = None
) -> tuple[list[JSON], set[str]]:
    locations = {key: f"column {key!a}" for key in columns}
    unused = columns - used if used is not None else set()
    if keep is not None and unused - keep:
        # Leave out unused columns not asked for before converting them: they never reach the output, so they can't
        # fail or warn. Columns in keep stay, converted leniently like any unused column.
        skip = frozenset(unused - keep)
        records = ((item for item in record if item[0] not in skip) for record in records)
        columns, unused = columns - skip, unused - skip
    omitted = set()
    result = []
    for record in records:
        row = {}
        for key, item in record:
            if key not in omitted:
                try:
                    row[key] = json_value(item, locations[key], unused=key in unused)
                except _UnsupportedValue:
                    if key not in unused:
                        raise
                    omitted.add(key)
        result.append(row)
    if omitted:
        for row in result:
            for key in omitted:
                row.pop(key, None)
        names = ", ".join(ascii(key) for key in sorted(omitted))
        warn(f"Omitted unused columns with unsupported values: {names}.", stacklevel=4)
    return result, columns - omitted


def rows(value: Any, *, used: set[str] | None = None, keep: set[str] | None = None) -> tuple[list[JSON], set[str] | None]:
    """Return JSON data and table column names, or None for a sequence of values."""
    if callable(value):
        raise callable_error()
    if _is_library_type(value, "pandas", "DataFrame"):
        names, records = _pandas_records(value)
    elif _is_library_type(value, "polars", "DataFrame"):
        names, records = column_names(value.columns), value.iter_rows()
    elif isinstance(value, Mapping):
        names, records = _dict_records(value)
    elif _is_column(value):
        items = list(value)
        if all(isinstance(item, Mapping) for item in items):
            columns = set(column_names(dict.fromkeys(key for item in items for key in item)))
            return _records_json((item.items() for item in items), columns, used, keep)
        return [json_value(item) for item in items], None
    else:
        raise TypeError("Use a pandas or polars DataFrame or Series, a list of rows, or a dict of columns.")
    return _records_json((zip(names, record) for record in records), set(names), used, keep)
