// The county detail: what moved into and out of one county in the selected
// filing pair. Built in spec 6.4 order: headline, income and rank sentences,
// key figures, moves over time, income over time, where new households came
// from and where leaving households went, where it ranks, then the small
// numbers note.
//
// render(el, fips, ctx) draws it. Called again with the same county when the
// year changes, it updates the text and redraws the charts in place. It does
// not assume the map exists. Nothing here keeps the selection or writes URLs:
// county links call ctx.onSelect(fips), the back button calls ctx.onClear(),
// and a link to the nearest year with data calls ctx.onYear(pair). ctx.onFlows,
// when given, gets the in and out lists for the pair, for the map.
//
// Pure helpers (flowRows, figureItems, partnerLabel, nearestYear, rankPct,
// historyTitle, incomeTitle, summary) are tested in tests/detail.test.mjs.
// render() needs a DOM and the d3 global.

import * as format from "./format.js";
import * as rules from "./rules.js";
import * as cite from "./cite.js";
import * as data from "./data.js";
import { derive, rank, at, classOf, isSmall } from "./measure.js";
import { labelFor } from "./search.js";
import { flowList, flowTotal } from "./flows.js";
import { h } from "./landing.js";
import * as history from "./charts/history.js";
import * as strip from "./charts/rank.js";

const SOURCE = ["irs"];
const NA = "Not available";
// Rows shown in each flow table.
const FLOW_SHOW = 10;

const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const rowsOf = (core) => (core && core.counties ? core.counties : {});

// ---------- Pure helpers ----------

/**
 * The rows of one flow table. rows: [[fips, households, people, agi], ...],
 * largest first. total: the published all-places [households, people, agi].
 * At most `show` rows are kept. other is the total minus the rows shown, for
 * each of the three fields, never below zero; null without a total.
 */
export function flowRows(rows, total, show = FLOW_SHOW) {
  const kept = (Array.isArray(rows) ? rows : []).slice(0, show);
  const ok = Array.isArray(total) && total.length >= 3 && total.slice(0, 3).every(isNum);
  const other = ok ? [1, 2, 3].map((i) => Math.max(0, total[i - 1] - kept.reduce((s, r) => s + (isNum(r[i]) ? r[i] : 0), 0))) : null;
  return { rows: kept, other };
}

/**
 * The key figures, DOM-free. fig: the stored inputs for the pair (measure.at),
 * derived: measure.derive of them, label: "2023-24".
 * Returns {items: [{label, value}], abroadNote}. From abroad is an item only
 * when it is published; otherwise abroadNote says so.
 */
export function figureItems(fig, derived, label) {
  const avg = (v) => (isNum(v) ? format.dollars(v) : NA);
  const items = [
    { label: "Moved in", value: WHOLE.format(fig.mi) },
    { label: "Moved out", value: WHOLE.format(fig.mo) },
    { label: "Net", value: format.count(derived.net) },
    { label: "Net per 100 households", value: format.signedPer100(derived.per100) },
    { label: "Net income moved", value: format.signedDollars(derived.netIncome) },
    { label: "Average income of arrivals", value: avg(derived.avgIn) },
    { label: "Average income of leavers", value: avg(derived.avgOut) },
  ];
  if (isNum(fig.ab)) {
    items.push({ label: "From abroad", value: WHOLE.format(fig.ab) });
    return { items, abroadNote: null };
  }
  return { items, abroadNote: `From abroad: not published for ${label}.` };
}

/**
 * The name of a partner place. names: counties.json's `counties` (or the whole
 * document) or {fips: "Name, ST"}; legacy: meta.legacy. A former county reads
 * "Fairfield County, CT (former)". An unknown code is shown as itself.
 */
export function partnerLabel(fips, names, legacy) {
  const rows = names && names.counties ? names.counties : names || {};
  const hit = rows[fips];
  if (hit) return typeof hit === "string" ? hit : labelFor(hit);
  const old = legacy && legacy[fips];
  if (old) return `${old.name}, ${old.state} (former)`;
  return String(fips);
}

