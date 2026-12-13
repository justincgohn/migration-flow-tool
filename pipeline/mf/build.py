"""Write site/data: meta, counties, slugs and one flow file per county.

The contracts are in docs/data-dictionary.md.

assemble() turns the readers' output into the payloads. It stores the inputs
(stayed, moved in, moved out, AGI in and out, from abroad) and both classes per
year, plus the top flows. Net, per 100 and income per household are derived
by measure.py here and by measure.js in the browser.

A county-year with no published total, or no non-migrant row, on either side
is null in every series. No total is rebuilt.
"""

from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path

from mf import config, geography, irs, measure, slugs
from mf.irs import CountyYear, Row

SOURCES = {
    "irs": {
        "publisher": "IRS Statistics of Income",
        "series": "U.S. Population Migration Data, county-to-county files",
        "url": "https://www.irs.gov/statistics/soi-tax-stats-migration-data",
    },
    "shapes": {
        "publisher": "U.S. Census Bureau",
        "series": "Cartographic boundary file, counties, 2023, 1:20,000,000",
        "url": "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_20m.zip",
    },
}

SERIES = ("s", "mi", "mo", "ai", "ao", "ab", "k", "ki")

# Spot checks, from the raw IRS rows read by hand: (fips, pair, expected values).
SPOT_CHECKS = (
    ("48085", "2324", {"s": 425536, "mi": 50249, "mo": 42402, "ai": 4962979000,
                       "ao": 4219598000, "ab": 277, "k": 3}),
    ("06059", "2324", {"s": 1287366, "mi": 54394, "mo": 65639, "ab": 659, "k": 1}),
    ("12099", "1112", {"s": 510210, "mi": 43056, "mo": 39206, "ai": 3581794000,
                       "ao": 1923283000, "ab": 448, "k": 3}),
)


class BuildError(RuntimeError):
    """A check failed."""


def _add(a: Row | None, b: Row | None) -> Row | None:
    if a is None:
        return b
    if b is None:
        return a
    return Row(a.subject, a.partner, a.n1 + b.n1, (a.n2 or 0) + (b.n2 or 0),
               (a.agi or 0) + (b.agi or 0))


def _merge(a: CountyYear, b: CountyYear) -> CountyYear:
    """Two county-years that land on one code are summed."""
    return CountyYear(
        us_total=_add(a.us_total, b.us_total),
        foreign=_add(a.foreign, b.foreign),
        nonmigrant=_add(a.nonmigrant, b.nonmigrant),
        partners=a.partners + b.partners,
    )


def _subjects(side: dict[str, CountyYear], pair: str, counties: frozenset) -> dict[str, CountyYear]:
    """Resolve subject codes. Legacy subjects have no page and are dropped."""
    out: dict[str, CountyYear] = {}
    for code, cy in side.items():
        try:
            fips, legacy = geography.resolve(code, pair, counties)
        except geography.UnknownCode as err:
            raise BuildError(str(err)) from err
        if legacy:
            continue
        out[fips] = _merge(out[fips], cy) if fips in out else cy
    return out


def _top(cy: CountyYear, pair: str, counties: frozenset, fips: str) -> list:
    try:
        return measure.top_flows(cy, pair, counties, n=config.TOP_FLOWS, subject=fips)
    except geography.UnknownCode as err:
        raise BuildError(str(err)) from err


def _flows(cy: CountyYear, pair: str, counties: frozenset, fips: str) -> dict:
    t = cy.us_total
    return {"total": [t.n1, t.n2 or 0, t.agi or 0], "rows": _top(cy, pair, counties, fips)}


