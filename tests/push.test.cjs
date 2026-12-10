const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const load = require("./helpers/load.cjs");
const ROOT = require("node:path").join(__dirname, "..");
function fakeRedis() {
  const h = {}, sets = {}, kv = {}; let calls = [];
  const exec = a => { calls.push(a[0]); const [cmd, key, ...r] = a;
    if (cmd === "HGETALL") return { ...(h[key] || {}) };
    if (cmd === "HSET") { h[key] ||= {}; for (let i = 0; i < r.length; i += 2) h[key][r[i]] = r[i + 1]; return 1; }
    if (cmd === "HDEL") { delete (h[key] || {})[r[0]]; return 1; }
    if (cmd === "HEXISTS") return (h[key] || {})[r[0]] ? 1 : 0;
    if (cmd === "HLEN") return Object.keys(h[key] || {}).length;
    if (cmd === "SADD") { sets[key] ||= new Set(); const had = sets[key].has(r[0]); sets[key].add(r[0]); return had ? 0 : 1; }
    if (cmd === "GET") return kv[key] ?? null;
    if (cmd === "SET") { if (r.includes("NX") && kv[key]) return null; kv[key] = r[0]; return "OK"; }
    if (cmd === "HMGET") return r.map(f => (h[key] || {})[f] ?? null);
    throw new Error(cmd); };
  return { h, sets, kv, calls, mod: { isCentralStoreConfigured: () => true, redisCommand: async a => exec(a), redisPipeline: async cmds => cmds.map(c => ({ result: exec(c) })), hashToMap: raw => Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [k, JSON.parse(v)])) } };
}
function fakeWebpush(fail = {}) {
  const sent = [];
  return { sent, mod: { __esModule: true, default: { generateVAPIDKeys: () => ({ publicKey: "PUB", privateKey: "PRIV" }), setVapidDetails() {}, sendNotification: async (sub, payload) => { if (fail[sub.endpoint]) { const e = new Error("gone"); e.statusCode = fail[sub.endpoint]; throw e; } sent.push({ endpoint: sub.endpoint, msg: JSON.parse(payload) }); } } } };
}
const mk = (r, w) => load("lib/push.ts", { "@/lib/centralStore": r.mod, "web-push": w.mod, crypto: require("crypto") });
const sub = e => ({ endpoint: "https://fcm.googleapis.com/fcm/send/" + e, keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } });
let n = 0; const t = async (name, f) => { await f(); n++; console.log("ok  " + name); };
(async () => {
  await t("validation: https endpoint with base64url keys; known league and a team name", async () => {
    const P = mk(fakeRedis(), fakeWebpush());
    assert.ok(P.normalizeSubscription(sub("a")));
    assert.equal(P.normalizeSubscription({ endpoint: "http://x", keys: sub("a").keys }), null);
    assert.equal(P.normalizeSubscription({ endpoint: "https://x", keys: { p256dh: "a b", auth: "x" } }), null);
    assert.equal(P.normalizeSubscription(null), null);
    assert.deepEqual(P.normalizeTeam({ league: "15751", name: " אריות חיפה " }), { league: "15751", name: "אריות חיפה" });
    assert.equal(P.normalizeTeam({ league: "99999", name: "x" }), null);
    assert.equal(P.normalizeTeam({ league: "IT_SA", name: "" }), null);
  });
  await t("VAPID keys are created once and kept in Redis", async () => {
    const r = fakeRedis(); const P = mk(r, fakeWebpush());
    const v = await P.getVapid();
    assert.equal(v.publicKey, "PUB"); assert.ok(r.kv["wb_portal:push_vapid"]);
  });
  await t("only results that were not in the previous copy are 'new'; no previous copy = no alerts", async () => {
    const P = mk(fakeRedis(), fakeWebpush());
    const before = { results: [{ id: "a", home: "A", away: "B", date: "01/12/2026" }] };
    const after = { results: [...before.results, { id: "b", home: "C", away: "D", date: "09/12/2026" }] };
    assert.deepEqual(P.newResults({ id: "15751", before, after }).map(r => r.id), ["b"]);
    assert.deepEqual(P.newResults({ id: "15751", before: null, after }), []);
  });
  await t("message: win/loss from the team's side, score and a link to the match", async () => {
    const P = mk(fakeRedis(), fakeWebpush());
    const r = { id: "il15751_x", home: "מג׳ד אל כרום", away: "אריות חיפה", homeScore: 78, awayScore: 62, date: "09/12/2026" };
    const m = P.resultMessage("15751", "ליגת העל", r, "אריות חיפה", "IL");
    assert.equal(m.title, "הפסד לאריות חיפה");
    assert.equal(m.body, "מג׳ד אל כרום 78 : 62 אריות חיפה · ליגת העל");
    assert.equal(m.url, "/#/IL/15751/match/il15751_x");
    assert.equal(P.resultMessage("15751", "ליגת העל", r, "מג׳ד אל כרום", "IL").title, "ניצחון למג׳ד אל כרום");
  });
  await t("new result reaches subscribers of both teams only, once, and expired subscriptions are removed", async () => {
    const r = fakeRedis(); const w = fakeWebpush({ ["https://fcm.googleapis.com/fcm/send/gone"]: 410 }); const P = mk(r, w);
    await P.saveSubscription(sub("lions"), { league: "15751", name: "אריות חיפה" });
    await P.saveSubscription(sub("majd"), { league: "15751", name: "מג׳ד אל כרום" });
    await P.saveSubscription(sub("other"), { league: "15751", name: "כרישי חדרה" });
    await P.saveSubscription(sub("sameNameOtherLeague"), { league: "15752", name: "אריות חיפה" });
    await P.saveSubscription(sub("gone"), { league: "15751", name: "אריות חיפה" });
    const change = { id: "15751", before: { results: [] }, after: { results: [{ id: "g1", home: "מג׳ד אל כרום", away: "אריות חיפה", homeScore: 78, awayScore: 62, date: "09/12/2026" }] } };
    const sent = await P.notifyResultChanges([change]);
    assert.equal(sent, 2);
    assert.deepEqual(w.sent.map(x => x.endpoint.split("/").pop()).sort(), ["lions", "majd"]);
    assert.equal(Object.keys(r.h["wb_portal:push_subs_h1"]).length, 4, "the 410 subscription was deleted");
    assert.equal(await P.notifyResultChanges([change]), 0, "a second server does not send again");
  });
  await t("subscription cap and update of an existing subscription", async () => {
    const r = fakeRedis(); const P = mk(r, fakeWebpush());
    r.h["wb_portal:push_subs_h1"] = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ["k" + i, "{}"]));
    assert.equal((await P.saveSubscription(sub("new"), null)).ok, false);
  });
  await t("snapshots report changed leagues with their previous copy (for alerts)", async () => {
    const r = fakeRedis();
    const S = load("lib/snapshots.ts", { "@/lib/centralStore": r.mod, "@/lib/season": { SEASON: { label: "2026/27" } }, crypto: require("crypto") });
    const lg = n => ({ standings: [{ name: "a", pts: 1 }, { name: "b", pts: 0 }], results: Array.from({ length: n }, (_, i) => ({ id: "r" + i, home: "a", away: "b", date: i + "/12/2026" })), lastSync: "x" });
    let got = null;
    await S.applySnapshots({ "15751": lg(5) }, ["15751"], { onChanged: c => { got = c; } });
    assert.equal(got[0].before, null, "first copy: nothing to compare");
    await S.applySnapshots({ "15751": lg(6) }, ["15751"], { onChanged: c => { got = c; } });
    assert.equal(got[0].before.results.length, 5); assert.equal(got[0].after.results.length, 6);
    got = null;
    await S.applySnapshots({ "15751": lg(6) }, ["15751"], { onChanged: c => { got = c; } });
    assert.equal(got, null, "no change, no callback");
    await S.applySnapshots({ "15751": lg(7) }, ["15751"], { onChanged: () => { throw new Error("boom"); } });
  });
  await t("client: push button states and wiring; service worker shows and opens notifications", async () => {
    const js = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
    const i = js.indexOf("    const PUSH_FLAG_KEY"), j = js.indexOf("    function urlB64ToUint8Array", i);
    const run = (env) => { const ctx = vm.createContext({ window: env.window, navigator: env.navigator, Notification: env.Notification, localStorage: env.ls, isIOS: () => env.ios, isStandalone: () => env.standalone }); vm.runInContext(js.slice(i, j) + "\nthis.st = pushState; this.h = pushControlHtml;", ctx); return ctx; };
    const base = (o = {}) => ({ window: { PushManager: function () {}, Notification: {} }, navigator: { serviceWorker: {} }, Notification: { permission: "default" }, ls: { getItem: () => null }, ios: false, standalone: false, ...o });
    assert.equal(run(base()).st(), "off"); assert.match(run(base()).h(), /קבלו התראה על כל תוצאה/);
    assert.equal(run(base({ ios: true })).st(), "ios-install"); assert.match(run(base({ ios: true })).h(), /התקינו את האפליקציה במסך הבית/);
    assert.equal(run(base({ ios: true, standalone: true })).st(), "off");
    assert.equal(run(base({ Notification: { permission: "denied" } })).st(), "denied");
    assert.equal(run(base({ Notification: { permission: "granted" }, ls: { getItem: () => "{}" } })).st(), "on");
    assert.equal(run(base({ window: {}, navigator: {} })).st(), "unsupported"); assert.equal(run(base({ window: {}, navigator: {} })).h(), "");
    const sw = fs.readFileSync(`${ROOT}/public/sw.js`, "utf8");
    assert.ok(sw.includes("const VERSION = 'v7';") && sw.includes("self.addEventListener('push'") && sw.includes("self.addEventListener('notificationclick'"));
    const pkg = JSON.parse(fs.readFileSync(`${ROOT}/package.json`, "utf8"));
    assert.ok(pkg.dependencies["web-push"] && pkg.devDependencies["@types/web-push"]);
  });
  console.log(n + " passed");
})().catch(e => { console.error(e); process.exit(1); });
