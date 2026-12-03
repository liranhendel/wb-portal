import { NextResponse } from "next/server";
import videosData from "@/data/videos.json";
import { fetchLogligStandings, fetchFipicItalyStandings } from "@/lib/syncSources";

export const revalidate = 14400; // Refresh every 4 hours

export async function GET() {
  const nowStr = new Date().toLocaleDateString("he-IL");
  const [ilPremier, ilLeumitA, ilLeumitB, itSerieA] = await Promise.all([
    fetchLogligStandings("15751"),
    fetchLogligStandings("15752"),
    fetchLogligStandings("15753"),
    fetchFipicItalyStandings()
  ]);

  const leagues: Record<string, { standings?: unknown[]; lastSync: string }> = {};
  if (ilPremier) leagues["15751"] = { standings: ilPremier, lastSync: nowStr };
  if (ilLeumitA) leagues["15752"] = { standings: ilLeumitA, lastSync: nowStr };
  if (ilLeumitB) leagues["15753"] = { standings: ilLeumitB, lastSync: nowStr };
  if (itSerieA) leagues["IT_SA"] = { standings: itSerieA, lastSync: nowStr };

  const videos: Record<string, string> = {};
  for (const [k, v] of Object.entries(videosData)) {
    if (!k.startsWith("_") && typeof v === "string") videos[k] = v;
  }

  return NextResponse.json({
    syncedAt: new Date().toISOString(),
    leagues,
    videos
  });
}
