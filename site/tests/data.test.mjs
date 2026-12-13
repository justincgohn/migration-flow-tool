import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as data from "../js/data.js";
import { derive, classOf, at } from "../js/measure.js";

const root = new URL("../", import.meta.url);

function stubFetch() {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    try {
      const body = readFileSync(new URL(url, root), "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(body) };
    } catch {
      return { ok: false, status: 404, json: async () => ({}) };
    }
  };
  return calls;
}

test("loadCore returns meta, counties and aliases, once", async () => {
  const calls = stubFetch();
  const core = await data.loadCore();
  assert.equal(core.meta.years.length, core.counties.years.length);
  assert.ok(core.counties.counties["48085"]);
  assert.ok(core.aliases && typeof core.aliases === "object");
  assert.equal(await data.loadCore(), core);
  assert.equal(calls.length, 3);
});

test("loadFlows is cached per county and a failure is not cached", async () => {
  const calls = stubFetch();
  const a = await data.loadFlows("48085");
  const b = await data.loadFlows("48085");
  assert.equal(a, b);
  assert.deepEqual(Object.keys(a).sort(), ["in", "out"]);
  assert.equal(calls.filter((c) => c.includes("flows/48085")).length, 1);
  await assert.rejects(() => data.loadFlows("00000"));
  await assert.rejects(() => data.loadFlows("00000"));
  assert.equal(calls.filter((c) => c.includes("flows/00000")).length, 2);
  await assert.rejects(() => data.loadFlows("../meta"));
});

test("loadSlugs and shapes load once", async () => {
  const calls = stubFetch();
  const slugs = await data.loadSlugs();
  assert.equal(slugs["collin-county-tx"], "48085");
  assert.equal(await data.loadSlugs(), slugs);
  const topo = await data.shapes();
  assert.equal(topo.type, "Topology");
  await data.shapes();
  assert.equal(calls.filter((c) => c.includes("slugs.json")).length, 1);
  assert.equal(calls.filter((c) => c.includes("counties.topo.json")).length, 1);
});

test("stored classes match classOf", () => {
  const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
  const meta = read("data/meta.json");
  const core = read("data/counties.json");
  let checked = 0;
  for (const [fips, c] of Object.entries(core.counties)) {
    core.years.forEach((y, i) => {
      const row = at(c, i);
      const d = derive(row.s, row.mi, row.mo, row.ai, row.ao);
      assert.equal(row.k, classOf(d.per100, meta.classes.households), `${fips} ${y} k`);
      assert.equal(row.ki, classOf(d.incomePerHh, meta.classes.income), `${fips} ${y} ki`);
      checked += 1;
    });
  }
  assert.ok(checked > 40000);
});
