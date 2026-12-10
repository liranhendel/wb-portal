import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { buildLeaguesPayload } from "@/lib/leaguesPayload";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// הגשה מה-CDN: 5 דקות טריות. אחרי זה ה-CDN מגיש מיד את העותק האחרון (עד יממה) ומרענן ברקע,
// כך שגולש לא מחכה 10–15 שניות לבנייה מחדש אחרי תקופה בלי כניסות. הדפדפן רואה את מועד העדכון
// של כל ליגה (updatedAt), ואם הוא ישן מבקש שוב אחרי כמה שניות ומקבל את הגרסה שהתרעננה.
const PUBLIC_CACHE = "public, s-maxage=300, stale-while-revalidate=86400";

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
  // רענון טרי של מנהל מקבל את הנתונים החדשים גם אם מספר המשחקים ירד (למשל בתחילת עונה)
  const { body } = await buildLeaguesPayload({ fresh, debug, trustFresh: fresh });

  return NextResponse.json(body, { headers: { "Cache-Control": fresh || debug ? "no-store" : PUBLIC_CACHE } });
}
