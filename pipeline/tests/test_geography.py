import pytest

from mf import geography
from mf.config import PAIRS

S = geography.county_set()


def test_county_set_size():
    assert len(S) == 3144
    for f in ("09110", "09120", "09130", "09140", "09150", "09160", "09170", "09180", "09190"):
        assert f in S
    for f in ("09001", "02261", "51515", "46113", "02270"):
        assert f not in S


def test_recode_shannon_and_wade_hampton():
    assert geography.resolve("46113", "1314", S) == ("46102", False)
    assert geography.resolve("02270", "1112", S) == ("02158", False)


def test_legacy_codes_named():
    assert geography.resolve("02261", "1819", S) == ("02261", True)
    assert geography.resolve("09001", "2021", S) == ("09001", True)
    assert geography.resolve("51515", "1213", S) == ("51515", True)


def test_legacy_after_last_pair_fails():
    for code, pair in (("02261", "1920"), ("09001", "2122"), ("51515", "1314")):
        with pytest.raises(geography.UnknownCode):
            geography.resolve(code, pair, S)


def test_unknown_code_fails():
    with pytest.raises(geography.UnknownCode) as e:
        geography.resolve("12345", "2324", S)
    assert "12345" in str(e.value) and "2023-24" in str(e.value)


def test_connecticut_seam():
    assert geography.expected_na("09110", "2021") == "connecticut"
    assert geography.expected_na("09190", "2122") is None


def test_alaska_split():
    assert geography.expected_na("02063", "1819") == "alaska_split"
    assert geography.expected_na("02066", "1920") is None


def test_bedford_years():
    assert geography.expected_na("51019", "1112") == "bedford"
    assert geography.expected_na("51019", "1213") == "bedford"
    assert geography.expected_na("51019", "1314") is None


def test_always_present_counties_resolve():
    for f in ("06059", "12099", "18097"):
        for pair in PAIRS:
            assert geography.resolve(f, pair, S) == (f, False)
            assert geography.expected_na(f, pair) is None


def test_names_cover_county_set():
    n = geography.names()
    assert all(f in n for f in S)
    assert geography.label("35013", n) == "Doña Ana County, NM"


def test_legacy_label():
    assert geography.legacy_label("09001") == "Fairfield County, CT (former)"
    assert geography.legacy_label("51515") == "Bedford city, VA (former)"
