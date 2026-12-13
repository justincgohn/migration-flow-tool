"""Paths, identity, sources and thresholds."""

from pathlib import Path

CACHE_DIR = Path.home() / "Library" / "Caches" / "migration-flow-tool"

# <repo root>/site/data, found from this file, not the working directory.
SITE_DATA = Path(__file__).resolve().parents[2] / "site" / "data"

USER_AGENT = "CRE-data-research-script research@example.org"

IRS_BASE = "https://www.irs.gov/pub/irs-soi/"

# Filing-year pairs. "2324" is the 2023-24 pair.
PAIRS = (
    "1112", "1213", "1314", "1415", "1516", "1617", "1718",
    "1819", "1920", "2021", "2122", "2223", "2324",
)


def label(pair: str) -> str:
    """"2324" -> "2023-24"; "9900" style pairs are not used."""
    return f"20{pair[:2]}-{pair[2:]}"


def pair_index(pair: str) -> int:
    return PAIRS.index(pair)


# Class cuts. Net per 100 households, and net income per base household (dollars).
HH_CUTS = (-2, -0.5, 0.5, 2)
INCOME_CUTS = (-1000, -250, 250, 1000)

# Lists and sentences sorted by a per-household figure use counties at or above this base.
SMALL_BASE = 5000

# Flow files keep this many partners each way.
TOP_FLOWS = 15

# National Moved in vs Moved out may differ by this share of Moved out.
BALANCE_TOL = 0.01

# Partner state codes. 97 and 98 carry the US and foreign totals at county 000.
SUMMARY_STATES = {"96", "97", "98"}
OTHER_FLOW_STATES = {"57", "58", "59"}

# Codes recoded to their successors, in every year, as subject and as partner.
RECODES = {"02270": "02158", "46113": "46102"}

# Codes that left the county set: (name, state, last pair seen).
LEGACY = {
    "02261": ("Valdez-Cordova Census Area", "AK", "1819"),
    "09001": ("Fairfield County", "CT", "2021"),
    "09003": ("Hartford County", "CT", "2021"),
    "09005": ("Litchfield County", "CT", "2021"),
    "09007": ("Middlesex County", "CT", "2021"),
    "09009": ("New Haven County", "CT", "2021"),
    "09011": ("New London County", "CT", "2021"),
    "09013": ("Tolland County", "CT", "2021"),
    "09015": ("Windham County", "CT", "2021"),
    "51515": ("Bedford city", "VA", "1213"),
}

# Counties null before a first pair, even when the file has rows: (first pair, reason).
NOT_BEFORE = {
    **{
        f"091{n}0": ("2122", "connecticut")
        for n in range(1, 10)
    },
    "02063": ("1920", "alaska_split"),
    "02066": ("1920", "alaska_split"),
    "51019": ("1314", "bedford"),
}

# Series breaks marked on the time chart.
BREAKS = (
    {"year": "1819", "note": "From 2018-19 the IRS leaves small flows out instead of grouping them."},
    {"year": "2223", "note": "From 2022-23 the IRS matched about 5% more returns across years."},
)

# Release month of the latest pair.
LATEST_RELEASE = "2026-11"

# Counties whose codes end in 057-059 or 096-099 are real counties. These must always be present.
ALWAYS_PRESENT = ("06059", "12099", "18097")
