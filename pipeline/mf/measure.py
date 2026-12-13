"""The measure: base households, net, net per 100 households, net income."""

from __future__ import annotations

from typing import NamedTuple

from . import geography
from .irs import CountyYear


class Figures(NamedTuple):
    stayed: int
    moved_in: int
    moved_out: int
    agi_in: int
    agi_out: int
    abroad: int | None


def county_year(inflow: CountyYear | None, outflow: CountyYear | None) -> Figures | None:
    """Inputs for one county-year, or None when it is not available.

    Not available: no published total on either side, or no non-migrant row
    on either side. No total is rebuilt. Stayed comes from the inflow row.
    """
    if inflow is None or outflow is None:
        return None
    if inflow.us_total is None or outflow.us_total is None:
        return None
    if inflow.nonmigrant is None or outflow.nonmigrant is None:
        return None
    return Figures(
        stayed=inflow.nonmigrant.n1,
        moved_in=inflow.us_total.n1,
        moved_out=outflow.us_total.n1,
        agi_in=inflow.us_total.agi or 0,
        agi_out=outflow.us_total.agi or 0,
        abroad=inflow.foreign.n1 if inflow.foreign is not None else None,
    )


def nm_differs(inflow: CountyYear, outflow: CountyYear) -> bool:
    """True when the two files' non-migrant rows disagree on households."""
    a, b = inflow.nonmigrant, outflow.nonmigrant
    return a is not None and b is not None and a.n1 != b.n1


def derive(f: Figures | None) -> dict:
    keys = ("base", "net", "per100", "net_income", "income_per_hh", "avg_in", "avg_out")
    if f is None:
        return dict.fromkeys(keys)
    base = f.stayed + f.moved_out
    net = f.moved_in - f.moved_out
    net_income = f.agi_in - f.agi_out
    return {
        "base": base,
        "net": net,
        "per100": net * 100 / base if base else None,
        "net_income": net_income,
        "income_per_hh": net_income / base if base else None,
        "avg_in": f.agi_in / f.moved_in if f.moved_in else None,
        "avg_out": f.agi_out / f.moved_out if f.moved_out else None,
    }


def class_of(x: float | None, cuts) -> int | None:
    """Class 0 to 4. A value on a cut goes to the class nearer zero."""
    if x is None:
        return None
    c0, c1, c2, c3 = cuts
    if x < c0:
        return 0
    if x < c1:
        return 1
    if x <= c2:
        return 2
    if x <= c3:
        return 3
    return 4


def top_flows(
    cy: CountyYear,
    pair: str,
    counties: frozenset,
    n: int = 15,
    subject: str | None = None,
) -> list[list]:
    """Top partners as [fips, households, people, agi_dollars].

    Partner codes are resolved (recodes applied, legacy codes kept), rows that
    land on the same code are summed, the subject itself is left out, and
    ties on households go to the lower FIPS.
    """
    merged: dict[str, list[int]] = {}
    for r in cy.partners:
        if r.n1 is None:
            continue
        fips, _legacy = geography.resolve(r.partner, pair, counties)
        if fips == subject:
            continue
        m = merged.setdefault(fips, [0, 0, 0])
        m[0] += r.n1
        m[1] += r.n2 or 0
        m[2] += r.agi or 0
    rows = [[f, *v] for f, v in merged.items()]
    rows.sort(key=lambda r: (-r[1], r[0]))
    return rows[:n]
