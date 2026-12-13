// Page start. Loads the data and the map shapes, draws the arrival view (the
// lede, search, map and ranked lists, through landing.js), opens the county
// detail when a county is picked, loads its flows for the map's flow lines,
// fills the footer date and keeps the "Cite this view" line current.
//
// The address keeps the county, year, view and flow (state.js). A new county,
// or going back to the nation, pushes a history entry so Back walks through
// counties. A new year, view or flow replaces the current entry. Back and
// Forward read the address again and redraw it. An old link that names a
// county in the hash (#collin-county-tx) is turned into a county link on load.

import * as data from "./data.js";
import * as cite from "./cite.js";
import * as landing from "./landing.js";
import * as detail from "./detail.js";
import * as state from "./state.js";
import { flowList } from "./flows.js";
import { labelFor } from "./search.js";

const $ = (id) => document.getElementById(id);
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const scrollTo = (el) => el.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function releasedText(meta) {
  const m = /^(\d{4})-(\d{2})$/.exec((meta.released || {})[meta.data_through] || "");
  return m ? `IRS data released ${MONTHS[Number(m[2]) - 1]} ${m[1]}.` : "";
}

// An old link such as #collin-county-tx. Returns the county it names, or
// null. The slug file is fetched only for such a link.
async function oldLinkCounty() {
  if (!location.hash || new URLSearchParams(location.search).get("county")) return null;
  try {
    return state.fromHash(location.hash, await data.loadSlugs());
  } catch {
    return null;
  }
}

