import { NextResponse } from "next/server";
import videosData from "@/data/videos.json";
import {
  fetchLogligStandings,
  fetchLogligGames,
  fetchSpainFullSync,
  fetchFipicItalyFullSync,
  fetchGermanyFullSync,
  type LeagueSyncPayload
} from "@/lib/syncSources";

export const revalidate = 86400; // Daily full sync (24h ISR + Vercel Cron)

export async function GET() {
  const nowStr = new Date().toLocaleDateString("he-IL");

  const [
    il15751S, il15751G,
    il15752S, il15752G,
    il15753S, il15753G,
    esFull,
    itFull,
    deFull
  ] = await Promise.all([
    fetchLogligStandings("15751"),
    fetchLogligGames("15751"),
    fetchLogligStandings("15752"),
    fetchLogligGames("15752"),
    fetchLogligStandings("15753"),
    fetchLogligGames("15753"),
    fetchSpainFullSync(),
    fetchFipicItalyFullSync(),
    fetchGermanyFullSync()
  ]);

  const leagues: Record<string, LeagueSyncPayload> = {};

  if (il15751S || il15751G) {
    leagues["15751"] = {
      ...(il15751S ? { standings: il15751S } : {}),
      ...(il15751G ? { results: il15751G.results, upcoming: il15751G.upcoming } : {}),
      lastSync: nowStr
    };
  }
  if (il15752S || il15752G) {
    leagues["15752"] = {
      ...(il15752S ? { standings: il15752S } : {}),
      ...(il15752G ? { results: il15752G.results, upcoming: il15752G.upcoming } : {}),
      lastSync: nowStr
    };
  }
  if (il15753S || il15753G) {
    leagues["15753"] = {
      ...(il15753S ? { standings: il15753S } : {}),
      ...(il15753G ? { results: il15753G.results, upcoming: il15753G.upcoming } : {}),
      lastSync: nowStr
    };
  }
  if (esFull) leagues["ES_SL"] = { ...esFull, lastSync: nowStr };
  if (itFull) leagues["IT_SA"] = { ...itFull, lastSync: nowStr };
  if (deFull) leagues["DE_RBBL1"] = { ...deFull, lastSync: nowStr };

  const videos: Record<string, string> = {};
  for (const [k, v] of Object.entries(videosData)) {
    if (!k.startsWith("_") && typeof v === "string") videos[k] = v;
  }

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    schedule: "daily (06:00 UTC)",
    leagues,
    videos
  });
}
