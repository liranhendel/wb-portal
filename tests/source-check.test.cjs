// בדיקת המקורות: POST לטורקיה, GET לצרפת, וסינון שלא פונה ל-Loglig
const assert = require("node:assert/strict");
const load = require("./helpers/load.cjs");
const R = load("app/api/source-check/route.ts", {
  "next/server": { NextResponse: { json: b => b } },
  "@/lib/season": { SEASON: { logligSeasonId: 1, spainCalendarUrl: "https://spain.example/cal", turkeyLeagueLink: "2026--2027-2-tsb-super-lig" } }
});
const get = qs => R.GET({ nextUrl: new URL("https://x.example/api/source-check" + qs) });

(async () => {
  const realFetch = global.fetch;
  let calls = [];
  global.fetch = async (url, init) => { calls.push({ url, init }); return new Response(url.includes("tbesf") ? '{"status":200,"puanTablosu":[]}' : "<title>x</title>", { status: 200 }); };
  try {
    const r = await get("?only=tr,FR");
    assert.equal(calls.length, 2);
    assert.ok(!calls.some(c => c.url.includes("loglig")), "a filtered check never contacts Loglig");
    const tr = calls.find(c => c.url.includes("tbesf"));
    assert.equal(tr.init.method, "POST");
    assert.ok(tr.init.body instanceof FormData);
    assert.equal(tr.init.body.get("data[link]"), "2026--2027-2-tsb-super-lig");
    assert.equal(tr.init.body.get("methodName"), "ligSezonBilgileri");
    assert.ok(!Object.keys(tr.init.headers).some(h => /content-type/i.test(h)), "fetch sets the multipart boundary itself");
    const fr = calls.find(c => c.url.includes("ffbb"));
    assert.equal(fr.init.method, undefined); assert.equal(fr.init.body, undefined);
    assert.deepEqual(r.results.map(x => x.hasData), [true, false]);
    calls = [];
    await get("");
    assert.equal(calls.length, 4, "no filter: every source once");
    console.log("ok  source check: POST form for Turkey, GET for France, ?only= filter");
  } finally { global.fetch = realFetch; }
})().catch(e => { console.error(e); process.exit(1); });
