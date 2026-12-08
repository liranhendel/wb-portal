/**
 * בדיקות איכות לפענוח טופס משחק.
 *
 * הפענוח מגיע ממודל שפה שרואה תמונה, ולכן אי אפשר לסמוך עליו בלי בדיקה בלתי תלויה.
 * הבעיה שנצפתה: כשהמודל קיבל את הסגל ואת התוצאה הצפויה בתוך ההנחיה, הוא החזיר את הסגל כמו שהוא
 * והמציא נקודות שמסתכמות בדיוק בתוצאה, ואז "האימות המתמטי" עבר כי הוא השווה את המספרים לאותה תוצאה.
 * כאן כל בדיקה נשענת על מה שנקרא מהטופס עצמו, ומשווה אותו לתוצאה הרשמית רק בדיעבד.
 */

export interface RosterHint {
  number?: string;
  name: string;
  classification?: string;
}

export interface DecodedPlayer {
  number?: string | null;
  name: string;
  classification?: string | null;
  points: number;
  fouls?: number | null;
  fg2Made?: number | null;
  fg3Made?: number | null;
  ftMade?: number | null;
  ftAttempted?: number | null;
  starter?: boolean | null;
  notes?: string | null;
  /** פנימי: הבדיקה על חיתוך מוגדל כבר החליטה על השם. התאמת הסגל לא משנה אותו, והשדה מוסר לפני שהתוצאה נשמרת. */
  nameLocked?: boolean;
}

export interface DecodedTeam {
  name?: string;
  coach?: string | null;
  totalScore?: number | null;
  players?: DecodedPlayer[];
}

export interface DecodedSheet {
  homeLog?: string[];
  awayLog?: string[];
  homeTeam?: DecodedTeam;
  awayTeam?: DecodedTeam;
  finalScoreRead?: { home?: number | null; away?: number | null } | null;
  quarterScores?: { home?: number[] | null; away?: number[] | null } | null;
  unreadable?: boolean;
  unreadableReason?: string | null;
  confidenceNote?: string | null;
  mathVerified?: boolean;
  modelUsed?: string;
  [k: string]: unknown;
}

export interface MatchContext {
  home?: string;
  away?: string;
  homeScore?: number;
  awayScore?: number;
  homeRoster?: RosterHint[];
  awayRoster?: RosterHint[];
}

export interface ReviewResult {
  /** ok: אפשר לשמור. review: לשמור, אבל עם אזהרה גלויה. reject: לא לשמור אוטומטית. */
  level: "ok" | "review" | "reject";
  reasons: string[];
}

