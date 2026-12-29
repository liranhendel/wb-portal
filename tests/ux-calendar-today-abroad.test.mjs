import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const js = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
const block = (start, end) => { const i = js.indexOf(start), j = js.indexOf(end, i); assert.ok(i > 0 && j > i, start); return js.slice(i, j); };
const dayNum = dt => { const p = String(dt || '').split('/').map(Number); return (p.length === 3 && p.every(Number.isFinite)) ? p[2] * 10000 + p[1] * 100 + p[0] : NaN; };
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };

t("video host names: Facebook links are labelled, YouTube is not", () => {
  const ctx = vm.createContext({ URL });
  vm.runInContext(block("function videoHostName(url)", "function extractYouTubeId") + "\nthis.f = videoHostName;", ctx);
  assert.equal(ctx.f("https://www.facebook.com/share/v/19u6LgFweS/"), "פייסבוק");
  assert.equal(ctx.f("https://m.facebook.com/groups/1/permalink/2"), "פייסבוק");
  assert.equal(ctx.f("https://fb.watch/abc"), "פייסבוק");
  assert.equal(ctx.f("https://www.youtube.com/watch?v=x"), "");
  assert.equal(ctx.f("nonsense"), "");
});

t("possible broadcast pages: Majd and Ilan Haifa by team, Spivak hall live only, never over a real link", () => {
  let video = "";
  const ctx = vm.createContext({ getMatchVideoUrl: () => video, esc: x => String(x) });
  vm.runInContext(block("const IL_TEAM_BROADCASTS", "function extractYouTubeId") + "\nthis.p = possibleBroadcast; this.c = possibleBroadcastChip;", ctx);
  const majd = { home: "מג׳ד אל כרום", away: "חוסן ב״ש", venue: "מג׳ד אל כרום", ended: true };
  assert.equal(ctx.p(majd).host, "פייסבוק");
  assert.match(ctx.c(majd, true), /אולי צולם · פייסבוק/);
  assert.equal(ctx.p({ home: "x", away: "אילן חיפה", venue: "", ended: false }).host, "יוטיוב");
  const spivak = { home: "ארז ספיבק ר״ג", away: "חזי ראשל״צ", venue: "ספיבק רמת גן-רוקח 123 רמת גן", ended: false };
  assert.equal(ctx.p(spivak).host, "MyPlay");
  assert.match(ctx.c(spivak, false), /שידור אפשרי · MyPlay/);
  assert.equal(ctx.p({ ...spivak, ended: true }), null, "MyPlay is live only");
  assert.equal(ctx.p({ home: "a", away: "b", venue: "חיפה", ended: false }), null);
  video = "https://www.youtube.com/watch?v=abc";
  assert.equal(ctx.p(majd), null, "a real link wins");
});

t("calendar auto-jump: once per league entry, not when restoring history or a round is picked", () => {
  const calls = [];
  const ctx = vm.createContext({ state: { country: "IL", leagueId: "15751", selectedRound: "ALL", mainTab: "calendario", detailView: null }, nav: { restoring: false }, requestAnimationFrame: f => f(), jumpToToday: i => calls.push(i), Date });
  vm.runInContext(block("let calendarJumpKey = null", "function renderCalendario()") + "\nthis.a = autoJumpCalendar; this.r = rejumpCalendarIfRecent; this.reset = () => { calendarJumpKey = null; };", ctx);
  ctx.a(); ctx.a(); assert.deepEqual(calls, [true]);
  ctx.state.leagueId = "15752"; ctx.a(); assert.equal(calls.length, 2);
  ctx.reset(); ctx.nav.restoring = true; ctx.a(); assert.equal(calls.length, 2, "history restore keeps its scroll");
  ctx.reset(); ctx.nav.restoring = false; ctx.state.selectedRound = "3"; ctx.a(); assert.equal(calls.length, 2);
  ctx.reset(); ctx.state.selectedRound = "ALL"; ctx.a(); ctx.r(); assert.equal(calls.length, 4, "re-jump right after live data arrives");
});

