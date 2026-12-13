import json
from pathlib import Path

import pytest

from mf import config, geography, measure
from mf.irs import CountyYear, Row

CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "measure-cases.json").read_text()
)
BY_NAME = {c["name"]: c for c in CASES["cases"]}
S = geography.county_set()


def figures(i):
    return measure.Figures(i["s"], i["mi"], i["mo"], i["ai"], i["ao"], None)


def check(name):
    case = BY_NAME[name]
    d = measure.derive(figures(case["input"]))
    for key, want in case["expected"].items():
        if key in ("k", "ki"):
            continue
        if want is None:
            assert d[key] is None, key
        elif isinstance(want, int):
            assert d[key] == want, key
        else:
            assert d[key] == pytest.approx(want, abs=5e-5), key
    assert measure.class_of(d["per100"], config.HH_CUTS) == case["expected"]["k"]
    assert measure.class_of(d["income_per_hh"], config.INCOME_CUTS) == case["expected"]["ki"]


def test_gain_county():
    check("gain_collin_2324")


def test_loss_county():
    check("loss_orange_2324")


def test_about_even():
    check("even_capitol_region_2324")


def test_households_lost_income_gained():
    check("households_lost_income_gained_palm_beach_2324")
    d = measure.derive(figures(BY_NAME["households_lost_income_gained_palm_beach_2324"]["input"]))
    assert d["net"] < 0 < d["net_income"]


def test_zero_moved_in():
    check("zero_moved_in")


def test_not_available_case():
    d = measure.derive(None)
    assert set(d) == {"base", "net", "per100", "net_income", "income_per_hh", "avg_in", "avg_out"}
    assert all(v is None for v in d.values())
    exp = BY_NAME["not_available"]["expected"]
    assert measure.class_of(exp["per100"], config.HH_CUTS) is None


def test_zero_base_has_no_per_household_figures():
    d = measure.derive(measure.Figures(0, 5, 0, 100, 0, None))
    assert d["base"] == 0 and d["per100"] is None and d["income_per_hh"] is None


def test_boundaries_go_toward_zero():
    for name, cuts in (("households", config.HH_CUTS), ("income", config.INCOME_CUTS)):
        b = CASES["boundaries"][name]
        assert tuple(b["cuts"]) == tuple(cuts)
        got = [measure.class_of(v, cuts) for v in b["values"]]
        assert got == b["classes"]


def row(subject, partner, n1, n2=None, agi=0):
    return Row(subject, partner, n1, n2 if n2 is not None else n1 * 2, agi)


def cy(us=1000, nonmig=900, foreign=5, partners=()):
    return CountyYear(
        us_total=row("48085", "97000", us) if us is not None else None,
        foreign=row("48085", "98000", foreign) if foreign is not None else None,
        nonmigrant=row("48085", "48085", nonmig) if nonmig is not None else None,
        partners=list(partners),
    )


def test_county_year_figures():
    f = measure.county_year(cy(us=100, nonmig=900), cy(us=80, nonmig=900))
    assert f == measure.Figures(900, 100, 80, 0, 0, 5)


def test_unpublished_total_is_not_available():
    assert measure.county_year(cy(us=None), cy()) is None
    assert measure.county_year(cy(), cy(us=None)) is None
    assert measure.county_year(cy(nonmig=None), cy()) is None
    assert measure.county_year(cy(), cy(nonmig=None)) is None
    assert measure.county_year(None, cy()) is None
    assert measure.county_year(cy(), None) is None


def test_abroad_none_when_unpublished():
    f = measure.county_year(cy(foreign=None), cy())
    assert f is not None and f.abroad is None


def test_nm_differs():
    assert not measure.nm_differs(cy(nonmig=900), cy(nonmig=900))
    assert measure.nm_differs(cy(nonmig=900), cy(nonmig=901))


def test_top_flows_exclude_self_tie_by_fips_keep_legacy():
    partners = [
        row("48085", "51515", 50, 90, 7),
        row("48085", "51019", 50, 80, 6),
        row("48085", "46113", 10, 20, 100),
        row("48085", "46102", 5, 8, 50),
        row("48085", "48113", 60, 100, 9),
        row("48085", "48085", 999),
        Row("48085", "48121", None, None, None),
    ]
    got = measure.top_flows(cy(partners=partners), "1213", S, subject="48085")
    assert got == [
        ["48113", 60, 100, 9],
        ["51019", 50, 80, 6],
        ["51515", 50, 90, 7],
        ["46102", 15, 28, 150],
    ]
    assert measure.top_flows(cy(partners=partners), "1213", S, n=2, subject="48085")[0][0] == "48113"
    assert len(measure.top_flows(cy(partners=partners), "1213", S, n=2, subject="48085")) == 2