export function normName(s: string): string {
  return String(s || "")
    .replace(/["״׳'`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const numKey = (v: unknown) => String(v ?? "").trim().replace(/^#/, "");

/** מילים משמעותיות משם קבוצה, בלי סימני פיסוק ובלי מילות תיאור כמו "עתודה". */
function teamTokens(name: string | undefined): string[] {
  const stop = new Set(["עתודה", "קבוצה", "בית", "הפועל", "מכבי", "בני", "עירוני"]);
  return normName(name || "")
    .replace(/[()\-–_.,]/g, " ")
    .split(" ")
    .filter(t => t.length >= 3 && !stop.has(t));
}

/** שם הקבוצה שנקרא מהטופס קרוב לשם הקבוצה במשחק (חפיפה במילה משמעותית אחת לפחות). */
export function teamNamesRelated(a: string | undefined, b: string | undefined): boolean {
  const ta = teamTokens(a);
  const tb = teamTokens(b);
  if (!ta.length || !tb.length) return true; // אין על מה להשוות
  return ta.some(x => tb.some(y => x === y || x.includes(y) || y.includes(x)));
}

/** גבול קשיח: שחקן מהסגל של היריבה לא יכול להופיע בקבוצה הזאת. */
export function enforceTeamRosterBoundary(
  players: DecodedPlayer[] | undefined,
  ownRoster?: RosterHint[],
  otherRoster?: RosterHint[]
): DecodedPlayer[] {
  if (!Array.isArray(players)) return [];
  const ownSet = new Set((ownRoster || []).map(r => normName(r.name)).filter(Boolean));
  const otherSet = new Set((otherRoster || []).map(r => normName(r.name)).filter(Boolean));
  return players.map(p => {
    const n = normName(p.name || "");
    if (n && otherSet.has(n) && !ownSet.has(n)) {
      return { ...p, name: p.number ? `שחקן #${p.number} (בדוק שם)` : "שחקן לא מזוהה (בדוק שם)" };
    }
    return p;
  });
}

interface LogTally {
  tally: Map<string, { pts: number; fg2: number; fg3: number; ft: number }>;
  valid: boolean;
  reason?: string;
  /** מספרי חולצה שברישום ואינם בטבלה (כשזו הסיבה לדחייה). */
  unknown?: string[];
  /** נקודות מאירועים שמספר החולצה שלהם לא נקרא ("?"), ולכן לא שויכו לשחקן. */
  unassignedPoints?: number;
}

/** כמה אירועי קליעה בלי מספר חולצה קריא מותר להשאיר בלי שיוך לשחקן, לפני שהרישום נדחה. */
const MAX_UNASSIGNED_EVENTS = 2;

/** בדיקה בלבד (בלי לשנות את הקבוצה): האם הרישום השוטף עקבי עם הטבלה ועם התוצאה שנקראה מהטופס. */
function tallyLog(team: DecodedTeam | undefined, compactLog: string[] | undefined, scoreReadFromSheet: number | null | undefined): LogTally {
  const tally: LogTally["tally"] = new Map();
  const bad = (reason: string, unknown?: string[]): LogTally => ({ tally, valid: false, reason, unknown });
  if (!team || !Array.isArray(team.players)) return bad("לא זוהתה טבלת שחקנים");
  if (!Array.isArray(compactLog) || !compactLog.length) return bad("המודל לא החזיר רישום שוטף (מי קלע כל נקודה)");
  if (!isNum(scoreReadFromSheet) || scoreReadFromSheet <= 0) return bad("לא נקראה תוצאה סופית כדי לאמת את הרישום השוטף");

  const known = new Set(team.players.map(p => numKey(p.number)).filter(Boolean));
  const unknownNums = new Set<string>();
  let logSum = 0;
  let unassignedEvents = 0;
  let unassignedPoints = 0;
  for (const entry of compactLog) {
    const [rawNum, rawPts] = String(entry || "").split(":");
    const num = numKey(rawNum);
    const pts = parseInt(rawPts || "0", 10);
    if (!num || !(pts >= 1 && pts <= 3)) return bad(`רישום שוטף פגום ("${String(entry).slice(0, 12)}")`);
    logSum += pts;
    if (num === "?") {
      unassignedEvents += 1;
      unassignedPoints += pts;
      continue;
    }
    if (!known.has(num)) unknownNums.add(num);
    const cur = tally.get(num) || { pts: 0, fg2: 0, fg3: 0, ft: 0 };
    cur.pts += pts;
    if (pts === 1) cur.ft += 1;
    else if (pts === 2) cur.fg2 += 1;
    else cur.fg3 += 1;
    tally.set(num, cur);
  }
  if (unassignedEvents > MAX_UNASSIGNED_EVENTS) return bad(`ברישום השוטף ${unassignedEvents} אירועי קליעה בלי מספר חולצה קריא`, ["?"]);
  if (unknownNums.size) return bad(`ברישום השוטף מופיעים מספרי חולצה שאינם בטבלת הקבוצה (${[...unknownNums].slice(0, 6).join(", ")})`, [...unknownNums]);
  if (logSum !== scoreReadFromSheet) return bad(`סכום הרישום השוטף (${logSum}) שונה מהתוצאה שנקראה (${scoreReadFromSheet})`);
  return { tally, valid: true, unassignedPoints };
}

/** האם הרישום עקבי (בלי להחיל אותו). משמש לבחירת הניסיון הטוב ביותר מכמה ניסיונות. */
export function checkTeamLog(
  team: DecodedTeam | undefined,
  compactLog: string[] | undefined,
  scoreReadFromSheet: number | null | undefined
): { valid: boolean; reason?: string; unknown?: string[]; unassignedPoints?: number } {
  const r = tallyLog(team, compactLog, scoreReadFromSheet);
  return { valid: r.valid, reason: r.reason, unknown: r.unknown, unassignedPoints: r.unassignedPoints };
}

/**
 * מחשב נקודות לכל שחקן מהרישום השוטף, אבל רק כשהרישום עקבי:
 *  - הסכום שווה לתוצאה שנקראה מהטופס (לא לתוצאה הרשמית שהמודל לא ראה),
 *  - וכל מספר חולצה ברישום שייך לשחקן שנקרא בטבלת הקבוצה.
 * מחזיר applied ובמקרה של דחייה גם reason בעברית, כדי שיהיה ברור למה הנקודות נשארו ריקות.
 */
export function reconcileTeamFromLog(
  team: DecodedTeam | undefined,
  compactLog: string[] | undefined,
  scoreReadFromSheet: number | null | undefined
): { applied: boolean; reason?: string; unassignedPoints?: number } {
  const r = tallyLog(team, compactLog, scoreReadFromSheet);
  if (!r.valid || !team || !Array.isArray(team.players)) return { applied: false, reason: r.reason };
  for (const p of team.players) {
    const rec = r.tally.get(numKey(p.number));
    p.points = rec ? rec.pts : 0;
    p.fg2Made = rec ? rec.fg2 : 0;
    p.fg3Made = rec ? rec.fg3 : 0;
    p.ftMade = rec ? rec.ft : 0;
  }
  team.totalScore = scoreReadFromSheet as number;
  return r.unassignedPoints ? { applied: true, unassignedPoints: r.unassignedPoints } : { applied: true };
}

/** תאימות לאחור: true כשהרישום יושם. */
export function reconcileTeamFromCompactLog(
  team: DecodedTeam | undefined,
  compactLog: string[] | undefined,
  scoreReadFromSheet: number | null | undefined
): boolean {
  return reconcileTeamFromLog(team, compactLog, scoreReadFromSheet).applied;
}

const sumPoints = (t?: DecodedTeam) => (t?.players || []).reduce((s, p) => s + (Number(p.points) || 0), 0);

/** שחקנים שהנקודות שלהם זהות למספר החולצה: סימן ברור לכך שהמודל המציא ולא קרא את הרישום השוטף. */
export function countNumberAsPoints(team?: DecodedTeam): { matches: number; scorers: number } {
  const scorers = (team?.players || []).filter(p => (Number(p.points) || 0) > 0);
  const matches = scorers.filter(p => {
    const n = parseInt(numKey(p.number), 10);
    return Number.isFinite(n) && n > 0 && n === Number(p.points);
  }).length;
  return { matches, scorers: scorers.length };
}

/**
 * unassignedPoints: נקודות ברישום השוטף שאין להן מספר חולצה קריא (מדווחות בנפרד). כשהסכום של השחקנים ועוד הנקודות האלה
 * שווה לתוצאה, אין טעם באזהרה שהסכום שונה מהתוצאה.
 */
export function assessDecodedSheet(parsed: DecodedSheet, ctx: MatchContext, modelUsed?: string, unassignedPoints?: { home?: number; away?: number }): ReviewResult {
  const reject: string[] = [];
  const review: string[] = [];

  if (parsed.unreadable) {
    reject.push(
      `המודל לא הצליח לקרוא את הטופס${parsed.unreadableReason ? ` (${String(parsed.unreadableReason).slice(0, 120)})` : ""}. כדאי לצלם שוב ישר, חד ובתאורה טובה.`
    );
    return { level: "reject", reasons: reject };
  }

  const sides: { key: "homeTeam" | "awayTeam"; label: string; official?: number; read?: number | null; roster?: RosterHint[]; ctxName?: string }[] = [
    { key: "homeTeam", label: ctx.home || "קבוצת הבית", official: ctx.homeScore, read: parsed.finalScoreRead?.home, roster: ctx.homeRoster, ctxName: ctx.home },
    { key: "awayTeam", label: ctx.away || "קבוצת החוץ", official: ctx.awayScore, read: parsed.finalScoreRead?.away, roster: ctx.awayRoster, ctxName: ctx.away }
  ];

  // 1. התוצאה שנקראה מהטופס מול התוצאה הרשמית
  const readKnown = sides.every(s => isNum(s.read));
  const officialKnown = sides.every(s => isNum(s.official));
  if (readKnown && officialKnown) {
    const mismatches = sides.filter(s => s.read !== s.official);
    const readTxt = `${sides[0].read}–${sides[1].read}`;
    const offTxt = `${sides[0].official}–${sides[1].official}`;
    if (mismatches.length === 2) {
      reject.push(`התוצאה שנקראה מהטופס (${readTxt}) שונה מהתוצאה הרשמית (${offTxt}). ייתכן שהועלה טופס של משחק אחר.`);
    } else if (mismatches.length === 1) {
      review.push(`התוצאה שנקראה מהטופס (${readTxt}) שונה מהתוצאה הרשמית (${offTxt}) אצל ${mismatches[0].label}.`);
    }
  } else if (!readKnown) {
    review.push("המודל לא קרא את התוצאה הסופית מהטופס, ולכן אין אימות בלתי תלוי של הנקודות.");
  }

  // 2. שמות הקבוצות שנקראו מהטופס
  for (const s of sides) {
    const name = parsed[s.key]?.name;
    if (name && s.ctxName && !teamNamesRelated(name, s.ctxName)) {
      review.push(`שם הקבוצה בטופס ("${String(name).slice(0, 40)}") לא דומה ל"${s.ctxName}".`);
    }
  }

  for (const s of sides) {
    const team = parsed[s.key];
    const players = team?.players || [];
    if (!players.length) {
      review.push(`לא זוהו שחקנים אצל ${s.label}.`);
      continue;
    }

    // 3. נקודות שהן מספר החולצה
    const nap = countNumberAsPoints(team);
    if (nap.matches >= 3 && nap.scorers > 0 && nap.matches / nap.scorers >= 0.3) {
      reject.push(`אצל ${s.label} הנקודות של ${nap.matches} שחקנים זהות למספר החולצה שלהם. המודל לא קרא את הרישום השוטף אלא המציא נתונים.`);
    }

    // 4. סכום נקודות השחקנים
    const total = sumPoints(team);
    const target = isNum(s.read) ? s.read : s.official;
    const explained = (s.key === "homeTeam" ? unassignedPoints?.home : unassignedPoints?.away) || 0;
    if (isNum(target) && total + explained !== target) {
      review.push(`סכום נקודות השחקנים אצל ${s.label} (${total}) שונה מהתוצאה (${target}).`);
    }

    // 5. שחקן אחד עם חלק לא סביר מהנקודות
    const teamTotal = isNum(target) ? target : total;
    const top = Math.max(0, ...players.map(p => Number(p.points) || 0));
    if (teamTotal >= 40 && top >= 25 && top / teamTotal > 0.5) {
      review.push(`אצל ${s.label} שחקן אחד נרשם עם ${top} מתוך ${teamTotal} נקודות. כדאי לבדוק מול הטופס.`);
    }

    // 6. עבירות
    if (players.some(p => (Number(p.fouls) || 0) > 5)) {
      review.push(`אצל ${s.label} יש שחקן עם יותר מ-5 עבירות, כנראה שגיאת קריאה.`);
    }

    // 7. שחקנים שאינם בסגל
    if (s.roster && s.roster.length >= 5) {
      const rosterNames = new Set(s.roster.map(r => normName(r.name)));
      const unknown = players.filter(p => p.name && !rosterNames.has(normName(p.name)) && !/בדוק שם/.test(p.name));
      if (unknown.length >= Math.max(3, Math.ceil(players.length / 2))) {
        review.push(`אצל ${s.label} ${unknown.length} משמות השחקנים לא מופיעים בסגל. ייתכן שהקריאה שגויה.`);
      }
    }
  }

  // 8. תוצאות רבעים
  const q = parsed.quarterScores;
  for (const [i, s] of sides.entries()) {
    const arr = i === 0 ? q?.home : q?.away;
    if (Array.isArray(arr) && arr.length) {
      const sum = arr.reduce((a, b) => a + (Number(b) || 0), 0);
      const target = isNum(s.read) ? s.read : s.official;
      if (isNum(target) && sum !== target) review.push(`סכום הרבעים אצל ${s.label} (${sum}) שונה מהתוצאה (${target}).`);
    }
  }

  // 9. מודל חלש
  if (modelUsed && /lite|nano|8b/i.test(modelUsed)) {
    review.push(`הפענוח נעשה במודל קל (${modelUsed}). הדיוק בכתב יד נמוך יותר, מומלץ לוודא מול הטופס.`);
  }

  if (reject.length) return { level: "reject", reasons: [...reject, ...review] };
  if (review.length) return { level: "review", reasons: review };
  return { level: "ok", reasons: [] };
}

/**
 * בחירת מודלים לפענוח.
 *  - strong: מודלי pro/flash רגילים (לא lite), החדש ביותר קודם ובאותה גרסה pro לפני flash. עד שלושה.
 *  - fallback: מודל lite אחד, שרץ במקביל כגיבוי ומשמש רק אם כל המודלים החזקים נכשלו.
 * מודלים בשמות שאין לנו דרך לדרג (למשל gemini-4-argon) לא נבחרים אוטומטית: בפועל הם החזירו 404, 429 ו-503
 * ובזבזו את זמן הבקשה. אפשר לקבע מודל ידנית עם משתנה הסביבה GEMINI_DECODE_MODEL (שמות מופרדים בפסיק).
 */
export function planGeminiModels(available: string[], override?: string): { strong: string[]; fallback: string[] } {
  const usable = available.filter(
    n => /^gemini-(\d+(?:\.\d+)?)/i.test(n) && !/embedding|tts|image|audio|live|thinking|robotics|computer|learnlm/i.test(n)
  );
  const version = (n: string) => parseFloat(/^gemini-(\d+(?:\.\d+)?)/i.exec(n)![1]);
  const isLite = (n: string) => /lite|nano|8b/i.test(n);
  const strong = usable
    .filter(n => !isLite(n) && /pro|flash/i.test(n))
    .sort((a, b) => version(b) - version(a) || Number(/pro/i.test(b)) - Number(/pro/i.test(a)) || a.localeCompare(b))
    .slice(0, 3);
  const fallback = usable.filter(isLite).sort((a, b) => version(b) - version(a)).slice(0, 1);
  const pinned = String(override || "")
    .split(",")
    .map(x => x.trim().replace(/^models\//, ""))
    .filter(Boolean);
  return { strong: [...pinned, ...strong.filter(n => !pinned.includes(n))].slice(0, 4), fallback };
}
