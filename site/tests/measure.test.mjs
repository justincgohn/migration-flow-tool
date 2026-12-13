import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as measure from "../js/measure.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const CASES = JSON.parse(read("../../shared/measure-cases.json"));
const META = JSON.parse(read("../data/meta.json"));
const CORE = JSON.parse(read("../data/counties.json"));
const CUTS = CASES.boundaries;

const CAMEL = { net_income: "netIncome", income_per_hh: "incomePerHh", avg_in: "avgIn", avg_out: "avgOut" };

function close(got, want, key) {
  if (want === null) {
    assert.equal(got, null, key);
    return;
  }
  assert.equal(typeof got, "number", `${key} is ${got}`);
  assert.ok(Math.abs(got - want) < 0.00005, `${key}: ${got} vs ${want}`);
}

for (const c of CASES.cases) {
  test(`derive case ${c.name}`, () => {
    const i = c.input || { s: null, mi: null, mo: null, ai: null, ao: null };
    const got = measure.derive(i.s, i.mi, i.mo, i.ai, i.ao);
    assert.deepEqual(Object.keys(got).sort(), ["avgIn", "avgOut", "base", "incomePerHh", "net", "netIncome", "per100"]);
    for (const [k, want] of Object.entries(c.expected)) {
      if (k === "k" || k === "ki") continue;
      close(got[CAMEL[k] || k], want, k);
    }
    const k = measure.classOf(got.per100, META.classes.households);
    const ki = measure.classOf(got.incomePerHh, META.classes.income);
    assert.equal(k, c.expected.k, "k");
    assert.equal(ki, c.expected.ki, "ki");
  });
}

test("the case file cuts match the site's meta.json", () => {
  assert.deepEqual(CUTS.households.cuts, META.classes.households);
  assert.deepEqual(CUTS.income.cuts, META.classes.income);
});

test("a value on a cut goes to the class nearer zero", () => {
  for (const view of ["households", "income"]) {
    const { cuts, values, classes } = CUTS[view];
    values.forEach((x, n) => assert.equal(measure.classOf(x, cuts), classes[n], `${view} ${x}`));
  }
});

test("class labels and small base", () => {
  assert.deepEqual(measure.CLASS_LABELS, ["Strong loss", "Loss", "About even", "Gain", "Strong gain"]);
  assert.equal(measure.SMALL_BASE, 5000);
  assert.equal(measure.isSmall(4999), true);
  assert.equal(measure.isSmall(5000), false);
  assert.equal(measure.isSmall(null), null);
});

test("measure handles nulls", () => {
  const cuts = CUTS.households.cuts;
  for (const x of [null, undefined, NaN]) {
    assert.equal(measure.classOf(x, cuts), null);
    for (const args of [[x, 5, 2, 100, 90], [5, x, 2, 100, 90], [5, 5, x, 100, 90], [5, 5, 2, x, 90], [5, 5, 2, 100, x]]) {
      for (const v of Object.values(measure.derive(...args))) assert.equal(v, null);
    }
  }
  // No output of derive is ever NaN or undefined.
  for (const args of [[0, 0, 0, 0, 0], [0, 5, 0, 10, 0], [5, 0, 0, 0, 0], [null, null, null, null, null]]) {
    for (const [k, v] of Object.entries(measure.derive(...args))) {
      assert.ok(v === null || Number.isFinite(v), `${k} for ${args}: ${v}`);
    }
  }
  // Base 0: counts stand, per-household figures are null.
  const zero = measure.derive(0, 3, 0, 10, 0);
  assert.equal(zero.net, 3);
  assert.equal(zero.per100, null);
  assert.equal(zero.incomePerHh, null);
});

test("per100 is net times 100 over base, as in Python", () => {
  const d = measure.derive(425536, 50249, 42402, 4962979000, 4219598000);
  assert.equal(d.per100, (7847 * 100) / 467938);
});

