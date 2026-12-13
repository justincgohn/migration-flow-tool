# Methodology

This is the text of `site/methodology.html`. Keep the two in step: a test (`site/tests/methodology.test.mjs`) checks the page against the data.

The data was built on December 13, 2026. It covers 13 filing-year pairs, from 2011-12 to 2023-24, for 3,144 counties. Field-level detail is in [data-dictionary.md](data-dictionary.md). Source addresses are in [data-sources.md](data-sources.md). The reasons for each choice are in [decisions](decisions/).

## The measure

The site asks one question of each county: are households moving into it or out of it, how many, and with how much income?

The data is the IRS Statistics of Income county-to-county migration files. The IRS compares the address on each return with the address on the same filer's return the year before. A filer whose county changed is a mover. The site calls one return a household and one exemption a person. A return is not the same as a household, and the first limit below says why.

For a county and a filing-year pair:

| Figure | How it is worked out |
|---|---|
| Stayed | Households that filed in the county both years. This is the IRS non-migrant row, where the county before and after is the same. |
| Moved in | Households that filed from the county this year and from another U.S. county the year before. This is the IRS total domestic inflow row. |
| Moved out | Households that filed from the county last year and from another U.S. county this year. This is the IRS total domestic outflow row. |
| Base households | Stayed plus Moved out. This is the county's filers in the first year. |
| Net | Moved in minus Moved out. Above zero, more households arrived than left. |
| Net per 100 households | Net ÷ base households × 100. This is the map's first measure and the basis for every ranking. |
| Income moved in, income moved out | Adjusted gross income on the total inflow row and on the total outflow row, in dollars. The IRS files give thousands of dollars, and the build converts them. |
| Net income moved | Income moved in minus income moved out. |
| Net income per household | Net income moved ÷ base households. The map's second measure. |
| Average income of arrivals, of leavers | Income moved in ÷ households moved in, and income moved out ÷ households moved out. Not shown when a side has no households. |
| From abroad | The IRS foreign inflow row. Shown in the county detail only, and only when the IRS publishes it. |

Dividing by base households lets a county of 5,000 households sit beside a county of 5 million. Base households, not all residents, is the denominator, because the IRS counts only people who file.

Dollars are as filed. They are not adjusted for inflation, so a figure from 2011-12 and a figure from 2023-24 are not in the same dollars.

### A worked example

Take a county with 10,000 households that stayed and 1,000 that moved out, with 1,300 that moved in. Base households are 11,000. Net is 300. Net per 100 households is 300 ÷ 11,000 × 100, or 2.7, which is Strong gain. If the arrivals reported $90 million of income and the leavers $70 million, net income moved is $20 million and net income per household is about $1,800.

A county can lose households and still gain income. Palm Beach County, Florida, lost 3,968 more households than it gained in 2023-24, yet its arrivals reported about $2 billion more income than its leavers. The households view colors it as a loss and the income view colors it as a gain. Both are right.

## The year label

A pair is named by its two filing years, such as 2023-24. The IRS compares each filer's address on the 2024 return with the address on the 2023 return. Those returns are for tax years 2023 and 2022. So a pair covers moves made between the two filing seasons.

The site writes "moves reported in 2023-24 filings". It never says the year a move was made, because the files cannot say. A filer may have moved at any time between the two returns.

## Classes

The map puts each county in one of five classes. Both views use the same five colors: brick for a gain, slate for a loss, and a pale neutral for about even. The cut points are fixed for every year, so a color means the same thing in 2011-12 and in 2023-24. A value exactly on a cut goes to the class nearer zero.

| Class | Range, as the map legend writes it | Rule |
|---|---|---|
| Strong loss | Strong loss, under −2 | Below −2 |
| Loss | Loss, −2 to −0.5 | From −2 up to, not including, −0.5 |
| About even | About even, −0.5 to 0.5 | −0.5 to 0.5, both included |
| Gain | Gain, 0.5 to 2 | Above 0.5, up to and including 2 |
| Strong gain | Strong gain, over 2 | Above 2 |

