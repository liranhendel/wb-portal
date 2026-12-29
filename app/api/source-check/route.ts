import { NextRequest, NextResponse } from "next/server";
import { SEASON } from "@/lib/season";

export const dynamic = "force-dynamic";

/**
 * אבחון: פונה פעם אחת לכל מקור (עמוד אחד לכל מקור) ומחזיר מה השרת קיבל: סטטוס, סוג תוכן, גודל, זמן,
 * כותרת העמוד, והאם נמצאו בו הנתונים שהסנכרון מחפש. בלי לשמור או לשנות שום דבר.
 * ?only=TR,FR בודק רק את המקורות האלה, כך שאפשר לבדוק מקור אחד בלי לפנות ל-Loglig (שנמשך רק בסנכרון היומי).
 * התשובה נשמרת ב-CDN ל-2 דקות, כדי שפניות חוזרות לא יעמיסו על המקורות.
 */
const UA = "Mozilla/5.0 (compatible; WheelchairHoopsPortal/2.1; +https://vercel.app)";

/** form: שליחה ב-POST כ-multipart/form-data. את ה-Content-Type (עם ה-boundary) קובע fetch לבד. */
async function probe(name: string, url: string, marker: RegExp, form?: Record<string, string>) {
  const t0 = Date.now();
  try {
    let payload: FormData | undefined;
    if (form) {
      payload = new FormData();
      for (const [k, v] of Object.entries(form)) payload.append(k, v);
    }
    const res = await fetch(url, {
      ...(payload ? { method: "POST", body: payload } : {}),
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

const SOURCES: Record<string, () => ReturnType<typeof probe>> = {
  IL: () => probe("Loglig חדש (ליגת העל)", `https://loglig.com:2053/TeamSports/Games/15751?seasonId=${SEASON.logligSeasonId}`, /id=["']tsp-data["']/),
  ES: () => probe("ספרד (bilbaobsr)", SEASON.spainCalendarUrl, /Jornada/i),
  // ה-endpoint שדף הליגה של ההתאחדות הטורקית קורא לו בעצמו. לא API מתועד, ולכן המבנה יכול להשתנות.
  TR: () => probe("טורקיה (TBESF)", "https://www.tbesf.org.tr/tbesf-api/webservis.php", /"puanTablosu"/, {
    "data[link]": "2026--2027-2-tsb-super-lig",
    serviceName: "takim",
    methodName: "ligSezonBilgileri"
  }),
  FR: () => probe("צרפת (FFBB)", "https://competitions.ffbb.com/competitions/enat/classement?phase=200000002897681&poule=200000003055617", /HORNETS LE CANNET/i)
};

export async function GET(req: NextRequest) {
  const only = (req.nextUrl.searchParams.get("only") || "").toUpperCase().split(",").filter(k => Object.hasOwn(SOURCES, k));
  const keys = only.length ? [...new Set(only)] : Object.keys(SOURCES);
  const results = await Promise.all(keys.map(k => SOURCES[k]()));
  return NextResponse.json(
    { checkedAt: new Date().toISOString(), region: process.env.VERCEL_REGION || "", results },
    { headers: { "Cache-Control": "public, s-maxage=120" } }
  );
}
