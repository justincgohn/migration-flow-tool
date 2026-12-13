// Rule-written sentences. Every number in a sentence comes from measure.js
// through format.js, so a sentence and the figures beside it always agree.
//
// Rules for the national lede:
//   Households that moved in are summed over counties with data and written
//   by format.people, which already says "about".
//   The top county is the one with the largest net households. Its net is
//   written by format.people. Its net income is written by format.dollars.
//   When net income is zero or more the sentence says "bringing a net ... of
//   income". When it is negative the sentence says leavers took more income
//   than arrivals brought, never "bringing".
//   With no households counted, the lede says the figures are not available.

import * as format from "./format.js";

const isNum = (x) => typeof x === "number" && Number.isFinite(x);

// {label: "2023-24", movedIn, top: {name, net, netIncome} | null}
export function nationalLede({ label, movedIn, top } = {}) {
  if (!isNum(movedIn) || movedIn <= 0) return `Figures for ${label} are not available.`;
  const parts = [
    `In ${label} filings, ${format.people(movedIn)} households moved to a different county within the U.S.`,
  ];
  if (top && top.name && isNum(top.net) && top.net > 0) {
    const count = format.people(top.net);
    const more = count === "1" ? "1 more household arrived" : `${count} more households arrived`;
    let tail = "";
    if (isNum(top.netIncome)) {
      tail =
        top.netIncome >= 0
          ? `, bringing a net ${format.dollars(top.netIncome)} of income`
          : `, though leavers took a net ${format.dollars(top.netIncome)} more income than arrivals brought`;
    }
    parts.push(`${top.name} gained the most: ${more} than left${tail}.`);
  }
  return parts.join(" ");
}

// ---------- County detail ----------

const count = (n) => {
  const t = format.people(Math.abs(n));
  return t === "1" ? "1 household" : `${t} households`;
};

// The first sentence of a county's detail. "Gained" and "lost" follow the
// sign of net households. A result in the About even band (cls 2) reads
// "about as many households arrived as left".
// {name: "Collin County, TX", label: "2023-24", net, per100, cls}
export function countyHeadline({ name, label, net, per100, cls } = {}) {
  if (!isNum(net) || !isNum(per100)) return `Figures for ${name} in ${label} filings are not available.`;
  const rate = `${format.per100(Math.abs(per100))} for every 100 households`;
  if (cls === 2) {
    const dir = net < 0 ? "loss" : "gain";
    const size = net === 0 ? "no net change" : `a net ${dir} of ${format.people(Math.abs(net))}`;
    return `In ${label} filings, about as many households arrived in ${name} as left: ${size}, ${rate}.`;
  }
  const verb = net < 0 ? "lost" : "gained";
  return `In ${label} filings, ${name} ${verb} ${count(net)} from moves within the U.S., ${rate}.`;
}

// The second sentence: average income of arrivals and of leavers, as filed.
// {avgIn, avgOut}, either may be null (no households on that side).
export function incomeSentence({ avgIn, avgOut } = {}) {
  const a = isNum(avgIn);
  const b = isNum(avgOut);
  if (a && b) return `Arrivals reported an average income of ${format.dollars(avgIn)}; leavers, ${format.dollars(avgOut)}.`;
  if (a) return `Arrivals reported an average income of ${format.dollars(avgIn)}.`;
  if (b) return `Leavers reported an average income of ${format.dollars(avgOut)}.`;
  return "";
}

// The third sentence. pct is the share of other counties with data that the
// net is larger than: those with a lower per 100 for a gain, a higher one for a
// loss. Nothing for an even county or when the county stands alone.
export function rankSentence({ pct, cls } = {}) {
  if (!isNum(pct) || cls === 2 || (cls !== 0 && cls !== 1 && cls !== 3 && cls !== 4)) return "";
  const word = cls >= 3 ? "gain" : "loss";
  return `That net ${word} is larger, per household, than in ${format.pct(pct)} of U.S. counties.`;
}

// Why a county has no figures for a year. label is the pair, "2023-24".
export function notAvailable({ reason, label } = {}) {
  switch (reason) {
    case "connecticut":
      return "Connecticut is shown by planning region from 2021-22. Earlier IRS files use the old counties, which do not map onto regions.";
    case "alaska_split":
      return "This census area was part of Valdez-Cordova Census Area until 2019-20.";
    case "bedford":
      return "Bedford city joined Bedford County in 2013. Years before 2013-14 are not shown.";
    default:
      return `The IRS did not publish a total for this county in ${label}.`;
  }
}

// The note for a county with fewer than 5,000 base households.
export function smallNote({ name } = {}) {
  return `${name} has fewer than 5,000 households filing. The IRS does not publish small flows, so the tables below are thin.`;
}