const hasData = (county, k) => {
  const f = at(county, k);
  return [f.s, f.mi, f.mo, f.ai, f.ao].every(isNum);
};

/**
 * The pair nearest to `year` that has figures for the county, an earlier pair
 * first on a tie, or null when no pair has figures.
 */
export function nearestYear(county, years, year) {
  const here = years.indexOf(year);
  let best = null;
  let bestGap = Infinity;
  years.forEach((y, k) => {
    if (k === here || !hasData(county, k)) return;
    const gap = Math.abs(k - here);
    if (gap < bestGap) {
      best = y;
      bestGap = gap;
    }
  });
  return best;
}

/**
 * The share of other counties this one is larger than, for the rank sentence.
 * rank: measure.rank's result. A gain counts the counties with a lower per
 * 100; a loss counts the ones with a higher per 100. Null when it has no
 * meaning.
 */
export function rankPct(r, cls) {
  if (!r || !isNum(r.pct) || !isNum(r.of) || r.of < 2) return null;
  return cls >= 3 ? r.pct : ((r.rank - 1) / (r.of - 1)) * 100;
}

/**
 * The title of "Where it ranks", counted from the county's own side. r is
 * measure.rank's result (rank 1 = highest net per 100 households). A gain
 * ranks from the top; a loss counts from the most negative end; class 2 is
 * near the middle.
 */
export function rankTitle(name, r, cls) {
  const of = WHOLE.format(r.of);
  const tail = "by net households per 100 households.";
  if (cls === 2) return `${name} is near the middle of ${of} counties ${tail}`;
  if (cls <= 1) return `${name} has the ${format.ordinal(r.of - r.rank + 1)} largest loss of ${of} counties, ${tail}`;
  return `${name} ranks ${format.ordinal(r.rank)} of ${of} counties ${tail}`;
}

/** The title of "Moves over time", from the rows historyRows gives. */
export function historyTitle(name, rows) {
  const shown = rows.filter((r) => isNum(r.net));
  if (!shown.length) return "";
  const up = shown.filter((r) => r.net > 0).length;
  const down = shown.filter((r) => r.net < 0).length;
  if (down === 0 && up === shown.length) return `${name} gained households in every pair with figures.`;
  if (up === 0 && down === shown.length) return `${name} lost households in every pair with figures.`;
  return `${name} gained households in ${up} of ${shown.length} pairs with figures and lost them in ${down}.`;
}

/** The title of "Income over time", from the rows incomeRows gives. */
export function incomeTitle(rows) {
  const both = rows.filter((r) => isNum(r.in) && isNum(r.out));
  if (!both.length) return "";
  const higher = both.filter((r) => r.in > r.out).length;
  if (higher === both.length) return "Arrivals reported a higher average income than leavers in every pair with figures.";
  if (higher === 0) return "Arrivals reported a lower average income than leavers in every pair with figures.";
  return `Arrivals reported a higher average income than leavers in ${higher} of ${both.length} pairs with figures.`;
}

// Net per 100 households for every county with figures in a pair, cached.
const rankCache = new WeakMap();
function rankValuesFor(core, year) {
  if (!rankCache.has(core)) rankCache.set(core, new Map());
  const byYear = rankCache.get(core);
  if (!byYear.has(year)) byYear.set(year, strip.rankValues(core, year));
  return byYear.get(year);
}

/**
 * The text of the detail for one county and pair, DOM-free.
 * Returns {available, name, label, headline, income, rank, notes, nearest,
 * never, fig, derived, netIncome, r}. When the county has no figures for the
 * pair, headline says why and nearest is the closest pair with figures (null
 * when none has); never is true when no pair has figures.
 */
