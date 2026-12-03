import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { fetchLogligStandings, fetchFipicItalyStandings } from "@/lib/syncSources";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const [p, a, b, it] = await Promise.all([
    fetchLogligStandings("15751"),
    fetchLogligStandings("15752"),
    fetchLogligStandings("15753"),
    fetchFipicItalyStandings()
  ]);

  revalidatePath("/api/leagues");
  revalidatePath("/");

  return NextResponse.json({
    ok: true,
    syncedAt: new Date().toISOString(),
    counts: {
      israelPremier: p?.length ?? 0,
      israelLeumitA: a?.length ?? 0,
      israelLeumitB: b?.length ?? 0,
      italySerieA: it?.length ?? 0
    }
  });
}
