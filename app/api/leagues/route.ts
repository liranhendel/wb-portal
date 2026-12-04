import { NextRequest, NextResponse } from "next/server";
import videosData from "@/data/videos.json";
import rostersData from "@/data/rosters.json";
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
  type LeagueSyncPayload,
  type RosterPlayer
} from "@/lib/syncSources";

export const revalidate = 300; // Daily full sync (24h ISR + Vercel Cron)

export async function GET(req: NextRequest) {
  const fresh = req.nextUrl.searchParams.get("fresh") === "1";
  const debug = req.nextUrl.searchParams.get("debug") === "1";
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

  const attach = (lg: Omit<LeagueSyncPayload, "lastSync"> | null, key: string) => {
    if (!lg) return;
    if (lg.results && lg.results.length) {
      const { results, matchedByKey } = attachAutoVideosToResults(lg.results, discoveredVideos);
      Object.assign(videosByMatchKey, matchedByKey);
      results.forEach(g => {
        if (g.videoUrl) {
          videosByMatchKey[`${g.home}|${g.away}|${g.date}`] = g.videoUrl;
          discoveredVideos.push({ title: `${g.home} vs ${g.away}`, url: g.videoUrl, source: g.source });
        }
      });
      leagues[key] = { ...lg, results, lastSync: nowStr };
    } else {
      leagues[key] = { ...lg, lastSync: nowStr };
    }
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
      const r = await fetch("https://www.loglig.com:2053/LeagueTable/Schedules/15751?seasonId=1795&union=31", { cache: "no-store" });
      const html = await r.text();
      const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
      debugSample = { status: r.status, totalTr: rows.length, sampleTr: rows.slice(0, 4) };
    } catch (e) {
      debugSample = { error: String(e) };
    }
  }

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    schedule: "daily (06:00 UTC)",
    autoVideosDiscovered: discoveredVideos.length,
    leagues,
    videos,
    videosByMatchKey,
    teamLogos,
    teamRosters,
    discoveredFeed: discoveredVideos.slice(0, 200),
    ...(debug ? { debugSample } : {})
  });
}
