"""Slugs for the old page's hash links, such as #collin-county-tx."""

from __future__ import annotations

import json
import re
from pathlib import Path

OLD_COUNTY_LIST = Path(__file__).resolve().parent / "legacy" / "old_county_list.json"


def slug(name: str) -> str:
    """The old page's rule: lower case, runs outside a-z0-9 to "-", trimmed."""
    s = re.sub(r"[^a-z0-9]+", "-", name.lower())
    s = re.sub(r"-+", "-", s)
    return s.strip("-")


def build(path: Path = OLD_COUNTY_LIST) -> dict[str, str]:
    """Slug to 5-digit FIPS for every county in the old list."""
    out: dict[str, str] = {}
    for entry in json.loads(Path(path).read_text(encoding="utf-8")):
        s = slug(entry["name"])
        if s in out:
            raise ValueError(f"Two old counties share the slug {s!r}")
        out[s] = entry["fips"].replace("_", "")
    return out
