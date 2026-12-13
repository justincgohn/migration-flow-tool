// How main.js, map.js and detail.js talk to each other. These parts need a
// DOM, so the checks read the source. The live behavior is checked in a
// browser (Task 10 report).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../js/${p}`, import.meta.url), "utf8");
const main = read("main.js");
const detail = read("detail.js");

test("main loads slugs only for a hash with no county, and rewrites without the hash", () => {
  assert.equal([...main.matchAll(/loadSlugs\(/g)].length, 1);
  assert.match(main, /location\.hash/);
  assert.match(main, /fromHash\(/);
  assert.match(main, /history\.replaceState\(null, "", `\$\{location\.pathname\}\$\{[^}]*\}`\)/);
});

test("Play tells the page through onPlay, not through the button's label", () => {
  assert.match(main, /onPlay\s*[:(]/);
  assert.doesNotMatch(main, /MutationObserver/);
});

test("the detail renders its own year button", () => {
  assert.match(detail, /ctx\.onYear/);
  assert.match(main, /onYear:\s*goToYear/);
});

test("push and replace build the address the same way", () => {
  const calls = [...main.matchAll(/history\.(pushState|replaceState)\(null, "", ([^)]*\)?)\)/g)].filter(
    ([, , arg]) => !arg.startsWith("`"),
  );
  assert.ok(calls.length >= 3, `found ${calls.length} history calls`);
  for (const [, , arg] of calls) assert.match(arg, /^state\.urlFor\(location, /, arg);
});

test("every select is followed by a flow redraw, including clear", () => {
  assert.match(main, /map\.select\(key\);\s*map\.showFlows\(\[\], flow\)/);
  assert.match(main, /map\.select\(null\);\s*map\.showFlows\(\[\], flow\)/);
});

test("a search pick moves focus to the detail heading", () => {
  assert.match(main, /detail\.heading\(detailEl\)/);
  assert.match(main, /\.focus\(/);
});