export function summary({ counties, meta, fips, year }) {
  const core = counties;
  const county = rowsOf(core)[fips];
  const years = (meta && meta.years) || (core && core.years) || [];
  const name = labelFor(county);
  const label = format.pairLabel(year);
  const k = years.indexOf(year);
  const fig = at(county, k);
  const d = derive(fig.s, fig.mi, fig.mo, fig.ai, fig.ao);
  if (!county || !isNum(d.per100)) {
    const reason = (meta && meta.not_available && meta.not_available[year] && meta.not_available[year][fips]) || "unpublished";
    const nearest = county ? nearestYear(county, years, year) : null;
    const never = Boolean(county) && !years.some((_, j) => hasData(county, j));
    return {
      available: false, name, label, headline: rules.notAvailable({ reason, label }), income: "", rank: "", notes: [],
      nearest, never, fig, derived: d, netIncome: null, r: null,
    };
  }
  const cls = isNum(fig.k) ? fig.k : classOf(d.per100, meta.classes.households);
  const headline = rules.countyHeadline({ name, label, net: d.net, per100: d.per100, cls });
  const r = rank(fips, rankValuesFor(core, year));
  const notes = [];
  if (isSmall(d.base)) notes.push(rules.smallNote({ name }));
  return {
    available: true, name, label, headline, income: rules.incomeSentence({ avgIn: d.avgIn, avgOut: d.avgOut }),
    rank: rules.rankSentence({ pct: rankPct(r, cls), cls }), notes, nearest: null, never: false,
    fig, derived: d, netIncome: d.netIncome, r, cls,
  };
}

// ---------- DOM ----------

function figure(label, value) {
  return h(
    "div",
    { class: "figure" },
    h("dt", { text: label }),
    h("dd", {}, h("div", { class: "figure-value num", text: value })),
  );
}

function swatch(cls, text) {
  return h("li", {}, h("span", { class: `key-swatch ${cls}`, "aria-hidden": "true" }), text);
}

function exhibit(id, cls) {
  const title = h("h3", { class: "exhibit-title", id: `${id}-title` });
  const dek = h("p", { class: "dek" });
  const legend = h("ul", { class: "chart-key", "aria-hidden": "true" });
  const chart = h("div", { class: `chart-box ${cls}` });
  const status = h("p", { class: "state-note" });
  status.hidden = true;
  const source = h("p", { class: "source-line" });
  const section = h("section", { class: "detail-exhibit", "aria-labelledby": `${id}-title` }, title, dek, legend, chart, status, source);
  return { section, title, dek, legend, chart, status, source };
}

const DIRECTIONS = {
  in: { id: "detail-flow-in", heading: "Where new households came from", noun: "arrived" },
  out: { id: "detail-flow-out", heading: "Where leaving households went", noun: "left" },
};

function build(el, fips, ctx) {
  const { meta, counties } = ctx;
  const county = rowsOf(counties)[fips];
  const back = h("button", { type: "button", class: "button detail-back", text: "Back to the United States" });
  back.addEventListener("click", () => ctx.onClear && ctx.onClear());
  const heading = h("h2", { class: "detail-name", id: "detail-title", tabindex: "-1", text: labelFor(county) });
  const head = h("div", { class: "detail-head" }, h("div", {}, h("p", { class: "detail-kicker", text: "County" }), heading), back);

  const text = h("div", { class: "detail-text" });
  const figs = h("dl", { class: "figures detail-figures" });
  const abroad = h("p", { class: "state-note detail-abroad" });
  abroad.hidden = true;
  const figSource = h("p", { class: "source-line detail-figures-source", text: cite.sourceLine(meta, SOURCE) });

  const historyX = exhibit("detail-history", "history-box");
  historyX.legend.append(swatch("line-in", "Moved in"), swatch("line-out", "Moved out"), swatch("line-net", "Net"));
  historyX.source.textContent = cite.sourceLine(meta, SOURCE);

  const incomeX = exhibit("detail-income", "history-box");
  incomeX.legend.append(swatch("line-in", "Average income of arrivals"), swatch("line-out", "Average income of leavers"));
  incomeX.source.textContent = cite.sourceLine(meta, SOURCE);
  incomeX.status.hidden = false;
  incomeX.status.textContent = "Dollars as filed, not adjusted for inflation.";

  const flowX = {};
  for (const dir of ["in", "out"]) {
    const x = exhibit(DIRECTIONS[dir].id, "flow-box");
    x.chart.className = "table-scroll flow-host";
    x.source.textContent = cite.sourceLine(meta, SOURCE);
    x.chart.addEventListener("click", (event) => {
      const b = event.target.closest(".table-place");
      if (b && ctx.onSelect) ctx.onSelect(b.dataset.key);
    });
    flowX[dir] = x;
  }
  const flows = h("div", { class: "detail-flows" }, flowX.in.section, flowX.out.section);

  const rankX = exhibit("detail-rank", "rank-box");
  rankX.source.textContent = cite.sourceLine(meta, SOURCE);

  const notes = h("div", { class: "detail-notes" });

  el.replaceChildren(head, text, figs, abroad, figSource, historyX.section, incomeX.section, flows, rankX.section, notes);
  el.setAttribute("aria-labelledby", "detail-title");
  el.classList.add("detail");

  const state = { fips, county, heading, text, figs, abroad, figSource, historyX, incomeX, flowX, flows, rankX, notes, flowDoc: null, flowError: false };
  el.__detail = state;

  data.loadFlows(fips).then(
    (doc) => {
      if (el.__detail !== state) return;
      state.flowDoc = doc;
      drawFlows(state, state.ctx);
    },
    () => {
      if (el.__detail !== state) return;
      state.flowError = true;
      drawFlows(state, state.ctx);
    },
  );
  return state;
}

