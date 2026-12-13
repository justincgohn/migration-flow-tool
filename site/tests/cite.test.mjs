import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as cite from "../js/cite.js";

const META = JSON.parse(readFileSync(new URL("../data/meta.json", import.meta.url), "utf8"));

const IRS = "IRS Statistics of Income, U.S. Population Migration Data, county-to-county files";

test("sourceLine names the IRS series and the filing years", () => {
  assert.equal(cite.sourceLine(META, ["irs"]), `Source: ${IRS}. Filing years 2011-12 to 2023-24.`);
});

test("sourceLine adds the Census series after a semicolon", () => {
  assert.equal(
    cite.sourceLine(META, ["irs", "shapes"]),
    `Source: ${IRS}; U.S. Census Bureau, Cartographic boundary file, counties, 2023, 1:20,000,000. Filing years 2011-12 to 2023-24.`,
  );
});

test("sourceLine ignores unknown keys and says nothing when none match", () => {
  assert.equal(cite.sourceLine(META, ["irs", "nope"]), `Source: ${IRS}. Filing years 2011-12 to 2023-24.`);
  assert.equal(cite.sourceLine(META, ["nope"]), "");
  assert.equal(cite.sourceLine({}, ["irs"]), "");
});

test("line cites a county and the nation, and always names the year", () => {
  const by = "By Justin C Gohn CRE MAI.";
  const url = "https://justincgohn.github.io/migration-flow-tool/";
  assert.equal(
    cite.line({ fips: "48085", name: "Collin County, TX", year: "2324", view: "households", flow: "in" }),
    `Migration Flow Tool: Collin County, TX, moves reported in 2023-24 filings. ${by} ${url}?county=48085&year=2324`,
  );
  assert.equal(
    cite.line({ fips: "48085", name: "Collin County, TX", year: "1920", view: "income", flow: "out" }),
    `Migration Flow Tool: Collin County, TX, moves reported in 2019-20 filings, net income per household. ${by} ${url}?county=48085&year=1920&view=income&flow=out`,
  );
  assert.equal(
    cite.line({ name: "United States", year: "2324" }),
    `Migration Flow Tool: United States, moves reported in 2023-24 filings. ${by} ${url}?year=2324`,
  );
});

test("the byline never names the firm", () => {
  assert.equal(cite.SITE_TITLE, "Migration Flow Tool");
  assert.equal(cite.SITE_URL, "https://justincgohn.github.io/migration-flow-tool/");
  assert.equal(cite.BYLINE, "Justin C Gohn CRE MAI");
  assert.equal(cite.BYLINE_URL, "https://justingohn.com");
});
