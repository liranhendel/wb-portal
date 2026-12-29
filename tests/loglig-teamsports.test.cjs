// העמודים החדשים של Loglig (TeamSports) וסדר השוויון לפי תקנון ההתאחדות
const assert = require("node:assert/strict");
const load = require("./helpers/load.cjs");

const SEASON = { label: "2026/27", logligSeasonId: "1795", logligUnion: "31" };
const S = load("lib/syncSources.ts", {
  cheerio: {},
  "@/lib/season": { SEASON, logligQuery: () => "seasonId=1795&union=31" },
  "@/lib/centralStore": { isCentralStoreConfigured: () => false, redisCommand: async () => null }
});
const T = load("lib/ilTiebreak.ts", {});

let n = 0;
const t = (name, f) => { f(); n++; console.log("ok  " + name); };

// מבנה כמו בעמוד האמיתי: שמות עם רווחים בסוף ומרכאות ASCII, תאריך ISO, סטטוס ended/waiting
const page = {
  teams: {
    "1": { id: 1, name: "אילן ספיבק רמת גן " },
    "2": { id: 2, name: "ארז ספיבק ר\"ג " },
    "3": { id: 3, name: "מג'ד אל כרום - על" },
    "4": { id: 4, name: "חוסן ב\"ש " }
  },
  games: [
    { id: 101, start: "2026-11-03T20:00", venue: "ספיבק  רמת גן", status: "ended", round: 1, homeId: 1, awayId: 2, homeLabel: "אילן ספיבק רמת גן ", awayLabel: "ארז ספיבק ר\"ג ", homeScore: 90, awayScore: 16, broadcastLink: "https://www.youtube.com/watch?v=abc" },
    { id: 102, start: "2026-11-08T18:30", venue: "", status: "ended", round: 2, homeId: 4, awayId: 1, homeLabel: null, awayLabel: null, homeScore: 0, awayScore: 20, broadcastLink: "javascript:alert(1)" },
    { id: 103, start: "2027-01-06T19:00", venue: "באר שבע", status: "waiting", round: 3, homeId: 4, awayId: 3, homeLabel: "חוסן ב\"ש ", awayLabel: "מג'ד אל כרום - על", homeScore: null, awayScore: null, broadcastLink: null },
    { id: 104, start: "2026-12-29T18:30", status: "ended", round: 4, homeId: 3, awayId: 2, homeLabel: "מג'ד אל כרום - על", awayLabel: "ארז ספיבק ר\"ג ", homeScore: 0, awayScore: 0 }
  ],
  standings: [{
    title: "ליגת העל",
    columns: ["#", "קבוצה", "משחקים", "ניצחונות", "הפסדים", "טכני", "יחס סלים", "", "ניקוד"],
    rows: [
      { teamId: 1, values: ["1", "אילן ספיבק רמת גן ", "2", "2", "0", "0", "110 - 16", "94", "4"] },
      { teamId: 3, values: ["2", "מג'ד אל כרום - על", "0", "0", "0", "0", "0 - 0", "0", "0"] },
      { teamId: 2, values: ["-", "ארז ספיבק ר\"ג ", "1", "0", "1", "0", "16 - 90", "-74", "1"] },
      { teamId: 4, values: ["4", "חוסן ב\"ש ", "1", "0", "1", "1", "0 - 20", "-20", "0"] },
      { teamId: 5, values: ["5", "x", "0", "0", "0", "0", "", "", "0"] },
      { teamId: 6, values: ["6", "y", "0", "0", "0", "0", "", "", "0"] }
    ]
  }]
};

t("tsp-data JSON is extracted from the page html", () => {
  const html = `<html><body><div></div><script type="application/json" id="tsp-data">${JSON.stringify({ section: "games", page })}</script></body></html>`;
  const p = S.parseTeamSportsHtml(html);
  assert.ok(p && p.games.length === 4);
  assert.equal(S.parseTeamSportsHtml("<html>no data</html>"), null);
  assert.equal(S.parseTeamSportsHtml('<script id="tsp-data">{broken</script>'), null);
});

