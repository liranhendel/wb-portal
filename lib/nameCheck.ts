/**
 * בדיקת שמות על חיתוך מוגדל של עמודת השמות.
 *
 * קריאה חופשית של כתב יד קשה נותנת שמות שנראים סבירים אבל לא דומים לשם בסגל ("שלום מגידי" במקום "משה אוזלבו"), ולכן התאמה
 * לפי דמיון אותיות לא תופסת אותם. בחירה מרשימה סגורה קלה בהרבה: המודל מקבל חיתוך מוגדל של טבלת הקבוצה ואת שמות הסגל שלא הותאמו,
 * ולכל שורה שלא הותאמה בביטחון בוחר שם מהרשימה, או "אחר" כששחקן אורח.
 *
 * כדי שלא יוצמד שם רק כי הוא "היחיד שנשאר":
 *  - המודל חייב לבחור באופן מפורש ולציין ביטחון; ניחוש ("unsure") נזרק.
 *  - הסיווג שבטופס הוא רמז חלש בלבד. כשהוא רחוק מהסיווג הרשום של השם שנבחר (1.5 ומעלה), הבחירה מוחלת רק אם גם השם שנקרא
 *    בקריאה הראשונה דומה לו במעט. אחרת היא מדווחת בהערה כהצעה בלבד ולא מוחלת. (בשורה אחת הסיווג בטופס היה 1 והרשום 4.0, ובשורה אחרת
 *    המודל בחר בביטחון שם לא נכון: שום אחד מהם לבדו לא מספיק.)
 *  - שם סגל אחד לשורה אחת: כששתי שורות בוחרות אותו, מנצחת הבטוחה יותר, ובשוויון אף אחת.
 *  - כל בחירה מדווחת בהערת הפענוח.
 * שורה שהמודל קבע שהיא שחקן אורח ננעלת בשם שנקרא, והתאמת הסגל לא משנה אותה אחר כך.
 */

import { nameMatchScore, rowMatchStatuses } from "./rosterMatch";
import type { DecodedPlayer, RosterHint } from "./scoresheetValidation";

export interface NameCheckRow {
  idx: number;
  jersey: string;
  /** הסיווג שנקרא מהטופס, כמחרוזת (או ריק). */
  cls: string;
}
export interface NameCandidate {
  name: string;
  classification?: string;
}
export interface NameCheckPlan {
  rows: NameCheckRow[];
  candidates: NameCandidate[];
}
export type NameConfidence = "sure" | "likely" | "unsure";
export interface NameChoice {
  choice: string | null;
  confidence: NameConfidence;
  written: string;
}

const MAX_ROWS = 12;
/** פער סיווג (שבטופס מול הסגל) שמעליו נדרש גם דמיון בין השם שנקרא לשם שנבחר. */
const CLASS_GAP = 1.5;
const GAP_TEXT_SUPPORT = 0.4;

