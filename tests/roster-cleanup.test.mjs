import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const cut = (a, b) => { const i = src.indexOf(a); const j = src.indexOf(b, i); assert.ok(i > 0 && j > i, a); return src.slice(i, j); };
const code = [
  cut("function loadSavedRosters", "function normPlayerName"),
  cut("function normPlayerName", "function getTeamRoster"),
  cut("function getTeamRoster", "function aggregateLeaguePlayerStats"),
  cut("let _didSyncLocalToCentral", "function pushCentralPortalItem"),
].join("\n");

const REAL = {
  "בית הלוחם חיפה": [{ name: "ריזיק סאלח" }, { name: "אורן" }],
  "מג׳ד אל כרום": [{ name: "אחמד חג'אזי" }],
  "(עתודה) אלון ספיבק ר״ג": [{ name: "שחי ירון" }],
  "15751::חזי ראשל״צ": [{ name: "נסים נגר" }],
  "15751::מג׳ד אל כרום": [{ name: "מרי סילברמן" }, { name: "אחמד חג'אזי" }],
  "official::15752::(עתודה) אלון ספיבק ר״ג": [{ name: "אברהם קדוש" }],
};
function mk({ admin = true, configured = true, failOn = null, localRosters = {}, central = REAL } = {}) {
  const store = { wb_team_rosters_v1: JSON.stringify(localRosters) };
  const posts = [], alerts = [], pushes = [];
  let renders = 0;
  const ctx = vm.createContext({
    state: { leagueId: "15752", isAdmin: admin },
    CENTRAL_ROSTERS: JSON.parse(JSON.stringify(central)), CENTRAL_SCORESHEETS: {}, CENTRAL_VIDEOS: {},
    CENTRAL_STORE_CONFIGURED: configured, ROSTERS_STORAGE_KEY: "wb_team_rosters_v1", SCORESHEET_STORAGE_KEY: "s", 
    SEEDED_ROSTERS: { "15752::בית הלוחם חיפה": [{ name: "ריזיק סאלח", classification: "4.5" }] }, LIVE_TEAM_ROSTERS: {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    fetch: async (url, opts) => {
      const b = JSON.parse(opts.body); posts.push(b);
      if (failOn && b.key === failOn) return { status: 401, ok: false, json: async () => ({ ok: false }) };
      return { status: 200, ok: true, json: async () => ({ ok: true, configured: true }) };
    },
    alert: m => alerts.push(m), renderAll: () => { renders++; }, updateAdminUiBadge: () => {},
    pushCentralPortalItem: (kind, key, value) => pushes.push({ kind, key }),
    setTimeout: f => { f(); return 1; },
    console, JSON, Object, Array, Map, Promise, String, Number, Math,
  });
  vm.runInContext(code + `
this.__a = { getTeamRoster, getOfficialRoster, isLegacyDecodedRosterKey, cleanupLegacyDecodedRosters, syncLocalToCentralIfAdmin, loadSavedRosters, get central() { return CENTRAL_ROSTERS; } };`, ctx);
  return { ctx, a: ctx.__a, store, posts, alerts, pushes, get renders() { return renders; } };
}
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };
const names = l => Array.from(l, p => p.name);

