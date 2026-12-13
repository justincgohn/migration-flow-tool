// The source-line rule: every exhibit that shows a number has a source line
// beneath it, in the form "Source: <publisher>, <series>. Filing years
// YYYY-YY to YYYY-YY." The static pages, the two exhibit builders (detail.js
// and landing.js) and the live meta.json are checked here. The rendered check
// is done in a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as cite from "../js/cite.js";

const SITE = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, SITE), "utf8");
const meta = JSON.parse(read("data/meta.json"));

const FORM = /^Source: IRS Statistics of Income, .+\. Filing years \d{4}-\d{2} to \d{4}-\d{2}\.$/;
const EXACT =
  "Source: IRS Statistics of Income, U.S. Population Migration Data, county-to-county files. Filing years 2011-12 to 2023-24.";

// Exhibits that show no data: the citation box.
const NO_DATA = ["cite-box"];
// Exhibits filled by a script: detail.js builds #detail, landing.js builds #lists.
const SCRIPTED = { detail: "js/detail.js", lists: "js/landing.js" };

function exhibits(html) {
  const found = [];
  for (const [, attrs, body] of html.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/g)) {
    const cls = (attrs.match(/class="([^"]*)"/) || [, ""])[1].split(/\s+/);
    if (!cls.includes("exhibit") && !cls.includes("detail-exhibit")) continue;
    const id = (attrs.match(/\bid="([^"]*)"/) || [, ""])[1];
    const label = (attrs.match(/aria-labelledby="([^"]*)"/) || [, id])[1];
    const sources = [...body.matchAll(/<p class="source-line"(?: id="([^"]+)")?/g)].map((m) => m[1] || "(static)");
    found.push({ id, label, cls, body, sources });
  }
  return found;
}

test("the source line reads exactly as the brief gives it", () => {
  assert.equal(cite.sourceLine(meta, ["irs"]), EXACT);
  assert.match(cite.sourceLine(meta, ["irs"]), FORM);
});

test("index.html: every static data exhibit has one source line", () => {
  const list = exhibits(read("index.html"));
  assert.ok(list.length >= 3, `found only ${list.length} exhibits`);
  for (const ex of list) {
    if (NO_DATA.some((c) => ex.cls.includes(c)) || ex.id in SCRIPTED) continue;
    assert.equal(ex.sources.length, 1, `exhibit ${ex.label} has ${ex.sources.length} source lines`);
  }
});

test("index.html: landing.js fills every static source line", () => {
  const js = read("js/landing.js");
  const main = read("js/main.js");
  for (const ex of exhibits(read("index.html"))) {
    for (const id of ex.sources) {
      if (id === "(static)") continue;
      assert.ok(js.includes(`"#${id}"`) || main.includes(`"${id}"`) || main.includes(`"#${id}"`), `no script names #${id}`);
    }
  }
});

test("index.html: the scripted exhibits are the ones the scripts build", () => {
  const ids = exhibits(read("index.html")).map((ex) => ex.id);
  for (const id of Object.keys(SCRIPTED)) assert.ok(ids.includes(id), `no #${id} exhibit`);
});

test("index.html: the cite box holds no chart, table or figure", () => {
  for (const ex of exhibits(read("index.html"))) {
    if (!NO_DATA.some((c) => ex.cls.includes(c))) continue;
    assert.doesNotMatch(ex.body, /chart-box|<table|<dl|<svg/);
  }
});

test("detail.js: every detail exhibit is given a source line", () => {
  const js = read("js/detail.js");
  assert.match(js, /function exhibit\([\s\S]*?class: "source-line"[\s\S]*?class: "detail-exhibit"/);
  const made = [...js.matchAll(/(\w+) = exhibit\(/g)].map((m) => m[1]);
  assert.ok(made.length >= 3, `found ${made.length} detail exhibits`);
  for (const name of made) {
    assert.match(js, new RegExp(`${name}\\.source\\.textContent = cite\\.sourceLine\\(`), `${name} has no source line text`);
  }
  assert.match(js, /class: "source-line detail-figures-source", text: cite\.sourceLine\(/);
});

test("landing.js: the ranked lists and the full table carry source lines", () => {
  const js = read("js/landing.js");
  const lines = js.match(/h\("p", \{ class: "source-line", text: source \}\)/g) || [];
  assert.equal(lines.length, 2);
  assert.match(js, /const source = cite\.sourceLine\(meta, SOURCES\)/);
});

test("methodology.html: it has no exhibit blocks, and each class table sits under the source line", () => {
  const html = read("methodology.html");
  assert.equal(exhibits(html).length, 0, "methodology.html gained an exhibit: check its source line");
  const tables = [...html.matchAll(/<table class="data-table"[\s\S]*?<\/table>\s*<\/div>\s*(<p class="source-line">([^<]*)<\/p>)?/g)];
  const classTables = tables.filter((m) => /Strong loss|Under −\$1,000/.test(m[0]));
  assert.equal(classTables.length, 2, "the two class tables");
  for (const m of classTables) {
    assert.ok(m[2], "a class table has no source line under it");
    assert.equal(m[2], EXACT);
  }
});

test("every source key set in use gives a line in the house form", () => {
  assert.match(cite.sourceLine(meta, ["irs"]), FORM);
});

test("every source key named in the scripts exists in meta.json", () => {
  const code = ["js/main.js", "js/detail.js", "js/landing.js"].map(read).join("\n");
  const lists = [
    ...code.matchAll(/SOURCES? = \[([^\]]*)\]/g),
    ...code.matchAll(/(?:sourceLine|fillSourceLine)\([^)]*?\[([^\]]*)\]/g),
  ];
  const named = new Set(lists.flatMap((m) => [...m[1].matchAll(/"([a-z_]+)"/g)].map((k) => k[1])));
  assert.ok(named.has("irs"), `found ${[...named]}`);
  for (const k of named) assert.ok(meta.sources[k], `meta.sources has no ${k}`);
});
