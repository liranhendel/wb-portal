import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminRequest, safeEqual } from "@/lib/adminAuth";
import {
  fetchLogligStandings,
  fetchLogligGames,
  fetchSpainFullSync,
  fetchFipicItalyFullSync,
  fetchGermanyFullSync,
  discoverAutoVideos
} from "@/lib/syncSources";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  // fail closed: בלי CRON_SECRET מוגדר רק מנהל מחובר יכול להפעיל סנכרון.
  // Vercel Cron שולח לבד Authorization: Bearer <CRON_SECRET> כשהמשתנה מוגדר בפרויקט.
  const secret = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.get("authorization") || "";
  const cronOk = secret.length > 0 && safeEqual(auth, `Bearer ${secret}`);
  if (!cronOk && !isAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [pS, pG, aS, aG, bS, bG, es, it, de, vids] = await Promise.all([
    fetchLogligStandings("15751"),
    fetchLogligGames("15751"),
    fetchLogligStandings("15752"),
    fetchLogligGames("15752"),
    fetchLogligStandings("15753"),
    fetchLogligGames("15753"),
    fetchSpainFullSync(),
    fetchFipicItalyFullSync(),
    fetchGermanyFullSync(),
    discoverAutoVideos()
  ]);

  revalidatePath("/api/leagues");
  revalidatePath("/");

  return NextResponse.json({
    ok: true,
    syncedAt: new Date().toISOString(),
    autoVideosDiscovered: vids.length,
    counts: {
      israelPremier: { standings: pS?.length ?? 0, results: pG?.results.length ?? 0 },
      israelLeumitA: { standings: aS?.length ?? 0, results: aG?.results.length ?? 0 },
      israelLeumitB: { standings: bS?.length ?? 0, results: bG?.results.length ?? 0 },
      spainSuperLiga: { standings: es?.standings?.length ?? 0, results: es?.results?.length ?? 0 },
      italySerieA: { standings: it?.standings?.length ?? 0, results: it?.results?.length ?? 0 },
      germanyRBBL1: { standings: de?.standings?.length ?? 0, results: de?.results?.length ?? 0 }
    }
  });
}
