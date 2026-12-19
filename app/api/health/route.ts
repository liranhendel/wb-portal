import { NextResponse } from "next/server";
import { isCentralStoreConfigured } from "@/lib/centralStore";
import { ALL_LEAGUE_IDS } from "@/lib/leaguesPayload";
import { readSnapshotMeta } from "@/lib/snapshots";
import { SEASON } from "@/lib/season";
import { logligBlockedUntil } from "@/lib/syncSources";

export const dynamic = "force-dynamic";

/** מקור שלא החזיר נתונים תקינים יותר מזה נחשב תקול. הסנכרון היומי רץ כל 24 שעות. */
const MAX_AGE_HOURS = 30;

const NAMES: Record<string, string> = {
  "15751": "ליגת העל",
  "15752": "לאומית א׳",
  "15753": "לאומית ב׳",
  ES_SL: "ספרד",
  IT_SA: "איטליה",
  DE_RBBL1: "גרמניה"
};

/**
 * מצב המקורות: מתי כל ליגה נמשכה לאחרונה בהצלחה, מתי הנתונים שלה השתנו, והכשל האחרון.
 * קורא רק את המטא-דאטה מהשמירה המרכזית (בלי לפנות למקורות), ולכן זול. משמש את מסך "מצב מקורות"
 * של המנהל ואת הבדיקה היומית ב-GitHub Actions, שנכשלת (ושולחת מייל) כש-ok הוא false.
 */
export async function GET() {
  const configured = isCentralStoreConfigured();
  const meta = await readSnapshotMeta();
  const now = Date.now();
  const leagues = ALL_LEAGUE_IDS.map(id => {
    const m = meta[id];
    const ageHours = m?.lastOkAt ? Math.round(((now - Date.parse(m.lastOkAt)) / 36e5) * 10) / 10 : null;
    const failingNow = Boolean(m?.lastFailAt && (!m.lastOkAt || Date.parse(m.lastFailAt) > Date.parse(m.lastOkAt)));
    return {
      id,
      name: NAMES[id] || id,
      ok: ageHours !== null && ageHours <= MAX_AGE_HOURS,
      failingNow,
      lastOkAt: m?.lastOkAt ?? null,
      ageHours,
      changedAt: m?.changedAt ?? null,
      counts: m ? { standings: m.standings, results: m.results, upcoming: m.upcoming } : null,
      lastFailAt: m?.lastFailAt ?? null,
      lastFailReason: m?.lastFailReason ?? null
    };
  });
  const blockedUntil = await logligBlockedUntil();
  return NextResponse.json(
    {
      ok: configured && leagues.every(l => l.ok),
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