*Source: IRS Statistics of Income, U.S. Population Migration Data, county-to-county files. Filing years 2011-12 to 2023-24.*

The cuts for the income view are dollars per base household:

| Class | Range, as the map legend writes it | Rule |
|---|---|---|
| Strong loss | Under −$1,000 | Below −$1,000 |
| Loss | −$1,000 to −$250 | From −$1,000 up to, not including, −$250 |
| About even | −$250 to $250 | −$250 to $250, both included |
| Gain | $250 to $1,000 | Above $250, up to and including $1,000 |
| Strong gain | Over $1,000 | Above $1,000 |

*Source: IRS Statistics of Income, U.S. Population Migration Data, county-to-county files. Filing years 2011-12 to 2023-24.*

The cuts were checked against 2011-12, 2019-20 and 2023-24. A cut would change only if a class held under 3% or over 60% of counties with data in two or more of those years. Decision record [0001](https://github.com/justincgohn/migration-flow-tool/blob/main/docs/decisions/0001-net-per-100-households.md) has the tables.

A county with no figures for a year is drawn with a diagonal hatch, not a color, and its label says "Not available".

## The income view

The second map view shows net income moved per household, in dollars. It uses the same colors as the first view. Brick means the county gained income through moves: arrivals reported more income than leavers took. Slate means it lost income. The class labels give amounts.

Income is adjusted gross income from the second-year return. It is income before deductions. It is not wealth, savings or spending.

## The per 100 floor

A small county can show a large figure per 100 households from a few dozen movers. So any list or sentence sorted by a per-household figure uses only counties with 5,000 or more base households, and says so under the list. The ranks and the rank strip use every county with data, because they place one county among all the others. The lists of the biggest gains and losses by number of households need no floor.

When the all-counties table is sorted by net per 100 households or by income per household, it hides counties under 5,000 base households and says how many it shows.

## Limits

The measure is simple on purpose, so anyone can check it. These are the things it leaves out.

- Tax filers only. Households that do not file are missing. That includes many retirees who live on Social Security alone, and people with very low incomes. A return is not the same as a household: married couples who file separately count twice.

- Address timing. The address is the one on the return when it was filed. A late filer is counted at the filing addresses. A person who moves twice in a year is counted once.

- Small flows. The IRS does not publish flows of fewer than 20 households (10 in the first two years). Before 2018-19 it grouped them into other rows; from 2018-19 it leaves them out. The tables show only published flows.

- Unpublished totals. Some county-years have no published domestic total on one side, or no non-migrant row. This is not new in 2018-19. It was 7 counties in 2011-12 and 12 in 2012-13. From 2013-14 on it is 37 to 74 counties a year, nearly all small. Those county-years are shown as "Not available". The site does not rebuild a total from the rows that are published, because their sum is often zero when the total is withheld. A county with no figures for a year is hatched on the map, left out of ranks and national sums, and named in its detail with a link to the nearest year that has figures.

- Series breaks. In 2018-19 the IRS changed its disclosure rules. In 2022-23 it improved how it matched returns across years, which added about 5% more matched returns. The time chart marks both. Levels before and after a break are not comparable as if nothing changed.

- The 2014-15 dip. In the IRS files, about 5.8 million households moved to a different county in 2014-15, against about 7.4 million in 2013-14 and 7.7 million in 2015-16. The fall shows in nearly every state, and the count of base households rises as usual. The data does not say why. The IRS figures for that pair are lower, and the tool shows them as filed. The 2016-17 pair runs the other way, at about 10.2 million, and is also shown as filed.

- National balance. Each move is one county's arrival and another's departure, so national arrivals and departures should match. The build checks that the two totals agree within 1% for every pair, and stops if they do not. The files omit small flows and include old Connecticut counties, so the match is close but not exact.

- Adjusted gross income. It is income before deductions, from the second-year return. It is not wealth or spending. Dollars are not adjusted for inflation.

- County changes. Connecticut, Alaska, South Dakota and Virginia changed their counties. See [County changes](#geography).

A county with fewer than 5,000 base households carries a note in its detail, because the IRS publishes few of its flows and its tables are thin.

## County changes

The site uses the 2023 county set: 3,144 counties and county equivalents in the 50 states and D.C., with Connecticut's nine planning regions in place of its old counties. The map shapes are the Census Bureau cartographic boundary file for 2023. County names come from the Census Bureau, never from the IRS files.

| Change | Handling |
|---|---|
| Connecticut: 8 old counties through 2020-21, 9 planning regions (09110 to 09190) from 2021-22 | The planning regions are shown from 2021-22. Before that, Connecticut is "Not available", because old counties do not map onto regions. Moves from other counties to an old Connecticut county count in those counties' totals, and the old county is named in their tables with "(former)". It has no flow line and no page. |
| Alaska: Valdez-Cordova Census Area (02261) split into 02063 and 02066 | 02261 appears through 2018-19. The two new areas are "Not available" before 2019-20. |
| Alaska: Wade Hampton (02270) renamed Kusilvak (02158) in 2014-15 | 02270 is recoded to 02158 in every year. |
| South Dakota: Shannon (46113) renamed Oglala Lakota (46102) in 2014-15 | 46113 is recoded to 46102 in every year. |
| Virginia: Bedford city (51515) joined Bedford County (51019) | 51515 appears through 2012-13. Bedford County (51019) is "Not available" for 2011-12 and 2012-13, rather than carry an overcount that cannot be removed. |

These old codes are kept as named partners in other counties' tables and have no page of their own:

- Valdez-Cordova Census Area, AK (02261), through 2018-19.

- Connecticut's eight old counties, through 2020-21: Fairfield County (09001), Hartford County (09003), Litchfield County (09005), Middlesex County (09007), New Haven County (09009), New London County (09011), Tolland County (09013) and Windham County (09015).

- Bedford city, VA (51515), through 2012-13.

Any other code in an IRS file that is not in the county set stops the build, so a new change is never dropped without notice.

The IRS uses 57, 58 and 59 for grouped "Other flows" and 96, 97 and 98 for totals, but only in the state position. In the county position the same numbers are real counties, such as Orange County, CA (06059) and Palm Beach County, FL (12099). The build keeps them.

## Sentence rules

Every sentence on the site is written in the browser by fixed rules from the same figures shown beside it. No AI model writes them. The rules live in one file, [site/js/rules.js](https://github.com/justincgohn/migration-flow-tool/blob/main/site/js/rules.js).

### Direction

- A net above zero says the county "gained" households. A net below zero says it "lost" them.

- A county in the About even class reads "about as many households arrived as left".

- A county's headline follows households, even when income moves the other way. The income sentence follows separately.

- When the top county has negative net income, the national sentence says leavers took more income than arrivals brought. It never says "bringing".

### Rounding

- Households and people in a sentence: "about" and two significant figures at 100 and up, such as "about 8.6 million". The exact count under 100.

- Dollars of $1 million and up: two significant figures in millions or billions, with no trailing ".0", such as "$2.1 billion" or "$740 million".

- Dollars from $10,000 to under $1 million: the nearest $1,000, such as "$112,000".

- Dollars from $100 to under $10,000: two significant figures, such as "$1,600". Under $100: exact. Dollar text carries no "about".

- Per 100 households: one decimal under 10, a whole number from 10 up.

- Tables and figures show whole counts in full.

### Rank

The rank sentence says how a county's net per household compares with other counties with data that year. A county with a net gain is compared with counties with a lower figure, and a county with a net loss with counties with a higher one. Percentages are rounded down so the sentence stays true.

### Notes

The small-county note and the "Not available" sentences are written by the same file. For an unpublished total the sentence reads "The IRS did not publish a total for this county in 2023-24." The tables' "All other places" row is the published total minus the rows shown, so the rows add up to the total.

## Sources

All data is public and free to reuse. The build fetches the files with a generic User-Agent and keeps them outside the repository.

**U.S. Population Migration Data, county-to-county files.** IRS Statistics of Income. [irs.gov/statistics/soi-tax-stats-migration-data](https://www.irs.gov/statistics/soi-tax-stats-migration-data). Used for the inflow and outflow files for each pair. Data through 2023-24 filings, released November 2026 and retrieved December 13, 2026.

**Cartographic boundary file, counties, 2023, 1:20,000,000.** U.S. Census Bureau. [cb_2023_us_county_20m.zip](https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_county_20m.zip). Used for the county map and county names, with Connecticut as planning regions.

The IRS users guide for each pair describes its files and its disclosure rules:

- [2011-12](https://www.irs.gov/pub/irs-soi/1112inpublicmigdoc.pdf)

- [2012-13](https://www.irs.gov/pub/irs-soi/1213inpublicmigdoc.pdf)

- [2013-14](https://www.irs.gov/pub/irs-soi/1314inpublicmigdoc.pdf)

- [2014-15](https://www.irs.gov/pub/irs-soi/1415inpublicmigdoc.pdf)

- [2015-16](https://www.irs.gov/pub/irs-soi/1516inpublicmigdoc.pdf)

- [2016-17](https://www.irs.gov/pub/irs-soi/1617inpublicmigdoc.pdf)

- [2017-18](https://www.irs.gov/pub/irs-soi/1718inpublicmigdoc.pdf)

- [2018-19](https://www.irs.gov/pub/irs-soi/1819inpublicmigdoc.pdf)

- [2019-20](https://www.irs.gov/pub/irs-soi/1920inpublicmigdoc.pdf)

- [2020-21](https://www.irs.gov/pub/irs-soi/2021inpublicmigdoc.pdf)

- [2021-22](https://www.irs.gov/pub/irs-soi/2122inpublicmigdoc.pdf)

- [2022-23](https://www.irs.gov/pub/irs-soi/2223inpublicmigdoc.pdf)

- [2023-24](https://www.irs.gov/pub/irs-soi/2324inpublicmigdoc.pdf)

Every chart and table on the main page carries a source line in this form: "Source: IRS Statistics of Income, U.S. Population Migration Data, county-to-county files. Filing years 2011-12 to 2023-24."

## How to cite

Use the "Cite this view" box at the foot of the main page. It writes one line for the view on screen, with the county, the filing years, the view if it is not the default, the author and a link that opens the same view. The link always carries the pair, so it shows the same pair after new data is added.

A county:

> Migration Flow Tool: Collin County, TX, 2023-24 filings. By Justin C Gohn CRE MAI. https://justincgohn.github.io/migration-flow-tool/?county=48085&year=2324

A county in the income view:

> Migration Flow Tool: Palm Beach County, FL, 2023-24 filings, net income per household. By Justin C Gohn CRE MAI. https://justincgohn.github.io/migration-flow-tool/?county=12099&year=2324&view=income

In a link, `county` is a 5-digit county code, or left out for the nation. `year` is the pair, such as 2324 for 2023-24. `view=income` opens the income view. `flow=out` shows where the county's leavers went instead of where its arrivals came from.

Older links of the form `#collin-county-tx` still open the county.

The "Print or save as PDF" button prints the view on letter paper, with its charts, source lines and the citation. The search box and the buttons are left off the page.

---

## Design (colors and type)

### Type

Body text and headings use Source Serif 4. Labels, tables, chart axes and source lines use IBM Plex Sans. Both are self-hosted WOFF2 files under `site/vendor/fonts/`, licensed under the SIL Open Font License 1.1. No font host is used.

The type, page furniture and base colors are the house kit shared with the other builds by the same author. They sit in the top part of `site/css/base.css`. Everything specific to this build sits in the "Migration Flow Tool" section at the end of that file.

### Base colors

Contrast uses the WCAG 2.1 relative luminance formula. The target is 4.5:1 for text and 3:1 for chart marks. Paper is #F6F1E7 in light mode and #16150F in dark mode.

| Token | Light | Contrast | Dark | Contrast | Use |
|---|---|---|---|---|---|
| ink | #1B1A17 | 15.46:1 | #ECE6D8 | 14.70:1 | Text, rules |
| muted | #5E5A52 | 6.10:1 | #A8A193 | 7.13:1 | Deks, source lines, axes |
| gain | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 | A county where more households arrive than leave |
| loss | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 | A county where more households leave than arrive |
| na | #8A8478 | 3.30:1 | #7A7468 | 3.94:1 | Hatch for "not available". Never text |

All text colors pass AA. Gain and loss also pass 4.5:1, so they can label text.

### Classes

Both views (households and income) use the same five classes and the same colors. Brick is a gain, slate is a loss, with a pale neutral for about even. The tokens run `--loss-2` (Strong loss), `--loss-1` (Loss), `--even` (About even), `--gain-1` (Gain), `--gain-2` (Strong gain).

| Class | Label | Light | Contrast on paper | Dark | Contrast on paper |
|---|---|---|---|---|---|
| 0 | Strong loss | #2F5D7C | 6.26:1 | #86AECB | 7.78:1 |
| 1 | Loss | #8DB0C8 | 2.03:1 | #3F6681 | 2.99:1 |
| 2 | About even | #E3DACA | 1.23:1 | #3E3B33 | 1.64:1 |
| 3 | Gain | #D98E78 | 2.31:1 | #9A4A3A | 2.97:1 |
| 4 | Strong gain | #9C2F1F | 6.57:1 | #E07A62 | 6.21:1 |

The two end classes pass 3:1 against paper in both modes. The middle classes are fills with a thin county border, so a pale county is not lost against the page. The lightest class (about even) differs from paper by a CIEDE2000 difference of 5.6 in light mode and 12.2 in dark mode. Text printed on a class fill uses the ink color only on the three pale fills; the dark end fills carry no text.

"Not available" is a diagonal hatch drawn in the na color on paper. It is not a sixth fill, so it cannot be mistaken for a class. The hatch line differs from paper by a CIEDE2000 difference of 29.1 in light mode and 32.1 in dark mode, and from the about even fill by 24.4 in light mode and 20.4 in dark mode. Those figures hold within 0.4 under protan, deutan and tritan color vision.

### Telling classes apart

The measure is the CIEDE2000 color difference between neighboring classes, in normal vision and under protan, deutan and tritan color vision, simulated with the Machado (2009) matrices at full severity. The criterion is 10 or more for every pair. Figures are the four neighboring pairs in order, class 0 and 1 first. They come from a short script (WCAG contrast, CIEDE2000, Machado matrices) run on the token values above.

Neighboring pairs (class 0 and 1, 1 and 2, 2 and 3, 3 and 4):

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 31.4 / 24.2 / 24.9 / 30.5 | 30.2 / 22.2 / 18.9 / 31.8 | 32.2 / 25.3 / 16.7 / 27.7 | 30.8 / 29.7 / 24.1 / 30.5 |
| Dark | 26.2 / 23.7 / 26.4 / 20.8 | 25.5 / 23.7 / 13.0 / 19.8 | 26.6 / 23.8 / 20.1 / 20.5 | 26.1 / 27.9 / 25.8 / 20.8 |

The two ends (class 0 and class 4):

| Mode | Normal | Protan | Deutan | Tritan |
|---|---|---|---|---|
| Light | 41.6 | 34.0 | 40.0 | 51.3 |
| Dark | 39.8 | 32.4 | 36.7 | 49.3 |

Every one of the ten class pairs is 10 or more in every vision type. The smallest is 16.7 in light mode (about even against gain, deutan) and 13.0 in dark mode (about even against gain, protan). The neutral is the lightest step in light mode (L* 38, 70, 87, 66, 36) and the darkest in dark mode (L* 69, 41, 25, 41, 62), so the strong classes always stand out most.

The five-class scale does not rely on color alone. The map legend names each class, the hover text states the class and the figure, and the lists carry the numbers.
