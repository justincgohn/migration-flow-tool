import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, find, normalize, labelFor } from "../js/search.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const CORE = read("../data/counties.json");
const ALIASES = read("../data/aliases.json");

const mk = (name, state, s, mo) => ({ name, state, s: [s], mo: [mo] });
const FAKE = {
  years: ["2324"],
  counties: {
    "36061": mk("New York County", "NY", 600_000, 50_000),
    "36047": mk("Kings County", "NY", 900_000, 60_000),
    "11001": mk("District of Columbia", "DC", 300_000, 40_000),
    "01129": mk("Washington County", "AL", 5_000, 500),
    "41067": mk("Washington County", "OR", 200_000, 20_000),
    "12001": { name: "Alachua County", state: "FL", s: [100_000, null], mo: [10_000, null] },
    "35013": mk("Doña Ana County", "NM", 80_000, 5_000),
    "99001": mk("East Washington County", "ZZ", 900_000, 90_000),
  },
};
const FAKE_ALIASES = { manhattan: "36061", brooklyn: "36047", dc: "11001", "washington dc": "11001" };

test("normalize drops case, accents and punctuation", () => {
  assert.equal(normalize("Doña Ana County, NM"), "dona ana county nm");
  assert.equal(normalize("D.C."), "d c");
});

test("labelFor writes the county with its state", () => {
  assert.equal(labelFor(FAKE.counties["36061"]), "New York County, NY");
  assert.equal(labelFor(null), "");
});

test("prefix beats inside, then larger base households, then label", () => {
  const index = buildIndex(FAKE, FAKE_ALIASES);
  assert.deepEqual(find(index, "washington").map((r) => r.fips), ["11001", "41067", "01129", "99001"]);
});

test("a county is listed once, and the latest known base is used", () => {
  const index = buildIndex(FAKE, FAKE_ALIASES);
  const got = find(index, "d");
  assert.equal(new Set(got.map((r) => r.fips)).size, got.length);
  assert.deepEqual(find(index, "alachua"), [{ fips: "12001", label: "Alachua County, FL" }]);
  assert.deepEqual(find(index, "DOÑA").map((r) => r.fips), ["35013"]);
  assert.deepEqual(find(index, ""), []);
});

test("search finds aliases and keeps all matches", () => {
  const index = buildIndex(CORE, ALIASES);
  assert.equal(find(index, "manhattan")[0].fips, "36061");
  assert.equal(find(index, "dc")[0].fips, "11001");
  const wash = find(index, "washington", 40);
  const counties = wash.filter((r) => /^Washington County, [A-Z]{2}$/.test(r.label));
  assert.ok(counties.length >= 30, `got ${counties.length} Washington Counties`);
  assert.equal(new Set(counties.map((r) => r.label)).size, counties.length);
});
