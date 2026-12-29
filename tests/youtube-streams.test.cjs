// דף /streams של יוטיוב במבנה lockupViewModel, בכל הערוצים: תאריכים גסים, שידורים מתוזמנים וחיים, ומיזוג עם ה-RSS
const assert = require("node:assert/strict");
const load = require("./helpers/load.cjs");
// ב-CI מותקן רק TypeScript, ולכן במקום cheerio יש כאן קורא מינימלי של ה-RSS (entry ושדות הטקסט שלו)
const cheerio = { load: xml => {
  const text = t => { const o = { text: () => t, first: () => o }; return o; };
  return sel => typeof sel === "string"
    ? { each: f => (sel === "entry" ? xml.match(/<entry>[\s\S]*?<\/entry>/g) || [] : []).forEach((e, i) => f(i, { e })) }
    : { find: q => text(new RegExp("<(?:yt:)?" + q.split(/[, ]+/).pop() + ">([^<]*)<").exec(sel.e)?.[1] || "") };
} };
const S = load("lib/syncSources.ts", {
  "@/lib/season": { SEASON: {} },
  "@/lib/centralStore": { isCentralStoreConfigured: () => false, redisCommand: async () => null },
  cheerio
});
let n = 0; const t = async (name, f) => { await f(); n++; console.log("ok  " + name); };

const DAY = 864e5, day = s => s?.slice(0, 10);
const item = (id, title, when, badge = "1:30:00") => ({ lockupViewModel: { contentId: id.padEnd(11, "x"), contentImage: { o: [{ thumbnailBadgeViewModel: { text: badge } }] }, metadata: { lockupMetadataViewModel: { title: { content: title }, metadata: { rows: [{ text: { content: "1K views" } }, { text: { content: when } }] } } } } });
const page = items => `<script>var ytInitialData = ${JSON.stringify({ c: items })};</script>`;
const NOW = new Date("2026-12-29T12:00:00Z");
const parse = (when, badge) => S.parseStreamLockups(page([item("a", "A vs B", when, badge)]), "s", NOW)[0];
const url = id => `https://www.youtube.com/watch?v=${id.padEnd(11, "x")}`;
const game = (home, away, date) => ({ id: home, round: 1, date, time: "", home, away, homeScore: 1, awayScore: 2, venue: "", source: "", qHome: null, qAway: null });
const match = (g, v, fixtures) => S.attachAutoVideosToResults([g], v, { fixtures }).results[0].videoUrl;

/** מריץ את הסריקה המלאה כשרק לערוץ אחד יש תוכן */
const discover = async (handle, streams, rss = []) => {
  const real = global.fetch, ch = S.AUTO_VIDEO_CHANNELS.find(c => c.handle === handle);
  assert.ok(ch.channelId, handle);
  global.fetch = async u => {
    u = String(u);
    if (u.endsWith(`/${handle}/streams`)) return new Response(page(streams));
    if (u.endsWith(`channel_id=${ch.channelId}`)) return new Response(`<feed xmlns:yt="y">${rss.map(([id, title, at]) => `<entry><yt:videoId>${id.padEnd(11, "x")}</yt:videoId><title>${title}</title><published>${at}</published></entry>`).join("")}</feed>`);
    return new Response("", { status: 404 });
  };
  try { return await S.discoverAutoVideos(); } finally { global.fetch = real; }
};