t("games map to the existing shape with the same ids as the old pages", () => {
  const m = S.mapTeamSportsGames(page, "15751");
  assert.equal(m.results.length, 2);
  assert.equal(m.upcoming.length, 2, "ended 0:0 without a score stays upcoming");
  const r = m.results[0];
  assert.equal(r.id, "il15751_אילן_ספיבק_רמת_גן_ארז_ספיבק_ר״ג_03_11_2026");
  assert.equal(r.date, "03/11/2026");
  assert.equal(r.time, "20:00");
  assert.equal(r.home, "אילן ספיבק רמת גן");
  assert.equal(r.away, "ארז ספיבק ר״ג");
  assert.equal(r.venue, "ספיבק רמת גן");
  assert.equal(r.source, "Loglig · מחזור 1");
  assert.equal(r.videoUrl, "https://www.youtube.com/watch?v=abc");
  // שם מהרשימה teams כשאין label, ונרמול מג'ד
  assert.equal(m.results[1].home, "חוסן ב״ש");
  assert.equal(m.results[1].videoUrl, undefined, "non-https links are dropped");
  assert.equal(m.upcoming[0].away, "מג׳ד אל כרום");
  assert.equal(m.upcoming[0].round, 3);
  assert.deepEqual(m.gamePages.map(p => p.idx), [0, 1]);
  assert.match(m.gamePages[0].href, /^https:\/\/loglig\.com:2053\/TeamSports\/Game\/101\?seasonId=1795$/);
});

t("standings are read by column name; pf/pa follow the diff column", () => {
  const st = S.mapTeamSportsStandings(page, "15751");
  assert.equal(st.length, 6);
  assert.deepEqual(
    { name: st[0].name, gp: st[0].gp, w: st[0].w, l: st[0].l, pf: st[0].pf, pa: st[0].pa, pts: st[0].pts },
    { name: "אילן ספיבק רמת גן", gp: 2, w: 2, l: 0, pf: 110, pa: 16, pts: 4 }
  );
  assert.equal(st[2].pf, 16); assert.equal(st[2].pa, 90);
  assert.equal(st[3].tech, 1);
  assert.equal(st[2].shared, undefined, "the source '-' is not trusted; the tiebreak decides");
  const reordered = { ...page, standings: [{ ...page.standings[0], columns: ["#", "קבוצה", "ניקוד", "משחקים", "ניצחונות", "הפסדים"], rows: page.standings[0].rows.map(r => ({ values: [r.values[0], r.values[1], r.values[8], r.values[2], r.values[3], r.values[4]] })) }] };
  assert.equal(S.mapTeamSportsStandings(reordered, "x")[0].pts, 4);
  assert.equal(S.mapTeamSportsStandings({ standings: [] }, "x"), null);
});

t("quarters from the game JSON: sum must match, penalties and empty OT dropped", () => {
  const body = JSON.stringify({ periods: [
    { name: "רבע 1", home: 19, away: 16 }, { name: "רבע 2", home: 10, away: 10 },
    { name: "רבע 3", home: 10, away: 10 }, { name: "רבע 4", home: 11, away: 12 },
    { name: "הארכה", home: 0, away: 0 }, { name: "pen", home: 3, away: 2, isPenalties: true }
  ] });
  assert.deepEqual(S.parseTeamSportsQuarters(body, 50, 48), { qHome: [19, 10, 10, 11], qAway: [16, 10, 10, 12] });
  assert.equal(S.parseTeamSportsQuarters(body, 51, 48), null);
  assert.equal(S.parseTeamSportsQuarters(JSON.stringify({ periods: [{ home: 0, away: 20 }] }), 0, 20), null, "technical game has no quarters");
  assert.equal(S.parseTeamSportsQuarters("<html>", 1, 2), null);
});

t("known quarters from the last copy are reused and their pages are not fetched again", () => {
  const m = S.mapTeamSportsGames(page, "15751");
  const id0 = m.results[0].id, id1 = m.results[1].id;
  const known = {
    [id0]: { hs: 90, as: 16, qHome: [20, 20, 25, 25], qAway: [4, 4, 4, 4] },
    [id1]: { hs: 1, as: 20, qHome: [0, 0, 1, 0], qAway: [5, 5, 5, 5] } // תוצאה אחרת: נמשך מחדש
  };
  const todo = S.applyKnownQuarters(m.results, m.gamePages, known);
  assert.deepEqual(todo.map(p => p.idx), [1]);
  assert.deepEqual(m.results[0].qHome, [20, 20, 25, 25]);
  assert.equal(m.results[1].qHome, null);
  assert.equal(S.applyKnownQuarters(m.results, m.gamePages, null).length, 2);
});

