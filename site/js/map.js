// The county map: two views (households, income), a year slider with play, a
// class scale, hover labels, click to select, zoom by buttons or pinch, and
// flow lines from a selected county to its top partner counties.
//
// Pure helpers (fillFor, householdLabels, incomeLabels, valueFor, hoverText,
// sliderRange) are tested in tests/map.test.mjs. createMap needs the d3 and
// topojson globals from vendor/.
//
// Selection, flow data and URLs are not kept here. select() and showFlows()
// only draw; the page decides what is selected and loads its flows.

import { CLASS_LABELS, derive, at } from "./measure.js";
import { signedPer100, signedDollars } from "./format.js";
import { arcPath, widthScale, flowSegments } from "./flows.js";

const W = 975;
const H = 610;
const PLAY_MS = 900;
const MAX_ZOOM = 8;
const MINUS = "−";
const HATCH_ID = "na-hatch";
const CLASS_TOKENS = ["--loss-2", "--loss-1", "--even", "--gain-1", "--gain-2"];

function missing(x) {
  return x === null || x === undefined || Number.isNaN(x);
}

const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const CUT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

// The fill for a class 0 to 4: a color token from base.css, or the hatch
// pattern for null.
export function fillFor(cls) {
  if (missing(cls) || !CLASS_TOKENS[cls]) return `url(#${HATCH_ID})`;
  return `var(${CLASS_TOKENS[cls]})`;
}

// A cut written for a label: a true minus sign, no plus sign.
function cutText(x) {
  return x < 0 ? `${MINUS}${CUT.format(-x)}` : CUT.format(x);
}

function dollarCut(x) {
  return x < 0 ? `${MINUS}$${WHOLE.format(-x)}` : `$${WHOLE.format(x)}`;
}

// The range of each households class. A value on a cut goes to the class
// nearer zero. cuts are meta.classes.households.
export function householdLabels(cuts) {
  const [c1, c2, c3, c4] = cuts.map(cutText);
  return [
    `Strong loss, under ${c1}`,
    `Loss, ${c1} to ${c2}`,
    `About even, ${c2} to ${c3}`,
    `Gain, ${c3} to ${c4}`,
    `Strong gain, over ${c4}`,
  ];
}

// The range of each income class, in dollars per base household. cuts are
// meta.classes.income.
export function incomeLabels(cuts) {
  const [c1, c2, c3, c4] = cuts.map(dollarCut);
  return [`Under ${c1}`, `${c1} to ${c2}`, `${c2} to ${c3}`, `${c3} to ${c4}`, `Over ${c4}`];
}

// Net households per 100 base households (households view) or net income per
// base household (income view) for one county and pair, or null. `core` is
// counties.json.
export function valueFor(core, fips, pair, view) {
  const c = core && core.counties ? core.counties[fips] : null;
  const k = core && core.years ? core.years.indexOf(pair) : -1;
  if (!c || k < 0) return null;
  const { s, mi, mo, ai, ao } = at(c, k);
  const d = derive(s, mi, mo, ai, ao);
  return view === "income" ? d.incomePerHh : d.per100;
}

// One line for the hover label. The sign always follows the value, so a county
// that lost households and gained income reads "+$..." in the income view.
export function hoverText({ name, value, cls, view }) {
  if (missing(value)) return `${name}: Not available`;
  if (view === "income") return `${name}: ${signedDollars(value)} net income per household`;
  const label = missing(cls) ? "" : `, ${CLASS_LABELS[cls]}`;
  return `${name}: ${signedPer100(value)} per 100 households${label}`;
}

// Slider limits: an index over the pairs in meta, with their labels.
export function sliderRange(meta) {
  return { min: 0, max: meta.years.length - 1, labels: meta.years.map((y) => meta.labels[y]) };
}

// ---------- DOM ----------

const reduceMotion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
function motionMs() {
  return reduceMotion && reduceMotion.matches ? 0 : 250;
}

