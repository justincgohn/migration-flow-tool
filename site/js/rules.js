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
