import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countTick, printWidth, spreadLabels } from "../js/charts/common.js";
import { historyRows, incomeRows, BREAKS, extentOf, wrapNote, dollarTick } from "../js/charts/history.js";
import { rankValues, stripDomain, quantile, per100Tick } from "../js/charts/rank.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));

test("countTick writes short axis labels with a true minus sign", () => {
  assert.equal(countTick(0), "0");
  assert.equal(countTick(1500), "1.5k");
  assert.equal(countTick(-20_000), "−20k");
});

test("printWidth is a share of the printed width", () => {
  assert.equal(printWidth(500, 1000), 350);
  assert.equal(printWidth(0, 1000), 0);
});

test("spreadLabels pushes labels apart inside the plot", () => {
  const items = spreadLabels([{ y: 10 }, { y: 12 }, { y: 100 }], 14, 0, 100);
  assert.ok(items[1].y - items[0].y >= 14);
});

const YEARS = ["1112", "1213", "1314"];
const COUNTY = { s: [900, null, 1000], mi: [120, null, 100], mo: [100, null, 130], ai: [12_000_000, null, 10_000_000], ao: [8_000_000, null, 13_000_000] };

test("historyRows gives null for a not-available year", () => {
  const rows = historyRows(COUNTY, YEARS);
  assert.deepEqual(rows[0], { year: "1112", in: 120, out: 100, net: 20 });
  assert.deepEqual(rows[1], { year: "1213", in: null, out: null, net: null });
  assert.deepEqual(rows[2], { year: "1314", in: 100, out: 130, net: -30 });
  assert.deepEqual(historyRows(null, ["1112"]), [{ year: "1112", in: null, out: null, net: null }]);
});

test("incomeRows gives average income of arrivals and leavers", () => {
  const rows = incomeRows(COUNTY, YEARS);
  assert.equal(rows[0].in, 100_000);
  assert.equal(rows[0].out, 80_000);
  assert.equal(rows[1].in, null);
  const none = incomeRows({ s: [5], mi: [0], mo: [5], ai: [0], ao: [50] }, ["1112"]);
  assert.equal(none[0].in, null);
  assert.equal(none[0].out, 10);
});

test("BREAKS holds 2018-19 and 2022-23 with the meta notes", () => {
  const meta = read("../data/meta.json");
  assert.deepEqual(BREAKS.map((b) => b.year), ["1819", "2223"]);
  for (const b of BREAKS) assert.equal(b.note, meta.breaks.find((m) => m.year === b.year).note);
});

test("extentOf takes in zero for counts and not for income", () => {
  assert.deepEqual(extentOf(historyRows(COUNTY, YEARS), ["in", "out", "net"]), [-30, 130]);
  assert.deepEqual(extentOf(incomeRows(COUNTY, YEARS), ["in", "out"], false), [80_000, 100_000]);
  assert.deepEqual(extentOf([{ in: null }], ["in"]), [0, 1]);
});

test("wrapNote wraps to a width and never loses a word", () => {
  const text = "From 2018-19 the IRS leaves small flows out instead of grouping them.";
  const lines = wrapNote(text, 150);
  assert.ok(lines.length > 1);
  assert.equal(lines.join(" "), text);
  assert.deepEqual(wrapNote(text, 5000), [text]);
});

test("dollarTick", () => {
  assert.equal(dollarTick(100_000), "$100k");
  assert.equal(dollarTick(0), "$0");
  assert.equal(dollarTick(1_250_000), "$1.3M");
});

test("rankValues maps counties with data to net per 100 households", () => {
  const core = read("../data/counties.json");
  const v = rankValues(core, "2324");
  assert.ok(v.size > 3000 && v.size < 3144);
  assert.ok(!v.has("08053"));
  assert.ok(v.has("48085"));
  assert.ok([...v.values()].every(Number.isFinite));
  assert.equal(rankValues(core, "9999").size, 0);
});

test("quantile and stripDomain clip to the middle 95% and keep zero", () => {
  assert.equal(quantile([1, 2, 3, 4, 5], 0.5), 3);
  const values = Array.from({ length: 101 }, (_, k) => k - 50);
  const [lo, hi] = stripDomain(values);
  assert.ok(lo <= -45 && lo >= -50);
  assert.ok(hi >= 45 && hi <= 50);
  assert.equal(stripDomain([5, 6, 7])[0], 0);
});

test("per100Tick signs the axis labels", () => {
  assert.equal(per100Tick(0), "0");
  assert.equal(per100Tick(20), "+20");
  assert.equal(per100Tick(-10), "−10");
});
