# Migration Flow Tool

Are households moving into a county or out of it, how many, and with how much income? A public static site built from IRS county-to-county migration data, for every U.S. county, filing years 2011-12 to 2023-24.

Live: https://justincgohn.github.io/migration-flow-tool/

The map shows two views: net households moved in per 100 households, and net income moved per household. Pick a county to see its arrivals, leavers, income, history and the places its movers came from and went to. Method and limits are on the [methodology page](site/methodology.html) and in [docs/methodology.md](docs/methodology.md).

## Layout

- `pipeline/mf/`: the offline Python pipeline. It downloads the IRS files, reads each county's rows and writes `site/data/`. Standard library only.
- `pipeline/tests/`: pipeline tests and small sample files.
- `shared/measure-cases.json`: cases that both the Python and the JavaScript formulas must match.
- `site/`: the published site. Plain HTML, CSS and ES modules. D3 and topojson-client are copied into `site/vendor/`. There is no build step and nothing loads from another host.
- `site/data/`: the published JSON files. Field detail is in [docs/data-dictionary.md](docs/data-dictionary.md).
- `site/tests/`: browser-side tests, run with Node.
- `docs/`: [specs](docs/specs/), [plans](docs/plans/), [decision records](docs/decisions/), [data sources](docs/data-sources.md), the [data dictionary](docs/data-dictionary.md) and the [methodology](docs/methodology.md).
- `.github/workflows/pages.yml`: publishes `site/`, without `site/tests`, to GitHub Pages.

## Build the data

You need Python 3.12 and [uv](https://docs.astral.sh/uv/).

```
uv run python -m mf build
```

The command downloads the 26 IRS files once, keeps them in `~/Library/Caches/migration-flow-tool/`, runs the checks and rewrites `site/data/`. It prints a summary, including the gap between national arrivals and departures for each pair. A check that fails stops the build. Raw files are never committed.

## Test

```
uv run pytest
node --test 'site/tests/*.test.mjs'
```

Node 20 or later is needed for the second command.

## View the site

Serve `site/` with any static server, for example `python3 -m http.server --directory site 8000`, and open http://localhost:8000/.

## Refresh when the IRS publishes a new pair

The IRS adds one pair a year, usually in the fall. The refresh is done by hand and reviewed. There is no scheduled job.

1. Check that the new pair's inflow and outflow files exist on the [IRS migration data page](https://www.irs.gov/statistics/soi-tax-stats-migration-data).
2. Add the pair to `PAIRS` in `pipeline/mf/config.py`, and update `LATEST_RELEASE` there.
3. Run `uv run python -m mf build`. If a header changed or a county code is new, the build stops and says which. Fix the cause in `config.py` or `geography.py`, never by loosening a check.
4. Read the summary. Check the counties with no published total, the national balance gap and the class shares. Confirm the class cuts still hold under the rule in decision record 0001.
5. Update any page text or docs that name the last pair.
6. Run both test commands.
7. Check the site in a browser at desktop and phone width, in dark mode and in print.
8. Add a dated entry to `CHANGELOG.md` and commit.

## Rules

- Public data only. No keys, no paid services.
- Nothing on the site loads from another host. No analytics.
- Page text uses plain words and short sentences.
- Raw IRS downloads stay out of the repository.

By [Justin C Gohn CRE MAI](https://justingohn.com).