t("Ilan Haifa channel titles match Israeli games, in English or Hebrew", () => {
  const results = [
    { id: "a", round: 2, date: "17/11/2026", time: "", home: "אילן חיפה", away: "ערבה ספיבק ר״ג", homeScore: 50, awayScore: 40, venue: "", source: "", qHome: null, qAway: null },
    { id: "b", round: 4, date: "03/12/2026", time: "", home: "(עתודה) אלון ספיבק ר״ג", away: "אילן חיפה", homeScore: 60, awayScore: 40, venue: "", source: "", qHome: null, qAway: null },
    { id: "c", round: 4, date: "03/12/2026", time: "", home: "ערבה ספיבק ר״ג", away: "בית הלוחם חיפה", homeScore: 60, awayScore: 40, venue: "", source: "", qHome: null, qAway: null }
  ];
  const vids = [
    { title: "Ilan Haifa - Spivak Harava wheelchair basketball 2026/2027", url: "https://www.youtube.com/watch?v=AAAAAAAAAAA", publishedAt: "2026-11-19T10:00:00Z", source: "x" },
    { title: "אילן חיפה - נבחרת עתודה", url: "https://www.youtube.com/watch?v=BBBBBBBBBBB", publishedAt: "2026-12-04T10:00:00Z", source: "x" },
    { title: "Wheelchair basketball - one on one defence", url: "https://www.youtube.com/watch?v=CCCCCCCCCCC", publishedAt: "2026-11-15T10:00:00Z", source: "x" }
  ];
  const out = S.attachAutoVideosToResults(results, vids).results;
  assert.equal(out[0].videoUrl, vids[0].url);
  assert.equal(out[1].videoUrl, vids[1].url);
  assert.equal(out[2].videoUrl, undefined);
});

// ---- סדר שוויון לפי התקנון ----
const g = (home, hs, as, away, extra = {}) => ({ home, away, homeScore: hs, awayScore: as, ...extra });
const order = (rows) => rows.map(r => (r.shared ? "=" : "") + r.name).join(",");

t("two tied teams: head-to-head wins decide, not overall order", () => {
  const st = [{ name: "A", pts: 7 }, { name: "B", pts: 7 }, { name: "C", pts: 9 }];
  const res = [g("A", 50, 60, "B")];
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "C,B,A");
});

t("two tied teams with one win each: head-to-head point difference", () => {
  const st = [{ name: "A", pts: 7 }, { name: "B", pts: 7 }];
  const res = [g("A", 50, 60, "B"), g("B", 40, 55, "A")];
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "A,B");
});

t("unresolved tie keeps source order and is marked shared", () => {
  const st = [{ name: "A", pts: 10 }, { name: "B", pts: 10, shared: true }, { name: "C", pts: 9, shared: true }];
  const out = T.applyIsraeliTiebreak(st, [g("A", 50, 60, "C")]);
  assert.equal(order(out), "A,=B,C");
  assert.equal(st[2].shared, true, "input rows are not mutated");
});

t("three tied teams: wins among them, then their point difference (real 15753 case)", () => {
  // כרמיאל ניצחה את ב״ש והפסידה לצעירים ב: לכרמיאל ולצעירים ניצחון אחד, והפרש: צעירים +2, כרמיאל 0
  const st = [{ name: "ב״ש", pts: 10 }, { name: "צעירים", pts: 10 }, { name: "כרמיאל", pts: 10 }];
  const res = [g("ב״ש", 47, 49, "כרמיאל"), g("כרמיאל", 46, 48, "צעירים")];
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "צעירים,כרמיאל,ב״ש");
});

t("wins, not points, so playing more games among the tied teams is no advantage (real 15752 case)", () => {
  const st = [{ name: "עדי", pts: 8 }, { name: "אילן", pts: 8 }, { name: "ב״ה חיפה", pts: 8 }, { name: "ירושלים", pts: 8 }];
  const res = [g("אילן", 52, 48, "ב״ה חיפה"), g("עדי", 48, 35, "ירושלים"), g("ב״ה חיפה", 43, 57, "עדי"), g("ירושלים", 42, 48, "ב״ה חיפה")];
  // ניצחונות: עדי 2, אילן 1, ב״ה חיפה 1, ירושלים 0. אילן לפני ב״ה חיפה בהפרש (+4 מול -12)
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "עדי,אילן,ב״ה חיפה,ירושלים");
});

t("three tied teams in a cycle: decided by point difference among them (real 15751 case)", () => {
  const st = [{ name: "צה״ל", pts: 7 }, { name: "מג׳ד", pts: 7 }, { name: "אריות", pts: 7 }];
  const res = [g("מג׳ד", 70, 60, "צה״ל"), g("צה״ל", 62, 60, "אריות"), g("אריות", 61, 58, "מג׳ד")];
  // כל אחת 3 נק׳. הפרש: מג׳ד +7, אריות +1, צה״ל -8
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "מג׳ד,אריות,צה״ל");
});