t("current round = lowest round still to play, ignoring games postponed from older rounds (not a fixed 5)", () => {
  assert.ok(!js.includes("const isCurrent = (r === 5);"));
  assert.ok(js.includes("const isCurrent = (r === currentRound);"));
  const code = block("      const todayN = dayNum(israelTodayStr());\n      const lastPlayedRound", "\n\n      const rc = ");
  const ctx = vm.createContext({ dayNum, israelTodayStr: () => "10/12/2026", all: [
    { ended: true, roundNum: 6, date: "08/12/2026" }, { ended: false, roundNum: 2, date: "13/12/2026" }, { ended: false, roundNum: 7, date: "15/12/2026" }, { ended: false, roundNum: 6, date: "09/12/2026" }], rounds: [1, 2, 3, 4, 5, 6, 7] });
  vm.runInContext("{" + code + "\nthis.cr = currentRound;}", ctx);
  assert.equal(ctx.cr, 7, "the postponed round-2 game (13/12) and the late round-6 game (09/12, awaiting result) do not make an old round current");
  ctx.all = [...ctx.all, { ended: false, roundNum: 6, date: "11/12/2026" }];
  vm.runInContext("{" + code + "\nthis.cr = currentRound;}", ctx);
  assert.equal(ctx.cr, 6, "round 6 still has a game coming up");
  ctx.all = [{ ended: true, roundNum: 9, date: "01/03/2027" }];
  vm.runInContext("{" + code + "\nthis.cr = currentRound;}", ctx);
  assert.equal(ctx.cr, 7, "season over: last round");
});

t("shared rank: a team Loglig marks '-' shows the same number as the one above (default sort only)", () => {
  const code = block("      const isDefaultSort", "      tbody.innerHTML");
  const run = (sortCol, enriched) => { const ctx = vm.createContext({ state: { sortCol, sortDir: "desc" }, enriched }); vm.runInContext(code + "\nthis.r = displayRanks;", ctx); return Array.from(ctx.r); };
  const e = [{ name: "a" }, { name: "b", shared: true }, { name: "c" }, { name: "d", shared: true }, { name: "e", shared: true }];
  assert.deepEqual(run("pts", e), [1, 1, 3, 3, 3]);
  assert.deepEqual(run("w", e), [1, 2, 3, 4, 5]);
});

t("today strip shows only the selected league (Liran's decision, PR #37; do not bring back all leagues)", () => {
  const code = block("    function getTodayGames()", "    function todayRowHtml");
  const today = "12/12/2026";
  const L = id => ({ id, results: [{ date: today, home: id + "r", away: "x", homeScore: 1, awayScore: 0 }], upcoming: [{ date: today, time: "18:00", home: id + "h", away: id + "a" }, { date: "13/12/2026", time: "18:00", home: "n", away: "m" }] });
  const LEAGUES = { "15751": L("15751"), "15752": L("15752"), DE_RBBL1: L("DE_RBBL1") };
  const ctx = vm.createContext({ LEAGUES, state: { leagueId: "15752", country: "IL" }, dayNum, israelTodayStr: () => today });
  vm.runInContext(code + "\nthis.g = getTodayGames;", ctx);
  const g = Array.from(ctx.g());
  assert.deepEqual(g.map(x => x.lg.id), ["15752"]);
  assert.deepEqual(Array.from(g[0].rows, r => r.home).sort(), ["15752h", "15752r"], "today's result and today's game, not tomorrow's");
  ctx.state.leagueId = "nope";
  assert.equal(ctx.g().length, 0);
});

