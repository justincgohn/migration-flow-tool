// URL state. The page address names the county, the filing-year pair, the map
// view and the flow direction:
// ?county=<FIPS>&year=<pair>&view=households|income&flow=in|out.
// A part at its default is left out: no county is the arrival view, the
// default year is the latest in meta.years, the default view is households
// and the default flow is in. Flow is written only with a county, since flow
// lines show only then. This module is the one owner of the query string.
//
// A county we do not have, or a year outside meta.years, falls back to the
// default. Old links used a hash such as #collin-county-tx; fromHash maps one
// to a county.
//
// Pure functions. `location` is anything with a `search` string.

const COUNTY = /^\d{5}$/;
const YEAR = /^\d{4}$/;

function rowsOf(counties) {
  return (counties && counties.counties) || counties || {};
}

function latest(meta) {
  const ys = meta.years;
  return ys[ys.length - 1];
}

// read(location, meta, counties) -> {fips|null, year, view, flow}
// counties is counties.json ({years, counties}) or its counties map. year is
// a pair string such as "2324".
export function read(location, meta, counties) {
  const params = new URLSearchParams(location.search || "");
  const asked = params.get("county");
  const fips = asked && COUNTY.test(asked) && Object.hasOwn(rowsOf(counties), asked) ? asked : null;

  const yearText = params.get("year");
  const year = yearText !== null && YEAR.test(yearText) && meta.years.includes(yearText) ? yearText : latest(meta);

  const view = params.get("view") === "income" ? "income" : "households";
  const flow = params.get("flow") === "out" ? "out" : "in";
  return { fips, year, view, flow };
}

// True when the link names a county we cannot open. An empty county= is no
// county, not a bad one.
export function badCounty(location, counties) {
  const asked = new URLSearchParams(location.search || "").get("county");
  if (!asked) return false;
  return !(COUNTY.test(asked) && Object.hasOwn(rowsOf(counties), asked));
}

// write({fips, year, view, flow}, meta) -> "?county=...&year=..." or "".
// With meta, the latest year is left out. Without meta the year is always
// kept, so a citation keeps naming the same year after new data.
export function write({ fips, year, view, flow }, meta) {
  const p = [];
  if (fips) p.push(`county=${fips}`);
  if (year != null && !(meta && year === latest(meta))) p.push(`year=${year}`);
  if (view === "income") p.push("view=income");
  if (fips && flow === "out") p.push("flow=out");
  return p.length ? `?${p.join("&")}` : "";
}

// The canonical query for any link.
export function canonical(location, meta, counties) {
  return write(read(location, meta, counties), meta);
}

// The full address for a query: the path, the query and any hash.
// `location` is anything with pathname and hash.
export function urlFor(location, query) {
  return `${location.pathname}${query}${location.hash || ""}`;
}

// The county an old hash link names, or null. `slugs` is slugs.json.
export function fromHash(hash, slugs) {
  const slug = String(hash || "").replace(/^#/, "").trim().toLowerCase();
  if (!slug || !slugs || !Object.hasOwn(slugs, slug)) return null;
  return slugs[slug];
}
