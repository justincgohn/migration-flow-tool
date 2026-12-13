# Changelog

Dated entries for each release and each data refresh.

## 2026-12-13: Rebuild

A new build of the tool, on branch `redesign`. The live site stays the old build until this branch is merged.

- The question is now arrivals against leavers: net households moved in per 100 households, and net income moved per household, for 3,144 counties.
- Thirteen filing-year pairs, 2011-12 to 2023-24, from the IRS county-to-county inflow and outflow files. The old build showed one pair.
- Counties with no published IRS total for a pair are shown as "Not available", out of ranks and national sums. No total is rebuilt.
- County detail with arrivals, leavers, income, a history chart for each view, a rank among counties, and the top places moves came from and went to.
- Search, an all-counties table, ranked lists with a 5,000-household floor for per-household sorts, and a citation box.
- Address links: `?county=<fips>&year=<pair>&view=households|income&flow=in|out`. Old `#county-name-st` links still open the county.
- Connecticut, Alaska, South Dakota and Virginia county changes are handled and explained.
- Methodology page, data dictionary, data sources and five decision records.
- Counties numbered 057 to 059 and 096 to 099 are kept. The old build dropped them, including Orange County, CA and Palm Beach County, FL.
- Python pipeline with `pytest` tests, JavaScript tests with `node --test`, and a Pages workflow that publishes `site/` without its tests.
- No request leaves the site: D3, topojson and fonts are copied into the repository.
