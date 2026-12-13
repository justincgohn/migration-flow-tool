import json
from pathlib import Path

import pytest

from mf import build, config, geography, measure
from mf.irs import CountyYear, Row

SITE = Path(__file__).resolve().parents[2] / "site" / "data"

COUNTIES = frozenset({
    "48085", "48113", "48121", "06059", "09110", "09130", "46102",
    "51680", "51019", "02158",
})
NAMES = {
    "48085": ("Collin County", "TX"),
    "48113": ("Dallas County", "TX"),
    "48121": ("Denton County", "TX"),
    "06059": ("Orange County", "CA"),
    "09110": ("Capitol Planning Region", "CT"),
    "09130": ("South Central Connecticut Planning Region", "CT"),
    "46102": ("Oglala Lakota County", "SD"),
    "51680": ("Lynchburg city", "VA"),
    "51019": ("Bedford County", "VA"),
    "02158": ("Kusilvak Census Area", "AK"),
}


def cy(subject, total, nm, partners=(), foreign=None):
    """A county-year. total is (n1, n2, agi dollars) or None; nm is households or None."""
    def row(partner, n1, n2=None, agi=0):
        return Row(subject, partner, n1, n1 * 2 if n2 is None else n2, agi)
    return CountyYear(
        us_total=None if total is None else Row(subject, "97000", *total),
        foreign=None if foreign is None else row("98000", foreign),
        nonmigrant=None if nm is None else row(subject, nm),
        partners=[row(p, n) for p, n in partners],
    )


def pair_data(inflow, outflow):
    return ({k: v for k, v in inflow.items()}, {k: v for k, v in outflow.items()})


def basic():
    i = {
        "48085": cy("48085", (1000, 2000, 80_000_000), 9000, [("48113", 400), ("48121", 300)], foreign=10),
        "48113": cy("48113", (500, 900, 30_000_000), 5000, [("48085", 200)]),
        "09110": cy("09110", (50, 100, 1_000_000), 800, [("48085", 5)]),
    }
    o = {
        "48085": cy("48085", (800, 1600, 60_000_000), 9000, [("48113", 300)]),
        "48113": cy("48113", (700, 1300, 40_000_000), 5000, [("48085", 100)]),
        "09110": cy("09110", (40, 80, 900_000), 800, [("48085", 5)]),
    }
    return i, o


def assemble_two():
    return build.assemble({"2021": basic(), "2122": basic()}, COUNTIES, NAMES)


def test_contract_shapes():
    out = assemble_two()
    assert set(out) >= {"meta", "counties", "flows", "slugs"}
    years = out["counties"]["years"]
    assert years == ["2021", "2122"] == out["meta"]["years"]
    assert set(out["counties"]["counties"]) == set(COUNTIES)
    c = out["counties"]["counties"]["48085"]
    assert c["name"] == "Collin County" and c["state"] == "TX"
    for key in ("s", "mi", "mo", "ai", "ao", "ab", "k", "ki"):
        assert len(c[key]) == len(years)
    assert c["s"] == [9000, 9000] and c["mi"][0] == 1000 and c["mo"][0] == 800
    assert c["ai"][0] == 80_000_000 and c["ab"][0] == 10
    assert c["k"][0] == measure.class_of(200 * 100 / 9800, config.HH_CUTS)
    assert c["ki"][0] == measure.class_of(20_000_000 / 9800, config.INCOME_CUTS)
    assert set(out["flows"]) == set(COUNTIES)
    f = out["flows"]["48085"]
    assert f["in"]["2021"]["total"] == [1000, 2000, 80_000_000]
    assert f["in"]["2021"]["rows"][0] == ["48113", 400, 800, 0]
    assert len(f["in"]["2021"]["rows"]) <= 15
    assert f["out"]["2021"]["total"] == [800, 1600, 60_000_000]
    meta = out["meta"]
    for key in ("generated", "labels", "classes", "small_base", "breaks", "not_available",
                "legacy", "data_through", "released", "retrieved", "sources"):
        assert key in meta
    assert meta["data_through"] == "2122" and len(meta["legacy"]) == 10


def test_not_available_listed_in_meta_and_null_in_counties():
    out = assemble_two()
    c = out["counties"]["counties"]
    na = out["meta"]["not_available"]
    for i, year in enumerate(out["counties"]["years"]):
        for fips, v in c.items():
            if v["s"][i] is None:
                assert fips in na[year]
        for fips in na.get(year, {}):
            for key in ("s", "mi", "mo", "ai", "ao", "ab", "k", "ki"):
                assert c[fips][key][i] is None
    assert na["2021"]["06059"] == "unpublished"


def test_connecticut_before_2122_null_with_reason():
    out = assemble_two()
    v = out["counties"]["counties"]["09110"]
    assert v["s"][0] is None and v["s"][1] == 800
    assert out["meta"]["not_available"]["2021"]["09110"] == "connecticut"
    assert "09110" not in out["meta"]["not_available"]["2122"]
    assert out["flows"]["09110"]["in"] == {"2122": out["flows"]["09110"]["in"]["2122"]}


def test_missing_total_gives_none_and_never_zero():
    i, o = basic()
    i["48113"] = cy("48113", None, 5000, [("48085", 200)])
    out = build.assemble({"2021": (i, o)}, COUNTIES, NAMES)
    assert out["counties"]["counties"]["48113"]["mi"] == [None]
    assert out["meta"]["not_available"]["2021"]["48113"] == "unpublished"
    assert out["flows"]["48113"] == {"in": {}, "out": {}}


