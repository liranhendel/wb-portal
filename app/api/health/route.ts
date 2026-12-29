import { NextResponse } from "next/server";
import { isCentralStoreConfigured } from "@/lib/centralStore";
import { ALL_LEAGUE_IDS, applyStoredManualResults, israelDate } from "@/lib/leaguesPayload";
import { lateUpcoming } from "@/lib/overdue";
import { readSnapshotBodies, readSnapshotMeta } from "@/lib/snapshots";
import { SEASON } from "@/lib/season";
import { logligBlockedUntil, logligLastBlockedAt } from "@/lib/syncSources";

export const dynamic = "force-dynamic";

/** מקור שלא החזיר נתונים תקינים יותר מזה נחשב תקול. הסנכרון היומי רץ כל 24 שעות. */
const MAX_AGE_HOURS = 30;

/** ליגות שנמשכות מ-Loglig */
const LOGLIG_IDS = new Set(["15751", "15752", "15753"]);

const NAMES: Record<string, string> = {
  "15751": "ליגת העל",
  "15752": "לאומית א׳",
  "15753": "לאומית ב׳",
  ES_SL: "ספרד",
  IT_SA: "איטליה",
  DE_RBBL1: "גרמניה",
  TR_SL: "טורקיה"
};

/**
 * מצב המקורות: מתי כל ליגה נמשכה לאחרונה בהצלחה, מתי הנתונים שלה השתנו, והכשל האחרון.
 * קורא רק מהשמירה המרכזית (בלי לפנות למקורות), ולכן זול. משמש את מסך "מצב מקורות"
 * של המנהל ואת הבדיקה היומית ב-GitHub Actions, שנכשלת (ושולחת מייל) כשליגה לא עדכנית (חוץ מ-knownBlock) או כש-overdueOk הוא false.
 *
 * ok: כל ליגה נמשכה בהצלחה ב-30 השעות האחרונות.
 * knownBlock (לכל ליגה): הליגה לא עדכנית כי Loglig חסם אותנו ב-30 השעות האחרונות. ok נשאר false, והבדיקה היומית רק מזהירה.
 * overdueOk: אין משחק שעבר התאריך שלו בשניים עד שבעה ימים ועוד אין לו תוצאה (lib/overdue.ts).
 * overdue.postponed (יותר משבוע, באתר "נדחה") מוצג לידיעה ולא משפיע על overdueOk.
 * overdue הוא null כשאין עותק אחרון לליגה (אז אי אפשר לדעת).
 */
export async function GET() {
  const configured = isCentralStoreConfigured();
  const [meta, bodies] = await Promise.all([readSnapshotMeta(), readSnapshotBodies(ALL_LEAGUE_IDS)]);
  // בעותק השמור יש רק נתוני Loglig. בלי זה, משחק שהוזן ידנית ומוצג באתר עם תוצאה היה מדווח כאן כחסר
  applyStoredManualResults(bodies);
  const now = Date.now();
  const blockedRecently = now - (await logligLastBlockedAt()) <= MAX_AGE_HOURS * 36e5;
  const today = israelDate(new Date(now));
  const leagues = ALL_LEAGUE_IDS.map(id => {
    const m = meta[id];
    const body = bodies[id];
    const ageHours = m?.lastOkAt ? Math.round(((now - Date.parse(m.lastOkAt)) / 36e5) * 10) / 10 : null;
    const failingNow = Boolean(m?.lastFailAt && (!m.lastOkAt || Date.parse(m.lastFailAt) > Date.parse(m.lastOkAt)));
    const ok = ageHours !== null && ageHours <= MAX_AGE_HOURS;
    return {
      id,
      name: NAMES[id] || id,
      ok,
      knownBlock: !ok && failingNow && blockedRecently && LOGLIG_IDS.has(id),
      failingNow,
      lastOkAt: m?.lastOkAt ?? null,
      ageHours,
      changedAt: m?.changedAt ?? null,
      counts: m ? { standings: m.standings, results: m.results, upcoming: m.upcoming } : null,
      lastFailAt: m?.lastFailAt ?? null,
      lastFailReason: m?.lastFailReason ?? null,
      overdue: body ? lateUpcoming(body.upcoming, today) : null
    };
  });
  const blockedUntil = await logligBlockedUntil();
  return NextResponse.json(
    {
      ok: configured && leagues.every(l => l.ok),
      overdueOk: leagues.every(l => !l.overdue || l.overdue.waiting.length === 0),
      // כש-Loglig חוסם, השרת לא פונה אליו עד הזמן הזה (lib/syncSources.ts)
      logligPausedUntil: blockedUntil > now ? new Date(blockedUntil).toISOString() : null,
      configured,
      season: SEASON.label,
      checkedAt: new Date(now).toISOString(),
      maxAgeHours: MAX_AGE_HOURS,
      leagues
    },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
  );
}