def assemble(data: dict[str, tuple[dict, dict]], counties: frozenset, names: dict) -> dict:
    """Payloads from {pair: (inflow, outflow)} county-year dictionaries."""
    years = [p for p in config.PAIRS if p in data]
    today = dt.date.today().isoformat()
    cols = {f: {k: [None] * len(years) for k in SERIES} for f in counties}
    flows = {f: {"in": {}, "out": {}} for f in counties}
    not_available: dict[str, dict[str, str]] = {}
    nm_diff = {}
    agi_unpublished = 0

    for yi, pair in enumerate(years):
        inflow, outflow = (_subjects(side, pair, counties) for side in data[pair])
        na: dict[str, str] = {}
        nm_diff[pair] = 0
        for fips in sorted(counties):
            i, o = inflow.get(fips), outflow.get(fips)
            # Check every partner code, even for counties that end up null.
            for cyx in (i, o):
                if cyx is not None:
                    _top(cyx, pair, counties, fips)
            reason = geography.expected_na(fips, pair)
            f = None if reason else measure.county_year(i, o)
            if f is None:
                na[fips] = reason or "unpublished"
                continue
            if measure.nm_differs(i, o):
                nm_diff[pair] += 1
            for side in (i, o):
                if side.us_total.agi is None:
                    agi_unpublished += 1
            d = measure.derive(f)
            vals = {
                "s": f.stayed, "mi": f.moved_in, "mo": f.moved_out,
                "ai": f.agi_in, "ao": f.agi_out, "ab": f.abroad,
                "k": measure.class_of(d["per100"], config.HH_CUTS),
                "ki": measure.class_of(d["income_per_hh"], config.INCOME_CUTS),
            }
            for key, v in vals.items():
                cols[fips][key][yi] = v
            flows[fips]["in"][pair] = _flows(i, pair, counties, fips)
            flows[fips]["out"][pair] = _flows(o, pair, counties, fips)
        not_available[pair] = na

    entries = {}
    for fips in sorted(counties):
        if fips not in names:
            raise BuildError(f"County {fips} has no name")
        name, state = names[fips]
        entries[fips] = {"name": name, "state": state, **cols[fips]}

    meta = {
        "generated": today,
        "years": years,
        "labels": {p: config.label(p) for p in years},
        "classes": {"households": list(config.HH_CUTS), "income": list(config.INCOME_CUTS)},
        "small_base": config.SMALL_BASE,
        "breaks": list(config.BREAKS),
        "not_available": {p: v for p, v in not_available.items() if v},
        "legacy": {f: {"name": n, "state": s, "last": last} for f, (n, s, last) in config.LEGACY.items()},
        "data_through": years[-1],
        "released": {years[-1]: config.LATEST_RELEASE},
        "retrieved": today,
        "sources": SOURCES,
    }
    old = slugs.build()
    return {
        "meta": meta,
        "counties": {"years": years, "counties": entries},
        "flows": flows,
        "slugs": {s: f for s, f in old.items() if f in counties},
        "stats": {"nm_differs": nm_diff, "agi_unpublished": agi_unpublished},
    }


def dumps(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))


def _write_atomic(path: Path, body: str) -> int:
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(body + "\n", encoding="utf-8")
    os.replace(tmp, path)
    return path.stat().st_size


def write(out: dict, outdir: Path) -> dict[str, int]:
    """Write meta, counties, slugs and flows/<fips>.json. Returns sizes in bytes.

    Flow files for counties no longer in the output are removed.
    """
    outdir.mkdir(parents=True, exist_ok=True)
    sizes = {}
    for name, key in (("meta.json", "meta"), ("counties.json", "counties"), ("slugs.json", "slugs")):
        sizes[name] = _write_atomic(outdir / name, dumps(out[key]))
    fdir = outdir / "flows"
    fdir.mkdir(exist_ok=True)
    keep = set()
    for fips, body in out["flows"].items():
        name = f"{fips}.json"
        keep.add(name)
        sizes[f"flows/{name}"] = _write_atomic(fdir / name, dumps(body))
    for old in fdir.glob("*.json"):
        if old.name not in keep:
            old.unlink()
    return sizes


# Checks.


def _with_data(out: dict, i: int):
    for fips, v in out["counties"]["counties"].items():
        if v["s"][i] is not None:
            yield fips, v


def balance(out: dict, pair: str) -> tuple[int, int, float]:
    """National Moved in and Moved out over counties with data, and the gap in percent."""
    i = out["counties"]["years"].index(pair)
    mi = mo = 0
    for _fips, v in _with_data(out, i):
        mi += v["mi"][i]
        mo += v["mo"][i]
    gap = abs(mi - mo) / mo * 100 if mo else 100.0
    if gap > config.BALANCE_TOL * 100:
        raise BuildError(
            f"{config.label(pair)}: Moved in {mi:,} and Moved out {mo:,} differ by {gap:.1f}%, "
            f"over {config.BALANCE_TOL * 100:.0f}%"
        )
    return mi, mo, gap


