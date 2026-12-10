import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
const i = src.indexOf("function renderMatchCenter()");
const j = src.indexOf("// ===================== DETAIL VIEW 2: TEAM PROFILE", i);
assert.ok(i > 0 && j > i);
const code = src.slice(i, j);

function el() {
  const cls = new Set();
  return { innerHTML: "", style: {}, dataset: {}, classList: { toggle(c, on) { (on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c); }, has: c => cls.has(c) }, addEventListener() {}, };
}
function mk({ game, isAdmin = false, video = "", sheet = false, leagueId = "15751", subTab = "resumen" }) {
  const els = {};
  const get = id => (els[id] ||= el());
  const btns = ["video", "estadisticas"].map(k => { const b = el(); b.dataset.matchSub = k; return b; });
  const state = { activeMatchId: game.id, activeMatchLeagueId: leagueId, leagueId, matchSubTab: subTab, isAdmin };
  const ctx = vm.createContext({
    state, console,
    document: { getElementById: get, querySelectorAll: sel => sel === ".match-sub-btn" ? btns : [] },
    getLeague: () => ({ id: leagueId, name: "ליגה", results: [game] }),
    getTeamColor: () => "#123456", renderTeamBadge: () => "<b></b>", esc: v => String(v), safeUrl: u => u,
    getMatchVideoUrl: () => video, extractYouTubeId: () => "", loadSavedScoresheets: () => sheet ? { [`${game.home}|${game.away}|${game.date}`]: {} } : {},
    renderMatchScoresheetPanel: () => {}, openVideoModal() {}, openTeamProfile() {}, isTechnicalResult: () => false, videoHostName: () => "",
  });
  vm.runInContext(code + "\nthis.__r = renderMatchCenter;", ctx);
  return { run: () => ctx.__r(), els, get: get, state, btns };
}
const G = { id: "g1", home: "א", away: "ב", homeScore: 60, awayScore: 50, date: "01/12", time: "20:00", venue: "x", source: "Loglig", qHome: [15, 15, 15, 15], qAway: [10, 10, 10, 20] };
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };

t("no video / no sheet / not admin: summary blocks gone, no tabs bar, no panels, hero still shows quarters", () => {
  const h = mk({ game: G }); h.run();
  const all = Object.values(h.els).map(e => e.innerHTML).join("\n");
  for (const w of ["יתרון שיא", "הרבע המכריע", "פער ברבע"]) assert.ok(!all.includes(w), w);
  assert.ok(h.get("matchSubTabsBar").classList.has("hidden"));
  assert.ok(h.get("matchSubVideo").classList.has("hidden"));
  assert.ok(h.get("matchSubEstadisticas").classList.has("hidden"));
  const hero = h.get("matchHeroCard").innerHTML;
  assert.ok(hero.includes("Q1") && hero.includes("Q4") && hero.includes("סופי"));
});
t("a game without quarters renders without throwing", () => {
  const g = { ...G }; delete g.qHome; delete g.qAway;
  const h = mk({ game: g }); h.run();
  assert.ok(h.get("matchHeroCard").innerHTML.includes("אין פירוט"));
});
t("with a video: opening on the old default 'resumen' lands on the video tab; single tab => no bar", () => {
  const h = mk({ game: G, video: "https://youtu.be/x" }); h.run();
  assert.equal(h.state.matchSubTab, "video");
  assert.ok(!h.get("matchSubVideo").classList.has("hidden"));
  assert.ok(h.get("matchSubTabsBar").classList.has("hidden"));
});
t("IL game with video and a decoded sheet: two tabs, bar shown, first tab video, switching to stats works", () => {
  const h = mk({ game: G, video: "https://youtu.be/x", sheet: true }); h.run();
  assert.ok(!h.get("matchSubTabsBar").classList.has("hidden"));
  assert.equal(h.state.matchSubTab, "video");
  h.state.matchSubTab = "estadisticas"; h.run();
  assert.ok(!h.get("matchSubEstadisticas").classList.has("hidden"));
  assert.ok(h.get("matchSubVideo").classList.has("hidden"));
  assert.ok(h.btns.find(b => b.dataset.matchSub === "estadisticas").classList.has("scored-tab-active"));
});
t("sheet only (IL): opens straight on player stats", () => {
  const h = mk({ game: G, sheet: true }); h.run();
  assert.equal(h.state.matchSubTab, "estadisticas");
  assert.ok(!h.get("matchSubEstadisticas").classList.has("hidden"));
});
t("admin without video/sheet: video + stats tabs (2) shown, starts on video", () => {
  const h = mk({ game: G, isAdmin: true }); h.run();
  assert.ok(!h.get("matchSubTabsBar").classList.has("hidden"));
  assert.equal(h.state.matchSubTab, "video");
});
t("non-IL league: stats tab never offered even with a sheet", () => {
  const h = mk({ game: G, sheet: true, leagueId: "esp1", video: "https://youtu.be/x" }); h.run();
  assert.equal(h.state.matchSubTab, "video");
  assert.ok(h.get("matchSubEstadisticas").classList.has("hidden"));
});
t("source/markup: no summary button, panel, grid, or key-block labels remain", () => {
  for (const w of ['data-match-sub="resumen"', "matchSubResumen", "matchKeysGrid", "יתרון שיא", "הרבע המכריע", "פער ברבע המכריע"]) assert.ok(!html.includes(w), w);
  assert.equal((html.match(/data-match-sub="/g) || []).length, 2);
});
console.log(n + " passed");
