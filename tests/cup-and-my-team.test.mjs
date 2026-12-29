import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const require = createRequire(import.meta.url);
const js = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
const block = (start, end) => { const i = js.indexOf(start), j = js.indexOf(end, i); assert.ok(i > 0 && j > i, start); return js.slice(i, j); };
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };

const cupData = block("    const CUP_DATA = {", "\n    };\n") + "\n    };\n";
const model = block("    let CUP_RESULTS = {};", "    // שורת קבוצה במפגש");
function cupCtx(results) {
  const ctx = vm.createContext({ SEASON: { label: "2026/27" } });
  vm.runInContext(cupData + model + "\nthis.set = r => { CUP_RESULTS = r; }; this.build = buildCupModel; this.out = cupTieOutcome;", ctx);
  ctx.set(results);
  return ctx;
}
t("prelim winner fills the quarter-final slot; unknown stays as the label", () => {
  const c = cupCtx({});
  const m0 = c.build("15751");
  assert.equal(m0.quarters[1].B, null); assert.equal(m0.quarters[1].labelB, "מנצחת מוקדמות (מג׳ד אל כרום / אריות חיפה)");
  c.set({ "15751|prelims|1": { legs: [[70, 61]] } });
  const m = c.build("15751");
  assert.equal(m.prelims[0].winnerName, "מג׳ד אל כרום");
  assert.equal(m.quarters[1].B, "מג׳ד אל כרום");
});
t("two-leg tie goes by aggregate; a level aggregate needs the manual decision", () => {
  const c = cupCtx({ "15751|quarters|1": { legs: [[60, 70], [80, 65]] } });
  const o = c.out("15751", "quarters", 1);
  assert.equal(o.a, 140); assert.equal(o.b, 135); assert.equal(o.winner, "A");
  c.set({ "15751|quarters|1": { legs: [[60, 70], [75, 65]] } });
  assert.equal(c.out("15751", "quarters", 1).winner, null);
  c.set({ "15751|quarters|1": { legs: [[60, 70], [75, 65]], winner: "B" } });
  assert.equal(c.out("15751", "quarters", 1).winner, "B");
});
t("winners advance all the way: semis pair QF1–QF2 and QF3–QF4, final crowns a champion", () => {
  const r = { "15752|prelims|1": { legs: [[50, 60]] }, "15752|prelims|2": { legs: [[70, 40]] },
    "15752|quarters|1": { legs: [[60, 50]] }, "15752|quarters|2": { legs: [[40, 55]] }, "15752|quarters|3": { legs: [[66, 60]] }, "15752|quarters|4": { legs: [[50, 52]] },
    "15752|semis|1": { legs: [[61, 59]] }, "15752|semis|2": { legs: [[45, 70]] }, "15752|final|1": { legs: [[72, 70]] } };
  const m = cupCtx(r).build("15752");
  assert.equal(m.quarters[1].B, "(עתודה) אלון ספיבק ר״ג", "prelim 1 winner (B side) feeds QF2");
  assert.equal(m.quarters[2].B, "צעירים לאומית א", "prelim 2 winner feeds QF3");
  assert.deepEqual([m.semis[0].A, m.semis[0].B, m.semis[1].A, m.semis[1].B], ["ביה״ל תל אביב א", "(עתודה) אלון ספיבק ר״ג", "עדי נגב - נחלת ערן", "אילן חיפה"]);
  assert.deepEqual([m.final.A, m.final.B], ["ביה״ל תל אביב א", "אילן חיפה"]);
  assert.equal(m.champion, "ביה״ל תל אביב א");
});
t("a result built into the draw data counts until the admin enters one (reserve team 57:45, 20/12)", () => {
  const c = cupCtx({});
  const m = c.build("15752");
  const p1 = m.prelims.find(x => x.num === 1);
  assert.equal(p1.winnerName, "(עתודה) אלון ספיבק ר״ג");
  assert.deepEqual(Array.from(p1.dates), ["20/12/2026"]);
  assert.equal(m.quarters.find(x => x.num === 2).B, "(עתודה) אלון ספיבק ר״ג");
  c.set({ "15752|prelims|1": { legs: [[60, 50]] } });
  assert.equal(c.build("15752").prelims.find(x => x.num === 1).winnerName, "בית הלוחם ירושלים", "the admin's entry wins");
});

t("every TBD quarter-final names the prelim that feeds it", () => {
  const ctx = vm.createContext({ SEASON: { label: "x" } });
  vm.runInContext(cupData + "\nthis.C = CUP_DATA;", ctx);
  for (const [lid, cup] of Object.entries(ctx.C)) for (const q of cup.quarters) if (q.isTBD_B) assert.ok(cup.prelims.some(p => p.num === q.fromPrelim), `${lid} QF${q.num}`);
});

