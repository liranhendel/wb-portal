/* סדר הטבלה בליגות ישראל לפי תקנון ההתאחדות (סעיף "קביעת הדירוג"):
   - קודם לפי נקודות.
   - שתי קבוצות בשוויון: מי שניצחה יותר במפגשים ביניהן. אם מספר הניצחונות שווה, הפרש הסלים במפגשים ביניהן.
   - שלוש קבוצות ומעלה בשוויון: הנקודות שצברו במשחקים ביניהן, ואם גם הן שוות, הפרש הסלים במשחקים ביניהן.
   - מה שנשאר שווה גם אחרי זה הוכרע בתקנון במשחק נוסף. עד שזה קורה הקבוצות חולקות מקום (shared),
     ונשארות בסדר שבו המקור הציג אותן.
   כשבתוך קבוצת שוויון של שלוש ומעלה נשארת תת-קבוצה קטנה יותר שעדיין שווה, הכללים מופעלים עליה מחדש,
   רק על המשחקים שבתוכה (כמו ב-FIBA). כך שתי קבוצות שנשארו שוות מוכרעות במפגש הישיר ביניהן. */

export interface TiebreakRow {
  name: string;
  pts: number;
  shared?: boolean;
}

export interface TiebreakGame {
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  qHome?: number[] | null;
}

/** תוצאה טכנית היא 20:0. המפסידה בטכני מקבלת 0 נקודות במקום 1. */
function isTechnical(g: TiebreakGame): boolean {
  if (g.qHome && g.qHome.length) return false;
  return (g.homeScore === 20 && g.awayScore === 0) || (g.homeScore === 0 && g.awayScore === 20);
}

interface Mini {
  wins: number;
  pts: number;
  diff: number;
}

function miniTable(names: string[], games: TiebreakGame[]): Map<string, Mini> {
  const set = new Set(names);
  const table = new Map<string, Mini>(names.map(n => [n, { wins: 0, pts: 0, diff: 0 }]));
  for (const g of games) {
    if (!set.has(g.home) || !set.has(g.away) || g.home === g.away) continue;
    if (g.homeScore === g.awayScore) continue;
    const tech = isTechnical(g);
    const homeWon = g.homeScore > g.awayScore;
    const winner = table.get(homeWon ? g.home : g.away)!;
    const loser = table.get(homeWon ? g.away : g.home)!;
    const margin = Math.abs(g.homeScore - g.awayScore);
    winner.wins += 1;
    winner.pts += 2;
    winner.diff += margin;
    loser.pts += tech ? 0 : 1;
    loser.diff -= margin;
  }
  return table;
}

/**
 * מסדר קבוצה של קבוצות שוות בנקודות. מחזיר רשימת "דרגות": כל דרגה היא רשימת שמות שחולקים מקום.
 * הסדר בתוך דרגה משותפת נשמר לפי הסדר שבו הן הגיעו (סדר המקור).
 */
function rankTied(names: string[], games: TiebreakGame[]): string[][] {
  if (names.length < 2) return [names];
  const mt = miniTable(names, games);
  const key = (n: string): [number, number] => {
    const m = mt.get(n)!;
    // שתי קבוצות: לפי מספר הניצחונות במפגשים ביניהן. שלוש ומעלה: לפי הנקודות במשחקים ביניהן.
    return [names.length === 2 ? m.wins : m.pts, m.diff];
  };
  const sorted = names
    .map((n, i) => ({ n, i, k: key(n) }))
    .sort((a, b) => (b.k[0] - a.k[0]) || (b.k[1] - a.k[1]) || (a.i - b.i));
  const groups: string[][] = [];
  for (const x of sorted) {
    const last = groups[groups.length - 1];
    const prev = last ? sorted.find(y => y.n === last[0])! : null;
    if (prev && prev.k[0] === x.k[0] && prev.k[1] === x.k[1]) last.push(x.n);
    else groups.push([x.n]);
  }
  if (groups.length === 1) return groups; // אי אפשר להכריע: כולן חולקות מקום
  // תת-קבוצה שעדיין שווה ושקטנה מהקבוצה המקורית: מפעילים עליה את הכללים מחדש
  return groups.flatMap(g => (g.length > 1 ? rankTied(g, games) : [g]));
}

/**
 * מחזיר עותק של הטבלה בסדר לפי התקנון, עם shared=true לקבוצה שחולקת מקום עם זו שמעליה.
 * הסימון shared שהגיע מהמקור נמחק ומחושב מחדש, כדי ששני העמודים של Loglig (שמכריעים אחרת) לא ישפיעו.
 */
export function applyIsraeliTiebreak<T extends TiebreakRow>(standings: T[], results: TiebreakGame[]): T[] {
  const indexed = standings.map((s, i) => ({ s, i }));
  indexed.sort((a, b) => (b.s.pts - a.s.pts) || (a.i - b.i));
  const out: T[] = [];
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j < indexed.length && indexed[j].s.pts === indexed[i].s.pts) j++;
    const block = indexed.slice(i, j).map(x => x.s);
    const byName = new Map(block.map(s => [s.name, s]));
    const ranks = block.length > 1 ? rankTied(block.map(s => s.name), results) : [[block[0].name]];
    for (const r of ranks) {
      r.forEach((n, k) => {
        const row = { ...byName.get(n)! };
        delete row.shared;
        if (k > 0) row.shared = true;
        out.push(row);
      });
    }
    i = j;
  }
  return out;
}
