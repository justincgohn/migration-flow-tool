# 0004. Flows per county and old link slugs

Date: 2026-12-13

## Context

Each county has partners for 13 years, in and out. All of it would be too large to load at once. The page needs the flows only for the county a reader picks. The old site used hash links built from the county name, and people have shared them.

## Decision

- `counties.json` holds the inputs for every county in columns by year: stayed, moved in, moved out, income in, income out, from abroad, and both classes. It loads with the page. Net, per 100 and the averages are derived in the browser and in the pipeline from the same formulas, both tested against `shared/measure-cases.json`.
- `flows/<fips>.json` holds each county's top 15 partners each way for each year, with the published 97-000 total. The page fetches it when a county is picked.
- Ties break by FIPS. The county itself is excluded. Legacy partners may appear in the rows.
- Tables show the top 10 of the 15. "All other places" is the published total minus the rows shown, and is never negative.
- `slugs.json` maps the old hash slug to a 5-digit FIPS. It is built from the old site's county list with the old page's slug rule. The old list is copied to `pipeline/mf/legacy/old_county_list.json` before the old site is deleted.
- An old hash link opens the county and the address becomes `?county=<fips>`. A hash that matches nothing opens the arrival view with no error.
- The URL is `?county=<5-digit FIPS>&year=<pair>&view=households|income&flow=in|out`. Defaults are left out of the canonical link.

## Consequences

- The first load stays small. Picking a county costs one small request to the same site.
- A year with no data has no entry in the flow file.
- Old shared links keep working.
