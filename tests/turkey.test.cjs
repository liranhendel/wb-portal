// הליגה הטורקית (TBESF): מיפוי הנתונים, המרת השעות, שידורים, והרישום בכל המקומות
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const load = require("./helpers/load.cjs");
const ROOT = path.join(__dirname, "..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const SEASON = load("lib/season.ts", {}).SEASON;
const S = load("lib/syncSources.ts", {
  "@/lib/season": { SEASON },
  "@/lib/centralStore": { isCentralStoreConfigured: () => false, redisCommand: async () => null },
  cheerio: {}
});
let n = 0; const t = async (name, f) => { await f(); n++; console.log("ok  " + name); };

const team = (takimID, baslik, puan, extra = {}) => ({ takimID, baslik, oynananMac: 1, galibiyet: 1, maglubiyet: 0, attigiGol: 81, yedigiGol: 77, averaj: 4, puan, resim: "a b.png", ...extra });
const game = (macID, hafta, h, a, macTarihi, hs = null, as = null) => ({
  macID, hafta, evSahibiID: h, deplasmanID: a, evSahibiBaslik: "x ", deplasmanBaslik: " Yeni   Takım ", macTarihi, macYeri: " Salon ",
  macDurumu: hs === null ? 0 : 1, evSahibiSkor: hs, deplasmanSkor: as
});
const data = () => ({
  status: 200,
  puanTablosu: [team(95, "Galatasaray Fuzul", 2), team(94, "Fenerbahçe İstanbul Jet ", 1), team(777, " Yeni   Takım ", 1, { resim: null })],
  fikstur: {
    1: [game(1, 1, 95, 94, "2026-12-26 15:00:00", 81, 77), game(2, 1, 23, 19, "2027-01-02 14:00:00")],
    2: Array.from({ length: 9 }, (_, i) => game(10 + i, 2, 94, 777, `2027-04-${10 + i} 14:00:00`))
  }
});

(async () => {
  await t("played games are results; a future game with null scores is upcoming, never 0:0", () => {
    const m = S.mapTurkeyLeague(data());
    assert.equal(m.results.length, 1); assert.equal(m.upcoming.length, 10);
    const r = m.results[0];
    assert.deepEqual([r.id, r.home, r.homeScore, r.awayScore, r.away, r.round, r.time, r.venue, r.qHome, r.qAway], ["tr_1", "Galatasaray", 81, 77, "Fenerbahçe", 1, "14:00", "Salon", null, null]);
    const u = m.upcoming[0];
    assert.deepEqual([u.home, u.away, u.date, u.time], ["İzmir BŞB", "Bağcılar", "02/01/2027", "13:00"]);
    assert.ok(!("homeScore" in u));
  });
  await t("a game marked as played but without scores is not a result", () => {
    const d = data(); Object.assign(d.fikstur[1][1], { macDurumu: 1 });
    assert.equal(S.mapTurkeyLeague(d).results.length, 1);
  });
  await t("Turkish time to Israel time: one hour in winter, none in summer, across midnight", () => {
    assert.deepEqual(S.turkeyTimeToIsrael("2027-01-02 14:00:00"), { date: "02/01/2027", time: "13:00" });
    assert.deepEqual(S.turkeyTimeToIsrael("2027-05-09 14:00:00"), { date: "09/05/2027", time: "14:00" });
    assert.deepEqual(S.turkeyTimeToIsrael("2027-01-02 00:30:00"), { date: "01/01/2027", time: "23:30" });
    assert.equal(S.turkeyTimeToIsrael("soon"), null); assert.equal(S.turkeyTimeToIsrael(null), null);
  });
  await t("standings keep the source order, short names by id, unknown id falls back to the trimmed title", () => {
    const m = S.mapTurkeyLeague(data());
    assert.deepEqual(m.standings.map(s => s.name), ["Galatasaray", "Fenerbahçe", "Yeni Takım"]);
    assert.deepEqual([m.standings[0].pf, m.standings[0].pa, m.standings[0].diff, m.standings[0].pts], [81, 77, 4, 2]);
    assert.equal(m.teamLogos.Galatasaray, "https://www.tbesf.org.tr/userFiles/upload/takim/kucuk/a%20b.png");
    assert.ok(!("Yeni Takım" in m.teamLogos));
    assert.equal(m.upcoming.at(-1).away, "Yeni Takım", "same name in the games");
  });
  await t("a broken or partial answer returns null, so the last good copy is served", async () => {
    for (const bad of [null, {}, "x", { puanTablosu: data().puanTablosu }, { fikstur: data().fikstur }, { ...data(), puanTablosu: [] }, { ...data(), fikstur: { 1: data().fikstur[1] } }, { ...data(), fikstur: { 1: [null] } }]) {
      assert.equal(S.mapTurkeyLeague(bad), null);
    }
    const real = global.fetch;
    try {
      global.fetch = async () => new Response("<html>", { status: 200 }); assert.equal(await S.fetchTurkeyFullSync(), null);
      global.fetch = async () => new Response("{}", { status: 503 }); assert.equal(await S.fetchTurkeyFullSync(), null);
      global.fetch = async () => { throw new Error("down"); }; assert.equal(await S.fetchTurkeyFullSync(), null);
      let init; global.fetch = async (_, i) => { init = i; return Response.json(data()); };
      assert.equal((await S.fetchTurkeyFullSync()).results.length, 1);
      assert.equal(init.method, "POST"); assert.equal(init.body.get("data[link]"), SEASON.turkeyLeagueLink);
      assert.ok(!Object.keys(init.headers).some(h => /content-type/i.test(h)));
    } finally { global.fetch = real; }
  });

  const vid = (id, title, extra = {}) => ({ title, url: `https://www.youtube.com/watch?v=${String(id).padEnd(11, "x")}`, source: "TBESF", publishedAt: "2026-12-27T00:30:00Z", ...extra });
  const res = (home, away) => ({ id: home, round: 10, date: "26/12/2026", time: "13:00", home, away, homeScore: 1, awayScore: 2, venue: "", source: "", qHome: null, qAway: null });
  const match = (home, away, vids, fixtures) => S.attachAutoVideosToResults([res(home, away)], vids, { fixtures }).results[0].videoUrl;
  await t("real channel titles match, with dotless ı and every abbreviation", () => {
    for (const [h, a, title] of [
      ["Bağcılar", "TSK Rehabilitasyon", "Tekerlekli Sandalye Basketbol Süper Ligi BAĞCILAR VS TSK.REH."],
      ["Bağcılar", "İskenderun", "Bağcılar vs İskenderun"],
      ["Karabük Demir Kartal", "TSK Rehabilitasyon", "Süper LigiKARABÜK DEMİR KARTAL VS T.S.K REH. MERKEZİ"],
      ["İzmir BŞB", "Karabük Demir Kartal", "Tekerli Sandalye Basketbol Süper LigiİZMİRBB VS KARABÜKD"],
      ["Şanlıurfa", "Bağcılar", "SÜPER LİĞİŞ.URFA BŞB VS BAĞCILAR BLD SK"],
      ["Gazişehir Gaziantep", "Şanlıurfa", "GAZİŞEHİR VS ŞANLIURFA BB"],
      ["Amedspor", "Pamukkale", "Süper LigiAMED VS PAMUKKALE BLD"],
      ["Pamukkale", "Ordu", "PAMUKKALE BLD  VS ORDU BŞB"],
      ["Galatasaray", "Fenerbahçe", "GALATASARAY VS FENERBAHÇE"],
      ["KKTC Vakıflar", "Beşiktaş", "KKTC VAKIFLAR VS BEŞİKTAŞ"]
    ]) assert.ok(match(h, a, [vid("a", title)]), title);
  });
  await t("amputee football of the same clubs is rejected", () => {
    for (const title of ["AMPUTE FUTBOL SÜPER LİGİ BAĞCILAR VS TSK REH", "Ampüte Süper Ligi Bağcılar - TSK", "AMPÜTE BAĞCILAR VS TSK", "Futbol Bağcılar TSK"]) {
      assert.equal(match("Bağcılar", "TSK Rehabilitasyon", [vid("a", title)]), undefined, title);
    }
  });
  await t("a gala event is still rejected, Galatasaray is not", () => {
    assert.equal(match("Galatasaray", "Ordu", [vid("a", "GALA 2026 GALATASARAY VS ORDU")]), undefined);
    assert.ok(match("Galatasaray", "Ordu", [vid("a", "GALATASARAY VS ORDU")]));
  });
  await t("a short clip never beats a full broadcast, and is used only when there is nothing else", () => {
    const T = "GAZİŞEHİR VS İZMİR", g = ["Gazişehir Gaziantep", "İzmir BŞB"];
    const clip = vid("clip", T, { durationSec: 356, publishedAt: "2026-12-26T10:00:00Z" });
    const long = vid("long", T, { durationSec: 2812 }), mid = vid("mid", T, { durationSec: 2619 });
    assert.equal(match(...g, [clip, mid, long]), long.url);
    assert.equal(match(...g, [clip]), clip.url);
    const up = S.attachAutoVideosToUpcoming([{ round: 10, date: "26/12/2026", time: "12:00", home: g[0], away: g[1], venue: "" }], [], [clip, { ...long, publishedAt: "2026-12-26T09:00:00Z" }], new Set(), new Date("2026-12-26T12:00:00Z"));
    assert.equal(up.upcoming[0].videoUrl, long.url);
  });
  await t("the return game does not get the video of the first game", () => {
    const fixtures = [res("Bağcılar", "Ordu"), res("Ordu", "Bağcılar")];
    assert.equal(match("Bağcılar", "Ordu", [vid("a", "ORDU BŞB VS BAĞCILAR")], fixtures), undefined);
  });
  await t("the new YouTube streams layout: title, length and approximate date", () => {
    const item = (id, title, len, ago) => ({ lockupViewModel: { contentId: id, contentImage: { o: [{ thumbnailBadgeViewModel: { text: len } }] }, metadata: { lockupMetadataViewModel: { title: { content: title }, metadata: { rows: [{ text: { content: "1K views" } }, { text: { content: ago } }] } } } } });
    const html = `<script>var ytInitialData = ${JSON.stringify({ c: [item("aaaaaaaaaaa", "A\nVS B", "1:30:29", "Streamed 9d ago"), item("bbbbbbbbbbb", "C", "46:52", "Streamed 2 weeks ago"), item("ccccccccccc", "D", "LIVE", "Streamed 2mo ago"), item("bad", "E", "1:00", "")] })};</script>`;
    const v = S.parseStreamLockups(html, "s", new Date("2026-12-29T00:00:00Z"));
    assert.deepEqual(v.map(x => [x.title, x.durationSec, x.publishedAt?.slice(0, 10)]), [["A VS B", 5429, "2026-12-20"], ["C", 2812, "2026-12-15"], ["D", undefined, "2026-11-03"]]);
    assert.deepEqual(S.parseStreamLockups("<html>", "s"), []);
    assert.ok(/\/streams`, \{[\s\S]{0,300}"Accept-Language": "en-US/.test(read("lib/syncSources.ts")), "the relative time is parsed from English text");
  });

  await t("the league is registered everywhere a European league is listed", () => {
    const js = read("public/js/portal.js"), html = read("public/portal.html"), payload = read("lib/leaguesPayload.ts");
    for (const f of ["lib/leaguesPayload.ts", "lib/push.ts", "app/api/health/route.ts", "public/js/portal.js"]) {
      read(f).split("\n").filter(l => l.includes("DE_RBBL1") && l.includes("IT_SA")).forEach(l => assert.ok(l.includes("TR_SL"), `${f}: ${l.trim()}`));
    }
    assert.ok(payload.includes('attach(trFull, "TR_SL")'));
    assert.ok(/TR_SL: \{ name: "טורקיה", country: "TR" \}/.test(read("lib/push.ts")));
    assert.ok(read("app/api/health/route.ts").includes('TR_SL: "טורקיה"'));
    assert.ok(html.includes('body[data-country="TR"]') && html.includes('<button data-country="TR"'));
    assert.ok(js.includes(`https://www.tbesf.org.tr/tr/${SEASON.turkeyLeagueLink}`));
    const block = js.slice(js.indexOf("LEAGUES['TR_SL'] = {"), js.indexOf("const COUNTRIES = {"));
    assert.ok(block.includes("israeliPlayers: [],"), "no Israeli players: the 'Israelis abroad' block skips the league");
    assert.ok(!/LEAGUE_TZ = \{[^}]*TR/.test(js), "times are already in Israel time and must not be converted again");
  });
  await t("client and server use the same team aliases", () => {
    const js = read("public/js/portal.js"), ts = read("lib/syncSources.ts");
    const names = [...ts.slice(ts.indexOf("const TURKEY_TEAM_NAMES"), ts.indexOf("interface TbesfTeam")).matchAll(/"\d+": "([^"]+)"/g)].map(m => m[1]);
    assert.equal(names.length, 14);
    for (const name of names) {
      const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ı/g, "i");
      const server = new RegExp(`"${key}": \\[([^\\]]+)\\]`).exec(ts), client = new RegExp(`'${key}': \\[([^\\]]+)\\]`).exec(js);
      assert.ok(server && client, name);
      assert.equal(server[1].replace(/"/g, "'"), client[1], name);
    }
  });
  console.log(n + " passed");
})().catch(e => { console.error(e); process.exit(1); });
