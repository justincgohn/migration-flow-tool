// Moves over time: households moved in and moved out as two lines and the
// net as a third in the house accent, 2011-12 to the latest pair. The same
// drawing shows the average income of arrivals and of leavers as two lines.
// The selected pair is marked. 2018-19 and 2022-23 each carry a one-line note
// about the change in the IRS files. Pairs with no figures leave a gap.
// D3 is a global from vendor/. Pure helpers are tested in tests/charts.test.mjs.

import { derive } from "../measure.js";
import { pairLabel } from "../format.js";
import { motionMs, observeResize, countTick, textWidth, chartSvg } from "./common.js";

// The two series breaks, with the notes meta.json carries (the page passes
// meta.breaks, which says the same).
export const BREAKS = [
  { year: "1819", note: "From 2018-19 the IRS leaves small flows out instead of grouping them." },
  { year: "2223", note: "From 2022-23 the IRS matched about 5% more returns across years." },
];

export const MOVE_SERIES = [
  { key: "in", label: "Moved in" },
  { key: "out", label: "Moved out" },
  { key: "net", label: "Net" },
];

export const INCOME_SERIES = [
  { key: "in", label: "Arrivals" },
  { key: "out", label: "Leavers" },
];

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

function inputs(county, k) {
  const at = (key) => (county && Array.isArray(county[key]) ? county[key][k] ?? null : null);
  return derive(at("s"), at("mi"), at("mo"), at("ai"), at("ao"));
}

// [{year, in, out, net}] for every pair, null where not available.
// county: one counties.json row.
export function historyRows(county, years) {
  return years.map((year, k) => {
    const d = inputs(county, k);
    const moved = d.net === null ? null : { in: county.mi[k], out: county.mo[k] };
    return { year, in: moved && moved.in, out: moved && moved.out, net: d.net };
  });
}

// [{year, in, out}]: average income of arrivals and of leavers in dollars,
// null where not available or where that side has no households.
export function incomeRows(county, years) {
  return years.map((year, k) => {
    const d = inputs(county, k);
    return { year, in: d.avgIn, out: d.avgOut };
  });
}

// [lo, hi] over every value shown in the given series. With `zero` (the
// default) the range always takes in zero. [0, 1] when there is no value.
export function extentOf(rows, keys, zero = true) {
  let lo = zero ? 0 : Infinity;
  let hi = zero ? 0 : -Infinity;
  let any = false;
  for (const r of rows) {
    for (const key of keys) {
      const v = r[key];
      if (!isNum(v)) continue;
      any = true;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  return any ? [lo, hi] : [0, 1];
}

// Split a note into lines no wider than maxPx (11.5 px labels). A word wider
// than the room stays on a line of its own.
export function wrapNote(text, maxPx, px = 11.5) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, px) > maxPx) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const trim = (x) => String(Number(x.toFixed(1)));

// Dollars for an axis: "$0", "$80k", "$1.3M".
export function dollarTick(v) {
  const size = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (size >= 1_000_000) return `${sign}$${trim(size / 1_000_000)}M`;
  if (size >= 1000) return `${sign}$${trim(size / 1000)}k`;
  return `${sign}$${Math.round(size)}`;
}

/**
 * draw(el, {rows, year, label, breaks, kind}, {animate})
 * rows: historyRows or incomeRows output. year: the selected pair.
 * kind: "moves" (default, counts, zero in range) or "income" (dollars).
 * label: one sentence for screen readers.
 * breaks: [{year, note}], each drawn as a dashed rule with its note.
 */