// ---------- Update for a pair ----------

function breaksFor(meta) {
  return ((meta && meta.breaks) || history.BREAKS).map((b) => ({ year: b.year, note: b.note }));
}

function drawHistory(state, ctx, s, animate) {
  const { historyX, incomeX, county } = state;
  const years = ctx.meta.years;
  const span = `${format.pairLabel(years[0])} to ${format.pairLabel(years[years.length - 1])}`;
  const breaks = breaksFor(ctx.meta);

  const rows = history.historyRows(county, years);
  const shown = rows.some((r) => isNum(r.net));
  historyX.section.hidden = !shown;
  if (shown) {
    historyX.title.textContent = historyTitle(s.name, rows);
    historyX.dek.textContent = `Households that moved in, households that moved out, and the net, for each filing pair from ${span}. The selected pair is marked. Gaps are pairs with no published total.`;
    const sel = rows.find((r) => r.year === ctx.year);
    const at = sel && isNum(sel.net)
      ? ` In ${s.label}, ${WHOLE.format(sel.in)} households moved in, ${WHOLE.format(sel.out)} moved out, and the net was ${format.count(sel.net)}.`
      : ` Figures are not available for ${s.label}.`;
    const label = `Line chart of households moved in, moved out and the net for ${s.name}, ${span}.${at}`;
    history.draw(historyX.chart, { rows, year: ctx.year, label, breaks, kind: "moves" }, { animate });
  }

  const inc = history.incomeRows(county, years);
  const incShown = inc.some((r) => isNum(r.in) || isNum(r.out));
  incomeX.section.hidden = !incShown;
  if (incShown) {
    incomeX.title.textContent = incomeTitle(inc) || `Average income of households that moved to and from ${s.name}.`;
    incomeX.dek.textContent = `Average income is adjusted gross income divided by households, for households that moved in and for those that moved out, ${span}.`;
    const sel = inc.find((r) => r.year === ctx.year);
    const at = sel && (isNum(sel.in) || isNum(sel.out))
      ? ` In ${s.label}, arrivals averaged ${isNum(sel.in) ? format.dollars(sel.in) : NA} and leavers ${isNum(sel.out) ? format.dollars(sel.out) : NA}.`
      : ` Figures are not available for ${s.label}.`;
    const label = `Line chart of the average income of arrivals and of leavers for ${s.name}, ${span}.${at}`;
    history.draw(incomeX.chart, { rows: inc, year: ctx.year, label, breaks, kind: "income" }, { animate });
  }
}

