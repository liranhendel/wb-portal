import { NextRequest, NextResponse } from "next/server";
import videosData from "@/data/videos.json";
import rostersData from "@/data/rosters.json";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  fetchLogligStandings,
  fetchLogligGames,
  fetchLogligTeamRosters,
  fetchSpainFullSync,
  fetchFipicItalyFullSync,
  fetchGermanyFullSync,
  fetchSpainTeamLogos,
  discoverAutoVideos,
  attachAutoVideosToResults,
  attachAutoVideosToUpcoming,
  type LeagueSyncPayload,
  type RosterPlayer
} from "@/lib/syncSources";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// הגשה מה-CDN: 5 דקות טריות, ועוד עד 10 דקות הגשה של נתון ישן בזמן שהוא מתרענן ברקע.
const PUBLIC_CACHE = "public, s-maxage=300, stale-while-revalidate=600";

export async function GET(req: NextRequest) {
  const admin = isAdminRequest(req);

  // פרמטרים כמו fresh/debug מיועדים למנהל בלבד. גולש שמוסיף כל פרמטר מופנה לכתובת הנקייה,
  // כדי שאי אפשר יהיה לעקוף את ה-CDN בכתובת ייחודית בכל בקשה ולהפעיל את כל הסריקות מחדש.
  if (!admin && req.nextUrl.search) {
    const clean = req.nextUrl.clone();
    clean.search = "";
    return NextResponse.redirect(clean, { status: 307, headers: { "Cache-Control": "no-store" } });
  }

  const fresh = admin && req.nextUrl.searchParams.get("fresh") === "1";
  const debug = admin && req.nextUrl.searchParams.get("debug") === "1";
  const nowStr = new Date().toLocaleDateString("he-IL");

  const [
    il15751S, il15751G, il15751R,
    il15752S, il15752G, il15752R,
    il15753S, il15753G, il15753R,
    esFull,
    itFull,
    deFull,
    discoveredVideos,
    spainLogos
  ] = await Promise.all([
    fetchLogligStandings("15751", fresh),
    fetchLogligGames("15751", fresh),
    fetchLogligTeamRosters("15751"),
    fetchLogligStandings("15752", fresh),
    fetchLogligGames("15752", fresh),
    fetchLogligTeamRosters("15752"),
    fetchLogligStandings("15753", fresh),
    fetchLogligGames("15753", fresh),
    fetchLogligTeamRosters("15753"),
    fetchSpainFullSync(),
    fetchFipicItalyFullSync(),
    fetchGermanyFullSync(),
    discoverAutoVideos(),
    fetchSpainTeamLogos()
  ]);

  const leagues: Record<string, LeagueSyncPayload> = {};
  const videosByMatchKey: Record<string, string> = {};
  const teamLogos: Record<string, string> = {
    ...(spainLogos || {}),
    ...(itFull?.teamLogos || {})
  };

  const teamRosters: Record<string, RosterPlayer[]> = {};
  for (const [k, pls] of Object.entries(rostersData as Record<string, RosterPlayer[]>)) {
    teamRosters[k] = pls;
  }
  const mergeScraped = (lid: string, scraped: Record<string, RosterPlayer[]>) => {
    for (const [team, pls] of Object.entries(scraped || {})) {
      const k = `${lid}::${team}`;
      const existing = teamRosters[k] || [];
      const byName = new Map(existing.map(p => [p.name, p]));
      for (const p of pls) {
        if (!byName.has(p.name)) byName.set(p.name, p);
      }
      teamRosters[k] = Array.from(byName.values());
    }
  };
  mergeScraped("15751", il15751R);
  mergeScraped("15752", il15752R);
  mergeScraped("15753", il15753R);

  // קישורי שידור למשחקים קרובים נתלים רק בליגות אירופה, שערוצי היוטיוב שלהן נסרקים.
  const EUROPEAN_LEAGUE_KEYS = new Set(["ES_SL", "IT_SA", "DE_RBBL1"]);

  const attach = (lg: Omit<LeagueSyncPayload, "lastSync"> | null, key: string) => {
    if (!lg) return;
    let results = lg.results;
    if (results && results.length) {
      const attached = attachAutoVideosToResults(results, discoveredVideos, {
        fixtures: [...results, ...(lg.upcoming || [])]
      });
      results = attached.results;
      Object.assign(videosByMatchKey, attached.matchedByKey);
      results.forEach(g => {
        if (g.videoUrl) {
          videosByMatchKey[`${g.home}|${g.away}|${g.date}`] = g.videoUrl;
          discoveredVideos.push({ title: `${g.home} vs ${g.away}`, url: g.videoUrl, source: g.source });
        }
      });
    }
    let upcoming = lg.upcoming;
    if (EUROPEAN_LEAGUE_KEYS.has(key) && upcoming && upcoming.length) {
      const attachedUp = attachAutoVideosToUpcoming(
        upcoming,
        results || [],
        discoveredVideos,
        new Set(Object.values(videosByMatchKey))
      );
      upcoming = attachedUp.upcoming;
      Object.assign(videosByMatchKey, attachedUp.matchedByKey);
    }
    leagues[key] = {
      ...lg,
      ...(results ? { results } : {}),
      ...(upcoming ? { upcoming } : {}),
      lastSync: nowStr
    };
  };

  if (il15751S || il15751G) {
    attach({ ...(il15751S ? { standings: il15751S } : {}), ...(il15751G ? { results: il15751G.results, upcoming: il15751G.upcoming } : {}) }, "15751");
  }
  if (il15752S || il15752G) {
    attach({ ...(il15752S ? { standings: il15752S } : {}), ...(il15752G ? { results: il15752G.results, upcoming: il15752G.upcoming } : {}) }, "15752");
  }
  if (il15753S || il15753G) {
    attach({ ...(il15753S ? { standings: il15753S } : {}), ...(il15753G ? { results: il15753G.results, upcoming: il15753G.upcoming } : {}) }, "15753");
  }
  attach(esFull, "ES_SL");
  attach(itFull, "IT_SA");
  attach(deFull, "DE_RBBL1");

  const videos: Record<string, string> = {};
  for (const [k, v] of Object.entries(videosData)) {
    if (!k.startsWith("_") && typeof v === "string") videos[k] = v;
  }


  let debugSample: unknown = undefined;
  if (debug) {
    try {
      const r = await fetch("https://www.loglig.com:2053/LeagueTable/Schedules/15751?seasonId=1795&union=31", {
        cache: "no-store",
        signal: AbortSignal.timeout(12000)
      });
      const html = await r.text();
      const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
      const quarterCoverage = (g: { results: { qHome: number[] | null }[] } | null) =>
        g ? { results: g.results.length, withQuarters: g.results.filter(x => Array.isArray(x.qHome) && x.qHome.length >= 4).length } : null;
      debugSample = {
        status: r.status,
        totalTr: rows.length,
        sampleTr: rows.slice(0, 4),
        quarterCoverage: { "15751": quarterCoverage(il15751G), "15752": quarterCoverage(il15752G), "15753": quarterCoverage(il15753G) }
      };
    } catch (e) {
      debugSample = { error: String(e) };
    }
  }

  return NextResponse.json(
    {
      syncedAt: new Date().toISOString(),
      schedule: "daily (06:00 UTC)",
      autoVideosDiscovered: discoveredVideos.length,
      leagues,
      videos,
      videosByMatchKey,
      teamLogos,
      teamRosters,
      discoveredFeed: discoveredVideos.slice(0, 600),
      ...(debug ? { debugSample } : {})
    },
    { headers: { "Cache-Control": fresh || debug ? "no-store" : PUBLIC_CACHE } }
  );
}