t("a subgroup still tied inside a bigger tie is re-ranked on its own games", () => {
  // ארבע קבוצות שוות. D מפסידה לכולן. A, B, C באותן נקודות ואותו הפרש מול כל הקבוצות,
  // ובין A ל-B: B ניצחה. לכן B לפני A, ו-C חולקת מקום רק אם אין הכרעה.
  const st = [{ name: "A", pts: 8 }, { name: "B", pts: 8 }, { name: "D", pts: 8 }];
  const res = [g("A", 60, 50, "D"), g("B", 60, 50, "D"), g("B", 55, 50, "A"), g("A", 55, 50, "D")];
  // A ו-B שני ניצחונות כל אחת; הפרש A +10, B +15
  assert.equal(order(T.applyIsraeliTiebreak(st, res)), "B,A,D");
  const res2 = [g("A", 60, 50, "D"), g("B", 60, 50, "D"), g("B", 55, 50, "A"), g("A", 55, 50, "B")];
  // A ו-B: 4 נק׳ והפרש +10 כל אחת, D 2. בין A ל-B ניצחון לכל אחת והפרש 0: חולקות מקום
  assert.equal(order(T.applyIsraeliTiebreak(st, res2)), "A,=B,D");
  const res3 = [g("A", 60, 50, "D"), g("B", 60, 50, "D"), g("B", 52, 50, "A"), g("A", 52, 50, "B"), g("B", 51, 50, "A"), g("A", 51, 50, "B")];
  assert.equal(order(T.applyIsraeliTiebreak(st, res3)), "A,=B,D");
  const res4 = [g("A", 60, 50, "D"), g("B", 61, 50, "D"), g("B", 50, 51, "A")];
  // A: 2+1... A ניצחה את D ואת B: 4 נק׳, B: 2+1=3, D: 2
  assert.equal(order(T.applyIsraeliTiebreak(st, res4)), "A,B,D");
  // תת-קבוצה: A ו-B שוות בנקודות במיני-טבלה של שלוש, ומוכרעות במפגש הישיר
  const st5 = [{ name: "A", pts: 8 }, { name: "B", pts: 8 }, { name: "C", pts: 8 }];
  const res5 = [g("A", 70, 50, "C"), g("C", 60, 50, "B"), g("B", 60, 50, "A"), g("B", 60, 50, "C")];
  // ניצחונות: B 2, A 1, C 1; הפרש A +10, C -20 → B, A, C
  assert.equal(order(T.applyIsraeliTiebreak(st5, res5)), "B,A,C");
  // ארבע קבוצות: A ו-B שוות במיני-טבלה (5 נק׳, הפרש +10), ומוכרעות במפגש הישיר ביניהן (A ניצחה)
  const st7 = [{ name: "B", pts: 8 }, { name: "A", pts: 8 }, { name: "C", pts: 8 }, { name: "D", pts: 8 }];
  const res7 = [g("A", 52, 50, "B"), g("A", 60, 50, "C"), g("D", 52, 50, "A"), g("B", 56, 50, "C"), g("B", 56, 50, "D")];
  assert.equal(order(T.applyIsraeliTiebreak(st7, res7)), "A,B,D,C");
});

// ---- חסימה של Loglig: עוצרים פניות ----
(async () => {
  const realFetch = global.fetch;
  let calls = 0;
  const store = {};
  const S2 = load("lib/syncSources.ts", {
    cheerio: {},
    "@/lib/season": { SEASON, logligQuery: () => "" },
    "@/lib/centralStore": {
      isCentralStoreConfigured: () => true,
      redisCommand: async (args) => { if (args[0] === "SET") store[args[1]] = args[2]; return args[0] === "GET" ? (store[args[1]] ?? null) : "OK"; }
    }
  });
  const warn = console.warn; console.warn = () => {};
  global.fetch = async () => { calls++; return new Response("<title>LogLig - גישה אוטומטית חסומה</title>", { status: 429 }); };
  try {
    assert.equal(await S2.fetchLogligTeamSports("15751", true), null);
    assert.equal(calls, 1);
    assert.ok(Number(store["wb_portal:loglig_block_until"]) > Date.now() + 5 * 3600 * 1000, "pause of about 6 hours is stored");
    assert.equal(await S2.fetchLogligTeamSports("15752", true), null);
    assert.equal(await S2.fetchLogligStandings("15753", true), null);
    assert.equal(await S2.fetchLogligGames("15753", true), null);
    assert.equal(calls, 1, "no further requests to Loglig while blocked, and no fallback to the old pages");
    assert.ok((await S2.logligBlockedUntil()) > Date.now());
    assert.ok(Math.abs(Date.now() - (await S2.logligLastBlockedAt())) < 60_000, "the time of the block is known");
    console.log("ok  a Loglig block (429) pauses all Loglig requests and is shared through the central store");
    n++;
  } finally {
    global.fetch = realFetch; console.warn = warn;
  }
  console.log(`${n} tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