t("Israelis-abroad block: Fri/Sat/Sun, or a day with an Israeli game today or yesterday; collapsible and remembered", () => {
  const code = block("    function abroadRelevantToday()", "    const ABROAD_OPEN_KEY");
  const mk = (today, games = []) => {
    const ctx = vm.createContext({ COUNTRIES: { IL: { code: "IL", leagues: [] }, DE: { code: "DE", leagues: ["DE_RBBL1"] } },
      LEAGUES: { DE_RBBL1: { israeliPlayers: [{ name: "עמית ויגודה", team: "Hannover United" }], results: games, upcoming: [] } }, dayNum, israelTodayStr: () => today });
    vm.runInContext(code + "\nthis.f = abroadRelevantToday;", ctx);
    return ctx.f();
  };
  assert.equal(mk("11/12/2026"), true, "Friday");
  assert.equal(mk("12/12/2026"), true, "Saturday");
  assert.equal(mk("13/12/2026"), true, "Sunday");
  assert.equal(mk("15/12/2026"), false, "Tuesday, no games");
  assert.equal(mk("17/12/2026", [{ date: "16/12/2026", home: "Hannover United", away: "X" }]), true, "Thursday after a Wednesday game");
  assert.equal(mk("17/12/2026", [{ date: "16/12/2026", home: "Köln", away: "X" }]), false, "games without Israelis do not count");
  assert.ok(js.includes("wbp_abroad_open_v1") && js.includes("data-abroad-toggle"));
});

t("calendar round rail: one button per round, back-to-top, date groups carry their rounds", () => {
  assert.ok(html.includes('id="roundRail"'));
  assert.ok(js.includes('data-cal-rounds="${esc([...new Set(list.map(m => m.roundNum)'));
  assert.ok(js.includes("data-rail-top") && js.includes("data-rail-round"));
  assert.ok(js.includes("renderRoundRail(rounds, currentRound);"));
  assert.ok(js.includes("railEl.addEventListener('pointermove'") && html.includes("touch-none select-none"), "the rail can be dragged");
  assert.ok(js.includes("function railScrub(clientY)") && js.includes("behavior: 'instant'"), "dragging scrolls continuously, not round by round");
  assert.ok(js.includes("document.getElementById('roundRail').classList.add('hidden');"), "hidden outside the calendar");
});

t("round rail anchors: a date belongs to the round most of its games are in; postponed games do not pull a round back", () => {
  const code = block("    function mainRoundOf(list)", "    // נקודת העוגן של כל מחזור");
  const ctx = vm.createContext({});
  vm.runInContext(code + "\nthis.f = mainRoundOf;", ctx);
  assert.equal(ctx.f([{ roundNum: 2 }, { roundNum: 5 }, { roundNum: 5 }]), 5);
  assert.equal(ctx.f([{ roundNum: 2 }, { roundNum: 5 }]), 2, "tie: the lower round");
  assert.equal(ctx.f([{ roundNum: 0 }]), 0);
  assert.ok(js.includes("const top = Math.max(floor,"), "anchors never go back up the page");
  assert.ok(js.includes("cur + d * 0.28"), "the calendar glides to the target instead of jumping");
});

t("Israelis abroad: next game from today on, last result, Israel time, broadcast link, players grouped by team", () => {
  const code = block("    function teamLastAndNext(lg, team)", "    function renderAbroad(mobHome)");
  const IT = { id: "IT_SA", israeliPlayers: [{ name: "מאור לסרי", team: "Briantea" }, { name: "שי ברביבאי", team: "Vumbaca" }, { name: "נתן בוז׳נה", team: "Vumbaca" }],
    results: [{ date: "05/12/2026", home: "Vumbaca", away: "X", homeScore: 70, awayScore: 60 }, { date: "28/11/2026", home: "Y", away: "Vumbaca", homeScore: 80, awayScore: 50 }],
    upcoming: [{ date: "07/11/2026", time: "19:30", home: "Vumbaca", away: "Padova" }, { date: "12/12/2026", time: "14:30", home: "Vumbaca", away: "Stefano", videoUrl: "https://www.youtube.com/watch?v=abc" }] };
  const ctx = vm.createContext({ COUNTRIES: { IL: { code: "IL", leagues: [] }, IT: { code: "IT", leagues: ["IT_SA"] } }, LEAGUES: { IT_SA: IT }, LEAGUE_TZ: { IT: "Europe/Rome" },
    dayNum, israelTodayStr: () => "10/12/2026", localToIsraelTime: () => "15:30", formatHebrewDate: d => "יום שבת · " + d, safeUrl: u => u, esc: v => String(v), renderTeamBadge: () => "", flagSvg: () => "" });
  vm.runInContext(code + "\nthis.rows = abroadRowsHtml; this.tl = teamLastAndNext;", ctx);
  const v = ctx.tl(IT, "Vumbaca");
  assert.equal(v.next.date, "12/12/2026", "the postponed 07/11 game is not 'next'");
  assert.equal(v.last.date, "05/12/2026");
  const h = ctx.rows();
  assert.match(h, /שי ברביבאי, נתן בוז׳נה/);
  assert.match(h, /15:30 בישראל/);
  assert.match(h, /מול Stefano \(בית\)/);
  assert.match(h, /▶ שידור/);
  assert.match(h, /ניצחון <span dir="ltr" class="tabular-nums">70–60/);
  assert.equal((h.match(/data-abroad-team=/g) || []).length, 2);
});

