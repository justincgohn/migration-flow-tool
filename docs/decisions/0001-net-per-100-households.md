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

The income view uses five classes by dollars per base household. The first set of cuts is -1,000, -250, 250 and 1,000. They are confirmed against 2011-12, 2019-20 and 2023-24 in Task 5 of the plan, and this record is updated with the counts then. A cut changes only if a class holds under 3% or over 60% of counties with data in two or more of those years.

Both views use the same colors: brick for gain, slate for loss.

## Consequences

- A small county and a large one compare on the same scale.
- A county can lose households and gain income, or the reverse. The two views can disagree, and the page says so.
- Per-household lists and sentences use counties with 5,000 or more base households, and say so under the list. Ranks use every county with data.
- Dollars are nominal, as filed.
