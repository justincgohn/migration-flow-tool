import { test } from "node:test";
import assert from "node:assert/strict";
import { arcPath, widthScale, flowList, flowTotal, flowSegments } from "../js/flows.js";

// "M x1,y1 Q cx,cy x2,y2" into numbers.
function parse(d) {
  const m = /^M(-?[\d.]+),(-?[\d.]+)Q(-?[\d.]+),(-?[\d.]+) (-?[\d.]+),(-?[\d.]+)$/.exec(d);
  assert.ok(m, `unexpected path ${d}`);
  const n = m.slice(1).map(Number);
  return { start: [n[0], n[1]], ctrl: [n[2], n[3]], end: [n[4], n[5]] };
}

test("arcPath starts and ends at the given points", () => {
  const p = parse(arcPath([10, 20], [110, 20]));
  assert.deepEqual(p.start, [10, 20]);
  assert.deepEqual(p.end, [110, 20]);
  const q = parse(arcPath([300.5, 40.25], [12, 400]));
  assert.deepEqual(q.start, [300.5, 40.25]);
  assert.deepEqual(q.end, [12, 400]);
});

test("arcPath bows to one side by 20% of the length", () => {
  const p = parse(arcPath([0, 0], [100, 0]));
  assert.equal(p.ctrl[0], 50);
  assert.equal(Math.abs(p.ctrl[1]), 20);
  const r = parse(arcPath([100, 0], [0, 0]));
  assert.equal(r.ctrl[1], -p.ctrl[1]);
  const s = parse(arcPath([0, 0], [30, 40]));
  const dist = Math.hypot(s.ctrl[0] - 15, s.ctrl[1] - 20);
  assert.ok(Math.abs(dist - 10) < 0.01, `bow ${dist}`);
});

test("arcPath of a zero-length line is a point, not NaN", () => {
  const d = arcPath([5, 5], [5, 5]);
  assert.doesNotMatch(d, /NaN/);
  assert.deepEqual(parse(d).end, [5, 5]);
});

test("widthScale runs 1 to 6 px on a square root", () => {
  const w = widthScale(10000);
  assert.equal(w(10000), 6);
  assert.equal(w(0), 1);
  assert.equal(w(2500), 3.5);
  assert.ok(w(100) < w(1000));
  assert.equal(w(20000), 6);
  assert.equal(w(-5), 1);
});

test("widthScale with no households gives 1 px, never NaN", () => {
  for (const max of [0, null, undefined, NaN]) {
    const w = widthScale(max);
    assert.equal(w(0), 1);
    assert.equal(w(50), 1);
  }
});

const DOC = {
  in: { 2324: { total: [50249, 93308, 4962979000], rows: [["48113", 13954, 25344, 1281212000], ["48121", 7959, 14663, 816003000]] } },
  out: { 2324: { total: [42402, 74451, 4219598000], rows: [["48113", 9725, 15595, 876505000]] } },
};

test("flowList reads one direction and year of the flows contract, or null", () => {
  assert.deepEqual(flowList(DOC, "in", "2324"), DOC.in[2324].rows);
  assert.deepEqual(flowList(DOC, "out", "2324"), DOC.out[2324].rows);
  assert.equal(flowList(DOC, "in", "2223"), null);
  assert.equal(flowList(null, "in", "2324"), null);
  assert.equal(flowList(DOC, "sideways", "2324"), null);
  assert.equal(flowList({ in: { 2324: { total: [1, 2, 3] } } }, "in", "2324"), null);
});

test("flowTotal reads the published total, or null", () => {
  assert.deepEqual(flowTotal(DOC, "in", "2324"), [50249, 93308, 4962979000]);
  assert.deepEqual(flowTotal(DOC, "out", "2324"), [42402, 74451, 4219598000]);
  assert.equal(flowTotal(DOC, "in", "2223"), null);
  assert.equal(flowTotal(null, "out", "2324"), null);
  assert.equal(flowTotal(DOC, "up", "2324"), null);
});

test("flow lines skip partners without a shape", () => {
  const centers = { "48113": [10, 20], "48121": [30, 40] };
  const centroidOf = (f) => centers[f] || null;
  const rows = [["48113", 100, 200, 5], ["09001", 90, 180, 5], ["48121", 50, 90, 5]];
  const segs = flowSegments(rows, centroidOf, [0, 0]);
  assert.deepEqual(segs.map((s) => s.fips), ["48113", "48121"]);
  assert.deepEqual(segs[0], { fips: "48113", n1: 100, from: [10, 20], to: [0, 0] });
  assert.deepEqual(flowSegments(null, centroidOf), []);
  assert.deepEqual(flowSegments([["09001", 5, 9, 1]], centroidOf), []);
});
