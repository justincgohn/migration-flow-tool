import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nationalLede } from "../js/rules.js";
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
