// Source lines under every exhibit, the "Cite this view" line, and the copy
// and print buttons.

import { pairLabel } from "./format.js";

export const SITE_TITLE = "Migration Flow Tool";
export const SITE_URL = "https://justincgohn.github.io/migration-flow-tool/";
export const BYLINE = "Justin C Gohn CRE MAI";
export const BYLINE_URL = "https://justingohn.com";

// "Source: <publisher>, <series>; <publisher>, <series>. Filing years
// 2011-12 to 2023-24." Keys name entries in meta.sources. Nothing for keys
// that match no source.
export function sourceLine(meta, keys) {
  const sources = (meta && meta.sources) || {};
  const parts = keys.filter((k) => sources[k]).map((k) => `${sources[k].publisher}, ${sources[k].series}`);
  if (!parts.length) return "";
  const years = (meta && meta.years) || [];
  if (!years.length) return `Source: ${parts.join("; ")}.`;
  return `Source: ${parts.join("; ")}. Filing years ${pairLabel(years[0])} to ${pairLabel(years[years.length - 1])}.`;
}

// The link for a view. It always names the year; the county is left out for
// the nation, and the income view and the outflow are named only when set.
function link(view) {
  const q = [];
  if (view.fips) q.push(`county=${view.fips}`);
  q.push(`year=${view.year}`);
  if (view.view === "income") q.push("view=income");
  if (view.flow === "out") q.push("flow=out");
  return `${SITE_URL}?${q.join("&")}`;
}

// The citation for the current view, for copying.
// view: {fips, name, year (a pair like "2324"), view, flow}.
export function line(view) {
  const scope = view.view === "income" ? ", net income per household" : "";
  return `${SITE_TITLE}: ${view.name}, moves reported in ${pairLabel(view.year)} filings${scope}. By ${BYLINE}. ${link(view)}`;
}

// Fill a .source-line element.
export function fillSourceLine(el, meta, keys) {
  el.textContent = sourceLine(meta, keys);
}

// Wire the copy and print buttons once.
export function mount({ textEl, copyButton, printButton, statusEl }) {
  copyButton.addEventListener("click", async () => {
    const text = textEl.textContent;
    try {
      await navigator.clipboard.writeText(text);
      statusEl.textContent = "Copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(textEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      statusEl.textContent = "Selected. Press Command C or Control C to copy.";
    }
    setTimeout(() => { statusEl.textContent = ""; }, 4000);
  });
  if (printButton) printButton.addEventListener("click", () => window.print());
}
