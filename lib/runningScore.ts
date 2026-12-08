/**
 * קריאת הרישום השוטף (רישום שוטף) של טופס משחק.
 *
 * במקום לבקש מהמודל "כמה נקודות קלע כל שחקן" (חישוב שהוא נוטה להמציא), מבקשים ממנו רשימת אירועי קליעה בסדר כרונולוגי:
 * "<מספר חולצה>@<סכום הקבוצה אחרי הקליעה>", למשל "11@2". את הנקודות של כל אירוע מחשב השרת מההפרש בין שני סכומים רצופים,
 * וזה נותן בדיקה עצמית חזקה: ההפרש חייב להיות 1, 2 או 3, הסכומים חייבים לעלות, והסכום האחרון חייב להיות התוצאה הסופית.
 * רישום שאינו עומד בכך לא משמש לחישוב נקודות.
 */

export interface LogParse {
  /** האירועים נקראו ועברו את הבדיקה המבנית (סכומים עולים, הפרשים 1-3). */
  ok: boolean;
  /** "<חולצה>:<נקודות>" לכל אירוע, בפורמט ש-reconcileTeamFromLog מקבל. ריק כש-ok=false. */
  compact: string[];
  /** הסכום האחרון שנקרא (null כשאין אירועים תקינים). */
  lastTotal: number | null;
  /** סיבה בעברית כשלא ok. */
  reason?: string;
  /** סוג הבעיה המבנית, כדי לנסח לקריאה החוזרת איפה להסתכל מחדש (gap: חסר אירוע בין from ל-to). */
  problem?: { kind: "gap" | "order" | "format"; from?: number; to?: number };
  /** האירועים המקוריים כפי שהמודל החזיר (למקרה של קריאה חוזרת עם הפניה לבעיה). */
  rawEvents?: string[];
  /** האירועים אחרי פענוח: מספר חולצה וסכום הקבוצה אחרי הקליעה (ריק כשלא ok). */
  events?: { num: string; total: number }[];
  /** סכומים מעל קווי סוף הרבע, כפי שהמודל דיווח. */
  quarterEnds: number[];
  /** כמה אירועים נקראו (לפני בדיקה). */
  eventCount: number;
}

interface RawEvent {
  num: string;
  total: number;
}

