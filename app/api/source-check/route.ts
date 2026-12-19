import { NextResponse } from "next/server";
import { SEASON } from "@/lib/season";

export const dynamic = "force-dynamic";

/**
 * אבחון: פונה פעם אחת לכל מקור (עמוד אחד לכל מקור) ומחזיר מה השרת קיבל: סטטוס, סוג תוכן, גודל, זמן,
 * כותרת העמוד, והאם נמצאו בו הנתונים שהסנכרון מחפש. בלי לשמור או לשנות שום דבר.
 * התשובה נשמרת ב-CDN ל-2 דקות, כדי שפניות חוזרות לא יעמיסו על המקורות.
 */
const UA = "Mozilla/5.0 (compatible; WheelchairHoopsPortal/2.1; +https://vercel.app)";

async function probe(name: string, url: string, marker: RegExp) {
  const t0 = Date.now();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { "User-Agent": UA, "Accept-Language": "he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7" },
      signal: AbortSignal.timeout(15000)
    });
    const body = await res.text();
    return {
      name,
      host: new URL(url).host,
      status: res.status,
      ms: Date.now() - t0,
      type: res.headers.get("content-type") || "",
      server: res.headers.get("server") || "",
      bytes: body.length,
      title: (body.match(/<title[^>]*>([^<]{0,120})/i)?.[1] || "").trim(),
      hasData: marker.test(body),
      // כשהמקור חוסם או מחזיר שגיאה: הטקסט הגלוי של העמוד (בלי תגיות), כדי לדעת מה כתוב בו
      ...(res.ok ? {} : { text: body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600) })
    };
  } catch (e) {
    const err = e as { name?: string; message?: string; cause?: { code?: string; message?: string } };
    return {
      name,
      host: new URL(url).host,
      error: `${err.name || "Error"}: ${err.message || ""}${err.cause ? ` (${err.cause.code || err.cause.message || ""})` : ""}`,
      ms: Date.now() - t0
    };
  }
}

export async function GET() {
  const results = await Promise.all([
    probe("Loglig חדש (ליגת העל)", `https://loglig.com:2053/TeamSports/Games/15751?seasonId=${SEASON.logligSeasonId}`, /id=["']tsp-data["']/),
    probe("Loglig ישן (ליגת העל)", `https://www.loglig.com:2053/LeagueTable/Index?id=15751&seasonId=${SEASON.logligSeasonId}&union=${SEASON.logligUnion}`, /<table/i),
    probe("ספרד (bilbaobsr)", SEASON.spainCalendarUrl, /Jornada/i)
  ]);
  return NextResponse.json(
    { checkedAt: new Date().toISOString(), region: process.env.VERCEL_REGION || "", results },
    { headers: { "Cache-Control": "public, s-maxage=120" } }
  );
}