t("server accepts only well-formed cup results and keys", () => {
  const ts = require("typescript");
  const src = fs.readFileSync(`${ROOT}/app/api/portal-data/route.ts`, "utf8");
  const i = src.indexOf("const CUP_KEY_RE"), j = src.indexOf("export async function GET");
  const out = ts.transpileModule(src.slice(i, j), { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = new Function(out + "\nreturn { CUP_KEY_RE, normalizeCupResult };")();
  assert.ok(f.CUP_KEY_RE.test("15751|quarters|2") && f.CUP_KEY_RE.test("15753|final|1"));
  assert.ok(!f.CUP_KEY_RE.test("ES_SL|final|1") && !f.CUP_KEY_RE.test("15751|groups|1") && !f.CUP_KEY_RE.test("15751|semis|9"));
  assert.deepEqual(f.normalizeCupResult({ legs: [["70", 61]], winner: "A", junk: 1 }), { legs: [[70, 61]], winner: "A" });
  assert.equal(f.normalizeCupResult({ legs: [] }), null);
  assert.equal(f.normalizeCupResult({ legs: [[1, 2], [3, 4], [5, 6]] }), null);
  assert.equal(f.normalizeCupResult({ legs: [[-1, 2]] }), null);
  assert.equal(f.normalizeCupResult({ legs: [[1.5, 2]] }), null);
  assert.equal(f.normalizeCupResult({ legs: [[300, 2]] }), null);
  assert.deepEqual(f.normalizeCupResult({ legs: [[1, 2]], winner: "C" }), { legs: [[1, 2]] });
  const cs = fs.readFileSync(`${ROOT}/lib/centralStore.ts`, "utf8");
  assert.ok(cs.includes('cup: "wb_portal:cup_h1"') && cs.includes('["HGETALL", HASH_KEYS.cup]') && cs.includes('if (kind !== "cup") await migrateLegacyBlock'));
});

t("my team: stored per browser, ignored if the league is unknown or storage is broken", () => {
  const store = {};
  const mk = (ls) => { const ctx = vm.createContext({ localStorage: ls, LEAGUES: { "15751": {} }, JSON, isIOS: () => false, isStandalone: () => false, window: {}, navigator: {} }); vm.runInContext(block("    const FAV_TEAM_KEY", "    function myTeamHtml") + "\nthis.g = getFavTeam; this.s = setFavTeam; this.is = isFavTeam;", ctx); return ctx; };
  const ls = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  const c = mk(ls);
  assert.equal(c.g(), null);
  c.s({ league: "15751", name: "אריות חיפה" });
  assert.equal(c.is("15751", "אריות חיפה"), true); assert.equal(c.is(15751, "אריות חיפה"), true); assert.equal(c.is("15752", "אריות חיפה"), false);
  store.wbp_fav_team_v1 = JSON.stringify({ league: "XX", name: "a" }); assert.equal(c.g(), null);
  c.s(null); assert.equal(store.wbp_fav_team_v1, undefined);
  const broken = mk({ getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() {} });
  assert.equal(broken.g(), null); broken.s({ league: "15751", name: "x" });
});
t("my team card: official position, record, next game and last result", () => {
  const code = block("    function myTeamHtml(fav)", "    function renderMyTeam(mobHome)");
  const lg = { name: "ליגת העל", standings: [{ name: "A", pts: 10, w: 5, l: 0 }, { name: "Lions", pts: 7, w: 2, l: 3 }, { name: "Majd", pts: 7, w: 3, l: 1 }],
    results: [{ id: "r1", date: "09/12/2026", home: "Majd", away: "Lions", homeScore: 78, awayScore: 62 }], upcoming: [{ date: "13/12/2026", time: "21:00", home: "Hazi", away: "Lions" }] };
  const ctx = vm.createContext({ LEAGUES: { "15751": lg }, LEAGUE_TZ: {}, officialOrder: s => s, pushControlHtml: () => "", teamLastAndNext: () => ({ last: lg.results[0], next: lg.upcoming[0] }), getMatchVideoUrl: () => "", possibleBroadcastChip: () => "", safeUrl: u => u,
    formatHebrewDate: d => "יום ראשון · " + d, localToIsraelTime: () => "", esc: v => String(v), renderTeamBadge: () => "" });
  vm.runInContext(code + "\nthis.f = myTeamHtml;", ctx);
  const h = ctx.f({ league: "15751", name: "Lions" });
  assert.match(h, /⭐ הקבוצה שלי · ליגת העל/);
  assert.match(h, />2<\/span><\/span>/, "position 2 in the official order");
  assert.match(h, /dir="ltr">2-3</);
  assert.match(h, /ראשון · 13\/12\/2026 · 21:00/);
  assert.match(h, /מול Hazi \(חוץ\)/);
  assert.match(h, /הפסד <span dir="ltr" class="tabular-nums">62–78/);
  assert.equal(ctx.f({ league: "15751", name: "Nobody" }), "");
});
t("wiring: sections, star button, row highlight, cup results loaded from central data", () => {
  assert.ok(html.includes('<section id="myTeamSection" class="hidden" aria-label="הקבוצה שלי"></section>') && html.includes('id="cupResultModal"'));
  assert.ok(js.includes("renderMyTeam(mobHome);") && js.includes("id=\"favTeamBtn\""));
  assert.ok(js.includes("${isFavTeam(l.id, s.name) ? 'bg-amber-50' : ''}"));
  assert.ok(js.includes("if (pd.cup && typeof pd.cup === 'object') CUP_RESULTS = pd.cup;"));
  assert.ok(!js.includes("function teamRowHtml(name, isTBD)"), "old static cup rows removed");
});
console.log(n + " passed");
