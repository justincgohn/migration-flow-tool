import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countyRows, ranked, sortRows, barParts, cellText } from "../js/landing.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const META = read("../data/meta.json");
const CORE = read("../data/counties.json");

function county(name, state, s, mi, mo, ai = 1000, ao = 1000) {
  return { name, state, s: [s], mi: [mi], mo: [mo], ai: [ai], ao: [ao], ab: [null], k: [2], ki: [2] };
}
const FAKE = {
  years: ["2324"],
  counties: {
    "00001": county("Big Gain County", "OH", 90_000, 20_000, 10_000, 5e9, 2e9),
    "00002": county("Big Loss County", "OH", 90_000, 5_000, 15_000),
    "00003": county("Small Gain County", "OH", 1_000, 600, 400),
    "00004": { name: "Gone County", state: "AK", s: [null], mi: [null], mo: [null], ai: [null], ao: [null], ab: [null], k: [null], ki: [null] },
    "00005": county("Zero County", "OH", 0, 0, 0),
  },
};
const FAKE_META = { years: ["2324"], small_base: 5000 };

test("countyRows keeps counties with data and derives figures", () => {
  const rows = countyRows(FAKE, FAKE_META, "2324");
  assert.deepEqual(rows.map((r) => r.fips).sort(), ["00001", "00002", "00003", "00005"]);
  const a = rows.find((r) => r.fips === "00001");
  assert.equal(a.net, 10_000);
  assert.equal(a.base, 100_000);
  assert.equal(a.per100, 10);
  assert.equal(a.netIncome, 3e9);
  assert.equal(a.name, "Big Gain County");
  assert.equal(a.state, "OH");
  assert.equal(rows.find((r) => r.fips === "00005").per100, null);
});

test("countyRows on the real data", () => {
  const rows = countyRows(CORE, META, "2324");
  assert.equal(rows.length, 3084);
  assert.ok(rows.every((r) => Number.isFinite(r.net)));
});

test("ranked lists sort by households", () => {
  const rows = [];
  for (let i = 0; i < 14; i += 1) {
    rows.push({ fips: String(10000 + i), net: (i + 1) * 100, base: 10_000 });
    rows.push({ fips: String(20000 + i), net: -(i + 1) * 100, base: 10_000 });
  }
  const { gains, losses } = ranked(rows);
  assert.equal(gains.length, 10);
  assert.equal(losses.length, 10);
  assert.deepEqual(gains.map((r) => r.net), [1400, 1300, 1200, 1100, 1000, 900, 800, 700, 600, 500]);
  assert.deepEqual(losses.map((r) => r.net), [-1400, -1300, -1200, -1100, -1000, -900, -800, -700, -600, -500]);
  // No size floor: a tiny county can lead.
  const tiny = ranked([{ fips: "1", net: 9, base: 10 }, { fips: "2", net: 5, base: 90_000 }]);
  assert.equal(tiny.gains[0].fips, "1");
});

test("per-100 sort hides small counties", () => {
  const rows = countyRows(FAKE, FAKE_META, "2324").filter((r) => r.fips !== "00005");
  const sorted = sortRows(rows, "per100", "desc");
  assert.deepEqual(sorted.rows.map((r) => r.fips), ["00001", "00002"]);
  assert.equal(
    sorted.floorNote,
    "Sorted by a per-household figure: counties with 5,000 or more base households (2 of 3).",
  );
  const byNet = sortRows(rows, "net", "desc");
  assert.equal(byNet.rows.length, 3);
  assert.equal(byNet.floorNote, null);
  assert.equal(sortRows(rows, "incomePerHh", "asc").floorNote !== null, true);
});

test("sortRows orders by text and breaks ties by label", () => {
  const rows = [
    { fips: "2", name: "B County", state: "TX", net: 5, base: 9000 },
    { fips: "1", name: "A County", state: "TX", net: 5, base: 9000 },
    { fips: "3", name: "C County", state: "AL", net: 7, base: 9000 },
  ];
  assert.deepEqual(sortRows(rows, "net", "desc").rows.map((r) => r.fips), ["3", "1", "2"]);
  assert.deepEqual(sortRows(rows, "state", "asc").rows.map((r) => r.fips), ["3", "1", "2"]);
});

test("cellText and barParts", () => {
  const row = { name: "X", state: "TX", mi: 1234, mo: 99, net: 1135, per100: 4.44, netIncome: -2_100_000_000, incomePerHh: null };
  assert.equal(cellText(row, "mi"), "1,234");
  assert.equal(cellText(row, "net"), "+1,135");
  assert.equal(cellText(row, "per100"), "+4.4");
  assert.equal(cellText(row, "netIncome"), "−$2.1 billion");
  assert.equal(cellText(row, "incomePerHh"), "Not available");
  assert.deepEqual(barParts(50, 100), { side: "gain", start: 50, width: 25 });
  assert.deepEqual(barParts(-100, 100), { side: "loss", start: 0, width: 50 });
});
