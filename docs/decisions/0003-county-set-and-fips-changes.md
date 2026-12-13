# 0003. County set and FIPS changes

Date: 2026-12-13

## Context

The IRS series spans 13 pairs, and county codes changed in that time. The map uses the 3,144-county set with Connecticut planning regions that Daytime Magnet uses. The files use the codes of their own year.

## Decision

The geography is Daytime Magnet's 3,144-county set. Shapes are its `counties.topo.json`, copied unchanged. Names come from its `counties.json`, copied once to `pipeline/mf/county_names.json`. Names never come from the IRS file.

| Change | Handling |
|---|---|
| Connecticut: 8 old counties through 2020-21, 9 planning regions (09110 to 09190) from 2021-22 | Planning regions show from 2021-22. Before that Connecticut is "Not available", with its own reason. Flows to old Connecticut counties count in totals but get no flow line. |
| Alaska: Valdez-Cordova 02261 split into 02063 and 02066 | 02261 appears through 2018-19. 02063 and 02066 are "Not available" before 2019-20. |
| Alaska: Wade Hampton 02270 renamed Kusilvak 02158 | 02270 is recoded to 02158 in every year. |
| South Dakota: Shannon 46113 renamed Oglala Lakota 46102 | 46113 is recoded to 46102 in every year. |
| Virginia: Bedford city 51515 merged into Bedford County 51019 | 51515 appears through 2012-13. 51019 is "Not available" for 2011-12 and 2012-13. |

Rows that land on the same code after a recode are summed.

The ten legacy codes (02261, 09001 to 09015 odd, 51515) can appear as partners. They are labelled "<name>, <state> (former)" and have no shape, no flow line and no page. A legacy code seen after its last pair fails the build. Any other code that is not in the county set, the recode list or the legacy list also fails the build.

Codes 057, 058, 059 and 096 to 099 are summary codes only in the state position. As county codes they are real counties. Orange County CA (06059), Palm Beach County FL (12099) and Marion County IN (18097) must always be present.

## Consequences

- A new code change stops the build instead of dropping rows without notice.
- Westchester County NY in 2019-20 lists "Fairfield County, CT (former)" among its destinations, with no flow line.
- The recode and legacy lists live in `config.py` and are tested.
