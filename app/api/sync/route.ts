import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAdminRequest, safeEqual } from "@/lib/adminAuth";
import { buildLeaguesPayload } from "@/lib/leaguesPayload";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * סנכרון יומי (Vercel Cron, 21:30 UTC, כלומר 23:30 בישראל בחורף): בונה את כל הליגות מהמקורות בלי מטמון נתונים,
 * ושומר עותק אחרון תקין לכל ליגה ומצב מקורות (lib/snapshots.ts), גם כשאף גולש לא נכנס.
 */
export async function GET(req: NextRequest) {
  // fail closed: בלי CRON_SECRET מוגדר רק מנהל מחובר יכול להפעיל סנכרון.
  // Vercel Cron שולח לבד Authorization: Bearer <CRON_SECRET> כשהמשתנה מוגדר בפרויקט.
  const secret = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.get("authorization") || "";
  const cronOk = secret.length > 0 && safeEqual(auth, `Bearer ${secret}`);
  if (!cronOk && !isAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { body, sources } = await buildLeaguesPayload({ fresh: true });

  revalidatePath("/api/leagues");
  revalidatePath("/");

  return NextResponse.json(
    {
      ok: sources.every(s => s.state === "live"),
      syncedAt: body.syncedAt,
      autoVideosDiscovered: body.autoVideosDiscovered,
      sources
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
