from pathlib import Path

import pytest

from mf import irs

FIX = Path(__file__).parent / "fixtures" / "irs"


def read(name: str) -> bytes:
    return (FIX / name).read_bytes()


def rows_of(name: str, side="in"):
    return irs.parse(irs.decode(read(name)), side)


def test_url():
    assert irs.url("2324", "in") == "https://www.irs.gov/pub/irs-soi/countyinflow2324.csv"
    assert irs.url("1112", "out") == "https://www.irs.gov/pub/irs-soi/countyoutflow1112.csv"


def test_decode_strips_bom_and_reads_latin1():
    text = irs.decode(b"\xef\xbb\xbfy2_statefips,x\nDo\xf1a")
    assert text.startswith("y2_statefips")
    assert "Doña" in text


def test_unpadded_crlf_matches_padded():
    assert rows_of("inflow_unpadded_crlf.csv") == rows_of("inflow_padded.csv")


def test_bom_matches_padded():
    assert rows_of("inflow_bom.csv") == rows_of("inflow_padded.csv")


def test_latin1_file_parses():
    rows = rows_of("inflow_latin1.csv")
    assert any(r.subject == "04003" and r.partner == "35013" for r in rows)


def test_minus_one_is_none():
    rows = rows_of("inflow_padded.csv")
    bad = next(r for r in rows if r.subject == "01001" and r.partner == "01005")
    assert bad.n1 is None and bad.n2 is None and bad.agi is None
    cy = irs.group(rows)["01001"]
    assert "01005" not in [p.partner for p in cy.partners]


def test_agi_in_dollars():
    rows = rows_of("inflow_padded.csv")
    us = next(r for r in rows if r.subject == "01001" and r.partner == "97000")
    assert us.agi == 149438000


def test_summary_states_never_counties():
    groups = irs.group(rows_of("inflow_padded.csv"))
    bad = {"96", "97", "98", "57", "58", "59"}
    for cy in groups.values():
        assert all(p.partner[:2] not in bad for p in cy.partners)
    cy = groups["01001"]
    assert cy.us_total.n1 == 2131
    assert cy.foreign.n1 == 31
    assert cy.nonmigrant.n1 == 20000
    assert [p.partner for p in cy.partners] == ["01003", "13121", "06059"]


def test_state_header_rows_skipped():
    groups = irs.group(rows_of("inflow_padded.csv"))
    assert "01000" not in groups


def test_county_codes_057_059_096_099_kept():
    groups = irs.group(rows_of("inflow_padded.csv"))
    assert "06059" in groups and "18097" in groups
    assert [p.partner for p in groups["06059"].partners] == ["12099"]
    assert [p.partner for p in groups["18097"].partners] == ["06059"]
    assert "06059" in [p.partner for p in groups["01001"].partners]


def test_missing_us_total_gives_none():
    groups = irs.group(rows_of("inflow_padded.csv"))
    assert groups["06059"].us_total is None
    text = (
        "y2_statefips,y2_countyfips,y1_statefips,y1_countyfips,y1_state,y1_countyname,n1,n2,agi\n"
        "08,053,97,000,CO,x,-1,-1,-1\n"
        "08,053,08,053,CO,x,10,20,30\n"
    )
    cy = irs.group(irs.parse(text, "in"))["08053"]
    assert cy.us_total is None
    assert cy.nonmigrant.n1 == 10


def test_outflow_subject_is_y1():
    rows = irs.parse(irs.decode(read("outflow_padded.csv")), "out")
    groups = irs.group(rows)
    assert set(groups) == {"01001", "06059"}
    assert [p.partner for p in groups["01001"].partners] == ["13121"]
    assert groups["01001"].us_total.n1 == 1890


def test_outflow_header_rejected_as_inflow():
    with pytest.raises(ValueError, match="y2_statefips"):
        irs.parse(irs.decode(read("outflow_padded.csv")), "in")


def test_bad_header_stops():
    text = "y2_statefips,y2_countyfips,y1_statefips,y1_countyfips,y1_state,y1_countyname,n1,n2,agi_x\n"
    with pytest.raises(ValueError, match="agi"):
        irs.parse(text, "in")


def test_control_bytes_in_names_do_not_split_rows():
    raw = (
        b"y2_statefips,y2_countyfips,y1_statefips,y1_countyfips,y1_state,y1_countyname,n1,n2,agi\n"
        b"02,013,02,016,AK,Aleutians \xc3\x85 West,12,34,56\n"
        b"02,013,02,013,AK,Non-migrants,100,200,300\n"
    )
    rows = irs.parse(irs.decode(raw), "in")
    assert rows == [
        irs.Row("02013", "02016", 12, 34, 56000),
        irs.Row("02013", "02013", 100, 200, 300000),
    ]
