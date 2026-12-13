// The methodology page states figures that come from the data. This test
// reads them from site/data and fails until the page agrees. It also checks
// the fixed wording the spec requires.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { householdLabels, incomeLabels } from "../js/map.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const html = read("../methodology.html");
const meta = JSON.parse(read("../data/meta.json"));
const core = JSON.parse(read("../data/counties.json"));
const text = html
  .replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&")
  .replace(/&#8722;|&minus;/g, "−")
  .replace(/\s+/g, " ");
const WHOLE = new Intl.NumberFormat("en-US");

test("both views' class ranges appear as the map legend writes them", () => {
  for (const label of [...householdLabels(meta.classes.households), ...incomeLabels(meta.classes.income)]) {
    assert.ok(text.includes(label), `missing: ${label}`);
  }
});

test("the first and last pair labels appear", () => {
  assert.ok(text.includes(meta.labels[meta.years[0]]));
  assert.ok(text.includes(meta.labels[meta.data_through]));
  assert.ok(text.includes("2011-12") && text.includes("2023-24"));
});

test("the suppression sentence is the spec's, word for word", () => {
  const s =
    "The IRS does not publish flows of fewer than 20 households (10 in the first two years). Before 2018-19 it grouped them into other rows; from 2018-19 it leaves them out. The tables show only published flows.";
  assert.ok(text.includes(s));
});

test("dollars are said to be not adjusted for inflation", () => {
  assert.ok(text.includes("not adjusted for inflation"));
});

test("every legacy code is named", () => {
  for (const [code, l] of Object.entries(meta.legacy)) {
    assert.ok(text.includes(l.name), `missing ${l.name}`);
    assert.ok(text.includes(code), `missing code ${code}`);
  }
});

test("the county count is written with separators", () => {
  const n = Object.keys(core.counties).length;
  assert.ok(text.includes(`${WHOLE.format(n)} counties`), `no "${WHOLE.format(n)} counties"`);
});

test("unpublished totals are described from 2013-14 on, with the real counts", () => {
  assert.ok(text.includes("2013-14"));
  const per = meta.years.map((y) => Object.values(meta.not_available[y] || {}).filter((r) => r === "unpublished").length);
  const from = per.slice(meta.years.indexOf("1314"));
  assert.ok(text.includes(`${Math.min(...from)} to ${Math.max(...from)} counties`), `range ${Math.min(...from)} to ${Math.max(...from)}`);
  assert.ok(!text.includes("From 2018-19, 40 to 55"), "the old, wrong range is back");
});

test("the 2014-15 dip is stated with the figure from the data", () => {
  const k = meta.years.indexOf("1415");
  const total = Object.values(core.counties).reduce((a, c) => a + (c.mi[k] ?? 0), 0);
  const millions = (total / 1e6).toFixed(1);
  assert.ok(text.includes(`${millions} million`), `no ${millions} million`);
});

test("series breaks, floor and every county change are covered", () => {
  for (const b of meta.breaks) assert.ok(text.includes(meta.labels[b.year]), b.year);
  for (const s of ["5,000 or more", "Kusilvak", "Oglala Lakota", "Bedford", "planning region", "Valdez-Cordova", "Net per 100 households"])
    assert.ok(text.includes(s), `missing: ${s}`);
});

test("the sources are linked and the byline is exact", () => {
  assert.ok(html.includes("https://www.irs.gov/statistics/soi-tax-stats-migration-data"));
  assert.ok(html.includes(meta.sources.shapes.url));
  assert.ok(html.includes("inpublicmigdoc.pdf"));
  assert.ok(html.includes('<p class="byline">By <a href="https://justingohn.com">Justin C Gohn CRE MAI</a></p>'));
});

test("the page never states the year a move was made", () => {
  assert.ok(text.includes("moves reported in 2023-24 filings"));
});
