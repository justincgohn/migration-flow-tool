"""IRS county-to-county migration files: download, decode, parse, group."""

from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal, NamedTuple

from mf import config, http

Side = Literal["in", "out"]


def url(pair: str, side: Side) -> str:
    return f"{config.IRS_BASE}county{side}flow{pair}.csv"


def download(pair: str, side: Side) -> Path:
    return http.fetch_to_file(url(pair, side), f"county{side}flow{pair}.csv")


def decode(raw: bytes) -> str:
    """Strip a leading UTF-8 byte-order mark and read the rest as latin-1.

    Names are never used from these files, so a wrong accent is harmless.
    """
    if raw.startswith(b"\xef\xbb\xbf"):
        raw = raw[3:]
    return raw.decode("latin-1")


class Row(NamedTuple):
    subject: str
    partner: str
    n1: int | None
    n2: int | None
    agi: int | None  # dollars


_HEADERS = {
    "in": ("y2_statefips", "y2_countyfips", "y1_statefips", "y1_countyfips",
           "y1_state", "y1_countyname", "n1", "n2", "agi"),
    "out": ("y1_statefips", "y1_countyfips", "y2_statefips", "y2_countyfips",
            "y2_state", "y2_countyname", "n1", "n2", "agi"),
}


def _check_header(header: list[str], side: Side) -> None:
    expected = _HEADERS[side]
    for i, name in enumerate(expected):
        got = header[i].strip() if i < len(header) else None
        if got != name:
            raise ValueError(
                f"IRS {side}flow header: column {i + 1} should be {name!r}, got {got!r}"
            )


def _count(value: str) -> int | None:
    n = int(value)
    return None if n == -1 else n


def parse(text: str, side: Side) -> list[Row]:
    """Parse a decoded file into rows with 5-digit codes. `-1` becomes None.

    AGI is in dollars (the files give thousands).
    """
    reader = csv.reader(io.StringIO(text, newline=""))
    header = next(reader, None)
    if header is None:
        raise ValueError(f"IRS {side}flow file is empty")
    _check_header(header, side)
    rows = []
    for rec in reader:
        if not rec:
            continue
        agi = _count(rec[8])
        rows.append(Row(
            subject=rec[0].zfill(2) + rec[1].zfill(3),
            partner=rec[2].zfill(2) + rec[3].zfill(3),
            n1=_count(rec[6]),
            n2=_count(rec[7]),
            agi=None if agi is None else agi * 1000,
        ))
    return rows


@dataclass
class CountyYear:
    us_total: Row | None = None
    foreign: Row | None = None
    nonmigrant: Row | None = None
    partners: list[Row] = field(default_factory=list)


def group(rows: list[Row]) -> dict[str, CountyYear]:
    """Group rows by subject county.

    State and county codes are summary codes only in the state position:
    state 97 and 98 with county 000 are the US and foreign totals, any other
    row with state 96, 97, 98, 57, 58 or 59 is ignored. A subject with county
    000 is a state header row. Rows with n1 of None are left out of partners;
    a None total stays None.
    """
    out: dict[str, CountyYear] = {}
    for row in rows:
        if row.subject[2:] == "000":
            continue
        cy = out.setdefault(row.subject, CountyYear())
        state, county = row.partner[:2], row.partner[2:]
        if state == "97" and county == "000":
            cy.us_total = row if row.n1 is not None else None
        elif state == "98" and county == "000":
            cy.foreign = row if row.n1 is not None else None
        elif state in config.SUMMARY_STATES or state in config.OTHER_FLOW_STATES:
            continue
        elif row.partner == row.subject:
            cy.nonmigrant = row if row.n1 is not None else None
        elif row.n1 is not None:
            cy.partners.append(row)
    return out


def load(pair: str) -> tuple[dict[str, CountyYear], dict[str, CountyYear]]:
    """Inflow and outflow county-years for a pair. Codes are raw."""
    result = []
    for side in ("in", "out"):
        text = decode(download(pair, side).read_bytes())
        result.append(group(parse(text, side)))
    return result[0], result[1]