t("share text + link that opens the match center", () => {
  const ctx = vm.createContext({ location: { origin: "https://wheelchair-basketball.vercel.app" }, encodeURIComponent });
  vm.runInContext(block("    function matchShareText(g, l)", "    async function shareMatchResult") + "\nthis.f = matchShareText;", ctx);
  const r = ctx.f({ id: "il15751_מג׳ד_אל_כרום_אריות_חיפה_09_12_2026", home: "מג׳ד אל כרום", away: "אריות חיפה", homeScore: 78, awayScore: 62, date: "09/12/2026" }, { id: "15751", name: "ליגת העל" });
  assert.equal(r.text, "🏀 מג׳ד אל כרום 78 : 62 אריות חיפה\nליגת העל · 09/12/2026");
  assert.ok(r.url.startsWith("https://wheelchair-basketball.vercel.app/#/IL/15751/match/il15751_"));
  const r2 = ctx.f({ id: "it_x", home: "A", away: "B", homeScore: 1, awayScore: 2, date: "d" }, { id: "IT_SA", country: "IT", name: "Serie A" });
  assert.ok(r2.url.includes("/#/IT/IT_SA/match/it_x"));
});

t("deep link: retried once after live data, only if the visitor has not moved", () => {
  const code = block("    function applyPendingDeepLink()", "    function syncHistory()");
  let renders = 0; let key = "tab|clasificacion";
  const state = { detailView: null };
  const ctx = vm.createContext({ nav: { pendingDeep: { n: { d: "match" }, key: "tab|clasificacion" } }, navKey: () => key, navSnapshot: () => ({}), applyNav: () => { state.detailView = "match"; return true; }, state, renderAll: () => renders++, window: { scrollTo() {} } });
  vm.runInContext(code + "\nthis.f = applyPendingDeepLink;", ctx);
  assert.equal(ctx.f(), true); assert.equal(renders, 1); assert.equal(ctx.nav.pendingDeep, null);
  assert.equal(ctx.f(), false, "only once");
  ctx.nav.pendingDeep = { n: { d: "match" }, key: "tab|clasificacion" }; key = "tab|calendario"; state.detailView = null;
  assert.equal(ctx.f(), false); assert.equal(renders, 1, "visitor moved on: no jump");
});

t("markup and wiring", () => {
  assert.ok(html.includes('<section id="abroadSection" class="hidden" aria-label="ישראלים באירופה"></section>'));
  assert.ok(js.includes("if (!applyPendingDeepLink()) rejumpCalendarIfRecent();"));
  assert.ok(js.includes("renderAbroad(mobHome);"));
  assert.ok(js.includes("document.getElementById('mcShareBtn')?.addEventListener('click', () => shareMatchResult(g, l));"));
  const v = JSON.parse(fs.readFileSync(`${ROOT}/data/videos.json`, "utf8"));
  assert.deepEqual(Object.keys(v), ["_comment"]);
  assert.ok(fs.readFileSync(`${ROOT}/lib/leaguesPayload.ts`, "utf8").includes("applyIsraeliTiebreak(s, g.results)"), "shared ranks come from the server tiebreak");
});
console.log(n + " passed");