def test_legacy_partner_in_flows_without_page():
    i = {"51680": cy("51680", (10, 20, 1000), 500, [("51515", 4)])}
    o = {"51680": cy("51680", (30, 60, 3000), 500, [("51515", 7)])}
    out = build.assemble({"1213": (i, o)}, COUNTIES, NAMES)
    rows = out["flows"]["51680"]["out"]["1213"]["rows"]
    assert rows[0][0] == "51515" and rows[0][1] == 7
    assert "51515" not in out["counties"]["counties"]
    assert "51515" in out["meta"]["legacy"]


def test_legacy_partner_after_last_pair_stops_build():
    i = {"51680": cy("51680", (10, 20, 1000), 500, [("51515", 4)])}
    o = {"51680": cy("51680", (30, 60, 3000), 500)}
    with pytest.raises(build.BuildError, match="51515"):
        build.assemble({"1314": (i, o)}, COUNTIES, NAMES)


def test_unknown_code_stops_build():
    i = {"48085": cy("48085", (10, 20, 1000), 500, [("12345", 4)])}
    o = {"48085": cy("48085", (30, 60, 3000), 500)}
    with pytest.raises(build.BuildError, match="12345") as err:
        build.assemble({"1819": (i, o)}, COUNTIES, NAMES)
    assert "2018-19" in str(err.value)


def test_unknown_subject_stops_build():
    i = {"12345": cy("12345", (10, 20, 1000), 500)}
    with pytest.raises(build.BuildError, match="12345"):
        build.assemble({"1819": (i, {})}, COUNTIES, NAMES)


def test_recoded_partner_onto_subject_is_dropped():
    counties = COUNTIES
    i = {"46102": cy("46102", (50, 90, 5000), 700, [("46113", 9), ("48085", 3)])}
    o = {"46102": cy("46102", (40, 80, 4000), 700)}
    out = build.assemble({"1314": (i, o)}, counties, NAMES)
    assert [r[0] for r in out["flows"]["46102"]["in"]["1314"]["rows"]] == ["48085"]


def test_recoded_subject_lands_on_successor():
    i = {"46113": cy("46113", (50, 90, 5000), 700)}
    o = {"46113": cy("46113", (40, 80, 4000), 700)}
    out = build.assemble({"1314": (i, o)}, COUNTIES, NAMES)
    assert out["counties"]["counties"]["46102"]["s"] == [700]


def test_balance_check_fails_over_1_percent():
    def sample(mi, mo):
        return {"counties": {"years": ["2324"], "counties": {
            "48085": {"mi": [mi], "mo": [mo], "s": [1]}}}}
    with pytest.raises(build.BuildError):
        build.balance(sample(1015, 1000), "2324")
    mi, mo, gap = build.balance(sample(1009, 1000), "2324")
    assert (mi, mo) == (1009, 1000)
    assert f"{gap:.1f}%" == "0.9%"


def test_no_nan_in_output():
    out = assemble_two()
    for key in ("meta", "counties", "flows", "slugs"):
        build.dumps(out[key])  # allow_nan=False raises on NaN


def test_flow_files_under_20kb():
    i, o = basic()
    many = [(f"48{n:03d}", 100 - n) for n in range(1, 40, 2)]
    big = set(COUNTIES) | {c for c, _ in many}
    i["48085"] = cy("48085", (1000, 2000, 80_000_000), 9000, many)
    names = {**NAMES, **{c: ("X", "TX") for c, _ in many}}
    out = build.assemble({"2021": (i, o)}, frozenset(big), names)
    assert len(out["flows"]["48085"]["in"]["2021"]["rows"]) == 15
    for body in out["flows"].values():
        assert len(build.dumps(body)) < 20_000


def test_write_creates_files_and_removes_stale(tmp_path):
    out = assemble_two()
    (tmp_path / "flows").mkdir()
    (tmp_path / "flows" / "99999.json").write_text("{}")
    sizes = build.write(out, tmp_path)
    assert (tmp_path / "meta.json").exists() and (tmp_path / "slugs.json").exists()
    assert not (tmp_path / "flows" / "99999.json").exists()
    assert sizes["flows/48085.json"] > 0
    assert json.loads((tmp_path / "counties.json").read_text())["years"] == ["2021", "2122"]


def test_summary_lines():
    out = assemble_two()
    lines = build.summary(out, {"flows/48085.json": 1000, "meta.json": 10})
    text = "\n".join(lines)
    assert "2020-21" in text and "2021-22" in text
    assert "gap" in text


# Real data. These skip when the build has not been run.

real = pytest.mark.skipif(not (SITE / "counties.json").exists(), reason="build has not run")


@real
def test_spot_checks_match_published():
    out = {
        "counties": json.loads((SITE / "counties.json").read_text()),
        "flows": {"48085": json.loads((SITE / "flows" / "48085.json").read_text())},
    }
    assert build.spot_checks(out) and all(line.startswith("ok") for line in build.spot_checks(out))
    rows = out["flows"]["48085"]["in"]["2324"]["rows"]
    assert rows[0][:2] == ["48113", 13954] and rows[1][:2] == ["48121", 7959]


@real
def test_always_present_counties_have_data():
    c = json.loads((SITE / "counties.json").read_text())
    for fips in config.ALWAYS_PRESENT:
        assert all(x is not None for x in c["counties"][fips]["s"]), fips
