const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const load = require("./helpers/load.cjs");
const ROOT = path.join(__dirname, "..");
const O = load("lib/overdue.ts", {});
const g = (home, away, date, extra = {}) => ({ home, away, date, ...extra });
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };

t("yesterday's game is not late; two days or more is waiting for a result", () => {
  const r = O.lateUpcoming([g("a", "b", "13/12/2026"), g("c", "d", "12/12/2026"), g("e", "f", "14/12/2026"), g("h", "i", "20/12/2026")], "14/12/2026");
  assert.deepEqual(r.waiting.map(x => x.home), ["c"]);
  assert.equal(r.waiting[0].daysLate, 2);
  assert.deepEqual(r.postponed, []);
});
t("7 days is still waiting, 8 days is postponed (same split as the site)", () => {
  const r = O.lateUpcoming([g("a", "b", "07/12/2026"), g("c", "d", "06/12/2026")], "14/12/2026");
  assert.deepEqual(r.waiting.map(x => x.home), ["a"]);
  assert.deepEqual(r.postponed.map(x => x.home), ["c"]);
  assert.equal(r.postponed[0].daysLate, 8);
});
t("the real 14/12/2026 picture: Spain round 7, Leumit B 09/12, Italy 07/11 (postponed), yesterday's games ignored", () => {
  const es = ["12/12/2026", "12/12/2026", "12/12/2026", "12/12/2026"].map((d, i) => g("es" + i, "x", d, { round: 7 }));
  const l15753 = [g("הגולן- ביה״ל חיפה", "חוסן באר שבע", "09/12/2026", { round: 6 }), g("אשדוד", "כרמיאל", "13/12/2026", { round: 7 })];
  const it = [g("Vumbaca Mobility Solutions RC", "Padova Millennium Basket", "07/11/2026", { round: 3 })];
  assert.equal(O.lateUpcoming(es, "14/12/2026").waiting.length, 4);
  const b = O.lateUpcoming(l15753, "14/12/2026");
  assert.equal(b.waiting.length, 1); assert.equal(b.waiting[0].daysLate, 5); assert.equal(b.waiting[0].round, 6);
  const i = O.lateUpcoming(it, "14/12/2026");
  assert.equal(i.waiting.length, 0); assert.equal(i.postponed.length, 1);
});
t("the same game turns from waiting to postponed as the days pass", () => {
  const game = [g("a", "b", "09/12/2026")];
  assert.equal(O.lateUpcoming(game, "16/12/2026").waiting.length, 1);
  assert.equal(O.lateUpcoming(game, "17/12/2026").postponed.length, 1);
});
t("month and year boundaries", () => {
  assert.equal(O.lateUpcoming([g("a", "b", "31/12/2026")], "02/01/2027").waiting[0].daysLate, 2);
  assert.equal(O.lateUpcoming([g("a", "b", "28/02/2027")], "02/03/2027").waiting[0].daysLate, 2);
});
t("live games, bad dates and empty input are ignored", () => {
  const r = O.lateUpcoming([g("a", "b", "01/12/2026", { live: true }), g("c", "d", ""), g("e", "f", "בקרוב"), null], "14/12/2026");
  assert.deepEqual(r, { waiting: [], postponed: [] });
  assert.deepEqual(O.lateUpcoming(undefined, "14/12/2026"), { waiting: [], postponed: [] });
  assert.deepEqual(O.lateUpcoming([g("a", "b", "01/12/2026")], "not a date"), { waiting: [], postponed: [] });
});
t("the most overdue game comes first", () => {
  const r = O.lateUpcoming([g("late2", "b", "12/12/2026"), g("late5", "b", "09/12/2026")], "14/12/2026");
  assert.deepEqual(r.waiting.map(x => x.home), ["late5", "late2"]);
});
t("thresholds match the site (portal.js POSTPONED_AFTER_DAYS) and the health route and workflow use them", () => {
  const portal = fs.readFileSync(path.join(ROOT, "public/js/portal.js"), "utf8");
  assert.ok(portal.includes(`const POSTPONED_AFTER_DAYS = ${O.POSTPONED_AFTER_DAYS};`));
  const route = fs.readFileSync(path.join(ROOT, "app/api/health/route.ts"), "utf8");
  assert.ok(route.includes("lateUpcoming(body.upcoming, today)") && route.includes("overdueOk:"));
  assert.ok(route.includes("israelDate(new Date(now))"));
  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/health.yml"), "utf8");
  assert.ok(wf.includes(`jq -r '.overdueOk')" = "false"`), "fail only on an explicit false; an older server without overdueOk must not fail the check");
  assert.ok(!wf.includes("overdueOk // true"), "jq turns false // true into true, so the check would never fail");
  assert.ok(wf.includes("::notice::") && wf.includes("::error::"));
});
// הנתיב עצמו, עם עותק שמור כמו של Loglig: תוצאה שהוזנה ידנית לא נחשבת חסרה, ומשחק בלי תוצאה כן
(async () => {
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "numeric" });
  const daysAgo = d => today.format(new Date(Date.now() - d * 864e5));
  const date = daysAgo(3);
  const entered = { league: "15752", date, home: "a", away: "b", homeScore: 60, awayScore: 50 };
  const M = load("lib/manualResults.ts", { "@/lib/ilTiebreak": load("lib/ilTiebreak.ts", {}) });
  const health = async upcoming => {
    const row = name => ({ name, gp: 0, w: 0, l: 0, pts: 0, pf: 0, pa: 0 });
    const bodies = { "15752": { standings: ["a", "b", "c", "d"].map(row), results: [], upcoming } };
    const blobs = new Proxy({}, { get: () => () => null, has: () => true });
    const P = load("lib/leaguesPayload.ts", {
      "@/data/videos.json": {}, "@/data/rosters.json": {}, "@/data/il-manual-results.json": { results: [entered] },
      "@/lib/syncSources": blobs, "@/lib/ilTiebreak": blobs, "@/lib/snapshots": blobs, "@/lib/push": blobs, "@/lib/manualResults": M
    });
    const R = load("app/api/health/route.ts", {
      "next/server": { NextResponse: { json: b => b } },
      "@/lib/centralStore": { isCentralStoreConfigured: () => true },
      "@/lib/leaguesPayload": P, "@/lib/overdue": O,
      "@/lib/snapshots": { readSnapshotMeta: async () => ({}), readSnapshotBodies: async () => bodies },
      "@/lib/season": { SEASON: { label: "x" } },
      "@/lib/syncSources": { logligBlockedUntil: async () => 0, logligLastBlockedAt: async () => 0 }
    });
    return R.GET();
  };
  const only = await health([g("a", "b", date)]);
  assert.equal(only.overdueOk, true, "a manually entered result is not reported as missing");
  assert.deepEqual(only.leagues.find(l => l.id === "15752").overdue.waiting, []);
  assert.equal(only.leagues.find(l => l.id === "ES_SL").overdue, null, "no stored copy: unknown");
  const missing = await health([g("a", "b", date), g("c", "d", date)]);
  assert.equal(missing.overdueOk, false);
  assert.deepEqual(missing.leagues.find(l => l.id === "15752").overdue.waiting.map(x => x.home), ["c"]);
  n++; console.log("ok  health route: manual results count as results, a game with none is reported");
  console.log(n + " passed");
})().catch(e => { console.error(e); process.exit(1); });
