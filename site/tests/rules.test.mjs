import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nationalLede, countyHeadline, incomeSentence, rankSentence, notAvailable, smallNote } from "../js/rules.js";
import * as measure from "../js/measure.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));

test("nationalLede writes the arrival sentence", () => {
  const text = nationalLede({
    label: "2023-24",
    movedIn: 8_629_049,
    top: { name: "Pinal County, AZ", net: 13_949, netIncome: 1_233_896_000 },
  });
  assert.equal(
    text,
    "In 2023-24 filings, about 8.6 million households moved to a different county within the U.S. Pinal County, AZ gained the most: about 14,000 more households arrived than left, bringing a net $1.2 billion of income.",
  );
});

test("nationalLede with negative income", () => {
  const text = nationalLede({
    label: "2023-24",
    movedIn: 8_629_049,
    top: { name: "Pinal County, AZ", net: 13_949, netIncome: -310_000_000 },
  });
  assert.ok(text.endsWith("arrived than left, though leavers took a net $310 million more income than arrivals brought."));
  assert.ok(!text.includes("bringing"));
});

test("nationalLede without a top county or without data", () => {
  assert.equal(
    nationalLede({ label: "2023-24", movedIn: 8_629_049, top: null }),
    "In 2023-24 filings, about 8.6 million households moved to a different county within the U.S.",
  );
  assert.equal(nationalLede({ label: "2023-24", movedIn: null }), "Figures for 2023-24 are not available.");
});

test("nationalLede matches the real 2023-24 data", () => {
  const core = read("../data/counties.json");
  const k = core.years.indexOf("2324");
  const n = measure.national(core, k);
  const c = core.counties[n.top];
  const v = measure.at(c, k);
  const d = measure.derive(v.s, v.mi, v.mo, v.ai, v.ao);
  const text = nationalLede({
    label: "2023-24",
    movedIn: n.movedIn,
    top: { name: `${c.name}, ${c.state}`, net: d.net, netIncome: d.netIncome },
  });
  assert.match(text, /^In 2023-24 filings, about 8\.6 million households/);
  assert.match(text, /Pinal County, AZ gained the most: about 14,000 more households arrived than left, bringing a net \$1\.2 billion of income\.$/);
});

test("countyHeadline writes a gain", () => {
  assert.equal(
    countyHeadline({ name: "Collin County, TX", label: "2023-24", net: 7847, per100: 1.6769, cls: 3 }),
    "In 2023-24 filings, Collin County, TX gained about 7,800 households from moves within the U.S., 1.7 for every 100 households.",
  );
});

test("countyHeadline writes a loss", () => {
  assert.equal(
    countyHeadline({ name: "Orange County, CA", label: "2023-24", net: -11245, per100: -0.8311, cls: 1 }),
    "In 2023-24 filings, Orange County, CA lost about 11,000 households from moves within the U.S., 0.8 for every 100 households.",
  );
});

test("countyHeadline writes about even", () => {
  assert.equal(
    countyHeadline({ name: "Capitol Planning Region, CT", label: "2023-24", net: -1195, per100: -0.2775, cls: 2 }),
    "In 2023-24 filings, about as many households arrived in Capitol Planning Region, CT as left: a net loss of about 1,200, 0.3 for every 100 households.",
  );
});

test("countyHeadline keeps the sign of households when income is the other way", () => {
  const t = countyHeadline({ name: "Palm Beach County, FL", label: "2023-24", net: -3968, per100: -0.6, cls: 1 });
  assert.ok(t.includes("lost about 4,000 households"));
});

test("countyHeadline never writes NaN", () => {
  const t = countyHeadline({ name: "X County, TX", label: "2023-24", net: null, per100: null, cls: null });
  assert.ok(!/NaN|undefined|null/.test(t));
});

test("incomeSentence", () => {
  assert.equal(
    incomeSentence({ avgIn: 98767.7, avgOut: 99514.1 }),
    "Arrivals reported an average income of $99,000; leavers, $100,000.",
  );
  assert.equal(incomeSentence({ avgIn: null, avgOut: 99514.1 }), "Leavers reported an average income of $100,000.");
  assert.equal(incomeSentence({ avgIn: 98767.7, avgOut: null }), "Arrivals reported an average income of $99,000.");
  assert.equal(incomeSentence({ avgIn: null, avgOut: null }), "");
});

test("rankSentence", () => {
  assert.equal(rankSentence({ pct: 94, cls: 3 }), "That net gain is larger, per household, than in 94% of U.S. counties.");
  assert.equal(rankSentence({ pct: 80, cls: 1 }), "That net loss is larger, per household, than in 80% of U.S. counties.");
  assert.equal(rankSentence({ pct: 50, cls: 2 }), "");
  assert.equal(rankSentence({ pct: null, cls: 3 }), "");
});

test("detail names the unpublished total", () => {
  assert.equal(notAvailable({ reason: "unpublished", label: "2023-24" }), "The IRS did not publish a total for this county in 2023-24.");
  assert.equal(
    notAvailable({ reason: "connecticut", label: "2019-20" }),
    "Connecticut is shown by planning region from 2021-22. Earlier IRS files use the old counties, which do not map onto regions.",
  );
  assert.equal(notAvailable({ reason: "alaska_split", label: "2011-12" }), "This census area was part of Valdez-Cordova Census Area until 2019-20.");
  assert.equal(
    notAvailable({ reason: "bedford", label: "2011-12" }),
    "Bedford city joined Bedford County in 2013. Years before 2013-14 are not shown.",
  );
});

test("smallNote", () => {
  assert.equal(
    smallNote({ name: "Loving County, TX" }),
    "Loving County, TX has fewer than 5,000 households filing. The IRS does not publish small flows, so the tables below are thin.",
  );
});
