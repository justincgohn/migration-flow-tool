import { test } from "node:test";
import assert from "node:assert/strict";
import * as state from "../js/state.js";
import * as cite from "../js/cite.js";

const meta = { years: ["1819", "2223", "2324"] };
const counties = {
  years: meta.years,
  counties: {
    "48085": { name: "Collin County", state: "TX" },
    "35013": { name: "Doña Ana County", state: "NM" },
  },
};
const slugs = { "collin-county-tx": "48085", "do-a-ana-county-nm": "35013" };
const loc = (search = "", hash = "") => ({ search, hash });
const read = (search) => state.read(loc(search), meta, counties);

test("state reads good and bad links", () => {
  assert.deepEqual(read("?county=48085&year=2324&view=households&flow=in"), {
    fips: "48085", year: "2324", view: "households", flow: "in",
  });
  assert.deepEqual(read("?county=48085&year=1819&view=income&flow=out"), {
    fips: "48085", year: "1819", view: "income", flow: "out",
  });
  assert.equal(read("?county=99999").fips, null);
  for (const bad of ["2024", "1011", "abc"]) assert.equal(read(`?year=${bad}`).year, "2324", bad);
  assert.equal(read("?view=map").view, "households");
  assert.equal(read("?flow=sideways").flow, "in");
  assert.deepEqual(read(""), { fips: null, year: "2324", view: "households", flow: "in" });
});

test("badCounty flags a county we do not have", () => {
  assert.equal(state.badCounty(loc("?county=99999"), counties), true);
  assert.equal(state.badCounty(loc("?county="), counties), false);
  assert.equal(state.badCounty(loc("?county=48085"), counties), false);
});

test("write omits defaults", () => {
  assert.equal(state.write({ fips: "48085", year: "2324", view: "households", flow: "in" }, meta), "?county=48085");
  assert.equal(state.write({ fips: "48085", year: "2324", view: "households", flow: "in" }), "?county=48085&year=2324");
  assert.equal(state.write({ fips: null, year: "2324", view: "income", flow: "out" }, meta), "?view=income");
  assert.equal(
    state.write({ fips: "48085", year: "1819", view: "income", flow: "out" }, meta),
    "?county=48085&year=1819&view=income&flow=out",
  );
});

test("canonical drops bad and default parts", () => {
  assert.equal(state.canonical(loc("?county=99999&year=2324&view=households"), meta, counties), "");
  assert.equal(state.canonical(loc("?county=48085&year=2324&flow=in"), meta, counties), "?county=48085");
});

test("urlFor keeps the path and the hash for push and replace alike", () => {
  assert.equal(
    state.urlFor({ pathname: "/migration-flow-tool/", hash: "#main" }, "?county=48085"),
    "/migration-flow-tool/?county=48085#main",
  );
  assert.equal(state.urlFor({ pathname: "/migration-flow-tool/", hash: "" }, ""), "/migration-flow-tool/");
});

test("fromHash maps old slugs and ignores the rest", () => {
  assert.equal(state.fromHash("#collin-county-tx", slugs), "48085");
  assert.equal(state.fromHash("#COLLIN-COUNTY-TX", slugs), "48085");
  assert.equal(state.fromHash("#do-a-ana-county-nm", slugs), "35013");
  assert.equal(state.fromHash("#nowhere-county-zz", slugs), null);
  assert.equal(state.fromHash("", slugs), null);
  assert.equal(state.fromHash("#toString", slugs), null);
});

test("cite line", () => {
  const out = cite.line({ fips: "48085", name: "Collin County, TX", year: "2324", view: "income", flow: "in" });
  assert.ok(out.startsWith("Migration Flow Tool: Collin County, TX, 2023-24 filings, net income per household. By "), out);
  assert.ok(out.endsWith(" https://justincgohn.github.io/migration-flow-tool/?county=48085&year=2324&view=income"), out);
});