def spot_checks(out: dict) -> list[str]:
    """One line per check: "ok ..." or "MISMATCH ..." with the actual values."""
    lines = []
    c = out["counties"]
    for fips, pair, want in SPOT_CHECKS:
        i = c["years"].index(pair)
        v = c["counties"][fips]
        got = {k: v[k][i] for k in want}
        status = "ok" if got == want else "MISMATCH"
        lines.append(f"{status} {v['name']}, {v['state']} {config.label(pair)}: "
                     f"{got}" + ("" if got == want else f" expected {want}"))
    return lines


def class_counts(out: dict, pair: str) -> dict[str, list[int]]:
    i = out["counties"]["years"].index(pair)
    res = {"households": [0] * 5, "income": [0] * 5}
    for _fips, v in _with_data(out, i):
        for view, key in (("households", "k"), ("income", "ki")):
            if v[key][i] is not None:
                res[view][v[key][i]] += 1
    return res


def summary(out: dict, sizes: dict[str, int]) -> list[str]:
    meta, c = out["meta"], out["counties"]
    years = meta["years"]
    lines = []
    for i, pair in enumerate(years):
        n = sum(1 for _ in _with_data(out, i))
        na = meta["not_available"].get(pair, {})
        reasons = {r: sum(1 for x in na.values() if x == r)
                   for r in ("unpublished", "connecticut", "alaska_split", "bedford")}
        mi, mo, gap = balance(out, pair)
        lines.append(
            f"{config.label(pair)}: {n:,} counties with data, {len(na)} not available "
            f"(unpublished {reasons['unpublished']}, connecticut {reasons['connecticut']}, "
            f"alaska_split {reasons['alaska_split']}, bedford {reasons['bedford']}); "
            f"moved in {mi:,}, moved out {mo:,}, gap {gap:.2f}%"
        )
    stats = out.get("stats", {})
    if stats:
        diff = sum(stats["nm_differs"].values())
        lines.append(f"Non-migrant rows that differ between files: {diff} "
                     f"({', '.join(f'{p} {n}' for p, n in stats['nm_differs'].items() if n) or 'none'})")
        lines.append(f"County-years with an unpublished AGI on a published total (counted as 0): "
                     f"{stats['agi_unpublished']}")
    for pair in ("1112", "1920", "2324"):
        if pair not in years:
            continue
        for view, counts in class_counts(out, pair).items():
            tot = sum(counts)
            if not tot:
                continue
            pct = ", ".join(f"{x:,} ({x / tot * 100:.1f}%)" for x in counts)
            warn = "" if all(0.03 <= x / tot <= 0.60 for x in counts) else "  OUTSIDE 3% TO 60%"
            lines.append(f"Classes {config.label(pair)} {view}: {pct}{warn}")
    lines.append(f"Counties: {len(c['counties']):,}; old-link slugs: {len(out['slugs']):,}")
    flow_sizes = {k: v for k, v in sizes.items() if k.startswith("flows/")}
    if flow_sizes:
        big = max(flow_sizes, key=flow_sizes.get)
        lines.append(f"Largest flow file: {big} {flow_sizes[big] / 1024:.1f} KB")
        lines.append(f"Flow files: {len(flow_sizes):,}, together {sum(flow_sizes.values()) / 1024 / 1024:.1f} MB")
    lines.append(f"Total size: {sum(sizes.values()) / 1024 / 1024:.1f} MB")
    return lines


def run(outdir: Path = config.SITE_DATA, log=print) -> dict:
    counties = geography.county_set()
    names = geography.names()
    data = {}
    for pair in config.PAIRS:
        log(f"Reading {config.label(pair)}")
        try:
            data[pair] = irs.load(pair)
        except ValueError as err:
            raise BuildError(str(err)) from err
    out = assemble(data, counties, names)
    missing = sorted(f for f in counties if f not in names)
    if missing:
        raise BuildError(f"{len(missing)} counties have no name, first {missing[:3]}")
    for pair in out["meta"]["years"]:
        balance(out, pair)
    checks = spot_checks(out)
    sizes = write(out, outdir)
    for line in summary(out, sizes) + checks:
        log(line)
    if any(not line.startswith("ok") for line in checks):
        raise BuildError("A spot check does not match the raw IRS rows")
    return out
