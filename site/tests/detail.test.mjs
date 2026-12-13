import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flowRows, figureItems, partnerLabel, nearestYear, rankPct, rankTitle, summary } from "../js/detail.js";
import { derive, at } from "../js/measure.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const rows15 = Array.from({ length: 15 }, (_, k) => [String(48000 + k), 100 - k, 200 - k, (100 - k) * 90_000]);

test("flowRows other is total minus shown and never negative", () => {
  const total = [2000, 3500, 160_000_000];
  const r = flowRows(rows15, total);
  assert.equal(r.rows.length, 10);
  const sum = (i) => rows15.slice(0, 10).reduce((s, x) => s + x[i], 0);
  assert.deepEqual(r.other, [2000 - sum(1), 3500 - sum(2), 160_000_000 - sum(3)]);
  const exact = flowRows(rows15.slice(0, 3), [sum3(1), sum3(2), sum3(3)]);
  assert.deepEqual(exact.other, [0, 0, 0]);
  const low = flowRows(rows15, [10, 10, 10]);
  assert.deepEqual(low.other, [0, 0, 0]);
  assert.equal(flowRows([], null).other, null);
  assert.equal(flowRows(null, [5, 6, 7]).rows.length, 0);
  function sum3(i) { return rows15.slice(0, 3).reduce((s, x) => s + x[i], 0); }
});

test("figureItems drops abroad when not published", () => {
  const f = { s: 1000, mi: 80, mo: 50, ai: 8_000_000, ao: 4_000_000, ab: null };
  const d = derive(f.s, f.mi, f.mo, f.ai, f.ao);
  const none = figureItems(f, d, "2023-24");
  assert.ok(!none.items.some((i) => i.label === "From abroad"));
  assert.equal(none.abroadNote, "From abroad: not published for 2023-24.");
  const some = figureItems({ ...f, ab: 277 }, d, "2023-24");
  assert.equal(some.items.find((i) => i.label === "From abroad").value, "277");
  assert.equal(some.abroadNote, null);
  assert.ok(some.items.every((i) => !/NaN|undefined/.test(i.value)));
});

test("figureItems keeps the income sign when households fall", () => {
  const f = { s: 100000, mi: 36000, mo: 40000, ai: 3_000_000_000, ao: 950_000_000, ab: 10 };
  const d = derive(f.s, f.mi, f.mo, f.ai, f.ao);
  const { items } = figureItems(f, d, "2023-24");
  assert.equal(items.find((i) => i.label === "Net").value, "−4,000");
  assert.equal(items.find((i) => i.label === "Net income moved").value, "+$2.1 billion");
});

test("figureItems shows Not available for an average with no households", () => {
  const f = { s: 100, mi: 0, mo: 5, ai: 0, ao: 500_000, ab: null };
  const { items } = figureItems(f, derive(f.s, f.mi, f.mo, f.ai, f.ao), "2023-24");
  assert.equal(items.find((i) => i.label === "Average income of arrivals").value, "Not available");
});

test("partnerLabel marks former counties", () => {
  const names = { "48113": { name: "Dallas County", state: "TX" } };
  const legacy = { "09001": { name: "Fairfield County", state: "CT", last: "2021" } };
  assert.equal(partnerLabel("09001", names, legacy), "Fairfield County, CT (former)");
  assert.equal(partnerLabel("48113", names, legacy), "Dallas County, TX");
  assert.equal(partnerLabel("99999", names, legacy), "99999");
});

test("nearestYear picks the closest year with data, earlier first on a tie", () => {
  const county = { s: [1, null, null, 1, null], mi: [1, null, null, 1, null], mo: [1, null, null, 1, null], ai: [1, null, null, 1, null], ao: [1, null, null, 1, null] };
  const years = ["a", "b", "c", "d", "e"];
  assert.equal(nearestYear(county, years, "b"), "a");
  assert.equal(nearestYear(county, years, "c"), "d");
  assert.equal(nearestYear(county, years, "e"), "d");
  assert.equal(nearestYear({ s: [null], mi: [null], mo: [null], ai: [null], ao: [null] }, ["a"], "a"), null);
});

test("rankPct counts the counties below for a gain and above for a loss", () => {
  const r = { rank: 3, of: 11, pct: 80 };
  assert.equal(rankPct(r, 3), 80);
  assert.equal(rankPct(r, 1), 20);
  assert.equal(rankPct(null, 3), null);
});

test("summary on real data: Hinsdale 2023-24 is not available and names the nearest year", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  const s = summary({ counties: core, meta, fips: "08053", year: "2324" });
  assert.equal(s.available, false);
  assert.equal(s.headline, "The IRS did not publish a total for this county in 2023-24.");
  assert.ok(s.nearest && /^\d{4}$/.test(s.nearest));
  assert.ok(!/NaN|undefined|\$0/.test(JSON.stringify(s)));
});

test("summary on real data: a county with no year of data", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  for (const fips of ["48301", "15005"]) {
    const s = summary({ counties: core, meta, fips, year: "2324" });
    assert.equal(s.available, false);
    assert.equal(s.nearest, null);
    assert.ok(!/NaN|undefined/.test(JSON.stringify(s)));
  }
});

test("summary on real data: Collin 2023-24", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  const s = summary({ counties: core, meta, fips: "48085", year: "2324" });
  assert.equal(s.available, true);
  assert.equal(
    s.headline,
    "In 2023-24 filings, Collin County, TX gained about 7,800 households from moves within the U.S., 1.7 for every 100 households.",
  );
  assert.equal(s.income, "Arrivals reported an average income of $99,000; leavers, $100,000.");
  assert.match(s.rank, /^That net gain is larger, per household, than in \d+% of U\.S\. counties\.$/);
  assert.deepEqual(s.notes, []);
});

test("summary on real data: Palm Beach lost households and gained income", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  const s = summary({ counties: core, meta, fips: "12099", year: "2324" });
  assert.match(s.headline, /lost about 4,000 households/);
  assert.ok(s.netIncome > 0);
});

test("summary on real data: Roberts has the small-numbers note", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  const s = summary({ counties: core, meta, fips: "48393", year: "2324" });
  assert.equal(s.available, true);
  assert.equal(s.notes.length, 1);
  assert.match(s.notes[0], /^Roberts County, TX has fewer than 5,000 households filing/);
});

test("rankTitle counts from the county's own side", () => {
  const r = { rank: 3, of: 11, pct: 80 };
  assert.equal(rankTitle("A County, TX", r, 3), "A County, TX ranks 3rd of 11 counties by net households per 100 households.");
  assert.equal(rankTitle("A County, TX", r, 1), "A County, TX has the 9th largest loss of 11 counties, by net households per 100 households.");
  assert.equal(rankTitle("A County, TX", r, 2), "A County, TX is near the middle of 11 counties by net households per 100 households.");
});

test("rankTitle on real data: Palm Beach 2023-24 has about the 677th largest loss", () => {
  const core = read("../data/counties.json");
  const meta = read("../data/meta.json");
  const s = summary({ counties: core, meta, fips: "12099", year: "2324" });
  assert.match(rankTitle(s.name, s.r, s.cls), /^Palm Beach County, FL has the 677th largest loss of 3,084 counties, /);
});
