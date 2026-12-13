from mf import config


def test_pairs():
    assert len(config.PAIRS) == 13
    assert config.PAIRS[0] == "1112"
    assert config.PAIRS[-1] == "2324"
    assert config.pair_index("2324") == 12


def test_label():
    assert config.label("2324") == "2023-24"
    assert config.label("1112") == "2011-12"


def test_user_agent_is_generic():
    ua = config.USER_AGENT
    assert ua == "CRE-data-research-script research@example.org"
    assert ua.count("@") == 1
    assert "Gohn" not in ua


def test_legacy_and_not_before():
    assert len(config.LEGACY) == 10
    assert config.LEGACY["02261"][2] == "1819"
    assert config.LEGACY["51515"][2] == "1213"
    assert sum(1 for k in config.LEGACY if k.startswith("09")) == 8
    assert config.NOT_BEFORE["09110"] == ("2122", "connecticut")
    assert config.NOT_BEFORE["09190"] == ("2122", "connecticut")
    assert len([k for k in config.NOT_BEFORE if k.startswith("09")]) == 9
    assert config.NOT_BEFORE["51019"] == ("1314", "bedford")
    assert config.NOT_BEFORE["02066"] == ("1920", "alaska_split")
    assert config.NOT_BEFORE["02063"] == ("1920", "alaska_split")