function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
}

const TITLES = {
  households: "Net households moved in per 100 households, by county",
  income: "Net income moved in per household, by county",
};

const SCALE_TITLES = {
  households: "Net households moved in per 100 households",
  income: "Net income moved in per household (dollars as filed)",
};

const DIRECTIONS = {
  in: "Where its new households came from",
  out: "Where its leaving households went",
};

const FLOW_LIMIT = 15;
let instance = 0;

// Draw the map in `el`. Options:
//   topo, counties, meta           the data files (counties is counties.json)
//   viewButtons {households, income}  an existing two-button control
//                                  (optional; the map makes one if left out)
//   titleEl                        exhibit title to keep in step with the view
//   year, view                     drawn first (latest pair and households)
//   onSelect(fips)                 a county was clicked or tapped
//   onHover(fips|null)             the pointer entered or left a county
//   onYear(pair), onView(v)        the reader moved the slider or switched view
//   onPlay(playing)                Play started (true) or stopped (false)
//   onDirection(d)                 the reader switched flow direction, "in" or
//                                  "out"; the page answers with showFlows()
// Returns {setYear, setView, select, showFlows, destroy}.
export function createMap(el, opts) {
  const { d3, topojson } = globalThis;
  const { topo, counties: core, meta } = opts;
  const range = sliderRange(meta);
  const years = meta.years;
  const id = `mf-map-${++instance}`;
  let idx = years.includes(opts.year) ? years.indexOf(opts.year) : range.max;
  let view = opts.view === "income" ? "income" : "households";
  let direction = "in";
  let selected = null;
  let timer = null;
  const pair = () => years[idx];

  const rows = core.counties;
  const storedClass = (fips) => {
    const c = rows[fips];
    if (!c) return null;
    const v = at(c, idx);
    const k = view === "income" ? v.ki : v.k;
    return missing(k) ? null : k;
  };
  const displayName = (fips) => {
    const c = rows[fips];
    if (!c) return "Unknown county";
    return c.state ? `${c.name}, ${c.state}` : c.name;
  };

  // Shapes, projected once into a fixed 975 by 610 frame.
  const features = topojson.feature(topo, topo.objects.counties).features;
  const byId = new Map(features.map((f) => [String(f.id), f]));
  const projection = d3.geoAlbersUsa().fitSize([W, H], { type: "FeatureCollection", features });
  const path = d3.geoPath(projection);

  // Centroid on the projection, or null for a county with no shape.
  const centroids = new Map();
  function centroidOf(fips) {
    if (!centroids.has(fips)) {
      const f = byId.get(fips);
      const c = f ? path.centroid(f) : null;
      centroids.set(fips, c && Number.isFinite(c[0]) && Number.isFinite(c[1]) ? c : null);
    }
    return centroids.get(fips);
  }

  // ---------- Layout ----------
  const box = h("div", { class: "map-box" });
  const label = h("div", { class: "map-label", "aria-hidden": "true" });
  label.hidden = true;

  const zoomIn = h("button", { type: "button", class: "map-zoom-button", "aria-label": "Zoom in", text: "+" });
  const zoomOut = h("button", { type: "button", class: "map-zoom-button", "aria-label": "Zoom out", text: MINUS });
  const zoomReset = h("button", { type: "button", class: "map-zoom-button map-zoom-reset", text: "Reset" });
  zoomReset.setAttribute("aria-label", "Reset zoom");
  const zoomBar = h("div", { class: "map-zoom no-print", role: "group", "aria-label": "Map zoom" }, zoomIn, zoomOut, zoomReset);

  // Flow direction, shown only while a county is selected. It sits below the
  // map, so showing it never moves the county under the pointer.
  const dirButtons = {};
  for (const d of ["in", "out"]) {
    dirButtons[d] = h("button", { type: "button", class: "toggle-button", text: DIRECTIONS[d] });
    dirButtons[d].setAttribute("aria-pressed", String(d === direction));
  }
  const flowBar = h(
    "div",
    { class: "map-flow-bar" },
    h("div", { class: "toggle", role: "group", "aria-label": "Flow lines" }, dirButtons.in, dirButtons.out),
  );
  flowBar.hidden = true;
  for (const d of ["in", "out"]) {
    dirButtons[d].addEventListener("click", () => {
      if (direction === d) return;
      setDirection(d);
      if (opts.onDirection) opts.onDirection(d);
    });
  }

  const play = h("button", { type: "button", class: "button map-play no-print", text: "Play" });
  play.setAttribute("aria-label", "Play the years");
  const sliderId = `${id}-year`;
  const slider = h("input", {
    type: "range",
    id: sliderId,
    class: "map-slider",
    min: String(range.min),
    max: String(range.max),
    step: "1",
  });
  slider.value = String(idx);
  const yearOut = h("output", { class: "map-year", for: sliderId });
  const time = h(
    "div",
    { class: "map-time" },
    play,
    h("label", { class: "field-label map-slider-label", for: sliderId, text: "Filing years" }),
    h("span", { class: "map-range-end", "aria-hidden": "true", text: range.labels[0] }),
    slider,
    h("span", { class: "map-range-end", "aria-hidden": "true", text: range.labels[range.max] }),
    h("span", { class: "map-readout" }, yearOut),
  );

  const scaleTitle = h("p", { class: "map-scale-title" });
  const classList = h("ol", { class: "map-classes" });
  const classWrap = h("div", { class: "map-classes-wrap" }, classList);
  const naKey = h(
    "div",
    { class: "map-na-key" },
    h("span", { class: "swatch na", "aria-hidden": "true" }),
    "Not available",
  );
  const scale = h("div", { class: "map-scale" }, scaleTitle, h("div", { class: "map-scale-row" }, classWrap, naKey));

  const stage = h("div", { class: "map-stage" }, box);
  el.replaceChildren(stage, flowBar, time, scale);

  // ---------- View control ----------
  let buttons = opts.viewButtons;
  if (!buttons) {
    const hB = h("button", { type: "button", class: "toggle-button", text: "Households" });
    const iB = h("button", { type: "button", class: "toggle-button", text: "Income" });
    el.prepend(h("div", { class: "toggle", role: "group", "aria-label": "Map view" }, hB, iB));
    buttons = { households: hB, income: iB };
  }
  for (const v of ["households", "income"]) {
    buttons[v].addEventListener("click", () => {
      if (view === v) return;
      setView(v);
      if (opts.onView) opts.onView(v);
    });
  }

  // ---------- SVG ----------
  const svg = d3
    .select(box)
    .append("svg")
    .attr("viewBox", `0 0 ${W} ${H}`)
    .attr("preserveAspectRatio", "xMidYMid meet")
    .attr("role", "img");

  const pattern = svg
    .append("defs")
    .append("pattern")
    .attr("id", HATCH_ID)
    .attr("patternUnits", "userSpaceOnUse")
    .attr("patternTransform", "rotate(45)");
  const hatchBg = pattern.append("rect").attr("class", "map-hatch-bg");
  const hatchLine = pattern.append("line").attr("class", "map-hatch-line");

  // Drawing order: fills, borders, partner outlines, flow lines, the
  // selected outline, the hover outline. The hover label is HTML above all.
  const g = svg.append("g");
  const countyPaths = g
    .append("g")
    .attr("class", "map-counties")
    .selectAll("path")
    .data(features)
    .join("path")
    .attr("class", "map-county")
    .attr("d", path);

  g.append("path")
    .attr("class", "map-states")
    .attr("d", path(topojson.mesh(topo, topo.objects.states, (a, b) => a !== b)));
  g.append("path")
    .attr("class", "map-nation")
    .attr("d", path(topojson.mesh(topo, topo.objects.states, (a, b) => a === b)));

  const partnerPath = g.append("path").attr("class", "map-partners");
  const flowGroup = g.append("g").attr("class", "map-flows");
  const selectPath = g.append("path").attr("class", "map-selected");
  const hoverPath = g.append("path").attr("class", "map-hover");

  // ---------- Hatch at screen scale ----------
  // The pattern lives in map units, so it is resized to keep about 5 screen
  // pixels between lines at any width and zoom.
  let zoomK = 1;
  function updateHatch() {
    const px = box.clientWidth / W || 1;
    const u = 1 / (px * zoomK);
    const size = 5 * u;
    pattern.attr("width", size).attr("height", size);
    hatchBg.attr("width", size).attr("height", size);
    hatchLine
      .attr("x1", size / 2)
      .attr("x2", size / 2)
      .attr("y1", 0)
      .attr("y2", size)
      .attr("stroke-width", 1.1 * u);
  }
  const resizer = typeof ResizeObserver === "function" ? new ResizeObserver(updateHatch) : null;
  if (resizer) resizer.observe(box);

  // ---------- Fill ----------
  function render() {
    const counts = [0, 0, 0, 0, 0];
    let na = 0;
    countyPaths.each(function (f) {
      const k = storedClass(String(f.id));
      if (k === null) {
        na += 1;
        this.setAttribute("class", "map-county na");
      } else {
        counts[k] += 1;
        this.setAttribute("class", `map-county cls-${k}`);
      }
      this.style.fill = fillFor(k);
    });

    const names = CLASS_LABELS.map((n, i) => `${WHOLE.format(counts[i])} ${n.toLowerCase()}`).join(", ");
    svg.attr(
      "aria-label",
      `Map of ${WHOLE.format(features.length)} counties, moves reported in ${range.labels[idx]} filings, ${SCALE_TITLES[view].toLowerCase()}. ${names}. ${WHOLE.format(na)} not available.`,
    );

    yearOut.textContent = range.labels[idx];
    slider.value = String(idx);
    slider.setAttribute("aria-valuetext", range.labels[idx]);
    renderScale();
    if (hovered) showLabel(hovered, lastPoint);
  }

  function renderScale() {
    scaleTitle.textContent = SCALE_TITLES[view];
    const ranges = view === "income" ? incomeLabels(meta.classes.income) : householdLabels(meta.classes.households);
    classList.replaceChildren(
      ...ranges.map((r, i) => {
        const bar = h("span", { class: "map-class-bar", "aria-hidden": "true" });
        bar.style.background = fillFor(i);
        return h("li", { class: "map-class" }, bar, h("span", { class: "map-class-name", text: r }));
      }),
    );
    classList.setAttribute("aria-label", SCALE_TITLES[view]);
  }

  // ---------- Hover and select ----------
  let hovered = null;
  let lastPoint = [0, 0];

  function showLabel(f, [x, y]) {
    const key = String(f.id);
    const text = hoverText({
      name: displayName(key),
      value: valueFor(core, key, pair(), view),
      cls: storedClass(key),
      view,
    });
    label.replaceChildren(h("span", { text }));
    label.hidden = false;
    const bw = box.clientWidth;
    const lw = label.offsetWidth;
    const lh = label.offsetHeight;
    let left = x + 14;
    if (left + lw > bw) left = Math.max(0, x - 14 - lw);
    let top = y - lh - 10;
    if (top < 0) top = y + 16;
    label.style.left = `${left}px`;
    label.style.top = `${top}px`;
  }

  function pointIn(event) {
    const r = box.getBoundingClientRect();
    return [event.clientX - r.left, event.clientY - r.top];
  }

  function enter(event, f) {
    if (hovered !== f) {
      hovered = f;
      hoverPath.attr("d", path(f));
      if (opts.onHover) opts.onHover(String(f.id));
    }
    lastPoint = pointIn(event);
    showLabel(f, lastPoint);
  }

  function leave() {
    if (!hovered) return;
    hovered = null;
    hoverPath.attr("d", null);
    label.hidden = true;
    if (opts.onHover) opts.onHover(null);
  }

  // Mouse and pen show the label on hover. Touch fires pointerenter just
  // before pointerdown, so touch is handled in pointerdown alone: a tap opens
  // the label and a second tap on the same county closes it.
  countyPaths
    .on("pointerenter", (event, f) => {
      if (event.pointerType !== "touch") enter(event, f);
    })
    .on("pointermove", (event, f) => {
      lastPoint = pointIn(event);
      if (hovered === f) showLabel(f, lastPoint);
    })
    .on("pointerdown", (event, f) => {
      if (event.pointerType !== "touch") return;
      if (hovered === f && !label.hidden) leave();
      else enter(event, f);
    })
    .on("pointerleave", (event) => {
      if (event.pointerType === "mouse") leave();
    })
    .on("click", (event, f) => {
      if (opts.onSelect) opts.onSelect(String(f.id));
    });
  box.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") leave();
  });
  // A tap anywhere outside a county closes the label.
  const tapOutside = (event) => {
    if (event.pointerType !== "touch") return;
    if (!(event.target instanceof Element) || !event.target.closest(".map-county")) leave();
  };
  document.addEventListener("pointerdown", tapOutside);
  // A touch that turns into a page scroll or a pinch is cancelled: close the label.
  box.addEventListener("pointercancel", (event) => {
    if (event.pointerType === "touch") leave();
  });

  // ---------- Zoom ----------
  // Buttons and pinch only. The scroll wheel, double click and double tap are
  // left to the page. Every touchstart reaches d3-zoom, because a pinch starts
  // as two separate touchstarts and d3 must see the first finger. At full view
  // a one-finger touchmove is stopped before d3 sees it, so d3 never cancels
  // it and the page scrolls (CSS touch-action is pan-x pan-y there).
  const zoom = d3
    .zoom()
    .scaleExtent([1, MAX_ZOOM])
    .extent([
      [0, 0],
      [W, H],
    ])
    .translateExtent([
      [0, 0],
      [W, H],
    ])
    .filter((event) => {
      if (event.type === "wheel" || event.type === "dblclick") return false;
      return !event.ctrlKey && !event.button;
    })
    .on("zoom", (event) => {
      zoomK = event.transform.k;
      g.attr("transform", event.transform);
      if (event.sourceEvent && event.sourceEvent.type === "touchmove") leave();
      box.classList.toggle("is-zoomed", zoomK > 1);
      updateHatch();
    });
  svg.call(zoom).on("dblclick.zoom", null);
  box.addEventListener(
    "touchmove",
    (event) => {
      if (zoomK <= 1 && event.touches.length < 2) event.stopPropagation();
    },
    { capture: true, passive: true },
  );

  const zoomBy = (factor) => svg.transition().duration(motionMs()).call(zoom.scaleBy, factor);
  zoomIn.addEventListener("click", () => zoomBy(1.6));
  zoomOut.addEventListener("click", () => zoomBy(1 / 1.6));
  zoomReset.addEventListener("click", () => svg.transition().duration(motionMs()).call(zoom.transform, d3.zoomIdentity));
  box.append(label);
  stage.append(zoomBar);

  // ---------- Years ----------
  function nearestIndex(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return range.max;
    return Math.min(range.max, Math.max(range.min, n));
  }

  function stop() {
    if (timer === null) return;
    clearInterval(timer);
    timer = null;
    play.textContent = "Play";
    play.setAttribute("aria-label", "Play the years");
    if (opts.onPlay) opts.onPlay(false);
  }

  function step() {
    if (idx >= range.max) {
      stop();
      return;
    }
    idx += 1;
    render();
    if (opts.onYear) opts.onYear(pair());
    if (idx === range.max) stop();
  }

  play.addEventListener("click", () => {
    if (timer !== null) {
      stop();
      return;
    }
    // From the latest pair there is nothing left to play, so start over.
    if (idx >= range.max) {
      idx = range.min;
      render();
      if (opts.onYear) opts.onYear(pair());
    }
    play.textContent = "Pause";
    play.setAttribute("aria-label", "Pause");
    timer = setInterval(step, PLAY_MS);
    if (opts.onPlay) opts.onPlay(true);
  });

  slider.addEventListener("input", () => {
    stop();
    const i = nearestIndex(slider.value);
    if (i === idx) return;
    idx = i;
    render();
    if (opts.onYear) opts.onYear(pair());
  });

  // ---------- Flows ----------
  function setDirection(d) {
    direction = d === "out" ? "out" : "in";
    for (const k of ["in", "out"]) dirButtons[k].setAttribute("aria-pressed", String(k === direction));
  }

  // Lines from the selected county to each partner in `list` ([[fips,
  // households, people, agi], ...], at most 15). "in" runs partner to county
  // (where its new households came from), "out" county to partner (where its
  // leaving households went). A partner with no shape (a former county), or
  // the county itself, is skipped. Thick lines are drawn first so thin ones
  // stay visible on top.
  function showFlows(list, dir) {
    if (dir) setDirection(dir);
    const home = selected ? centroidOf(selected) : null;
    let lines = [];
    const partners = [];
    if (home && Array.isArray(list)) {
      const segs = flowSegments(
        list.slice(0, FLOW_LIMIT).filter((r) => String(r[0]) !== selected),
        centroidOf,
        home,
      );
      lines = segs.map((s) => ({
        key: s.fips,
        n1: s.n1,
        d: direction === "in" ? arcPath(s.from, s.to) : arcPath(s.to, s.from),
      }));
      for (const l of lines) partners.push(byId.get(l.key));
    }
    const width = widthScale(Math.max(0, ...lines.map((l) => l.n1)));
    lines.sort((a, b) => b.n1 - a.n1 || (a.key < b.key ? -1 : 1));
    flowGroup.attr("data-direction", direction);
    flowGroup
      .selectAll("g.map-flow")
      .data(lines, (l) => l.key)
      .join((enterSel) => {
        const one = enterSel.append("g").attr("class", "map-flow");
        one.append("path").attr("class", "map-flow-halo");
        one.append("path").attr("class", "map-flow-line");
        return one;
      })
      .order()
      .each(function (l) {
        const w = width(l.n1);
        d3.select(this).attr("data-fips", l.key);
        d3.select(this).select(".map-flow-halo").attr("d", l.d).style("stroke-width", `${w + 2}px`);
        d3.select(this).select(".map-flow-line").attr("d", l.d).style("stroke-width", `${w}px`);
      });
    partnerPath.attr(
      "d",
      partners.length ? path({ type: "FeatureCollection", features: partners }) : null,
    );
  }

  // ---------- Public ----------
  function setYear(p) {
    stop();
    const i = years.indexOf(p);
    idx = i < 0 ? range.max : i;
    render();
  }

  function setView(v) {
    view = v === "income" ? "income" : "households";
    for (const k of ["households", "income"]) buttons[k].setAttribute("aria-pressed", String(k === view));
    if (opts.titleEl) opts.titleEl.textContent = TITLES[view];
    render();
  }

  // Outline one county and show the flow direction control, or clear both
  // (and any flow lines) with null.
  function select(fips) {
    const f = fips == null ? null : byId.get(String(fips));
    selected = f ? String(fips) : null;
    selectPath.attr("d", f ? path(f) : null);
    flowBar.hidden = !selected;
    if (!selected) showFlows(null);
  }

  setView(view);
  updateHatch();
  // Stops play and removes the observers and listeners that outlive el.
  function destroy() {
    stop();
    if (resizer) resizer.disconnect();
    document.removeEventListener("pointerdown", tapOutside);
  }

  return { setYear, setView, select, showFlows, destroy };
}
