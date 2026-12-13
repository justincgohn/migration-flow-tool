# 0002. Years and series breaks

Date: 2026-12-13

## Context

The IRS publishes county-to-county files for filing-year pairs. The pair "2023-24" compares each filer's address on the 2024 return with the address on the 2023 return. The files for 2011-12 through 2023-24 share one layout. Two things changed along the way.

## Decision

- The years are the 13 pairs from 2011-12 to 2023-24. A pair is labelled by its two filing years. Page text says "moves reported in 2023-24 filings". It never states the year a move was made.
- Series break at 2018-19: the IRS changed its disclosure rules. Before then small flows were grouped into "Other flows" rows. From 2018-19 they are left out. The floor was 10 returns in 2011-12 and 2012-13 and is 20 after.
- Series break at 2022-23: the IRS improved how it matched returns across years. It added about 5% more matched returns.
- The time chart marks both breaks. The methodology page explains them. No page compares levels across a break as if nothing changed.
- Some counties have no published domestic total on one side. It is 7 counties in 2011-12 and 12 in 2012-13, then 37 to 74 a year from 2013-14 on. Those county-years are "Not available". No total is rebuilt from the rows that are published.
- A county-year with no 97-000 row (or a `-1` one) on either side, or no non-migrant row, is null in every series. It is out of ranks and national sums.

## Consequences

- No number is invented for an unpublished total.
- The map hatches an unpublished county-year, and the detail page links to the nearest year with data.
- A new pair is added to `config.PAIRS` by hand after the IRS publishes it. The build stops if a file is missing or its header changed.