test("at reads one county year and handles an all-null county", () => {
  const collin = CORE.counties["48085"];
  const last = CORE.years.length - 1;
  const row = measure.at(collin, last);
  assert.deepEqual(Object.keys(row).sort(), ["ab", "ai", "ao", "k", "ki", "mi", "mo", "s"]);
  assert.equal(row.mi, collin.mi[last]);
  const loving = measure.at(CORE.counties["48301"], last);
  for (const v of Object.values(loving)) assert.equal(v, null);
  const d = measure.derive(loving.s, loving.mi, loving.mo, loving.ai, loving.ao);
  for (const v of Object.values(d)) assert.equal(v, null);
  const kalawao = measure.at(CORE.counties["15005"], 0);
  for (const v of Object.values(kalawao)) assert.equal(v, null);
});

test("rank counts from the top and gives the share of others below", () => {
  const values = { a: 10, b: 5, c: 5, d: -3, e: null, f: 20 };
  assert.deepEqual(measure.rank("f", values), { rank: 1, of: 5, pct: 100 });
  assert.deepEqual(measure.rank("a", values), { rank: 2, of: 5, pct: 75 });
  assert.deepEqual(measure.rank("b", values), { rank: 3, of: 5, pct: 25 });
  assert.deepEqual(measure.rank("c", values), { rank: 3, of: 5, pct: 25 });
  assert.deepEqual(measure.rank("d", values), { rank: 5, of: 5, pct: 0 });
  assert.equal(measure.rank("e", values), null);
  assert.equal(measure.rank("zz", values), null);
  assert.deepEqual(measure.rank("x", { x: 4 }), { rank: 1, of: 1, pct: null });
  assert.deepEqual(measure.rank("a", new Map([["a", 1], ["b", 2], ["c", null]])), { rank: 2, of: 2, pct: 0 });
});

const FAKE = {
  "01001": { s: [100, 100], mi: [30, 10], mo: [20, 10], ai: [1, 1], ao: [1, 1] },
  "01003": { s: [100, null], mi: [50, null], mo: [10, null], ai: [1, null], ao: [1, null] },
  "02020": { s: [null, 100], mi: [null, 7], mo: [null, 9], ai: [null, 1], ao: [null, 1] },
};

test("national skips counties without data", () => {
  const n = measure.national(FAKE, 1);
  assert.equal(n.n, 2);
  assert.equal(n.movedIn, 17);
  assert.equal(n.movedOut, 19);
  assert.equal(n.top, "01001");
  const two = measure.national({ a: FAKE["01001"], b: FAKE["01003"] }, 1);
  assert.equal(two.n, 1);
  assert.equal(two.movedIn, FAKE["01001"].mi[1]);
});

test("national top is the county with the largest net households", () => {
  const n = measure.national(FAKE, 0);
  assert.equal(n.n, 2);
  assert.equal(n.movedIn, 80);
  assert.equal(n.movedOut, 30);
  assert.equal(n.top, "01003");
  // The whole counties.json document works too.
  assert.deepEqual(measure.national({ years: ["a", "b"], counties: FAKE }, 0), n);
});

test("national with no data gives zeros and no top, never NaN", () => {
  const n = measure.national({ x: { s: [null], mi: [null], mo: [null], ai: [null], ao: [null] } }, 0);
  assert.deepEqual(n, { movedIn: 0, movedOut: 0, n: 0, top: null });
});

test("national on the real data balances to within 1%", () => {
  CORE.years.forEach((y, idx) => {
    const n = measure.national(CORE.counties, idx);
    assert.ok(n.n > 3000, y);
    assert.ok(Math.abs(n.movedIn - n.movedOut) <= 0.01 * n.movedOut, y);
    assert.ok(CORE.counties[n.top], y);
  });
});

test("yearIndex finds a pair and returns -1 for one not loaded", () => {
  assert.equal(measure.yearIndex(META.years, "1112"), 0);
  assert.equal(measure.yearIndex(META.years, "2324"), 12);
  assert.equal(measure.yearIndex(META.years, "9999"), -1);
});
