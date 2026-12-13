import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fillFor, householdLabels, incomeLabels, valueFor, hoverText, sliderRange } from "../js/map.js";
import { derive, at } from "../js/measure.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const META = JSON.parse(read("../data/meta.json"));
const CORE = JSON.parse(read("../data/counties.json"));

test("fillFor maps each class to its color token and null to the hatch", () => {
  const tokens = ["loss-2", "loss-1", "even", "gain-1", "gain-2"];
  tokens.forEach((t, k) => assert.equal(fillFor(k), `var(--${t})`));
  assert.equal(fillFor(0), "var(--loss-2)");
  assert.equal(fillFor(4), "var(--gain-2)");
  for (const bad of [null, undefined, NaN]) assert.equal(fillFor(bad), "url(#na-hatch)");
});

test("class labels carry the cuts", () => {
  assert.deepEqual(householdLabels([-2, -0.5, 0.5, 2]), [
    "Strong loss, under −2",
    "Loss, −2 to −0.5",
    "About even, −0.5 to 0.5",
    "Gain, 0.5 to 2",
    "Strong gain, over 2",
  ]);
  assert.deepEqual(incomeLabels([-1000, -250, 250, 1000]), [
    "Under −$1,000",
    "−$1,000 to −$250",
    "−$250 to $250",
    "$250 to $1,000",
    "Over $1,000",
  ]);
  assert.equal(incomeLabels([-500, -100, 100, 500])[0], "Under −$500");
  assert.equal(householdLabels(META.classes.households).length, 5);
});

test("hoverText for the households view", () => {
  assert.equal(
    hoverText({ name: "Collin County, TX", value: 1.6769, cls: 3, view: "households" }),
    "Collin County, TX: +1.7 per 100 households, Gain",
  );
  assert.equal(
    hoverText({ name: "Collin County, TX", value: -4.44, cls: 0, view: "households" }),
    "Collin County, TX: −4.4 per 100 households, Strong loss",
  );
  assert.equal(
    hoverText({ name: "Hinsdale County, CO", value: null }),
    "Hinsdale County, CO: Not available",
  );
});

test("hoverText for income view keeps the income sign", () => {
  assert.equal(
    hoverText({ name: "Palm Beach County, FL", value: 3077.86, cls: 4, view: "income" }),
    "Palm Beach County, FL: +$3,100 net income per household",
  );
  assert.equal(
    hoverText({ name: "Test County, XX", value: -1150, cls: 0, view: "income" }),
    "Test County, XX: −$1,200 net income per household",
  );
  assert.equal(hoverText({ name: "Test County, XX", value: undefined, view: "income" }), "Test County, XX: Not available");
});

test("valueFor derives per 100 households or income per household", () => {
  const k = CORE.years.indexOf("2324");
  const c = CORE.counties["48085"];
  const { s, mi, mo, ai, ao } = at(c, k);
  const d = derive(s, mi, mo, ai, ao);
  assert.equal(valueFor(CORE, "48085", "2324", "households"), d.per100);
  assert.equal(valueFor(CORE, "48085", "2324", "income"), d.incomePerHh);
  assert.ok(d.per100 > 0);
});

test("valueFor is null for no data, an unknown county or an unknown year", () => {
  assert.equal(valueFor(CORE, "48301", "2324", "households"), null);
  assert.equal(valueFor(CORE, "15005", "2324", "income"), null);
  assert.equal(valueFor(CORE, "99999", "2324", "households"), null);
  assert.equal(valueFor(CORE, "48085", "1999", "households"), null);
});

test("sliderRange runs over the 13 pairs by index", () => {
  const r = sliderRange(META);
  assert.equal(r.min, 0);
  assert.equal(r.max, 12);
  assert.equal(r.labels.length, 13);
  assert.equal(r.labels[0], "2011-12");
  assert.equal(r.labels[12], "2023-24");
});
