import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const h0 = src.indexOf("function playoffSplitFor"), h1 = src.indexOf("function renderClasificacion", h0);
const r0 = src.indexOf("const playoffSplit = playoffSplitFor"), r1 = src.indexOf("}).join('');", r0) + "}).join('');".length;
assert.ok(h0 > 0 && h1 > h0 && r0 > 0 && r1 > r0);
const helpers = src.slice(h0, h1), render = src.slice(r0, r1);
const c0 = src.indexOf("playoffSplit: 5");
assert.ok(c0 > 0);

function run({ country = "IL", sortCol = "pts", sortDir = "desc", n = 9 } = {}) {
  const teams = Array.from({ length: n }, (_, i) => ({ name: "קבוצה " + (i + 1), pts: 20 - i, gp: 5, w: 3, l: 2, winPct: 60, tech: 0, hasPF: true, pf: 1, pa: 1, ppg: 1, papg: 1, diff: 0, form: [] }));
  const tbody = { innerHTML: "", querySelectorAll: () => [] };
  const ctx = vm.createContext({ isFavTeam: () => false, l: { id: "15751" }, displayRanks: teams.map((_, i) => i + 1),
    COUNTRIES: { IL: { playoffSplit: 5 }, ES: {}, IT: {}, DE: {}, TR: { playoffSplit: 8 } },
    state: { country, sortCol, sortDir }, enriched: teams, esc: v => String(v), getTeamColor: () => "#000", renderTeamBadge: () => "", tbody,
    Number, Object, console,
  });
  vm.runInContext(helpers + "\n" + render + "\nthis.__split = playoffSplit; this.__fn = playoffSplitFor;", ctx);
  const html = tbody.innerHTML;
  const order = [...html.matchAll(/data-row-team="([^"]+)"|class="playoff-divider"/g)].map(m => m[1] || "DIVIDER");
  return { html, order, split: ctx.__split, fn: ctx.__fn };
}
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };
t("Israel, default ranking: one divider, right after the 5th team", () => {
  const { order, html } = run();
  assert.equal(order.length, 10);
  assert.equal(order.indexOf("DIVIDER"), 5);
  assert.deepEqual(order.slice(0, 5), ["קבוצה 1", "קבוצה 2", "קבוצה 3", "קבוצה 4", "קבוצה 5"]);
  assert.deepEqual(order.slice(6), ["קבוצה 6", "קבוצה 7", "קבוצה 8", "קבוצה 9"]);
  assert.equal((html.match(/playoff-divider/g) || []).length, 1);
  assert.ok(html.includes("border-dashed"), "a dashed line");
  assert.ok(!html.includes("פלייאוף"), "no label text");
  const at = html.indexOf('class="playoff-divider"');
  const divider = html.slice(html.lastIndexOf("<tr", at), html.indexOf("</tr>", at));
  assert.equal(divider.replace(/<[^>]*>/g, "").trim(), "", "the divider row holds no text at all");
});
t("works for a 10-team league too (5 above, 5 below)", () => {
  assert.equal(run({ n: 10 }).order.indexOf("DIVIDER"), 5);
});
t("no divider when the user sorts by another column or ascending", () => {
  assert.equal(run({ sortCol: "w" }).order.includes("DIVIDER"), false);
  assert.equal(run({ sortCol: "gp" }).order.includes("DIVIDER"), false);
  assert.equal(run({ sortDir: "asc" }).order.includes("DIVIDER"), false);
});
t("no divider in leagues of other countries", () => {
  for (const country of ["ES", "IT", "DE"]) assert.equal(run({ country }).order.includes("DIVIDER"), false, country);
});
t("Turkey: the divider is after the eighth team (top 8 reach the playoffs)", () => {
  assert.ok(/TR: \{[^}]*playoffSplit: 8/.test(src));
  assert.equal(run({ country: "TR", n: 14 }).order.indexOf("DIVIDER"), 8);
});
t("no divider when there are 5 teams or fewer (nothing below the line)", () => {
  for (const n of [0, 1, 5]) assert.equal(run({ n }).order.includes("DIVIDER"), false, String(n));
  assert.equal(run({ n: 6 }).order.indexOf("DIVIDER"), 5, "6 teams: 5 above, 1 below");
});
t("source: Israel is configured with a split of 5, and the divider spans all 14 header columns", () => {
  assert.ok(/IL: \{[^}]*playoffSplit: 5/.test(src));
  const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
  const ths = (html.slice(html.lastIndexOf("<thead>", html.indexOf('id="standingsTbody"')), html.indexOf('id="standingsTbody"')).match(/<th(\s[^>]*)?>/g) || []).length;
  assert.equal(ths, 14);
  assert.ok(src.includes('colspan="14"'));
});
console.log(n + " passed");
