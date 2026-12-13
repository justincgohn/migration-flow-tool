# Data dictionary

The files in `site/data/`. All are UTF-8 JSON written compact with no `NaN`. A county key is a 5-digit FIPS string. A year key is a filing-year pair such as `"2324"`, which is 2023-24 and means moves reported in 2023-24 filings.

Households are IRS returns (`n1` in the source). People are exemptions (`n2`). Income is adjusted gross income, in thousands of dollars in the IRS file and in dollars in these files. Dollars are nominal, as filed.

## meta.json

| Field | Meaning |
|---|---|
| `generated`, `retrieved` | Date of the build. |
| `years` | The 13 pairs, `"1112"` to `"2324"`. |
| `labels` | Pair to display label, such as `"2023-24"`. |
| `classes` | The cuts for each view. `households` is net per 100 base households. `income` is net income per base household, in dollars. |
| `small_base` | Base households (5,000) at or above which a per-household list or sentence counts a county. |
| `breaks` | Years where the series changes, with a note for the time chart. |
| `not_available` | Pair to county to reason, for every county in the shape set that is null in that pair. |
| `legacy` | Codes that left the county set: `name`, `state` and the `last` pair they appear in. They show as "former" partners only. |
| `data_through` | The latest pair. |
| `released` | Release month of the latest pair. |
| `sources` | Publisher, series and URL for the IRS files and the shapes. |

Reasons in `not_available`:

- `unpublished`: the IRS gave no total (or a suppressed one) for this county on either side, or no non-migrant row. No total is rebuilt.
- `connecticut`: the Connecticut planning regions (09110 to 09190) are not in the files before 2021-22, even where a row appears.
- `alaska_split`: 02063 and 02066 are null before 2019-20.
- `bedford`: 51019 is null before 2013-14.

## counties.json

`years` is the list of pairs. `counties` maps each FIPS to `name`, `state` and eight arrays aligned with `years`. `null` means not available.

| Field | Meaning |
|---|---|
| `s` | Stayed: households in the non-migrant row. |
| `mi` | Moved in: households in the domestic inflow total. |
| `mo` | Moved out: households in the domestic outflow total. |
| `ai` | AGI of households that moved in, dollars. |
| `ao` | AGI of households that moved out, dollars. |
| `ab` | Households from abroad. `null` when that row is unpublished, even in a year with data. |
| `k` | Households class, 0 (strong loss) to 4 (strong gain). |
| `ki` | Income class, 0 to 4. |

Derived in the pipeline and in the browser, not stored: base = `s + mo`, net = `mi - mo`, net per 100 = net x 100 / base, net income per household = (`ai - ao`) / base.

## flows/FIPS.json

One file per county in the shape set. `in` is where its new households came from. `out` is where its leaving households went. Years with no data are absent.

Each year holds `total` (`[households, people, agi_dollars]`, the published US total) and `rows`: up to 15 partners, `[fips, households, people, agi_dollars]`, sorted by households then FIPS. The county itself is left out, and a partner that recodes onto it is dropped. A legacy code can appear in `rows`. "All other places" on a page is `total` minus the rows shown.

## slugs.json

Old hash slug to FIPS, 2,841 entries, for links such as `#collin-county-tx`. The rule is: lower case, each run of characters outside `a-z0-9` becomes `-`, runs of `-` collapse, leading and trailing `-` are removed.

## aliases.json, counties.topo.json

Search aliases and county shapes. Both are used as is.

## Checks run on every build

- Every code in a file must be in the county set, the recode list, or the legacy list for that pair. Otherwise the build stops.
- National Moved in and Moved out, summed over counties with data, must be within 1% of each other. The 2011-12 to 2023-24 gaps ran from 0.01% to 0.16%.
- The two non-migrant rows (inflow and outflow file) agree in every county-year. The inflow row is used.
- No county-year had an unpublished AGI on a published total.
- Spot checks against the raw IRS rows, read by hand:

| County, pair | Result |
|---|---|
| Collin County TX (48085), 2023-24 | Stayed 425,536, moved in 50,249, moved out 42,402, AGI in $4,962,979,000, AGI out $4,219,598,000, from abroad 277, class 3. Matches. Top inflow partners: Dallas County (48113) 13,954 households, then Denton County (48121) 7,959. |
| Orange County CA (06059), 2023-24 | Stayed 1,287,366, moved in 54,394, moved out 65,639, from abroad 659, class 1. Matches. |
| Palm Beach County FL (12099), 2011-12 | Stayed 510,210, moved in 43,056, moved out 39,206, AGI in $3,581,794,000, AGI out $1,923,283,000, from abroad 448, class 3. Net per 100 is 0.7007. Matches. |
