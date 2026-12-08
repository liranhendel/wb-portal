/**
 * בדיקת עבירות על חיתוך מוגדל של עמודות העבירות.
 *
 * בטופס כל עבירה נרשמת בקופסה שמצוירת ביד בשורה של השחקן. הקופסאות לא מיושרות לעמודות המודפסות, ולעיתים נכנסות לשורה שמעל
 * או מתחת, ולכן ספירה מתוך חיתוך הטבלה כולו טועה (שחקן בלי עבירות קיבל 3, ואחר 4 במקום 3). כאן קריאה ייעודית אחת לקבוצה
 * רואה רק את מספרי החולצה ועמודות העבירות, בהגדלה, וסופרת קופסאות לכל שורה, עם הנחיה להצמיד כל קופסה לשורה שמחזיקה את רובה.
 *
 * הערך שהמודל ציין בביטחון ("sure" / "likely") מחליף את הערך מקריאת הטבלאות, וכל שינוי מדווח בהערה. ניחוש ("unsure") נזרק.
 */

import type { DecodedPlayer } from "./scoresheetValidation";

export interface FoulRow {
  idx: number;
  jersey: string;
  /** העבירות כפי שנקראו בקריאת הטבלאות. */
  first: number | null;
}
export type FoulConfidence = "sure" | "likely" | "unsure";
export interface FoulCount {
  fouls: number;
  confidence: FoulConfidence;
}

const MAX_ROWS = 14;
const cleanJersey = (v: unknown) => String(v ?? "").trim().replace(/^#/, "");

/** השורות לספירה: כל שחקן עם מספר חולצה שמופיע פעם אחת בלבד (אחרת אי אפשר לזהות את השורה בתשובה). */
export function planFoulsCheck(players: DecodedPlayer[] | undefined): FoulRow[] | null {
  if (!Array.isArray(players) || !players.length) return null;
  const count = new Map<string, number>();
  for (const p of players) {
    const j = cleanJersey(p?.number);
    if (j) count.set(j, (count.get(j) || 0) + 1);
  }
  const rows: FoulRow[] = [];
  players.forEach((p, idx) => {
    const jersey = cleanJersey(p?.number);
    if (!jersey || count.get(jersey) !== 1) return;
    const f = p?.fouls;
    rows.push({ idx, jersey, first: typeof f === "number" && Number.isFinite(f) ? f : null });
  });
  return rows.length ? rows.slice(0, MAX_ROWS) : null;
}

export function buildFoulsPrompt(side: "home" | "away", rows: FoulRow[]): string {
  const teamWord = side === "home" ? "HOME" : "AWAY";
  const list = rows.map((r, i) => `${i + 1}. jersey number ${r.jersey}`).join("\n");
  return `You count the personal fouls on a handwritten wheelchair basketball scoresheet (the Israeli Association for Disabled Sports form). The image is an enlarged crop of the ${teamWord} team's player table. At the left of the image is the column of handwritten jersey numbers ("מס' שחקן"), one per row. To the right of it is the fouls area ("עבירות"): five printed columns headed 1 2 3 4 5.

HOW FOULS ARE RECORDED
- Each personal foul of a player is written as a small box, drawn by hand in that player's row, starting from the first column. A box often has a letter or number scribbled inside it, and some boxes are filled in.
- COUNT THE BOXES in each row. A row with nothing drawn in it has 0 fouls. A row with five boxes has 5. A player never has more than 5.
- The boxes are drawn by hand: they are often not aligned with the printed columns (a box can be narrower or wider than a column, or two boxes can sit inside one printed column), and a box or its top or bottom edge can reach into the neighbouring row. Give each box to the row that holds MOST of it, and never count the same box for two rows. A row whose cells are empty except for the edge of a box from the row above or below has 0.
- Follow the horizontal printed line bands, one per row, and read each row against the jersey number at the left end of that same band.

ROWS TO COUNT (top to bottom):
${list}

For each row give how many boxes it holds, and your confidence: "sure" = you can see every box clearly; "likely" = a box or two is hard to place; "unsure" = you are guessing (an unsure answer is ignored).

Return strictly valid JSON:
{ "rows": [ { "jersey": "5", "fouls": 5, "confidence": "sure" | "likely" | "unsure" } ] }`;
}

/** מפרש את תשובת המודל: מפתח = מספר חולצה. ערך שאינו מספר 0-5 או שורה שלא התבקשה נזרקים. */
export function parseFoulCounts(json: Record<string, any> | null | undefined, rows: FoulRow[]): Map<string, FoulCount> {
  const out = new Map<string, FoulCount>();
  const list = json && Array.isArray(json.rows) ? json.rows : [];
  const wanted = new Set(rows.map(r => r.jersey));
  for (const r of list) {
    const jersey = cleanJersey(r?.jersey);
    if (!jersey || !wanted.has(jersey) || out.has(jersey)) continue;
    const n = typeof r?.fouls === "number" ? r.fouls : Number(r?.fouls);
    if (!Number.isFinite(n) || n < 0 || n > 5 || Math.round(n) !== n) continue;
    const confidence: FoulConfidence = r?.confidence === "sure" ? "sure" : r?.confidence === "likely" ? "likely" : "unsure";
    out.set(jersey, { fouls: n, confidence });
  }
  return out;
}

export interface FoulsApplied {
  players: DecodedPlayer[];
  changes: { jersey: string; from: number | null; to: number }[];
}

/** מחליף את העבירות לפי הספירה המוגדלת (ביטחון sure/likely). שורות שלא נספרו, או נספרו בניחוש, נשארות כפי שנקראו. */
export function applyFoulCounts(players: DecodedPlayer[], rows: FoulRow[], counts: Map<string, FoulCount>): FoulsApplied {
  const out = players.map(p => ({ ...p }));
  const changes: { jersey: string; from: number | null; to: number }[] = [];
  for (const r of rows) {
    const c = counts.get(r.jersey);
    if (!c || c.confidence === "unsure") continue;
    const cur = out[r.idx]?.fouls;
    const from = typeof cur === "number" && Number.isFinite(cur) ? cur : null;
    if (from === c.fouls) continue;
    out[r.idx].fouls = c.fouls;
    changes.push({ jersey: r.jersey, from, to: c.fouls });
  }
  return { players: out, changes };
}