function toRawEvent(e: unknown): RawEvent | null {
  if (typeof e === "string") {
    const m = /^\s*#?\s*([^@:\s]{1,4})\s*[@:]\s*(\d{1,3})\s*$/.exec(e);
    return m ? { num: m[1], total: parseInt(m[2], 10) } : null;
  }
  if (e && typeof e === "object") {
    const o = e as Record<string, unknown>;
    const num = String(o.n ?? o.num ?? o.jersey ?? "").trim().replace(/^#/, "");
    const total = Number(o.t ?? o.total);
    if (num && Number.isFinite(total)) return { num, total: Math.round(total) };
  }
  return null;
}

export function parseRunningEvents(events: unknown, quarterEnds?: unknown): LogParse {
  const ends = Array.isArray(quarterEnds)
    ? quarterEnds.map(Number).filter(n => Number.isFinite(n) && n > 0).slice(0, 5)
    : [];
  const rawStrings = Array.isArray(events) ? events.map(e => (typeof e === "string" ? e : JSON.stringify(e))).slice(0, 80) : [];
  const fail = (reason: string, eventCount = 0, problem?: LogParse["problem"]): LogParse => ({
    ok: false,
    compact: [],
    lastTotal: null,
    reason,
    problem,
    rawEvents: rawStrings,
    quarterEnds: ends,
    eventCount
  });

  if (!Array.isArray(events) || !events.length) return fail("המודל לא החזיר אירועי קליעה ברישום השוטף", 0, { kind: "format" });

  const raw: RawEvent[] = [];
  for (const e of events) {
    const r = toRawEvent(e);
    if (!r) return fail(`אירוע לא תקין ברישום השוטף ("${String(typeof e === "string" ? e : JSON.stringify(e)).slice(0, 14)}")`, events.length, { kind: "format" });
    raw.push(r);
  }

  const compact: string[] = [];
  const parsedEvents: { num: string; total: number }[] = [];
  let prev = 0;
  for (const [i, r] of raw.entries()) {
    const diff = r.total - prev;
    if (diff < 1) {
      return fail(`הסכום ברישום לא עולה (אחרי ${prev} הגיע ${r.total}, אירוע ${i + 1})`, raw.length, { kind: "order", from: prev, to: r.total });
    }
    if (diff > 3) {
      return fail(`בין ${prev} ל-${r.total} חסר אירוע קליעה (הפרש ${diff} בלי קליעה אחת)`, raw.length, { kind: "gap", from: prev, to: r.total });
    }
    compact.push(`${r.num}:${diff}`);
    parsedEvents.push({ num: r.num, total: r.total });
    prev = r.total;
  }
  return { ok: true, compact, lastTotal: prev, quarterEnds: ends, eventCount: raw.length, rawEvents: rawStrings, events: parsedEvents };
}

/**
 * ממלא מספרי חולצה לא קריאים ("?") מקריאות אחרות של אותה עמודה. כל אירוע מזוהה לפי הסכום שאחריו (הסכום הוא מפתח ייחודי),
 * ולכן אפשר להשוות בין קריאות גם כשהן שונות במספר האירועים. ממלאים רק כשיש הצבעה ברורה: מספר אחד שנקרא ביותר קריאות
 * מהמספרים האחרים. קריאה שאין בה "?" לא משתנה.
 */
export function fillUnreadableJerseys(parse: LogParse, others: LogParse[]): LogParse {
  if (!parse.ok || !parse.events || !parse.events.some(e => e.num === "?")) return parse;
  const votes = new Map<number, Map<string, number>>();
  for (const o of others) {
    if (!o.ok || !o.events) continue;
    for (const e of o.events) {
      if (e.num === "?") continue;
      const m = votes.get(e.total) || new Map<string, number>();
      m.set(e.num, (m.get(e.num) || 0) + 1);
      votes.set(e.total, m);
    }
  }
  let changed = false;
  const events = parse.events.map(e => {
    if (e.num !== "?") return e;
    const m = votes.get(e.total);
    if (!m) return e;
    const ranked = [...m.entries()].sort((a, b) => b[1] - a[1]);
    if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) return e; // שוויון: לא מנחשים
    changed = true;
    return { num: ranked[0][0], total: e.total };
  });
  if (!changed) return parse;
  let prev = 0;
  const compact = events.map(e => {
    const diff = e.total - prev;
    prev = e.total;
    return `${e.num}:${diff}`;
  });
  return { ...parse, events, compact };
}

/** סכומי הרבעים המצטברים, למשל [19,15,11,13] -> [19,34,45,58]. */
export function cumulativeQuarters(q: unknown): number[] {
  if (!Array.isArray(q)) return [];
  let acc = 0;
  const out: number[] = [];
  for (const v of q) {
    const n = Number(v);
    if (!Number.isFinite(n)) return [];
    acc += n;
    out.push(acc);
  }
  return out;
}

/**
 * השוואה של קווי סוף הרבע ברישום השוטף לתוצאות הרבעים שנקראו בנפרד מהטבלה.
 * המודל לפעמים מדלג על קו אחד או מוסיף את קו סוף המשחק, ולכן אין זו סתירה כשהסכום שדווח קיים בין הסכומים המצטברים
 * (למשל 19, 34, 58 מול 19, 34, 45, 58). סתירה היא סכום שדווח ואינו סוף של אף רבע.
 * מחזיר הערה בעברית כשיש סתירה, או null כשאין סתירה או שאין מספיק נתונים להשוואה.
 */
export function quarterEndsNote(label: string, quarterEnds: number[], quarterScores: unknown): string | null {
  const cum = cumulativeQuarters(quarterScores);
  if (!cum.length || !quarterEnds.length) return null;
  const cumSet = new Set(cum);
  const stray = quarterEnds.filter(e => !cumSet.has(e));
  if (!stray.length) return null;
  return `${label}: קווי סוף הרבע ברישום השוטף (${quarterEnds.join(", ")}) לא תואמים לתוצאות הרבעים (${cum.join(", ")})`;
}
