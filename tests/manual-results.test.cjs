// תוצאות ידניות בליגות ישראל (כש-Loglig לא זמין)
const assert = require("node:assert/strict");
const load = require("./helpers/load.cjs");
const T = load("lib/ilTiebreak.ts", {});
const M = load("lib/manualResults.ts", { "@/lib/ilTiebreak": T });
const data = require("../data/il-manual-results.json");
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };

const mk = () => ({
  standings: [
    { name: "עדי נגב - נחלת ערן", gp: 6, w: 4, l: 2, pts: 10, pf: 300, pa: 280 },
    { name: "אילן חיפה", gp: 5, w: 3, l: 2, pts: 8, pf: 239, pa: 242 },
    { name: "בית הלוחם חיפה", gp: 6, w: 2, l: 4, pts: 8, pf: 255, pa: 300 },
    { name: "צה״ל ת״א -א", gp: 5, w: 0, l: 5, pts: 5, pf: 216, pa: 248 }
  ],
  results: [],
  upcoming: [
    { round: 6, date: "17/12/2026", time: "20:00", home: "אילן חיפה", away: "עדי נגב - נחלת ערן", venue: "חיפה" },
    { round: 7, date: "17/12/2026", time: "18:00", home: "בית הלוחם חיפה", away: "צה״ל ת״א -א", venue: "חיפה" },
    { round: 8, date: "24/12/2026", time: "18:00", home: "אילן חיפה", away: "צה״ל ת״א -א", venue: "חיפה" }
  ]
});

t("the entered results move games from upcoming to results and update the table", () => {
  const lg = mk();
  assert.equal(M.applyManualResults("15752", lg, data.results), 2);
  assert.equal(lg.upcoming.length, 1);
  const r = lg.results.find(g => g.home === "אילן חיפה");
  assert.equal(r.id, "il15752_אילן_חיפה_עדי_נגב_נחלת_ערן_17_12_2026");
  assert.equal(r.homeScore, 53); assert.equal(r.awayScore, 51); assert.equal(r.manual, true);
  const row = n => lg.standings.find(s => s.name === n);
  assert.deepEqual([row("אילן חיפה").gp, row("אילן חיפה").w, row("אילן חיפה").pts, row("אילן חיפה").pf], [6, 4, 10, 292]);
  assert.deepEqual([row("עדי נגב - נחלת ערן").l, row("עדי נגב - נחלת ערן").pts], [3, 11]);
  assert.deepEqual([row("צה״ל ת״א -א").gp, row("צה״ל ת״א -א").pts], [6, 6]);
  assert.equal(lg.manualResults, 2);
  assert.deepEqual(lg.standings.map(s => s.pts), [11, 10, 10, 6], "table re-sorted");
});

t("a result already in the Loglig data is not applied twice; other leagues are untouched", () => {
  const lg = mk();
  M.applyManualResults("15752", lg, data.results);
  const before = JSON.stringify(lg);
  assert.equal(M.applyManualResults("15752", lg, data.results), 0);
  assert.equal(JSON.stringify(lg), before);
  assert.equal(M.applyManualResults("15751", mk(), data.results), 0);
});

t("every entry is well-formed and unique", () => {
  for (const r of data.results) {
    assert.ok(r.home && r.away && r.homeScore !== r.awayScore, `${r.home}-${r.away}`);
    assert.match(r.date, /^\d{2}\/\d{2}\/\d{4}$/, "dd/mm/yyyy, like the schedule");
    assert.ok(["15751", "15752", "15753"].includes(r.league));
  }
  const keys = data.results.map(r => `${r.league}|${r.date}|${r.home}|${r.away}`);
  assert.equal(new Set(keys).size, keys.length, "no duplicates");
  assert.ok(data.results.some(r => r.league === "15753" && r.home === "ב.הלוחם ים -שומר החומות" && r.homeScore === 61 && r.awayScore === 16));
});
t("quarters are kept only when they add up to the final score", () => {
  const base = { league: "15752", date: "17/12/2026", home: "אילן חיפה", away: "עדי נגב - נחלת ערן", homeScore: 53, awayScore: 51 };
  const good = mk(); M.applyManualResults("15752", good, [{ ...base, qHome: [10, 15, 14, 14], qAway: [12, 13, 13, 13] }]);
  assert.deepEqual(good.results[0].qHome, [10, 15, 14, 14]);
  const bad = mk(); M.applyManualResults("15752", bad, [{ ...base, qHome: [10, 15, 14, 15], qAway: [12, 13, 13, 13] }]);
  assert.equal(bad.results[0].qHome, null);
  for (const r of data.results.filter(x => x.qHome)) {
    assert.equal(r.qHome.reduce((a, b) => a + b, 0), r.homeScore, r.home);
    assert.equal(r.qAway.reduce((a, b) => a + b, 0), r.awayScore, r.away);
  }
});
t("a technical loss is worth 0 points and is counted under tech, not under losses", () => {
  const lg = mk();
  const m = { league: "15752", date: "17/12/2026", home: "אילן חיפה", away: "עדי נגב - נחלת ערן", homeScore: 0, awayScore: 20, technical: true };
  assert.equal(M.applyManualResults("15752", lg, [m]), 1);
  const row = x => lg.standings.find(s => s.name === x);
  const loser = row("אילן חיפה"), winner = row("עדי נגב - נחלת ערן");
  assert.deepEqual([loser.gp, loser.w, loser.l, loser.tech, loser.pts, loser.pf, loser.pa], [6, 3, 2, 1, 8, 239, 262]);
  assert.deepEqual([winner.gp, winner.w, winner.pts, winner.pf], [7, 5, 12, 320]);
  for (const r of data.results.filter(x => x.technical)) assert.deepEqual([r.homeScore, r.awayScore].sort((a, b) => a - b), [0, 20], r.home);
});
t("a game played on another date is matched by scheduledDate and shown on the real date", () => {
  const lg = mk();
  const m = { league: "15752", date: "28/12/2026", scheduledDate: "24/12/2026", home: "אילן חיפה", away: "צה״ל ת״א -א", homeScore: 20, awayScore: 0, technical: true };
  assert.equal(M.applyManualResults("15752", lg, [m]), 1);
  assert.equal(lg.upcoming.some(g => g.date === "24/12/2026"), false, "the old row is gone");
  assert.equal(lg.results[0].date, "28/12/2026"); assert.equal(lg.results[0].time, undefined);
  const noMatch = mk();
  assert.equal(M.applyManualResults("15752", noMatch, [{ ...m, scheduledDate: undefined }]), 0);
});
console.log(n + " passed");
