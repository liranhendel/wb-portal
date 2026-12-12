import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const grab = (start, end) => { const i = src.indexOf(start), j = src.indexOf(end, i); assert.ok(i > 0 && j > i, start); return src.slice(i, j); };
const helpers = grab("function getTeamDiff(s)", "// ===================== OFFICIAL STATE CUP DRAWS");
function mk(today = "10/12/2026") {
  const ctx = vm.createContext({ israelTodayStr: () => today, setInterval: () => 0 });
  vm.runInContext(helpers + "\nthis.__h = { officialOrder, isTechnicalResult, pendingGameStatus, gameTimeLabel };", ctx);
  return ctx.__h;
}
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };
const H = mk();
// Loglig order on 10/12/2026 (ligat ha'al): ties at 10 and 7 points
const premier = [
  { name: "אילן ספיבק רמת גן", pts: 10, pf: 344, pa: 141 },
  { name: "בית הלוחם תל-אביב", pts: 10, pf: 358, pa: 246 },
  { name: "כרישי חדרה", pts: 9, pf: 355, pa: 275 },
  { name: "מג׳ד אל כרום", pts: 7, pf: 252, pa: 254 },
  { name: "אריות חיפה", pts: 7, pf: 316, pa: 320 },
  { name: "צה״ל תל אביב", pts: 7, pf: 299, pa: 279 },
  { name: "ארז ספיבק ר״ג", pts: 5, pf: 188, pa: 392 },
  { name: "חזי ראשל״צ", pts: 4, pf: 203, pa: 293 },
  { name: "חוסן ב״ש", pts: 3, pf: 129, pa: 244 }
];
t("ties keep the official Loglig order (Majd 4, Lions 5, IDF 6), not points difference", () => {
  assert.deepEqual(Array.from(H.officialOrder(premier), s => s.name), premier.map(s => s.name));
});
t("leumit B: Karmiel stays first even though Beer Sheva has the best difference", () => {
  const lb = [{ name: "כרמיאל", pts: 10, pf: 264, pa: 258 }, { name: "צעירים", pts: 10, pf: 273, pa: 207 }, { name: "באר שבע", pts: 10, pf: 313, pa: 215 }, { name: "שלום", pts: 9 }];
  assert.deepEqual(Array.from(H.officialOrder(lb), s => s.name), ["כרמיאל", "צעירים", "באר שבע", "שלום"]);
});
t("points still win over source order when the source list is not sorted", () => {
  assert.deepEqual(Array.from(H.officialOrder([{ name: "a", pts: 4 }, { name: "b", pts: 8 }, { name: "c", pts: 4 }]), s => s.name), ["b", "a", "c"]);
});
t("officialOrder does not mutate the league array and tolerates missing standings", () => {
  const arr = [{ name: "x", pts: 1 }, { name: "y", pts: 2 }];
  H.officialOrder(arr); assert.equal(arr[0].name, "x");
  assert.equal(H.officialOrder(undefined).length, 0);
});
t("technical result is 20:0 either way without quarter detail", () => {
  assert.equal(H.isTechnicalResult({ homeScore: 0, awayScore: 20, qHome: null }), true);
  assert.equal(H.isTechnicalResult({ homeScore: 20, awayScore: 0 }), true);
  assert.equal(H.isTechnicalResult({ homeScore: 20, awayScore: 0, qHome: [5, 5, 5, 5] }), false);
  assert.equal(H.isTechnicalResult({ homeScore: 61, awayScore: 22 }), false);
});
t("pending status: future and today => none; up to 7 days late => waiting; later => postponed", () => {
  assert.equal(H.pendingGameStatus({ date: "13/12/2026" }), null);
  assert.equal(H.pendingGameStatus({ date: "10/12/2026" }), null);
  assert.equal(H.pendingGameStatus({ date: "09/12/2026" }).label, "ממתין לתוצאה");
  assert.equal(H.pendingGameStatus({ date: "03/12/2026" }).label, "ממתין לתוצאה");
  assert.equal(H.pendingGameStatus({ date: "02/12/2026" }).label, "נדחה");
  assert.equal(H.pendingGameStatus({ date: "07/11/2026" }).label, "נדחה");
  assert.equal(H.pendingGameStatus({ date: "" }), null);
  assert.equal(H.pendingGameStatus({ date: "13/12/2026", live: true }).label, "משחק חי", "a live game says so, whatever the date");
});
t("pending status works across a year boundary", () => {
  assert.equal(mk("02/01/2027").pendingGameStatus({ date: "31/12/2026" }).label, "ממתין לתוצאה");
});
t("time label: real time kept; missing time says not published for upcoming, empty for played", () => {
  assert.equal(H.gameTimeLabel({ time: "19:30", ended: false }), "19:30");
  assert.equal(H.gameTimeLabel({ time: "", ended: false }), "שעה טרם פורסמה");
  assert.equal(H.gameTimeLabel({ time: "", ended: true }), "");
});
t("source: every standings ranking uses officialOrder; no diff tie-break left", () => {
  assert.ok(!/b\.pts - a\.pts \|\| getTeamDiff/.test(src));
  assert.ok(!src.includes("(b.pts - a.pts) || (b.diff - a.diff)"));
  assert.ok(src.includes("officialRank.get(a.name) - officialRank.get(b.name)"));
  assert.equal((src.match(/officialOrder\(/g) || []).length >= 5, true);
});
t("source: Spain names the data source and links to the official BSR España site", () => {
  assert.ok(src.includes("sourceLabel: 'bilbaobsr.com', officialLabel: 'bsrespana.es'"));
  assert.ok(src.includes("מקור רשמי: ${c.officialLabel} · נתונים: ${c.sourceLabel}"));
  const a = src.indexOf("LEAGUES['ES_SL'] = {"), b = src.indexOf("LEAGUES['IT_SA']", a);
  assert.ok(!src.slice(a, b).includes("time: '18:00'"));
  assert.ok(src.slice(a, b).includes("tableUrl: 'https://www.bsrespana.es/bsr-competiciones/'"));
});
console.log(n + " passed");