export function draw(el, opts, { animate = true } = {}) {
  if (!opts) return;
  const d3 = globalThis.d3;
  el.__chartOpts = opts;
  observeResize(el, () => {
    if (el.__chartOpts) draw(el, el.__chartOpts, { animate: false });
  });

  const income = opts.kind === "income";
  const series = income ? INCOME_SERIES : MOVE_SERIES;
  const keys = series.map((s) => s.key);
  const { rows, year } = opts;
  const width = Math.max(280, Math.floor(el.clientWidth || 640));
  const narrow = width < 520;
  const height = Math.round(Math.max(240, Math.min(340, width * 0.45)));
  const years = rows.map((r) => r.year);
  const last = Math.max(1, years.length - 1);

  const ROW = 14;
  const left = income ? 52 : 44;
  const right = 14;
  const plotW = width - left - right;
  const x = d3.scaleLinear().domain([0, last]).range([0, plotW]);
  const xOf = (pair) => x(years.indexOf(pair));

  // Each note sits on the side of its rule with more room, wrapped to fit.
  const notes = [];
  for (const b of opts.breaks || []) {
    if (!years.includes(b.year)) continue;
    const nx = xOf(b.year);
    const roomLeft = nx - 4 + left;
    const roomRight = plotW - nx - 4 + right;
    const onLeft = roomLeft >= roomRight;
    const lines = wrapNote(b.note, Math.max(90, (onLeft ? roomLeft : roomRight) - 2));
    notes.push({ year: b.year, nx, onLeft, lines });
  }
  const noteLines = notes.reduce((n, d) => n + d.lines.length, 0);
  const margin = { top: 34 + noteLines * ROW, right, bottom: 26, left };
  const plotH = Math.max(120, height - margin.top - margin.bottom);
  const svgH = plotH + margin.top + margin.bottom;

  const [lo, hi] = extentOf(rows, keys, !income);
  const pad = (hi - lo || 1) * 0.06;
  const y = d3.scaleLinear()
    .domain(income ? [Math.max(0, lo - pad), hi + pad] : [lo < 0 ? lo - pad : 0, hi + pad])
    .nice(5)
    .range([plotH, 0]);

  el.setAttribute("role", "img");
  if (opts.label) el.setAttribute("aria-label", opts.label);

  const { svg, first } = chartSvg(el, "history", ["grid", "remote", "zero", "lines", "x axis", "marker"]);
  svg.attr("width", width).attr("height", svgH).attr("viewBox", `0 0 ${width} ${svgH}`);
  const g = svg.select("g.plot").attr("transform", `translate(${margin.left},${margin.top})`);
  const ms = animate && !first ? motionMs() : 0;
  const t = svg.transition().duration(ms).ease(d3.easeCubicOut);

  const yAxis = d3.axisLeft(y).ticks(Math.max(3, Math.round(plotH / 55))).tickSize(-plotW).tickPadding(6)
    .tickFormat(income ? dollarTick : countTick);
  g.select("g.grid").call(yAxis).call((sel) => sel.select(".domain").remove());

  const [y0, y1] = y.domain();
  g.select("g.zero").selectAll("line").data(!income && y0 < 0 && y1 > 0 ? [0] : []).join("line")
    .attr("class", "history-zero").attr("x1", 0).attr("x2", plotW).attr("y1", y(0)).attr("y2", y(0));

  const every = narrow ? 4 : 2;
  const ticks = years.map((_, i) => i).filter((i) => i % every === 0);
  g.select("g.x").attr("transform", `translate(0,${plotH})`)
    .call(d3.axisBottom(x).tickValues(ticks).tickFormat((i) => pairLabel(years[i])).tickSizeOuter(0).tickPadding(6));
  // Keep the end labels inside the chart: the first starts at the axis, the last ends at the plot edge.
  const xt = g.select("g.x").selectAll("text");
  xt.attr("text-anchor", (d) => (d === ticks[ticks.length - 1] ? "end" : d === ticks[0] ? "start" : "middle"));

  let row = -(margin.top - 12);
  const placed = notes.map((d) => {
    const out = { ...d, y: row };
    row += d.lines.length * ROW;
    return out;
  });
  const remote = g.select("g.remote");
  remote.selectAll("line").data(placed, (d) => d.year).join("line")
    .attr("class", "history-remote").attr("x1", (d) => d.nx).attr("x2", (d) => d.nx).attr("y1", 0).attr("y2", plotH);
  const note = remote.selectAll("text").data(placed, (d) => d.year).join("text")
    .attr("class", "note")
    .attr("text-anchor", (d) => (d.onLeft ? "end" : "start"))
    .attr("y", (d) => d.y);
  note.selectAll("tspan").data((d) => d.lines.map((s) => ({ s, d }))).join("tspan")
    .attr("x", ({ d }) => (d.onLeft ? d.nx - 4 : d.nx + 4))
    .attr("dy", (_, k) => (k === 0 ? 0 : "1.15em"))
    .text(({ s }) => s);

  const line = (k) => d3.line().defined((r) => isNum(r[k])).x((r) => xOf(r.year)).y((r) => y(r[k]));
  g.select("g.lines").selectAll("path").data(keys).join("path")
    .attr("class", (k) => `history-line ${k}`)
    .transition(t)
    .attr("d", (k) => line(k)(rows));

  // A pair with figures on only one side of a gap shows as a dot.
  const lone = [];
  rows.forEach((r, k) => {
    const prev = rows[k - 1];
    const next = rows[k + 1];
    for (const key of keys) {
      if (isNum(r[key]) && !(prev && isNum(prev[key])) && !(next && isNum(next[key]))) lone.push({ id: `${key}${r.year}`, key, year: r.year, v: r[key] });
    }
  });
  g.select("g.lines").selectAll("circle").data(lone, (d) => d.id).join("circle")
    .attr("class", (d) => `history-lone ${d.key}`).attr("r", 2.5)
    .attr("cx", (d) => xOf(d.year)).attr("cy", (d) => y(d.v));

  // The selected pair: a rule, a dot on each line with a value, the label above.
  const sel = rows.find((r) => r.year === year);
  const has = Boolean(sel) && keys.some((k) => isNum(sel[k]));
  const mk = g.select("g.marker");
  const mx = has ? xOf(sel.year) : 0;
  mk.selectAll("line").data(has ? [0] : []).join("line")
    .attr("class", "history-marker").attr("y1", -4).attr("y2", plotH)
    .transition(t).attr("x1", mx).attr("x2", mx);
  const dots = has ? keys.filter((k) => isNum(sel[k])).map((k) => ({ k, v: sel[k] })) : [];
  mk.selectAll("circle").data(dots, (d) => d.k).join("circle")
    .attr("class", (d) => `history-dot ${d.k}`).attr("r", 3.5)
    .transition(t).attr("cx", mx).attr("cy", (d) => y(d.v));
  const markText = has ? pairLabel(sel.year) : "";
  const half = textWidth(markText) / 2;
  mk.selectAll("text").data(has ? [markText] : []).join("text")
    .attr("class", "label-strong").attr("text-anchor", "middle").attr("y", -8).text((d) => d)
    .transition(t).attr("x", Math.min(plotW + margin.right - half, Math.max(half - margin.left, mx)));
  if (ms === 0) d3.timerFlush();
}
