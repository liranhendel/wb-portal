/**
 * משחקים שעוד לא נגמרו לפי המקור והתאריך שלהם כבר עבר.
 * הספים זהים לאלה שהאתר מציג (pendingGameStatus ב-public/js/portal.js): עד שבוע "ממתין לתוצאה",
 * ואחרי שבוע "נדחה". משחק של אתמול עדיין לא נחשב איחור, כי המקורות מתעדכנים בדרך כלל עד למחרת.
 */
export const LATE_AFTER_DAYS = 2;
export const POSTPONED_AFTER_DAYS = 7;

export interface PendingGame {
  home: string;
  away: string;
  date: string;
  round?: number;
  /** משחק שרץ עכשיו לפי המקור: לא נחשב איחור */
  live?: boolean;
}

export interface LateGame {
  home: string;
  away: string;
  date: string;
  round?: number;
  /** כמה ימים עברו מתאריך המשחק עד היום (שעון ישראל) */
  daysLate: number;
}

export interface LateGames {
  /** LATE_AFTER_DAYS עד POSTPONED_AFTER_DAYS ימים אחרי התאריך: התוצאה כנראה עוד לא נקלטה */
  waiting: LateGame[];
  /** יותר מ-POSTPONED_AFTER_DAYS ימים: האתר מציג "נדחה". לידיעה בלבד */
  postponed: LateGame[];
}

function dayNumber(dmy: string): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(dmy || "").trim());
  if (!m) return null;
  return Math.round(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])) / 86_400_000);
}

/** today: תאריך היום בשעון ישראל, dd/mm/yyyy (israelDate ב-lib/leaguesPayload.ts) */
export function lateUpcoming(upcoming: PendingGame[] | undefined | null, today: string): LateGames {
  const out: LateGames = { waiting: [], postponed: [] };
  const t = dayNumber(today);
  if (t === null) return out;
  for (const g of upcoming || []) {
    if (!g || g.live) continue;
    const d = dayNumber(g.date);
    if (d === null) continue;
    const daysLate = t - d;
    if (daysLate < LATE_AFTER_DAYS) continue;
    const late: LateGame = { home: g.home, away: g.away, date: g.date, ...(g.round != null ? { round: g.round } : {}), daysLate };
    (daysLate > POSTPONED_AFTER_DAYS ? out.postponed : out.waiting).push(late);
  }
  const byDate = (a: LateGame, b: LateGame) => b.daysLate - a.daysLate || a.home.localeCompare(b.home);
  out.waiting.sort(byDate);
  out.postponed.sort(byDate);
  return out;
}