const cleanJersey = (v: unknown) => String(v ?? "").trim().replace(/^#/, "");
const normName = (s: string) => String(s || "").replace(/["״׳'`]/g, "").replace(/\s+/g, " ").trim();
const num = (v: unknown): number | null => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * אילו שורות לבדוק ומול אילו שמות: שורות שהתאמתן לסגל לא בטוחה (גבולית או בכלל לא), מול שמות הסגל שלא הוצמדו בביטחון לשורה אחרת.
 * null כשאין מה לבדוק (הכול הותאם, אין סגל, או אין מספרי חולצה ברורים).
 */
export function planNameCheck(players: DecodedPlayer[] | undefined, roster?: RosterHint[], blocked?: Iterable<string>): NameCheckPlan | null {
  if (!Array.isArray(players) || !players.length || !Array.isArray(roster) || !roster.length) return null;
  const { status, snapped } = rowMatchStatuses(players, roster);
  const strongNames = new Set<string>();
  status.forEach((s, i) => {
    if (s === "strong") strongNames.add(snapped[i]);
  });

  // שמות שהצד השני של המשחק מחזיק בביטחון לא מוצעים: שחקן רשום בכמה קבוצות, אבל במשחק אחד הוא משחק בצד אחד
  const blockedNames = new Set(Array.from(blocked || [], x => String(x).trim()));
  const seenNames = new Set<string>();
  const candidates: NameCandidate[] = [];
  for (const r of roster) {
    const name = String(r?.name || "").trim();
    if (!name || seenNames.has(name) || strongNames.has(name) || blockedNames.has(name)) continue;
    seenNames.add(name);
    candidates.push({ name, classification: r?.classification ? String(r.classification) : undefined });
  }
  if (!candidates.length) return null;

  const rows: NameCheckRow[] = [];
  const jerseyCount = new Map<string, number>();
  players.forEach(p => {
    const j = cleanJersey(p?.number);
    if (j) jerseyCount.set(j, (jerseyCount.get(j) || 0) + 1);
  });
  players.forEach((p, idx) => {
    if (status[idx] === "strong") return;
    const jersey = cleanJersey(p?.number);
    // בלי מספר חולצה, או עם מספר כפול, אי אפשר לזהות את השורה בתשובה
    if (!jersey || jerseyCount.get(jersey) !== 1) return;
    rows.push({ idx, jersey, cls: p?.classification == null ? "" : String(p.classification).trim() });
  });
  if (!rows.length) return null;
  return { rows: rows.slice(0, MAX_ROWS), candidates };
}

export function buildNamesPrompt(side: "home" | "away", plan: NameCheckPlan): string {
  const teamWord = side === "home" ? "HOME" : "AWAY";
  const rows = plan.rows
    .map((r, i) => `${i + 1}. jersey number ${r.jersey}${r.cls ? `, classification written on the sheet: ${r.cls}` : ""}`)
    .join("\n");
  const cands = plan.candidates.map(c => `- ${c.name}${c.classification ? ` (registered classification ${c.classification})` : ""}`).join("\n");
  return `You identify handwritten player names on an Israeli wheelchair basketball scoresheet (the Israeli Association for Disabled Sports form). The image is an enlarged crop of the player list of the ${teamWord} team. The form is Hebrew, so it reads right to left. Each row is one player. From the right edge: the jersey number (handwritten), the player's name (handwritten Hebrew, often slanted and written across the printed line, sometimes only a first name), and at the far left the classification (a number from 1 to 4.5).

An earlier reading could not match some rows to the team's registered roster. For each row listed below, decide which registered player it is.

HOW TO DECIDE
- Find the row by its jersey number. Follow the printed band of the row, and do not move a name to the neighbouring row.
- Compare the handwriting with each candidate name: the number of words, the first and the last letters, the overall length, the letters that rise above or fall below the line. Choose a candidate only when the handwriting plausibly spells that name.
- The player may be a guest who is not on the roster. Then "choice" must be null. Never pick a candidate only because it is the closest, or because it is the only one left.
- The classification written on the sheet is only a weak hint: the registered classification can differ.
- A candidate belongs to at most one row.
- "confidence": "sure" = the letters clearly fit; "likely" = most letters fit; "unsure" = you are guessing (an unsure answer is ignored).

ROWS TO DECIDE:
${rows}

CANDIDATES (the team's registered players that are not yet assigned; use the exact spelling given):
${cands}

Return strictly valid JSON:
{ "rows": [ { "jersey": "7", "choice": "exact candidate name, or null", "confidence": "sure" | "likely" | "unsure", "written": "the letters you see, in Hebrew" } ] }`;
}

/** מפרש את תשובת המודל: מפתח = מספר חולצה. שם שלא ברשימת המועמדים נחשב לא תקין (null עם unsure). */
export function parseNameChoices(json: Record<string, any> | null | undefined, plan: NameCheckPlan): Map<string, NameChoice> {
  const out = new Map<string, NameChoice>();
  const rows = json && Array.isArray(json.rows) ? json.rows : [];
  const byNorm = new Map(plan.candidates.map(c => [normName(c.name), c.name]));
  const wanted = new Set(plan.rows.map(r => r.jersey));
  for (const r of rows) {
    const jersey = cleanJersey(r?.jersey);
    if (!jersey || !wanted.has(jersey) || out.has(jersey)) continue;
    const conf: NameConfidence = r?.confidence === "sure" ? "sure" : r?.confidence === "likely" ? "likely" : "unsure";
    const raw = r?.choice == null || String(r.choice).trim() === "" || String(r.choice).trim().toLowerCase() === "null" ? null : String(r.choice);
    const choice = raw === null ? null : byNorm.get(normName(raw)) ?? undefined;
    if (choice === undefined) {
      out.set(jersey, { choice: null, confidence: "unsure", written: String(r?.written || "") });
      continue;
    }
    out.set(jersey, { choice, confidence: conf, written: String(r?.written || "") });
  }
  return out;
}

const rank = (c: NameConfidence) => (c === "sure" ? 2 : c === "likely" ? 1 : 0);

export interface NameCheckApplied {
  players: DecodedPlayer[];
  picks: { from: string; to: string }[];
  /** בחירות שלא הוחלו כי הסיווג רחוק והשם שנקרא לא דומה: מדווחות כהצעה. */
  suggestions: { jersey: string; from: string; to: string }[];
}

/** מחיל את הבחירות על שורות התכנית. שמות שנבחרו נקבעים (ננעלים); שורת אורח ננעלת בשם שנקרא. */
export function applyNameChoices(players: DecodedPlayer[], plan: NameCheckPlan, choices: Map<string, NameChoice>): NameCheckApplied {
  const candCls = new Map(plan.candidates.map(c => [c.name, num(c.classification)]));
  const accepted: { row: NameCheckRow; name: string; conf: number }[] = [];
  const guests: NameCheckRow[] = [];
  const suggestions: { jersey: string; from: string; to: string }[] = [];

  for (const row of plan.rows) {
    const ch = choices.get(row.jersey);
    if (!ch || ch.confidence === "unsure") continue;
    if (ch.choice === null) {
      guests.push(row);
      continue;
    }
    if (!candCls.has(ch.choice)) continue; // השם כבר הוצמד בביטחון לשורה אחרת בקריאה הסופית של הטבלה
    const sheet = num(row.cls);
    const reg = candCls.get(ch.choice) ?? null;
    if (sheet !== null && reg !== null && Math.abs(sheet - reg) >= CLASS_GAP) {
      const read = String(players[row.idx]?.name || "").trim();
      if (nameMatchScore(read, ch.choice) < GAP_TEXT_SUPPORT) {
        suggestions.push({ jersey: row.jersey, from: read, to: ch.choice });
        continue;
      }
    }
    accepted.push({ row, name: ch.choice, conf: rank(ch.confidence) });
  }

  // שם סגל אחד לשורה אחת
  const byName = new Map<string, typeof accepted>();
  for (const a of accepted) byName.set(a.name, [...(byName.get(a.name) || []), a]);
  const final: typeof accepted = [];
  for (const list of byName.values()) {
    if (list.length === 1) {
      final.push(list[0]);
      continue;
    }
    const top = Math.max(...list.map(x => x.conf));
    const best = list.filter(x => x.conf === top);
    if (best.length === 1) final.push(best[0]);
  }

  const out = players.map(p => ({ ...p }));
  const picks: { from: string; to: string }[] = [];
  for (const g of guests) out[g.idx].nameLocked = true;
  for (const a of final) {
    const before = String(out[a.row.idx].name || "").trim();
    out[a.row.idx].name = a.name;
    out[a.row.idx].nameLocked = true;
    if (before !== a.name) picks.push({ from: before, to: a.name });
  }
  return { players: out, picks, suggestions };
}
