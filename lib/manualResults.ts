/* תוצאות בליגות ישראל שהוזנו ידנית (data/il-manual-results.json), כשאי אפשר לקבל אותן מ-Loglig.
   תוצאה ידנית חלה רק על משחק שעדיין מופיע ברשימת המשחקים הקרובים של הליגה (אותו תאריך, אותן קבוצות).
   אז היא מועברת לתוצאות, והטבלה מתעדכנת: משחקים, ניצחון/הפסד, נקודות (ניצחון 2, הפסד 1, הפסד טכני 0), זכות וחובה.
   ברגע ש-Loglig מחזיר את התוצאה הרשמית, המשחק כבר לא ברשימת הקרובים וההזנה הידנית מתעלמת ממנו. */
import { applyIsraeliTiebreak } from "@/lib/ilTiebreak";

export interface ManualResult {
  league: string;
  date: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  /** תוצאות הרבעים, אם ידועות. נלקחות רק אם הסכום שווה לתוצאה הסופית. */
  qHome?: number[];
  qAway?: number[];
  /** ניצחון טכני: המפסידה מקבלת 0 נקודות ונרשמת בטור "טכני" ולא בהפסדים, כמו ב-Loglig. */
  technical?: boolean;
  /** התאריך שבו המשחק עדיין מופיע בלוח השמור, אם שוחק במועד אחר (date). השעה הישנה לא מוצגת. */
  scheduledDate?: string;
}

function validQuarters(m: ManualResult): boolean {
  const ok = (q: unknown): q is number[] => Array.isArray(q) && q.length >= 4 && q.length <= 8 && q.every(n => Number.isInteger(n) && n >= 0);
  if (!ok(m.qHome) || !ok(m.qAway) || m.qHome.length !== m.qAway.length) return false;
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  return sum(m.qHome) === m.homeScore && sum(m.qAway) === m.awayScore;
}

interface Row { name: string; gp: number; w: number; l: number; tech?: number; pts: number; pf?: number | null; pa?: number | null; shared?: boolean }
interface Game { id?: string; round?: number; date: string; time?: string; home: string; away: string; venue?: string; homeScore?: number; awayScore?: number; [k: string]: unknown }
interface League { standings?: Row[]; results?: Game[]; upcoming?: Game[]; [k: string]: unknown }

function slugId(prefix: string, home: string, away: string, date: string): string {
  return `${prefix}_${`${home}_${away}_${date}`.toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, "_").slice(0, 48)}`;
}

/** מחיל את התוצאות הידניות על ליגה אחת. מחזיר כמה תוצאות הוחלו. משנה את האובייקט במקום. */
export function applyManualResults(leagueId: string, lg: League, manual: ManualResult[]): number {
  if (!lg || !Array.isArray(lg.upcoming) || !Array.isArray(lg.results) || !Array.isArray(lg.standings)) return 0;
  let applied = 0;
  for (const m of manual) {
    if (m.league !== leagueId || !(m.homeScore >= 0) || !(m.awayScore >= 0) || m.homeScore === m.awayScore) continue;
    const same = (date?: string) => (date ? lg.upcoming!.findIndex(u => u.date === date && u.home === m.home && u.away === m.away) : -1);
    let idx = same(m.date);
    const moved = idx < 0;
    if (moved) idx = same(m.scheduledDate);
    if (idx < 0) continue;
    const id = slugId(`il${leagueId}`, m.home, m.away, m.date);
    if (lg.results.some(r => r.id === id)) continue;
    const home = lg.standings.find(s => s.name === m.home);
    const away = lg.standings.find(s => s.name === m.away);
    if (!home || !away) continue;
    const u = lg.upcoming[idx];
    lg.upcoming.splice(idx, 1);
    lg.results.push({
      ...u,
      ...(moved ? { date: m.date, time: undefined } : {}),
      id,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      source: `Loglig · מחזור ${u.round ?? ""}`.trim(),
      qHome: validQuarters(m) ? [...m.qHome!] : null,
      qAway: validQuarters(m) ? [...m.qAway!] : null,
      manual: true
    });
    const homeWon = m.homeScore > m.awayScore;
    for (const [row, mine, theirs, won] of [[home, m.homeScore, m.awayScore, homeWon], [away, m.awayScore, m.homeScore, !homeWon]] as const) {
      row.gp += 1;
      if (won) { row.w += 1; row.pts += 2; }
      else if (m.technical) { row.tech = (row.tech || 0) + 1; }
      else { row.l += 1; row.pts += 1; }
      if (typeof row.pf === "number") row.pf += mine;
      if (typeof row.pa === "number") row.pa += theirs;
    }
    applied++;
  }
  if (applied) {
    lg.standings = applyIsraeliTiebreak(lg.standings, lg.results as Array<{ home: string; away: string; homeScore: number; awayScore: number }>);
    lg.manualResults = applied;
  }
  return applied;
}
