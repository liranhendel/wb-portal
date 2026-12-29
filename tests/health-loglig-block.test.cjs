// חסימה ידועה של Loglig היא אזהרה בלבד בבדיקה היומית; כל תקלה אחרת עדיין מכשילה אותה
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const load = require("./helpers/load.cjs");
const ROOT = path.join(__dirname, "..");
const IDS = ["15751", "15752", "15753", "ES_SL", "IT_SA", "DE_RBBL1"];
const ago = h => new Date(Date.now() - h * 36e5).toISOString();
const FRESH = { lastOkAt: ago(2) };
const FAILED = { lastOkAt: ago(278), lastFailAt: ago(12), lastFailReason: "המקור לא החזיר נתונים" };

const health = ({ il = FAILED, es = FRESH, blockedHoursAgo = null, configured = true }) => load("app/api/health/route.ts", {
  "next/server": { NextResponse: { json: b => b } },
  "@/lib/centralStore": { isCentralStoreConfigured: () => configured },
  "@/lib/leaguesPayload": { ALL_LEAGUE_IDS: IDS, applyStoredManualResults: () => {}, israelDate: () => "29/12/2026" },
  "@/lib/overdue": load("lib/overdue.ts", {}),
  "@/lib/snapshots": {
    readSnapshotMeta: async () => ({ "15751": il, "15752": il, "15753": il, ES_SL: es, IT_SA: FRESH, DE_RBBL1: FRESH }),
    readSnapshotBodies: async () => ({})
  },
  "@/lib/season": { SEASON: { label: "x" } },
  "@/lib/syncSources": { logligBlockedUntil: async () => 0, logligLastBlockedAt: async () => (blockedHoursAgo === null ? 0 : Date.now() - blockedHoursAgo * 36e5) }
}).GET();
const known = b => b.leagues.filter(l => l.knownBlock).map(l => l.id);

(async () => {
  const cases = {
    "blocked by Loglig": [await health({ blockedHoursAgo: 12 }), 0],
    "Loglig failed for another reason": [await health({}), 1],
    "the block is old (the sync stopped running)": [await health({ blockedHoursAgo: 40 }), 1],
    "blocked, and Spain is broken too": [await health({ blockedHoursAgo: 12, es: FAILED }), 1],
    "everything is fresh": [await health({ il: FRESH }), 0],
    "the central store is not connected": [await health({ il: FRESH, configured: false }), 1]
  };
  const get = k => cases[k][0];
  assert.deepEqual(known(get("blocked by Loglig")), ["15751", "15752", "15753"]);
  assert.equal(get("blocked by Loglig").ok, false, "ok still reports freshness");
  assert.deepEqual(known(get("Loglig failed for another reason")), []);
  assert.deepEqual(known(get("the block is old (the sync stopped running)")), []);
  assert.deepEqual(known(get("blocked, and Spain is broken too")), ["15751", "15752", "15753"], "never a non-Loglig league");
  assert.deepEqual(known(get("everything is fresh")), []);
  console.log("ok  only a recent Loglig block marks the Israeli leagues as knownBlock");

  const waiting = structuredClone(get("blocked by Loglig"));
  waiting.overdueOk = false;
  waiting.leagues[0].overdue = { waiting: [{ home: "a", away: "b", date: "23/12/2026", daysLate: 6 }], postponed: [] };
  cases["blocked, and a result is missing"] = [waiting, 1];
  const old = structuredClone(get("Loglig failed for another reason"));
  old.leagues.forEach(l => delete l.knownBlock);
  cases["an older server without knownBlock"] = [old, 1];

  // הסקריפט האמיתי של ה-workflow, עם curl מדומה. צריך jq (יש ב-GitHub Actions)
  if (spawnSync("jq", ["--version"]).status !== 0) { console.log("skip  workflow script: jq is not installed"); return; }
  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/health.yml"), "utf8");
  const script = wf.slice(wf.indexOf("run: |\n") + 7).split("\n").map(l => l.replace(/^ {10}/, "")).join("\n");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "health-"));
  try {
    for (const [name, [body, code]] of Object.entries(cases)) {
      fs.writeFileSync(path.join(dir, "body.json"), JSON.stringify(body));
      const r = spawnSync("bash", ["-e", "-c", `curl() { cat body.json; }\n${script}`], { cwd: dir, encoding: "utf8" });
      assert.equal(r.status, code, `${name}: ${r.stdout}${r.stderr}`);
      assert.equal(r.stdout.includes("::error::"), code === 1, name);
      assert.equal(r.stdout.includes("::warning::"), body.leagues.some(l => l.knownBlock), name);
      console.log(`ok  workflow ${code ? "fails" : "passes"}: ${name}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exit(1); });