async function start() {
  const status = $("load-status");
  try {
    const [{ meta, counties, aliases }, topo] = await Promise.all([data.loadCore(), data.shapes()]);
    const rows = counties.counties;
    const date = releasedText(meta);
    if (date) $("data-date").textContent = date;

    const hashCounty = await oldLinkCounty();
    const hadHash = Boolean(location.hash) && !new URLSearchParams(location.search).get("county");
    const initial = state.read(location, meta, counties);
    if (hashCounty && Object.hasOwn(rows, hashCounty)) initial.fips = hashCounty;
    const badLink = state.badCounty(location, counties);
    let map = null;
    let fips = null;
    let year = initial.year;
    let view = initial.view;
    let flow = initial.flow;

    const main = $("main");
    const detailEl = $("detail");

    // ---------- Address ----------
    const query = () => state.write({ fips, year, view, flow }, meta);

    function pushUrl() {
      const q = query();
      if (q !== location.search) history.pushState(null, "", state.urlFor(location, q));
    }

    function replaceUrl() {
      const q = query();
      if (q !== location.search) history.replaceState(null, "", state.urlFor(location, q));
    }

    function updateCite() {
      const name = fips ? labelFor(rows[fips]) : "United States";
      $("cite-text").textContent = cite.line({ fips, name, year, view, flow });
    }

    // ---------- Flow lines ----------
    // The map draws; the page loads. A late answer for an earlier county,
    // year or direction is dropped.
    function drawFlows() {
      if (!fips || !map) return;
      const want = `${fips}/${year}/${flow}`;
      const now = () => `${fips}/${year}/${flow}`;
      data.loadFlows(fips).then(
        (doc) => {
          if (now() === want) map.showFlows(flowList(doc, flow, year) || [], flow);
        },
        () => {
          if (now() === want) map.showFlows([], flow);
        },
      );
    }

    // ---------- Detail ----------
    // The not-available headline names the nearest year with figures. The
    // detail makes that year a button; this moves the page to it.
    function goToYear(y) {
      setYear(y);
      const h = detail.heading(detailEl);
      if (h) h.focus({ preventScroll: true });
    }

    function drawDetail() {
      if (!fips) return;
      detail.render(detailEl, fips, { meta, counties, year, onSelect: (k) => select(k), onClear: () => clearSelection(), onYear: goToYear });
    }

    // ---------- Selection ----------
    // One path for a search pick, a map click, a list or table row and a
    // county link in the detail. how.push is false on load and on Back.
    // map.select() leaves the old county's flow lines in place, so every
    // select is followed at once by a flow redraw that clears them.
    function select(key, how = { push: true, focus: true }) {
      if (key == null) {
        clearSelection(how);
        return;
      }
      if (!Object.hasOwn(rows, key) || !map) return;
      $("link-note").textContent = "";
      const fresh = key !== fips;
      fips = key;
      map.select(key);
      map.showFlows([], flow);
      drawDetail();
      drawFlows();
      updateCite();
      if (how.push) pushUrl();
      if (fresh) scrollTo(detailEl);
      // Search is the keyboard path, so focus moves even when the county
      // was already open.
      const h = detail.heading(detailEl);
      if (h && how.focus) h.focus({ preventScroll: true });
    }

    function clearSelection(how = { push: true, focus: true }) {
      const had = fips !== null;
      $("link-note").textContent = "";
      fips = null;
      if (map) {
        map.select(null);
        map.showFlows([], flow);
      }
      detail.clear(detailEl);
      updateCite();
      if (how.push) pushUrl();
      if (had) {
        scrollTo($("map-title"));
        if (how.focus) $("search-input").focus({ preventScroll: true });
      }
    }

    // ---------- Year, view, direction ----------
    // Callbacks handed to landing.render once. It keeps the first set, so
    // they read the current state rather than closing over values.
    const callbacks = {
      onSelect: (k) => select(k),
      // Once per year step, including each step of Play. landing.js has
      // already moved the map and redrawn the lede and lists.
      onYear(y) {
        year = y;
        drawDetail();
        drawFlows();
        updateCite();
        replaceUrl();
      },
      onView(v) {
        view = v;
        updateCite();
        replaceUrl();
      },
      onPlay() {},
      onDirection(d) {
        flow = d === "out" ? "out" : "in";
        drawFlows();
        updateCite();
        replaceUrl();
      },
    };

    // Draw the arrival view for the current year and view. The first call
    // mounts search and the map; later calls move the same map.
    function drawLanding() {
      return landing.render(main, { counties, meta, aliases, topo, year, view, ...callbacks });
    }

    // A year set by the page (the nearest-year link), not the slider.
    function setYear(y) {
      if (!meta.years.includes(y) || y === year) return;
      year = y;
      drawLanding();
      drawDetail();
      drawFlows();
      updateCite();
      replaceUrl();
    }

    // Back and Forward: read the address and draw it without a new entry.
    function applyAddress() {
      const s = state.read(location, meta, counties);
      const moved = s.year !== year || s.view !== view;
      year = s.year;
      view = s.view;
      flow = s.flow;
      if (moved) drawLanding();
      if (s.fips) {
        if (s.fips !== fips) select(s.fips, { push: false, focus: false });
        else {
          drawDetail();
          drawFlows();
        }
      } else if (fips) {
        clearSelection({ push: false, focus: false });
      }
      updateCite();
    }

    map = drawLanding().map;

    // The address on load. Bad and default parts are rewritten out, and an
    // old hash is dropped, with its county written as a county link.
    fips = null;
    const wanted = state.write({ fips: initial.fips, year, view, flow }, meta);
    if (hadHash) history.replaceState(null, "", `${location.pathname}${wanted}`);
    else if (wanted !== location.search) history.replaceState(null, "", state.urlFor(location, wanted));
    if (badLink) {
      // The status region is already in the page and empty. Filling it a
      // tick later lets screen readers announce it.
      setTimeout(() => {
        $("link-note").textContent = "That link names a county we do not have. Showing all counties.";
      }, 100);
    }
    updateCite();
    if (initial.fips) select(initial.fips, { push: false, focus: false });
    else map.showFlows([], flow);
    addEventListener("popstate", applyAddress);
    cite.mount({ textEl: $("cite-text"), copyButton: $("cite-copy"), printButton: $("print"), statusEl: $("cite-status") });
    status.textContent = "";
  } catch (err) {
    status.textContent = `The data did not load. Reload the page to try again. (${err.message})`;
  }
}

start();
