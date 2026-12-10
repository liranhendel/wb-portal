import { NextRequest, NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getVapid, normalizeSubscription, normalizeTeam, removeSubscription, saveSubscription, sendToSubscription } from "@/lib/push";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status, headers: NO_STORE });

/** המפתח הציבורי שהדפדפן צריך כדי להירשם להתראות */
export async function GET() {
  const v = await getVapid().catch(() => null);
  if (!v) return bad("התראות לא זמינות כרגע", 503);
  return NextResponse.json({ ok: true, publicKey: v.publicKey }, { headers: NO_STORE });
}

/** הרשמה או עדכון הקבוצה: { subscription, team: { league, name } }. שולח הודעת אישור. */
export async function POST(req: NextRequest) {
  const limit = await rateLimit(`push:${clientIp(req)}`, 20, 60 * 60);
  if (!limit.allowed) return bad("יותר מדי בקשות. נסה שוב מאוחר יותר", 429);
  let body: { subscription?: unknown; team?: unknown; welcome?: unknown };
  try {
    body = await req.json();
  } catch {
    return bad("בקשה לא תקינה");
  }
  const sub = normalizeSubscription(body.subscription);
  if (!sub) return bad("מנוי לא תקין");
  const team = normalizeTeam(body.team);
  if (!team) return bad("קבוצה לא תקינה");
  if (!(await getVapid().catch(() => null))) return bad("התראות לא זמינות כרגע", 503);
  const saved = await saveSubscription(sub, team);
  if (!saved.ok) return bad(saved.error || "השמירה נכשלה", 500);
  let delivered: boolean | undefined;
  if (body.welcome !== false) {
    delivered = await sendToSubscription(
      { sub, team, createdAt: new Date().toISOString() },
      { title: "ההתראות פעילות 🏀", body: `נעדכן אותך בכל תוצאה של ${team.name}`, url: "/", tag: "welcome" }
    );
  }
  return NextResponse.json({ ok: true, delivered }, { headers: NO_STORE });
}

/** ביטול: { endpoint } */
export async function DELETE(req: NextRequest) {
  let body: { endpoint?: unknown };
  try {
    body = await req.json();
  } catch {
    return bad("בקשה לא תקינה");
  }
  if (typeof body.endpoint !== "string" || body.endpoint.length > 1000) return bad("בקשה לא תקינה");
  await removeSubscription(body.endpoint).catch(() => {});
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
