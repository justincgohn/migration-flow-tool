// Flow lines: the curve and width for the lines that join a selected county
// to its top partner counties. Pure helpers, tested in tests/flows.test.mjs.
// map.js draws them.

const BOW = 0.2;
const MIN_PX = 1;
const MAX_PX = 6;

function round2(x) {
  const r = Math.round(x * 100) / 100;
  return r === 0 ? 0 : r;
}

// A quadratic curve from a to b, bowed to the left of the direction of travel
// by 20% of the straight length. A line from b to a bows to the other side,
// so an in-flow and an out-flow between the same two counties never overlap.
export function arcPath([x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = (x1 + x2) / 2 + BOW * dy;
  const cy = (y1 + y2) / 2 - BOW * dx;
  return `M${round2(x1)},${round2(y1)}Q${round2(cx)},${round2(cy)} ${round2(x2)},${round2(y2)}`;
}

// Line width in screen pixels for a number of households: 1 px at 0, 6 px at
// maxHouseholds, on a square root so area grows with households. Values
// outside 0 to maxHouseholds are held to 1 and 6. With nothing to scale by,
// every line is 1 px.
export function widthScale(maxHouseholds) {
  const max = Number.isFinite(maxHouseholds) && maxHouseholds > 0 ? maxHouseholds : 0;
  return (n) => {
    if (!max || !Number.isFinite(n) || n <= 0) return MIN_PX;
    const t = Math.sqrt(Math.min(n, max) / max);
    return MIN_PX + (MAX_PX - MIN_PX) * t;
  };
}

function part(doc, direction, pair) {
  if (!doc || (direction !== "in" && direction !== "out")) return null;
  const byYear = doc[direction];
  const one = byYear ? byYear[String(pair)] : null;
  return one && typeof one === "object" ? one : null;
}

// The partner rows ([fips, households, people, agi] each) for one direction
// and pair of a flows file, or null when that pair or direction is absent.
export function flowList(doc, direction, pair) {
  const one = part(doc, direction, pair);
  return one && Array.isArray(one.rows) ? one.rows : null;
}

// The published all-places total [households, people, agi] for the same
// direction and pair, or null.
export function flowTotal(doc, direction, pair) {
  const one = part(doc, direction, pair);
  return one && Array.isArray(one.total) ? one.total : null;
}

// One segment per partner row that has a shape: {fips, n1, from, to}. `from`
// is the partner's centroid and `to` is `home` (null when not given). A row
// whose centroid is null, such as a former county with no shape, is dropped.
export function flowSegments(rows, centroidOf, home = null) {
  if (!Array.isArray(rows)) return [];
  const out = [];
  for (const row of rows) {
    const fips = String(row[0]);
    const n1 = row[1];
    const c = centroidOf(fips);
    if (!c || typeof n1 !== "number" || !Number.isFinite(n1)) continue;
    out.push({ fips, n1, from: c, to: home });
  }
  return out;
}
