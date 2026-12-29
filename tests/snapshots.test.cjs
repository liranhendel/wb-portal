const assert = require("node:assert/strict");
const load = require("./helpers/load.cjs");
const ROOT = require("node:path").join(__dirname, "..");
function makeRedis() {
  const hashes = {}; let calls = 0;
  const hset = (k, ...fv) => { hashes[k] ||= {}; for (let i = 0; i < fv.length; i += 2) hashes[k][fv[i]] = fv[i + 1]; };
  const exec = (args) => {
    calls++;
    const [cmd, key, ...rest] = args;
    if (cmd === "HGETALL") return hashes[key] ? { ...hashes[key] } : {};
    if (cmd === "HMGET") return rest.map(f => (hashes[key] || {})[f] ?? null);
    if (cmd === "HSET") { hset(key, ...rest); return rest.length / 2; }
    throw new Error("unexpected " + cmd);
  };
  return { hashes, get calls() { return calls; },
    mod: { isCentralStoreConfigured: () => true, redisCommand: async a => exec(a), redisPipeline: async cmds => cmds.map(c => ({ result: exec(c) })),
      hashToMap: raw => Object.fromEntries(Object.entries(raw || {}).map(([k, v]) => [k, JSON.parse(v)])) } };
}
const mk = (redis) => load("lib/snapshots.ts", { "@/lib/centralStore": redis.mod, "@/lib/season": { SEASON: { label: "2026/27" } }, crypto: require("crypto") });
const lg = (n = 21, teams = 9) => ({ standings: Array.from({ length: teams }, (_, i) => ({ name: "t" + i, pts: 10 - i })), results: Array.from({ length: n }, (_, i) => ({ id: "r" + i })), upcoming: [{ home: "a", away: "b" }], lastSync: "x" });
let n = 0; const t = async (name, f) => { await f(); n++; console.log("ok  " + name); };
(async () => {
  await t("first good fetch is live and saved; nothing written again while data does not change", async () => {
    const r = makeRedis(); const S = mk(r);
    const leagues = { "15751": lg() };
    const st = await S.applySnapshots(leagues, ["15751"], { now: new Date("2026-12-10T10:00:00Z") });
    assert.equal(st[0].state, "live"); assert.equal(leagues["15751"].updatedAt, "2026-12-10T10:00:00.000Z");
    assert.ok(r.hashes["wb_portal:league_snap_data:2026_27"]["15751"]);
    const calls = r.calls;
    await S.applySnapshots({ "15751": lg() }, ["15751"], { now: new Date("2026-12-10T10:10:00Z") });
    assert.equal(r.calls - calls, 1, "only the meta read, no writes");
  });
  await t("a failed source serves the last good copy, marked stale with its time and reason", async () => {
    const r = makeRedis(); const S = mk(r);
    await S.applySnapshots({ ES_SL: lg(24, 8) }, ["ES_SL"], { now: new Date("2026-12-10T10:00:00Z") });
    const leagues = {};
    const st = await S.applySnapshots(leagues, ["ES_SL"], { now: new Date("2026-12-10T12:00:00Z") });
    assert.equal(st[0].state, "stale"); assert.equal(st[0].reason, "המקור לא החזיר נתונים");
    assert.equal(leagues.ES_SL.stale, true); assert.equal(leagues.ES_SL.results.length, 24);
    assert.equal(leagues.ES_SL.updatedAt, "2026-12-10T10:00:00.000Z");
    const meta = JSON.parse(r.hashes["wb_portal:league_snap_meta:2026_27"].ES_SL);
    assert.equal(meta.lastFailReason, "המקור לא החזיר נתונים");
  });
  await t("a sudden drop in results (page structure changed) is not trusted", async () => {
    const r = makeRedis(); const S = mk(r);
    await S.applySnapshots({ IT_SA: lg(29, 10) }, ["IT_SA"]);
    const leagues = { IT_SA: lg(6, 10) };
    const st = await S.applySnapshots(leagues, ["IT_SA"]);
    assert.equal(st[0].state, "stale"); assert.match(st[0].reason, /ירידה חשודה במספר התוצאות \(6 במקום 29\)/);
    assert.equal(leagues.IT_SA.results.length, 29);
  });
  await t("an admin fresh refresh accepts the drop (new season) and replaces the copy", async () => {
    const r = makeRedis(); const S = mk(r);
    await S.applySnapshots({ IT_SA: lg(29, 10) }, ["IT_SA"]);
    const leagues = { IT_SA: lg(6, 10) };
    const st = await S.applySnapshots(leagues, ["IT_SA"], { trustFresh: true });
    assert.equal(st[0].state, "live"); assert.equal(leagues.IT_SA.results.length, 6);
    assert.equal(JSON.parse(r.hashes["wb_portal:league_snap_meta:2026_27"].IT_SA).results, 6);
  });
  await t("no copy and no data: the league is dropped so the page keeps its built-in data", async () => {
    const r = makeRedis(); const S = mk(r);
    const leagues = { "15752": { lastSync: "x", standings: [] } };
    const st = await S.applySnapshots(leagues, ["15752"]);
    assert.equal(st[0].state, "missing"); assert.ok(!("15752" in leagues));
  });
  await t("standings but no results list (games fetch failed) counts as a failure", async () => {
    assert.equal(mk(makeRedis()).freshProblem({ standings: [{}] }, undefined), "אין לוח תוצאות");
    assert.equal(mk(makeRedis()).freshProblem({ standings: [{}], results: [] }, undefined), null, "season start with no games yet is fine");
  });
  await t("without a central store everything is live and nothing breaks", async () => {
    const S = load("lib/snapshots.ts", { "@/lib/centralStore": { isCentralStoreConfigured: () => false, redisCommand: async () => { throw new Error("no"); }, redisPipeline: async () => { throw new Error("no"); }, hashToMap: () => ({}) }, "@/lib/season": { SEASON: { label: "2026/27" } }, crypto: require("crypto") });
    const leagues = { DE_RBBL1: lg(28, 9) };
    const st = await S.applySnapshots(leagues, ["DE_RBBL1", "ES_SL"]);
    assert.deepEqual(st.map(s => s.state), ["live", "missing"]);
  });
  await t("redis errors on write never fail the request", async () => {
    const r = makeRedis(); r.mod.redisPipeline = async () => { throw new Error("down"); };
    const st = await mk(r).applySnapshots({ "15751": lg() }, ["15751"]);
    assert.equal(st[0].state, "live");
  });
  await t("known quarters are read from the last copies; read errors give {}", async () => {
    const r = makeRedis(); const S = mk(r);
    const body = { standings: [{ name: "a", pts: 1 }], results: [
      { id: "g1", homeScore: 50, awayScore: 40, qHome: [10, 10, 15, 15], qAway: [10, 10, 10, 10] },
      { id: "g2", homeScore: 20, awayScore: 0, qHome: null, qAway: null }
    ] };
    r.hashes["wb_portal:league_snap_data:2026_27"] = { "15751": JSON.stringify(body) };
    const k = await S.readKnownQuarters(["15751", "15752"]);
    assert.deepEqual(Object.keys(k), ["g1"]);
    assert.equal(k.g1.hs, 50);
    r.mod.redisCommand = async () => { throw new Error("down"); };
    assert.deepEqual(await mk(r).readKnownQuarters(["15751"]), {});
  });
  await t("snapshot bodies are read by league id; missing, corrupt and failed reads are skipped", async () => {
    const r = makeRedis(); const S = mk(r);
    r.hashes["wb_portal:league_snap_data:2026_27"] = { "15751": JSON.stringify({ upcoming: [{ home: "a", away: "b", date: "09/12/2026" }] }), ES_SL: "{not json" };
    const b = await S.readSnapshotBodies(["15751", "15752", "ES_SL"]);
    assert.deepEqual(Object.keys(b), ["15751"]);
    assert.equal(b["15751"].upcoming[0].date, "09/12/2026");
    r.mod.redisCommand = async () => { throw new Error("down"); };
    assert.deepEqual(await mk(r).readSnapshotBodies(["15751"]), {});
    assert.deepEqual(await S.readSnapshotBodies([]), {});
  });
  await t("leagues not fetched on purpose (Loglig once a day) are served from the copy, stale only if the last daily check failed", async () => {
    const r = makeRedis(); const S = mk(r);
    const body = { standings: [{ name: "a", pts: 1 }], results: [{ id: "g1" }], upcoming: [] };
    r.hashes["wb_portal:league_snap_data:2026_27"] = { "15751": JSON.stringify(body), "15752": JSON.stringify(body) };
    r.hashes["wb_portal:league_snap_meta:2026_27"] = {
      "15751": JSON.stringify({ lastOkAt: "2026-12-19T21:30:00Z", changedAt: "2026-12-19T21:30:00Z", hash: "x", standings: 1, results: 1, upcoming: 0 }),
      "15752": JSON.stringify({ lastOkAt: "2026-12-17T21:30:00Z", changedAt: "2026-12-17T21:30:00Z", hash: "x", standings: 1, results: 1, upcoming: 0, lastFailAt: "2026-12-19T21:30:00Z", lastFailReason: "המקור לא החזיר נתונים" })
    };
    const leagues = {};
    const before = r.calls;
    const st = await S.applySnapshots(leagues, ["15751", "15752"], { fromSnapshot: ["15751", "15752"], now: new Date("2026-12-20T10:00:00Z") });
    assert.equal(leagues["15751"].stale, undefined);
    assert.equal(leagues["15751"].updatedAt, "2026-12-19T21:30:00Z");
    assert.equal(leagues["15752"].stale, true, "last daily check failed");
    assert.deepEqual(st.map(x => x.state), ["live", "stale"]);
    assert.equal(r.calls - before, 2, "only reads (meta + copies), nothing written for leagues that were not fetched");
  });
  console.log(n + " passed");
})().catch(e => { console.error(e); process.exit(1); });
