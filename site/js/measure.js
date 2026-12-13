// The measure: how many more households moved into a county than out of it.
//
// Mirrors pipeline/mf/measure.py. Both are tested against
// shared/measure-cases.json, so a change to one formula must change both.
//
// For a county and filing-year pair:
//   s     households that stayed (the non-migrant row)
//   mi    households that moved in
//   mo    households that moved out
//   ai    adjusted gross income of the households that moved in, in dollars
//   ao    the same for those that moved out
//   base          s + mo
//   net           mi - mo
//   per100        net * 100 / base, the same order of operations as Python
//   netIncome     ai - ao
//   incomePerHh   netIncome / base
//   avgIn, avgOut ai / mi and ao / mo
//
// null means not available. No function here returns NaN, Infinity or
// undefined. The class cuts are never written in this file: callers pass
// meta.classes.households or meta.classes.income.

export const CLASS_LABELS = ["Strong loss", "Loss", "About even", "Gain", "Strong gain"];

// A county with fewer base households than this is left out of any list
// sorted by a per-household figure.
export const SMALL_BASE = 5000;

function missing(x) {
  return x === null || x === undefined || Number.isNaN(x);
}

// Class 0 to 4 (CLASS_LABELS). About even is the closed band [c2, c3]. Loss
// is [c1, c2), Gain is (c3, c4]. Strong loss is below c1, strong gain above
// c4. A value on a cut goes to the class nearer zero.
export function classOf(x, cuts) {
  if (missing(x)) return null;
  const [c1, c2, c3, c4] = cuts;
  if (x < c1) return 0;
  if (x < c2) return 1;
  if (x <= c3) return 2;
  if (x <= c4) return 3;
  return 4;
}

// Every figure the site derives from one county-year's inputs. Any missing
// input makes every figure null. A base of 0 leaves the per-household
// figures null, and an average with no households is null.
export function derive(s, mi, mo, ai, ao) {
  if ([s, mi, mo, ai, ao].some(missing)) {
    return { base: null, net: null, per100: null, netIncome: null, incomePerHh: null, avgIn: null, avgOut: null };
  }
  const base = s + mo;
  const net = mi - mo;
  const netIncome = ai - ao;
  return {
    base,
    net,
    per100: base ? (net * 100) / base : null,
    netIncome,
    incomePerHh: base ? netIncome / base : null,
    avgIn: mi ? ai / mi : null,
    avgOut: mo ? ao / mo : null,
  };
}

// One county's stored inputs and classes for the year at index k. A county
// with no data gives all nulls.
export function at(county, k) {
  const get = (key) => {
    const v = county && county[key] ? county[key][k] : null;
    return missing(v) ? null : v;
  };
  return {
    s: get("s"), mi: get("mi"), mo: get("mo"), ai: get("ai"), ao: get("ao"),
    ab: get("ab"), k: get("k"), ki: get("ki"),
  };
}

// True when the base is under SMALL_BASE, null when it is not known.
export function isSmall(base) {
  if (missing(base)) return null;
  return base < SMALL_BASE;
}

// Where one county stands among others. `values` maps key to a number or null
// (an object or a Map). Rank 1 is the highest value; ties share a rank. pct is
// the share of the other counties with a lower value, 0 to 100, or null when
// the county is alone. Counties with null are left out. Returns null when the
// county itself has no value.
export function rank(key, values) {
  const entries = values instanceof Map ? [...values.entries()] : Object.entries(values);
  const mine = values instanceof Map ? values.get(key) : values[key];
  if (missing(mine)) return null;
  let of = 0;
  let above = 0;
  let below = 0;
  for (const [, v] of entries) {
    if (missing(v)) continue;
    of += 1;
    if (v > mine) above += 1;
    else if (v < mine) below += 1;
  }
  return { rank: above + 1, of, pct: of > 1 ? (below / (of - 1)) * 100 : null };
}

// The national figures for the year at index k, over counties with data:
// movedIn and movedOut summed, n the count of counties, top the FIPS of the
// county with the largest net households (ties to the lower FIPS), null when
// no county has data. `counties` is counties.json's `counties` object or the
// whole document.
export function national(counties, k) {
  const rows = counties && counties.counties ? counties.counties : counties;
  let movedIn = 0;
  let movedOut = 0;
  let n = 0;
  let top = null;
  let topNet = -Infinity;
  for (const fips of Object.keys(rows || {}).sort()) {
    const { s, mi, mo, ai, ao } = at(rows[fips], k);
    if ([s, mi, mo, ai, ao].some(missing)) continue;
    n += 1;
    movedIn += mi;
    movedOut += mo;
    if (mi - mo > topNet) {
      topNet = mi - mo;
      top = fips;
    }
  }
  return { movedIn, movedOut, n, top };
}

// The index of a pair in `years`, or -1.
export function yearIndex(years, year) {
  return years.indexOf(year);
}