(async () => {
  await t("months and years are a range, not a missing date", () => {
    const mo = parse("Streamed 1mo ago"), y = parse("Streamed 5y ago");
    assert.deepEqual([day(mo.publishedFrom), day(mo.publishedAt)], ["2026-10-28", "2026-12-01"]);
    assert.ok(Date.parse(y.publishedAt) <= NOW - 5 * 365 * DAY);
    assert.equal(parse("Streamed 9d ago").publishedFrom, undefined);
    assert.equal(day(parse("Streamed 3 months ago").publishedAt), "2026-10-06");
  });
  await t("a scheduled stream is dated by its broadcast, a live one by now", () => {
    const s = parse("Scheduled for 1/9/27, 6:20 AM", "Upcoming"), l = parse("70 watching", "LIVE");
    assert.deepEqual([s.publishedAt, s.start], ["2027-01-09T14:20:00.000Z", "scheduled"]);
    assert.equal(parse("Scheduled for 1/9/27, 12:05 PM", "Upcoming").publishedAt, "2027-01-09T20:05:00.000Z");
    assert.deepEqual([l.publishedAt, l.start], [NOW.toISOString(), "live"]);
  });
  const sbs = game("Special Bergamo Sport Montello", "Vumbaca Mobility Solutions RC", "19/12/2026");
  await t("a stream from five years ago does not match this season's game", () => {
    const old = S.parseStreamLockups(page([item("old", "SBS Montello vs Reggio Calabria Bic (live)", "Streamed 5y ago")]), "s", NOW);
    assert.equal(match(sbs, old), undefined);
  });
  await t("a stream from last month matches its game, also when the pair meets twice, and a precise date wins", () => {
    const g = game("MENARINI JOVENTUT", "CD ILUNION", "21/11/2026"), back = game("CD ILUNION", "MENARINI JOVENTUT", "20/03/2027");
    const v = S.parseStreamLockups(page([item("mo", "MENARINI JOVENTUT - CD ILUNION | J6", "Streamed 1mo ago")]), "s", NOW);
    assert.equal(match(g, v, [g]), url("mo"));
    assert.equal(match(g, v, [g, back]), url("mo"));
    assert.equal(match({ ...g, date: "26/12/2026" }, v, [g]), undefined);
    assert.equal(match({ ...g, date: "19/09/2026" }, v, [g]), undefined);
    assert.equal(match(g, [...v, { ...v[0], url: url("exact"), publishedAt: "2026-11-22T00:00:00Z", publishedFrom: undefined }], [g]), url("exact"));
  });
  await t("every channel is read in the new layout, and the RSS date replaces the estimate", async () => {
    const T = "BBK BILBAO BSR - FUNDACIÓN ALIADOS | MD7";
    const v = await discover("@sipuedestv", [item("a", T, "Streamed 2w ago"), item("b", "X vs Y", "Streamed 1mo ago"), item("c", "Old vs Older", "no date here")], [["a", T, "2026-12-13T06:41:43+00:00"], ["b", "X vs Y", "2026-11-20T00:00:00+00:00"]]);
    assert.deepEqual(v.map(x => x.url), [url("a"), url("b")], "an undated stream is dropped");
    assert.equal(v[0].publishedAt, "2026-12-13T06:41:43+00:00");
    assert.equal(v[0].durationSec, 5400);
    assert.ok(!("publishedFrom" in v[1]));
  });
  await t("a scheduled stream keeps its broadcast date over the RSS creation date, and reaches the right game", async () => {
    const T = "Volpi Rosse Menarini vs Special Bergamo Sport Montello";
    const v = await discover("@dinamosassaritv", [item("s", T, "Scheduled for 1/9/27, 6:20 AM", "Upcoming")], [["s", T, "2026-09-24T14:57:43+00:00"]]);
    assert.equal(v[0].publishedAt, "2027-01-09T14:20:00.000Z");
    const g = { round: 9, date: "09/01/2027", time: "15:30", home: "Menarini Volpi Rosse", away: "Special Bergamo Sport Montello", venue: "" };
    const up = now => S.attachAutoVideosToUpcoming([g], [], v, new Set(), new Date(now)).upcoming[0].videoUrl;
    assert.equal(up("2027-01-08T12:00:00Z"), url("s"));
    assert.equal(up("2026-12-29T12:00:00Z"), undefined, "not before the last three days");
    assert.equal(match(game(g.home, g.away, "26/09/2026"), v), undefined, "never a game that was already played");
  });
  console.log(n + " passed");
})().catch(e => { console.error(e); process.exit(1); });
