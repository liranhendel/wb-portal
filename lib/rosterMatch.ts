/**
 * התאמת שמות שחקנים שנקראו מכתב יד לסגל הקבוצה.
 *
 * בעבר המודל קיבל את רשימת הסגל בפרומפט ו"בחר" ממנה שם לכל שורה. התוצאה: שמות נכונים בשורות ברורות, אבל שורות אחרות
 * קיבלו שם אחר מהסגל (החלפות בין שחקנים, או שחקן מהסגל שכלל לא בטופס). עכשיו המודל מתעתק את מה שכתוב בלבד,
 * וההתאמה לסגל נעשית כאן, לפי דמיון אותיות: שם מתעדכן לאיות שבסגל רק כשהוא דומה לו מאוד ואין שם סגל אחר שדומה באותה מידה.
 * שם שלא דומה לאף אחד נשאר כפי שנקרא.
 */

import type { DecodedPlayer, RosterHint } from "./scoresheetValidation";

/** אותיות שבכתב יד קל להחליף ביניהן: החלפה ביניהן עולה חצי. */
const CONFUSABLE: [string, string][] = [
  ["ר", "ד"], ["ו", "ן"], ["ו", "ז"], ["ט", "ת"], ["כ", "ב"], ["מ", "ס"], ["ה", "ח"], ["ח", "ת"], ["ע", "צ"], ["ג", "נ"], ["ב", "נ"], ["י", "ו"], ["ך", "ן"]
];
const confusable = (a: string, b: string) => CONFUSABLE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

function norm(s: string): string {
  return String(s || "")
    .replace(/["״׳'`.,\-()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function distance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const sub = a[i - 1] === b[j - 1] ? 0 : confusable(a[i - 1], b[j - 1]) ? 0.5 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + sub);
    }
    prev = cur;
  }
  return prev[n];
}

const similarity = (a: string, b: string) => (a || b ? 1 - distance(a, b) / Math.max(a.length, b.length) : 1);

/** ציון התאמה בין שם שנקרא לשם בסגל, בין 0 ל-1. */
export function nameMatchScore(read: string, rosterName: string): number {
  const a = norm(read);
  const b = norm(rosterName);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const whole = similarity(a, b);
  // כל מילה שנקראה (למשל שם פרטי בלבד) דומה למילה אחרת בשם שבסגל
  const rt = a.split(" ");
  const bt = b.split(" ");
  const used = new Set<number>();
  let sum = 0;
  let allMatch = true;
  for (const t of rt) {
    let best = 0;
    let bestIdx = -1;
    bt.forEach((u, i) => {
      if (used.has(i)) return;
      const s = similarity(t, u);
      if (s > best) {
        best = s;
        bestIdx = i;
      }
    });
    if (best < 0.8 || bestIdx < 0) {
      allMatch = false;
      break;
    }
    used.add(bestIdx);
    sum += best;
  }
  const token = allMatch ? (sum / rt.length) * (0.8 + 0.2 * (rt.length / bt.length)) : 0;
  return Math.max(whole, token);
}

const ACCEPT = 0.72;
const MARGIN = 0.08;

/**
 * מחליף שם שנקרא באיות שבסגל כשההתאמה חד משמעית. כל שם בסגל מוצמד לשורה אחת לכל היותר (הדומה ביותר).
 * שחקנים ללא התאמה ברורה נשארים עם השם כפי שנקרא.
 */
export function snapNamesToRoster(players: DecodedPlayer[] | undefined, roster?: RosterHint[]): DecodedPlayer[] {
  if (!Array.isArray(players)) return [];
  const names = [...new Set((roster || []).map(r => String(r?.name || "").trim()).filter(Boolean))];
  if (!names.length) return players;

  const picks: { idx: number; name: string; score: number }[] = [];
  players.forEach((p, idx) => {
    const read = String(p?.name || "").trim();
    if (!read) return;
    const scored = names.map(n => ({ n, s: nameMatchScore(read, n) })).sort((x, y) => y.s - x.s);
    const best = scored[0];
    const second = scored[1];
    if (best && best.s >= ACCEPT && (!second || best.s - second.s >= MARGIN)) picks.push({ idx, name: best.n, score: best.s });
  });

  // שם סגל אחד לא מוצמד לשתי שורות: הדומה יותר מנצח, והשנייה נשארת כפי שנקראה
  const winner = new Map<string, { idx: number; score: number }>();
  for (const pk of picks) {
    const cur = winner.get(pk.name);
    if (!cur || pk.score > cur.score) winner.set(pk.name, { idx: pk.idx, score: pk.score });
  }
  const snapped = new Map<number, string>();
  for (const [name, w] of winner) snapped.set(w.idx, name);
  return players.map((p, idx) => (snapped.has(idx) ? { ...p, name: snapped.get(idx)! } : p));
}
