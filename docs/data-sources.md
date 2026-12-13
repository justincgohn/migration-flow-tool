# Data sources

## IRS county-to-county migration files

Publisher: IRS Statistics of Income. Page: https://www.irs.gov/statistics/soi-tax-stats-migration-data

Two files per filing-year pair, both public and needing no key:

- Inflow: `https://www.irs.gov/pub/irs-soi/countyinflow<YYZZ>.csv`
- Outflow: `https://www.irs.gov/pub/irs-soi/countyoutflow<YYZZ>.csv`

`YYZZ` is the pair, so `2324` is 2023-24. The users guide for a pair is at
`https://www.irs.gov/pub/irs-soi/<YYZZ>inpublicmigdoc.pdf`.

The pipeline saves each file once under `~/Library/Caches/migration-flow-tool/raw/`. Raw files are never committed.

### Columns

Inflow file: `y2_statefips, y2_countyfips, y1_statefips, y1_countyfips, y1_state, y1_countyname, n1, n2, agi`

Outflow file: `y1_statefips, y1_countyfips, y2_statefips, y2_countyfips, y2_state, y2_countyname, n1, n2, agi`

In both files the first two columns are the county the row is about (the subject) and the next two are the partner county or summary code. `n1` is returns (households), `n2` is exemptions (people), and `agi` is adjusted gross income in thousands of dollars. The reader converts it to dollars.

### Sizes seen on 2026-12-13

| File | Bytes | Rows |
|---|---|---|
| countyinflow1112.csv | 6,314,809 | 130,101 |
| countyinflow2021.csv | 4,442,060 | 89,850 |
| countyinflow2324.csv | 4,506,475 | 88,525 |
| countyoutflow2324.csv | 4,520,578 | 88,876 |

### File traps

Each trap below was seen in the file named.

- **Missing leading zeros.** `countyinflow2021.csv` writes state `1` and county `1` where other files write `01` and `001`. The reader pads state codes to 2 digits and county codes to 3.
- **Windows line endings.** `countyinflow2021.csv` uses CRLF. The spec reports the same for 2021-22; only 2020-21 was opened here. The `csv` module handles it.
- **Byte-order mark.** `countyinflow2324.csv` and `countyoutflow2324.csv` start with `EF BB BF`. The reader strips it before reading the header.
- **Text encoding.** `countyinflow1112.csv` is not UTF-8: Doña Ana County carries the single byte `F1`. The 2023-24 files are UTF-8 and the same name shows as `Ã±` when read as latin-1. The reader always reads latin-1. County names are never taken from these files, so this does not matter.
- **Suppressed values.** A suppressed row has `n1`, `n2` and `agi` all `-1` (6,433 rows in `countyinflow1112.csv`, 5,880 in `countyinflow2324.csv`). The reader turns them into "not published", never a count of -1.
- **Summary rows.** Partner state 96 (US and foreign), 97 (US) and 98 (foreign) carry totals. Partner state 97 with county 000 is the total moved in or out within the US. Partner state 98 with county 000 is the foreign total. States 57 (foreign), 58 (same state) and 59 (different state) hold "Other flows". All of these are ignored as partners.
- **Summary codes are real counties.** The numbers 057 to 059 and 096 to 099 are summary codes only in the state position. As county codes they are real counties, such as Orange County CA (06059), Palm Beach County FL (12099) and Marion County IN (18097). All three are present in the four files.
- **State header rows.** `countyinflow1112.csv` has 254 rows whose subject county is `000`. Later files have none. The reader skips them.
- **Missing totals.** Some counties have no 97-000 row at all: 53 in the 2023-24 inflow file, 41 in the 2023-24 outflow file, 42 in the 2020-21 inflow file and none in the 2011-12 inflow file. Hinsdale County CO (08053) has no 97-000 row in 2023-24 and 2020-21. A county-year with no total is "Not available". No total is rebuilt from partner rows.
- **Missing non-migrant rows.** In the 2023-24 inflow file Kalawao County HI (15005) has no non-migrant row. In the 2020-21 inflow file the row exists but is suppressed. In the 2011-12 inflow file county 20157 has none. A county-year needs a non-migrant row, so these are "Not available".
- **Foreign totals.** The 98-000 row is suppressed or missing for many counties (1,645 suppressed rows in 2011-12). The reader leaves `foreign` empty then.