function shareText(share) {
  if (!isNum(share)) return NA;
  return share > 0 && share < 0.5 ? "Under 1%" : format.pct(share);
}

function flowTitle(dir, top, share) {
  const pct = shareText(share).replace("Under 1%", "under 1%");
  return dir === "in"
    ? `${top} sent the most new households: ${pct} of those that arrived.`
    : `${top} took the most leaving households: ${pct} of those that left.`;
}

const avgText = (agi, n1) => (isNum(agi) && isNum(n1) && n1 > 0 ? format.dollars(agi / n1) : NA);

function drawFlows(state, ctx) {
  if (!ctx) return;
  const { flowX, flowDoc, flowError } = state;
  const s = state.summary;
  const counties = rowsOf(ctx.counties);
  const legacy = (ctx.meta && ctx.meta.legacy) || {};
  const sent = {};
  for (const dir of ["in", "out"]) {
    const x = flowX[dir];
    x.section.hidden = !s.available;
    if (!s.available) continue;
    x.chart.replaceChildren();
    x.dek.textContent = "";
    x.status.hidden = true;
    x.title.textContent = DIRECTIONS[dir].heading;
    if (!flowDoc) {
      x.status.hidden = false;
      x.status.textContent = flowError ? "The flows did not load. Reload the page to try again." : "Loading the flows.";
      continue;
    }
    const list = flowList(flowDoc, dir, ctx.year);
    const total = flowTotal(flowDoc, dir, ctx.year);
    sent[dir] = list || [];
    const { rows, other } = flowRows(list, total);
    if (!rows.length) {
      x.status.hidden = false;
      x.status.textContent = list
        ? `The IRS published no flows to or from ${s.name} large enough to list for ${s.label}.`
        : `Flows for ${s.name} are not available for ${s.label}.`;
      continue;
    }
    const nameOf = (f) => partnerLabel(f, counties, legacy);
    const all = Array.isArray(total) ? total[0] : null;
    x.title.textContent = flowTitle(dir, nameOf(rows[0][0]), isNum(all) && all > 0 ? (rows[0][1] / all) * 100 : null);
    x.dek.textContent = `${DIRECTIONS[dir].heading}: the ${rows.length} places with the most households that ${DIRECTIONS[dir].noun}, ${s.label}. Former counties are named but have no page.`;
    const head = h(
      "tr",
      {},
      h("th", { scope: "col", text: "Place" }),
      h("th", { scope: "col", class: "num", text: "Households" }),
      h("th", { scope: "col", class: "num", text: "People" }),
      h("th", { scope: "col", class: "num", text: "Average income" }),
    );
    const body = rows.map(([f, n1, n2, agi]) =>
      h(
        "tr",
        {},
        h("th", { scope: "row" }, counties[f] ? h("button", { type: "button", class: "table-place", "data-key": f, text: nameOf(f) }) : nameOf(f)),
        h("td", { class: "num", text: WHOLE.format(n1) }),
        h("td", { class: "num", text: WHOLE.format(n2) }),
        h("td", { class: "num", text: avgText(agi, n1) }),
      ),
    );
    if (other) {
      body.push(
        h(
          "tr",
          { class: "flow-other" },
          h("th", { scope: "row", text: "All other places" }),
          h("td", { class: "num", text: WHOLE.format(other[0]) }),
          h("td", { class: "num", text: WHOLE.format(other[1]) }),
          h("td", { class: "num", text: avgText(other[2], other[0]) }),
        ),
      );
    }
    const table = h(
      "table",
      { class: "data-table flow-table" },
      h("caption", { class: "visually-hidden", text: `${DIRECTIONS[dir].heading}, ${s.name}, ${s.label}. Largest first, then all other places.` }),
      h("thead", {}, head),
      h("tbody", {}, ...body),
    );
    x.chart.replaceChildren(table);
  }
  state.flows.hidden = !s.available;
  if (ctx.onFlows) ctx.onFlows({ in: sent.in || [], out: sent.out || [] });
}

