from mf import geography, slugs


def test_slug_rule_matches_old_page():
    assert slugs.slug("Collin County, TX") == "collin-county-tx"
    assert slugs.slug("Doña Ana County, NM") == "do-a-ana-county-nm"
    assert slugs.slug("Rogers County, OK") == "rogers-county-ok"
    built = slugs.build()
    assert len(built) == 2841
    assert built["rogers-county-ok"] == "40131"
    assert built["collin-county-tx"] == "48085"
    assert built["do-a-ana-county-nm"] == "35013"
    assert set(built.values()) <= geography.county_set()