await t("legacy key detector picks exactly the 3 plain team-name keys of the real data", () => {
  const h = mk();
  const legacy = Object.keys(REAL).filter(h.a.isLegacyDecodedRosterKey);
  assert.deepEqual(legacy, ["בית הלוחם חיפה", "מג׳ד אל כרום", "(עתודה) אלון ספיבק ר״ג"]);
  assert.equal(h.a.isLegacyDecodedRosterKey(""), false);
  assert.equal(h.a.isLegacyDecodedRosterKey(null), false);
});
await t("team roster no longer includes the plain-key decoded names (בית הלוחם: back to the official 1 name)", () => {
  const h = mk();
  assert.deepEqual(names(h.a.getTeamRoster("בית הלוחם חיפה", "15752")), ["ריזיק סאלח"]);
});
await t("a scoped (JSON-imported) saved roster is still used", () => {
  const h = mk();
  assert.deepEqual(names(h.a.getTeamRoster("חזי ראשל״צ", "15751")), ["נסים נגר"]);
  assert.deepEqual(names(h.a.getTeamRoster("מג׳ד אל כרום", "15751")), ["מרי סילברמן", "אחמד חג'אזי"]);
});
await t("an edited official roster stays exclusive and the old plain key can never leak back after reset", () => {
  const h = mk();
  assert.deepEqual(names(h.a.getTeamRoster("(עתודה) אלון ספיבק ר״ג", "15752")), ["אברהם קדוש"]);
  delete h.a.central["official::15752::(עתודה) אלון ספיבק ר״ג"];
  assert.deepEqual(names(h.a.getTeamRoster("(עתודה) אלון ספיבק ר״ג", "15752")), [], "no seeded roster in this mock, and the polluted plain key is ignored");
});
await t("admin cleanup deletes exactly the 3 legacy keys (kind roster, value null) and nothing else", async () => {
  const h = mk({ localRosters: { "בית הלוחם חיפה": [{ name: "x" }], "15751::חזי ראשל״צ": [{ name: "נסים נגר" }] } });
  await h.a.cleanupLegacyDecodedRosters();
  assert.deepEqual(h.posts.map(p => p.key), ["בית הלוחם חיפה", "מג׳ד אל כרום", "(עתודה) אלון ספיבק ר״ג"]);
  assert.ok(h.posts.every(p => p.kind === "roster" && p.value === null));
  assert.deepEqual(Object.keys(h.a.central).sort(), ["15751::חזי ראשל״צ", "15751::מג׳ד אל כרום", "official::15752::(עתודה) אלון ספיבק ר״ג"].sort());
  const local = JSON.parse(h.store.wb_team_rosters_v1);
  assert.deepEqual(Object.keys(local), ["15751::חזי ראשל״צ"], "local mirror: legacy key gone, scoped kept");
  assert.equal(h.alerts.length, 1);
  assert.ok(h.alerts[0].includes("נוקו 3"));
  assert.equal(h.renders, 1);
});
await t("cleanup is idempotent: a second run does nothing", async () => {
  const h = mk();
  await h.a.cleanupLegacyDecodedRosters();
  const before = h.posts.length;
  await h.a.cleanupLegacyDecodedRosters();
  assert.equal(h.posts.length, before);
  assert.equal(h.alerts.length, 1);
});
await t("non-admin, or store not configured: no requests at all", async () => {
  const a = mk({ admin: false }); await a.a.cleanupLegacyDecodedRosters(); assert.equal(a.posts.length, 0);
  const b = mk({ configured: false }); await b.a.cleanupLegacyDecodedRosters(); assert.equal(b.posts.length, 0);
  const c = mk({ configured: null }); await c.a.cleanupLegacyDecodedRosters(); assert.equal(c.posts.length, 0);
  assert.equal(a.alerts.length + b.alerts.length + c.alerts.length, 0);
});
await t("a failure (expired login) stops the run, keeps what failed, and reports only what was removed", async () => {
  const h = mk({ failOn: "מג׳ד אל כרום" });
  await h.a.cleanupLegacyDecodedRosters();
  assert.deepEqual(h.posts.map(p => p.key), ["בית הלוחם חיפה", "מג׳ד אל כרום"], "stopped at the failure");
  assert.ok("מג׳ד אל כרום" in h.a.central && "(עתודה) אלון ספיבק ר״ג" in h.a.central);
  assert.ok(!("בית הלוחם חיפה" in h.a.central));
  assert.ok(h.alerts[0].includes("נוקו 1"));
});
await t("two simultaneous calls run once (admin check + footer login)", async () => {
  const h = mk();
  await Promise.all([h.a.cleanupLegacyDecodedRosters(), h.a.cleanupLegacyDecodedRosters()]);
  assert.equal(h.posts.length, 3);
  assert.equal(h.alerts.length, 1);
});
await t("local→central migration never pushes a legacy plain key (it would undo the cleanup)", () => {
  const h = mk({ central: {}, localRosters: { "בית הלוחם חיפה": [{ name: "x" }], "15751::חזי ראשל״צ": [{ name: "נסים נגר" }] } });
  h.a.syncLocalToCentralIfAdmin();
  assert.deepEqual(h.pushes.filter(p => p.kind === "roster").map(p => p.key), ["15751::חזי ראשל״צ"]);
});
await t("source: decode commit and manual player edit no longer save rosters; only JSON imports do", () => {
  const calls = [...src.matchAll(/saveTeamRoster\(([^)]*)\)/g)].map(m => m[1]);
  assert.equal(calls.filter(c => !c.includes("${l.id}::")).filter(c => !c.startsWith("teamName, players")).length, 0, JSON.stringify(calls));
  assert.equal(calls.filter(c => c.includes("${l.id}::")).length, 4);
});
console.log(n + " passed");