function drawRank(state, ctx, s, animate) {
  const { rankX, fips } = state;
  const values = rankValuesFor(ctx.counties, ctx.year);
  const r = s.available ? s.r : null;
  rankX.section.hidden = !r || r.of < 2;
  if (rankX.section.hidden) return;
  rankX.title.textContent = rankTitle(s.name, r, s.cls);
  rankX.dek.textContent = `Each dot is one of the ${WHOLE.format(r.of)} counties with figures for ${s.label}, placed by net households per 100 households. Counties that lose households are left of zero, counties that gain are right of it.`;
  const label = `Strip chart of net households per 100 households for ${WHOLE.format(r.of)} counties in ${s.label}. ${s.name} is at ${format.signedPer100(values.get(fips))}, ${s.cls <= 1 ? `${format.ordinal(r.of - r.rank + 1)} largest loss` : `${format.ordinal(r.rank)} from the top`}.`;
  strip.draw(rankX.chart, { values, key: fips, name: labelFor(state.county), label }, { animate });
}

function drawText(state, ctx, s) {
  const nodes = [h("p", { class: "detail-headline", text: s.headline })];
  if (s.income) nodes.push(h("p", { class: "detail-rank", text: s.income }));
  if (s.rank) nodes.push(h("p", { class: "detail-rank", text: s.rank }));
  if (!s.available) {
    if (s.never) {
      nodes.push(h("p", { class: "detail-rank", text: `No pair from ${format.pairLabel(ctx.meta.years[0])} to ${format.pairLabel(ctx.meta.years[ctx.meta.years.length - 1])} has a published total for this county.` }));
    } else if (s.nearest) {
      const p = h("p", { class: "detail-rank" }, "Nearest pair with figures: ");
      if (ctx.onYear) {
        const b = h("button", { type: "button", class: "table-place year-link", "aria-label": `Show ${format.pairLabel(s.nearest)}`, text: format.pairLabel(s.nearest) });
        b.addEventListener("click", () => ctx.onYear(s.nearest));
        p.append(b, ".");
      } else {
        p.append(`${format.pairLabel(s.nearest)}.`);
      }
      nodes.push(p);
    }
  }
  state.text.replaceChildren(...nodes);
}

function update(el, state, ctx, { animate = true } = {}) {
  state.ctx = ctx;
  const s = summary({ counties: ctx.counties, meta: ctx.meta, fips: state.fips, year: ctx.year });
  state.summary = s;
  drawText(state, ctx, s);

  const fig = s.available ? figureItems(s.fig, s.derived, s.label) : { items: [], abroadNote: null };
  state.figs.hidden = !fig.items.length;
  state.figSource.hidden = !fig.items.length;
  state.abroad.hidden = !fig.abroadNote;
  state.abroad.textContent = fig.abroadNote || "";
  state.figs.dataset.count = String(fig.items.length);
  state.figs.replaceChildren(...fig.items.map((i) => figure(i.label, i.value)));

  drawHistory(state, ctx, s, animate);
  drawFlows(state, ctx);
  drawRank(state, ctx, s, animate);
  state.notes.replaceChildren(...s.notes.map((n) => h("p", { class: "state-note detail-note", text: n })));
}

/**
 * render(el, fips, {meta, counties, year, onSelect, onClear, onFlows, onYear})
 * counties is counties.json ({years, counties}); year is a pair like "2324".
 * Returns true when it built a new detail (a new county), false when it
 * updated the open one.
 */
export function render(el, fips, ctx) {
  if (!rowsOf(ctx.counties)[fips]) return false;
  el.hidden = false;
  const open = el.__detail;
  if (open && open.fips === fips) {
    update(el, open, ctx, { animate: true });
    return false;
  }
  const state = build(el, fips, ctx);
  update(el, state, ctx, { animate: false });
  return true;
}

// Close the detail.
export function clear(el) {
  el.__detail = null;
  el.hidden = true;
  el.replaceChildren();
}

// The heading, for moving focus after a new county opens.
export function heading(el) {
  return el.__detail ? el.__detail.heading : null;
}
