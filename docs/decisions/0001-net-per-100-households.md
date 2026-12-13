# 0001. Net migration per 100 households

Date: 2026-12-13

## Context

The old site ranked counties by raw counts of returns moved in and out. A big county always beats a small one on a count. A count does not say how much a county changed.

The IRS files give returns, people and income for the same flows. They also give a non-migrant row: returns that stayed in the county. Those rows share one universe, the filers in the county in the first year.

## Decision

The headline measure is net migration per 100 households.

- Households are IRS returns (`n1`). People are exemptions or individuals (`n2`). Income is adjusted gross income (`agi`), stored in thousands of dollars in the file and in dollars everywhere after the reader.
- Stayed: the non-migrant row, where origin equals destination.
- Moved in: the Total US domestic inflow row. Moved out: the Total US domestic outflow row.
- Base households: Stayed plus Moved out. This is the county's filers in the first year.
- Net: Moved in minus Moved out.
- Net per 100 households: Net divided by Base households, times 100.
- Net income per household: income moved in minus income moved out, divided by Base households.

The base is the IRS filer count, not Census population. Dividing returns by population would divide one count by another of a different kind. In and out share one universe here.

Households classes, fixed for every year, cuts -2, -0.5, 0.5 and 2: Strong loss (under -2), Loss, About even (-0.5 to 0.5), Gain, Strong gain (over 2). A value on a boundary goes to the class nearer zero.

The income view uses five classes by dollars per base household. The first set of cuts is -1,000, -250, 250 and 1,000. They were checked against 2011-12, 2019-20 and 2023-24 on the first full build (see Confirmed cuts). A cut changes only if a class holds under 3% or over 60% of counties with data in two or more of those years.

Both views use the same colors: brick for gain, slate for loss.

## Consequences

- A small county and a large one compare on the same scale.
- A county can lose households and gain income, or the reverse. The two views can disagree, and the page says so.
- Per-household lists and sentences use counties with 5,000 or more base households, and say so under the list. Ranks use every county with data.
- Dollars are nominal, as filed.

## Confirmed cuts

Checked on the first full build. Counties with data and the count in each class, from Strong loss to Strong gain.

Households view, cuts -2, -0.5, 0.5 and 2:

| Pair | Counties | Strong loss | Loss | About even | Gain | Strong gain |
|---|---|---|---|---|---|---|
| 2011-12 | 3,125 | 138 (4.4%) | 914 (29.2%) | 1,321 (42.3%) | 602 (19.3%) | 150 (4.8%) |
| 2019-20 | 3,080 | 104 (3.4%) | 649 (21.1%) | 1,011 (32.8%) | 913 (29.6%) | 403 (13.1%) |
| 2023-24 | 3,084 | 91 (3.0%) | 690 (22.4%) | 1,310 (42.5%) | 814 (26.4%) | 179 (5.8%) |

Income view, cuts -1,000, -250, 250 and 1,000 dollars per base household:

| Pair | Counties | Strong loss | Loss | About even | Gain | Strong gain |
|---|---|---|---|---|---|---|
| 2011-12 | 3,125 | 196 (6.3%) | 873 (27.9%) | 1,080 (34.6%) | 680 (21.8%) | 296 (9.5%) |
| 2019-20 | 3,080 | 253 (8.2%) | 624 (20.3%) | 654 (21.2%) | 677 (22.0%) | 872 (28.3%) |
| 2023-24 | 3,084 | 264 (8.6%) | 627 (20.3%) | 747 (24.2%) | 735 (23.8%) | 711 (23.1%) |

No class is over 60% in any of the three years. Households Strong loss is under 3% in one year only (2023-24, 91 of 3,084 is 2.95%), so the rule does not move a cut. Both sets of cuts stand.
