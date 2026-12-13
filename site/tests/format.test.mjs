import { test } from "node:test";
import assert from "node:assert/strict";
import * as format from "../js/format.js";

test("people: about X million, about two figures, exact below 100", () => {
  assert.equal(format.people(1_312_400), "about 1.3 million");
  assert.equal(format.people(41_000_000), "about 41 million");
  assert.equal(format.people(41_400_000), "about 41 million");
  assert.equal(format.people(2_000_000), "about 2 million");
  assert.equal(format.people(120_400), "about 120,000");
  assert.equal(format.people(4_380), "about 4,400");
  assert.equal(format.people(-61_200), "about 61,000");
  assert.equal(format.people(87), "87");
  assert.equal(format.people(-87), "87");
  assert.equal(format.people(0), "0");
  assert.equal(format.people(99), "99");
  assert.equal(format.people(100), "about 100");
  assert.equal(format.people(105), "about 110");
  assert.equal(format.people(999_999), "about 1 million");
  assert.equal(format.people(99_600_000), "about 100 million");
  assert.equal(format.people(9_999_999), "about 10 million");
  assert.equal(format.people(8_629_049), "about 8.6 million");
  assert.equal(format.people(7847), "about 7,800");
});

test("people never ends in .0 or shows a negative zero", () => {
  for (const n of [0, 1, 50, 100, 2_000_000, -0.2, 86.96, 1_000_000]) {
    assert.doesNotMatch(format.people(n), /\.0\b|-0/, String(n));
  }
  assert.equal(format.people(-0.2), "0");
});

test("per100: one decimal under 10, none at 10 and over, no trailing .0", () => {
  assert.equal(format.per100(9.0), "9");
  assert.equal(format.per100(9.4), "9.4");
  assert.equal(format.per100(22.3), "22");
  assert.equal(format.per100(-36.666666666666664), "-37");
  assert.equal(format.per100(-2.0), "-2");
  assert.equal(format.per100(-2.04), "-2");
  assert.equal(format.per100(-2.06), "-2.1");
  assert.equal(format.per100(9.96), "10");
  assert.equal(format.per100(10), "10");
  assert.equal(format.per100(0), "0");
  assert.equal(format.per100(-0.04), "0");
  assert.equal(format.per100(5.0), "5");
});

test("pct is a whole number with a percent sign", () => {
  assert.equal(format.pct(47.7), "48%");
  assert.equal(format.pct(33.33333333333333), "33%");
  assert.equal(format.pct(0), "0%");
  assert.equal(format.pct(100), "100%");
});

test("count is exact with separators, a plus or a true minus, no sign at zero", () => {
  assert.equal(format.count(7_865_881), "+7,865,881");
  assert.equal(format.count(1_588), "+1,588");
  assert.equal(format.count(-1_588), "−1,588");
  assert.equal(format.count(0), "0");
  assert.equal(format.count(-0.2), "0");
  assert.equal(format.count(-0), "0");
});

test("ordinal suffixes", () => {
  assert.equal(format.ordinal(1), "1st");
  assert.equal(format.ordinal(2), "2nd");
  assert.equal(format.ordinal(3), "3rd");
  assert.equal(format.ordinal(11), "11th");
  assert.equal(format.ordinal(12), "12th");
  assert.equal(format.ordinal(13), "13th");
  assert.equal(format.ordinal(22), "22nd");
  assert.equal(format.ordinal(111), "111th");
});

test("longDate writes an ISO date out", () => {
  assert.equal(format.longDate("2026-12-13"), "December 13, 2026");
  assert.throws(() => format.longDate("Dec 2026"), RangeError);
});

test("signedPer100 adds the sign and says Not available for null", () => {
  assert.equal(format.signedPer100(22.3), "+22");
  assert.equal(format.signedPer100(-4.44), "−4.4");
  assert.equal(format.signedPer100(0.02), "0");
  assert.equal(format.signedPer100(-0.02), "0");
  assert.equal(format.signedPer100(null), "Not available");
});

test("dollars follow the rounding rule and carry no about", () => {
  assert.equal(format.dollars(2_100_000_000), "$2.1 billion");
  assert.equal(format.dollars(2_049_996_000), "$2 billion");
  assert.equal(format.dollars(743_381_000), "$740 million");
  assert.equal(format.dollars(112_400), "$112,000");
  assert.equal(format.dollars(98_768), "$99,000");
  assert.equal(format.dollars(99_514), "$100,000");
  assert.equal(format.dollars(1588.63), "$1,600");
  assert.equal(format.dollars(87), "$87");
  assert.equal(format.dollars(-1_547_549_000), "$1.5 billion");
  assert.equal(format.dollars(0), "$0");
  assert.equal(format.dollars(999_600), "$1 million");
  assert.equal(format.dollars(999_600_000), "$1 billion");
  assert.equal(format.dollars(12_400_000), "$12 million");
  assert.equal(format.dollars(1_200_000_000_000), "$1.2 trillion");
  assert.equal(format.dollars(99.6), "$100");
});

test("dollars never show .0 or about", () => {
  for (const n of [0, 5, 100, 5_000, 20_000, 3_000_000, 2_000_000_000, -2_000_000_000]) {
    assert.doesNotMatch(format.dollars(n), /\.0\b|about|-/, String(n));
  }
});

test("signedDollars uses a plus, a true minus, $0, and Not available", () => {
  assert.equal(format.signedDollars(2_049_996_000), "+$2 billion");
  assert.equal(format.signedDollars(-1143.79), "−$1,100");
  assert.equal(format.signedDollars(0), "$0");
  assert.equal(format.signedDollars(-0.2), "$0");
  assert.equal(format.signedDollars(null), "Not available");
  assert.equal(format.signedDollars(undefined), "Not available");
  assert.equal(format.signedDollars(NaN), "Not available");
});

test("pairLabel writes a filing pair out", () => {
  assert.equal(format.pairLabel("2324"), "2023-24");
  assert.equal(format.pairLabel("1112"), "2011-12");
  assert.equal(format.pairLabel("1920"), "2019-20");
});
