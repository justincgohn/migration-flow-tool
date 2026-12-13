"""County set, names, recodes, legacy codes and expected gaps."""

import json
from functools import lru_cache
from pathlib import Path

from . import config

NAMES_PATH = Path(__file__).resolve().parent / "county_names.json"


class UnknownCode(ValueError):
    """A county code that is not in the set, the recode list or the legacy list."""


@lru_cache(maxsize=None)
def _county_set(path: str) -> frozenset:
    topo = json.loads(Path(path).read_text(encoding="utf-8"))
    return frozenset(g["id"] for g in topo["objects"]["counties"]["geometries"])


def county_set(topo_path=config.SITE_DATA / "counties.topo.json") -> frozenset:
    return _county_set(str(topo_path))


@lru_cache(maxsize=1)
def _names() -> dict:
    raw = json.loads(NAMES_PATH.read_text(encoding="utf-8"))
    return {fips: (v[0], v[1]) for fips, v in raw.items()}


def names() -> dict:
    return dict(_names())


def resolve(code: str, pair: str, counties: frozenset) -> tuple:
    """Return (FIPS after recode, is_legacy). Unknown codes stop the build."""
    code = config.RECODES.get(code, code)
    if code in counties:
        return code, False
    legacy = config.LEGACY.get(code)
    if legacy is not None and config.pair_index(pair) <= config.pair_index(legacy[2]):
        return code, True
    raise UnknownCode(
        f"County code {code} in {config.label(pair)} is not in the county set, "
        "the recode list or the legacy list"
    )


def expected_na(fips: str, pair: str):
    """Reason a county is null in a pair even when the file has rows, else None."""
    rule = config.NOT_BEFORE.get(fips)
    if rule and config.pair_index(pair) < config.pair_index(rule[0]):
        return rule[1]
    return None


def label(fips: str, names: dict) -> str:
    name, state = names[fips]
    return f"{name}, {state}"


def legacy_label(fips: str) -> str:
    name, state, _last = config.LEGACY[fips]
    return f"{name}, {state} (former)"
