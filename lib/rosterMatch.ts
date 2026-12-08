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
  // נכתב שם אחד בלבד (שם פרטי): דמיון למילה הקרובה ביותר בשם שבסגל, בהנחה קלה כי המילה השנייה לא נכתבה
  let single = 0;
  if (rt.length === 1) {
    const best = Math.max(...bt.map(u => similarity(rt[0], u)));
    single = best >= 0.5 ? best * 0.85 : 0;
  }
  return Math.max(whole, token, single, partialTokens(rt, bt));
}

const ANCHOR = 0.85;
/** מילה (לפחות שתי אותיות) מהשם שנקרא שזהה או כמעט זהה למילה בשם שבסגל. */
function hasAnchor(read: string, rosterName: string): boolean {
  const rt = norm(read).split(" ").filter(t => t.length >= 2);
  const bt = norm(rosterName).split(" ").filter(t => t.length >= 2);
  return rt.some(t => bt.some(u => similarity(t, u) >= ANCHOR));
}

/**
 * התאמה חלקית: מילה אחת (שם פרטי או משפחה) זהה או כמעט זהה, והשנייה לא. מילים שדומות פחות מ-0.6 לא נספרות.
 * "איתמר חפיף" מול "איתמר תפילין" נותן בערך 0.5: לא מספיק לבד, אבל מספיק יחד עם סיווג זהה.
 */
function partialTokens(rt: string[], bt: string[]): number {
  const pairs: { i: number; j: number; s: number }[] = [];
  rt.forEach((t, i) => bt.forEach((u, j) => pairs.push({ i, j, s: similarity(t, u) })));
  pairs.sort((x, y) => y.s - x.s);
  const usedR = new Set<number>();
  const usedB = new Set<number>();
  let sum = 0;
  for (const pr of pairs) {
    if (pr.s < 0.6) break;
    if (usedR.has(pr.i) || usedB.has(pr.j)) continue;
    usedR.add(pr.i);
    usedB.add(pr.j);
    sum += pr.s;
  }
  return sum / Math.max(rt.length, bt.length);
}

/** סיווג כמספר (2.0 / "2" / "2,5"), או null כשאין. */
function classOf(v: unknown): number | null {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}
const sameClass = (a: number | null, b: number | null) => a !== null && b !== null && Math.abs(a - b) < 0.01;

// שלב 1: דמיון שם גבוה, בלי קשר לסיווג
const STRONG = 0.72;
const STRONG_MARGIN = 0.08;
// שלב 2: סיווג זהה (הסיווג נקרא מהטופס טוב יותר משמות) ודמיון שם סביר
const CLASS_ASSISTED = 0.42;
const CLASS_MARGIN = 0.08;
// שלב 3: דמיון שם בינוני, בלי סיווג, אבל עם פער ברור מהשם הבא
const MODERATE = 0.58;
const MODERATE_MARGIN = 0.2;

export interface WeakSnap {
  from: string;
  to: string;
}

/**
 * מחליף שם שנקרא באיות שבסגל כשההתאמה חד משמעית. כל שם בסגל מוצמד לשורה אחת לכל היותר (הדומה ביותר).
 * שורות ללא התאמה ברורה נשארות עם השם כפי שנקרא, ואף פעם לא מוחלפות בשם אחר רק כי הוא "היחיד שנשאר".
 * שלב 1: שם דומה מאוד. שלב 2: סיווג זהה ושם דומה סביר, מבין השחקנים שעדיין לא הותאמו; ושלב 2ב: מילה אחת זהה שמופיעה בשחקן אחד בלבד. שלב 3: שם דומה בינוני עם פער ברור.
 * התאמות של שלבים 2-3 מדווחות ב-weak, כדי שאפשר יהיה לבדוק אותן.
 */
export function snapNamesToRosterDetailed(
  players: DecodedPlayer[] | undefined,
  roster?: RosterHint[],
  blocked?: Iterable<string>
): { players: DecodedPlayer[]; weak: WeakSnap[] } {
  if (!Array.isArray(players)) return { players: [], weak: [] };
  const seen = new Set<string>();
  const entries: { name: string; cls: number | null }[] = [];
  for (const r of roster || []) {
    const name = String(r?.name || "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    entries.push({ name, cls: classOf(r?.classification) });
  }
  if (!entries.length) return { players, weak: [] };

  // שורות שהבדיקה על חיתוך מוגדל כבר החליטה עליהן (nameLocked): לא משנים אותן, והשם שבחרה נחשב תפוס
  const rosterNames = new Set(entries.map(e => e.name));
  const preClaimed = new Set<string>();
  for (const p of players) if (p?.nameLocked && rosterNames.has(String(p.name || "").trim())) preClaimed.add(String(p.name).trim());
  const rows = players
    .map((p, idx) => ({ idx, read: String(p?.name || "").trim(), cls: classOf(p?.classification), locked: !!p?.nameLocked }))
    .filter(r => r.read && !r.locked);
  const score = new Map<string, number>(); // `${idx}|${rosterName}`
  for (const r of rows) for (const e of entries) score.set(`${r.idx}|${e.name}`, nameMatchScore(r.read, e.name));
  const sc = (idx: number, name: string) => score.get(`${idx}|${name}`) || 0;

  // שמות שחקנים שהצד השני של המשחק כבר מחזיק בביטחון: שחקן רשום בכמה קבוצות, אבל במשחק אחד הוא משחק בצד אחד.
  // הם לא מוצמדים לשורות בשלבים שאינם דמיון גבוה (2 ומעלה). דמיון גבוה מאוד (שלב 1) נשאר מותר, וכפילות כזאת מדווחת בהערה
  const claimed = new Set<string>([...preClaimed, ...Array.from(blocked || [], x => String(x).trim())]); // שמות סגל שכבר הוצמדו
  const snapped = new Map<number, string>();
  const weak: WeakSnap[] = [];

  // בוחר לכל שורה את המועמד הטוב ביותר, ואם כמה שורות רוצות אותו שם סגל, הדומה ביותר מנצח
  const runPhase = (opts: { min: number; margin: number; classOnly: boolean; isWeak: boolean }) => {
    const picks: { idx: number; name: string; score: number }[] = [];
    for (const r of rows) {
      if (snapped.has(r.idx)) continue;
      const cands = entries
        .filter(e => !claimed.has(e.name) && (!opts.classOnly || sameClass(r.cls, e.cls)))
        .map(e => ({ n: e.name, s: sc(r.idx, e.name) }))
        .sort((a, b) => b.s - a.s);
      const best = cands[0];
      const second = cands[1];
      if (best && best.s >= opts.min && (!second || best.s - second.s >= opts.margin)) picks.push({ idx: r.idx, name: best.n, score: best.s });
    }
    const winner = new Map<string, { idx: number; score: number }>();
    for (const pk of picks) {
      const cur = winner.get(pk.name);
      if (!cur || pk.score > cur.score) winner.set(pk.name, { idx: pk.idx, score: pk.score });
    }
    for (const [name, w] of winner) {
      snapped.set(w.idx, name);
      claimed.add(name);
      if (opts.isWeak) weak.push({ from: players[w.idx].name, to: name });
    }
  };

  // שלב 1 מול כל הסגל (המרווח נמדד גם מול שמות שכבר הוצמדו, כמו קודם)
  {
    const picks: { idx: number; name: string; score: number }[] = [];
    for (const r of rows) {
      const cands = entries.map(e => ({ n: e.name, s: sc(r.idx, e.name) })).sort((a, b) => b.s - a.s);
      const best = cands[0];
      const second = cands[1];
      if (best && !preClaimed.has(best.n) && best.s >= STRONG && (!second || best.s - second.s >= STRONG_MARGIN)) picks.push({ idx: r.idx, name: best.n, score: best.s });
    }
    const winner = new Map<string, { idx: number; score: number }>();
    for (const pk of picks) {
      const cur = winner.get(pk.name);
      if (!cur || pk.score > cur.score) winner.set(pk.name, { idx: pk.idx, score: pk.score });
    }
    for (const [name, w] of winner) {
      snapped.set(w.idx, name);
      claimed.add(name);
    }
  }
  runPhase({ min: CLASS_ASSISTED, margin: CLASS_MARGIN, classOnly: true, isWeak: true });

  // שלב 2ב: מילה אחת (שם פרטי או משפחה) נקראה זהה, ורק שחקן אחד שעוד לא הותאם בסגל מכיל מילה כזאת.
  // המודל קורא לפעמים נכון את השם הפרטי ומעוות את המשפחה, וההתאמה הזאת מדווחת בהערה
  {
    const picks: { idx: number; name: string; score: number }[] = [];
    for (const r of rows) {
      if (snapped.has(r.idx)) continue;
      const anchored = entries.filter(e => !claimed.has(e.name) && hasAnchor(r.read, e.name));
      if (anchored.length === 1) picks.push({ idx: r.idx, name: anchored[0].name, score: sc(r.idx, anchored[0].name) });
    }
    const winner = new Map<string, { idx: number; score: number }>();
    for (const pk of picks) {
      const cur = winner.get(pk.name);
      if (!cur || pk.score > cur.score) winner.set(pk.name, { idx: pk.idx, score: pk.score });
    }
    for (const [name, w] of winner) {
      snapped.set(w.idx, name);
      claimed.add(name);
      weak.push({ from: players[w.idx].name, to: name });
    }
  }
  runPhase({ min: MODERATE, margin: MODERATE_MARGIN, classOnly: false, isWeak: true });

  const out = players.map((p, idx) => (snapped.has(idx) && snapped.get(idx) !== String(p?.name || "").trim() ? { ...p, name: snapped.get(idx)! } : p));
  return { players: out, weak: weak.filter(w => w.from.trim() !== w.to) };
}

export function snapNamesToRoster(players: DecodedPlayer[] | undefined, roster?: RosterHint[]): DecodedPlayer[] {
  return snapNamesToRosterDetailed(players, roster).players;
}

export type RowMatch = "strong" | "weak" | "none";

/** שמות הסגל שמוחזקים בביטחון בטבלה (התאמה חזקה, או שם סגל מדויק שנבחר בבדיקה על חיתוך מוגדל). */
export function strongRosterNames(players: DecodedPlayer[] | undefined, roster?: RosterHint[]): Set<string> {
  const out = new Set<string>();
  const { status, snapped } = rowMatchStatuses(players, roster);
  status.forEach((s, i) => {
    if (s === "strong" && snapped[i]) out.add(snapped[i]);
  });
  return out;
}

/**
 * לכל שורה: האם שמה הותאם לסגל בביטחון (strong: דמיון גבוה או שם זהה), בהתאמה גבולית (weak) או בכלל לא (none).
 * snapped = השם אחרי ההתאמה (שם הסגל כשהותאם, אחרת השם שנקרא).
 */
export function rowMatchStatuses(players: DecodedPlayer[] | undefined, roster?: RosterHint[]): { status: RowMatch[]; snapped: string[] } {
  const list = Array.isArray(players) ? players : [];
  const res = snapNamesToRosterDetailed(list, roster);
  const rosterNames = new Set((roster || []).map(r => String(r?.name || "").trim()).filter(Boolean));
  const status: RowMatch[] = [];
  const snapped: string[] = [];
  res.players.forEach((p, i) => {
    const after = String(p?.name || "").trim();
    const before = String(list[i]?.name || "").trim();
    snapped.push(after);
    if (!rosterNames.has(after)) status.push("none");
    else if (res.weak.some(w => w.from.trim() === before && w.to === after)) status.push("weak");
    else status.push("strong");
  });
  return { status, snapped };
}

// שיוך לשם הקרוב ביותר בסגל, לשורות שנשארו בלי התאמה אחרי כל השלבים הקודמים
const CLOSE_MIN = 0.5; // ציון משולב (דמיון שם + סיווג) מינימלי
const CLOSE_TEXT_FLOOR = 0.25; // דמיון שם מינימלי, כדי שסיווג זהה לבדו לא יספיק
const NEAREST_MIN = 0.35; // הצעת "הקרוב בסגל" בהערה (לא מוחלת)
const CLOSE_AMBIGUOUS = 0.05; // שני שמות סגל שקרובים באותה מידה לשורה: לא בוחרים
const CLASS_SAME_BONUS = 0.2;
const CLASS_NEAR_BONUS = 0.1; // הפרש של חצי נקודה בסיווג
const CLASS_FAR_GAP = 1.5;
const CLASS_FAR_PENALTY = 0.25;

export interface ClosestAssign {
  jersey: string;
  from: string;
  to: string;
}
export interface OutsideRoster {
  jersey: string;
  name: string;
  /** שם הסגל הקרוב ביותר שעוד פנוי, כשיש דמיון כלשהו. הצעה לבדיקה בלבד, לא הוחל. */
  nearest?: string;
}

/**
 * שורה שהשם שלה עדיין לא בסגל מקבלת את שם הסגל הקרוב ביותר אליה, רק מבין שמות שאף שורה אחרת לא תפסה,
 * ורק כשיש לכך בסיס: דמיון אותיות, בתוספת סיווג זהה או קרוב (הסיווג נקרא מהטופס טוב יותר משמות), או בניכוי כשהסיווג רחוק.
 * סיווג רחוק מהרשום (הפרש של 1.5 ומעלה) מחייב שם דומה מאוד, כי מחליף או אורח יכולים להיכתב בסיווג אחר.
 * אין בחירה כשיש שני שמות קרובים באותה מידה, ואין שיוך לשם רק כי הוא "היחיד שנשאר".
 * שורה שהבדיקה על חיתוך מוגדל קבעה אותה כאורחת (nameLocked) לא משתנה. כל שורה שנשארה בשם שלא בסגל מוחזרת ב-outside, כדי לדווח עליה.
 */
export function assignClosestRosterNames(
  players: DecodedPlayer[] | undefined,
  roster?: RosterHint[],
  blocked?: Iterable<string>
): { players: DecodedPlayer[]; assigned: ClosestAssign[]; outside: OutsideRoster[] } {
  if (!Array.isArray(players)) return { players: [], assigned: [], outside: [] };
  const entries: { name: string; cls: number | null }[] = [];
  const seen = new Set<string>();
  for (const r of roster || []) {
    const name = String(r?.name || "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    entries.push({ name, cls: classOf(r?.classification) });
  }
  if (!entries.length) return { players, assigned: [], outside: [] };

  const rosterNames = new Set(entries.map(e => e.name));
  // שמות שהצד השני של המשחק מחזיק בביטחון נחשבים תפוסים (שחקן רשום בכמה קבוצות משחק בצד אחד)
  const held = new Set<string>(Array.from(blocked || [], x => String(x).trim()));
  for (const p of players) {
    const n = String(p?.name || "").trim();
    if (rosterNames.has(n)) held.add(n);
  }
  const freeNames = entries.filter(e => !held.has(e.name));
  const rows = players
    .map((p, idx) => ({ idx, read: String(p?.name || "").trim(), cls: classOf(p?.classification), locked: !!p?.nameLocked }))
    .filter(r => r.read && !r.locked && !rosterNames.has(r.read));

  const adjust = (a: number | null, b: number | null): number => {
    if (a === null || b === null) return 0;
    const gap = Math.abs(a - b);
    if (gap < 0.01) return CLASS_SAME_BONUS;
    if (gap <= 0.5) return CLASS_NEAR_BONUS;
    if (gap >= CLASS_FAR_GAP) return -CLASS_FAR_PENALTY;
    return 0;
  };
  const pairs: { idx: number; name: string; s: number }[] = [];
  const perRow = new Map<number, number[]>();
  for (const r of rows) {
    const all: number[] = [];
    for (const e of freeNames) {
      const text = nameMatchScore(r.read, e.name);
      const s = text + adjust(r.cls, e.cls);
      all.push(s);
      if (text >= CLOSE_TEXT_FLOOR && s >= CLOSE_MIN) pairs.push({ idx: r.idx, name: e.name, s });
    }
    perRow.set(r.idx, all.sort((a, b) => b - a));
  }
  pairs.sort((a, b) => b.s - a.s);
  const takenRows = new Set<number>();
  const takenNames = new Set<string>();
  const result = new Map<number, string>();
  for (const pr of pairs) {
    if (takenRows.has(pr.idx) || takenNames.has(pr.name)) continue;
    const scores = perRow.get(pr.idx) || [];
    if (scores.length > 1 && scores[0] - scores[1] < CLOSE_AMBIGUOUS) continue; // שני שמות קרובים באותה מידה
    takenRows.add(pr.idx);
    takenNames.add(pr.name);
    result.set(pr.idx, pr.name);
  }

  const assigned: ClosestAssign[] = [];
  const out = players.map((p, idx) => {
    const to = result.get(idx);
    if (!to) return p;
    assigned.push({ jersey: String(p?.number ?? "").trim(), from: String(p?.name || "").trim(), to });
    return { ...p, name: to };
  });
  // שורות שנשארו בשם שאינו בסגל. לשורה שלא נקבעה כאורחת מצורף השם הפנוי הקרוב ביותר, כהצעה לבדיקה בלבד
  const stillFree = freeNames.filter(e => !takenNames.has(e.name));
  const outside: OutsideRoster[] = [];
  out.forEach(p => {
    const n = String(p?.name || "").trim();
    if (!n || rosterNames.has(n)) return;
    const item: OutsideRoster = { jersey: String(p?.number ?? "").trim(), name: n };
    if (!p?.nameLocked) {
      const cls = classOf(p?.classification);
      let best: { name: string; s: number } | null = null;
      for (const e of stillFree) {
        const text = nameMatchScore(n, e.name);
        const sc = text + adjust(cls, e.cls);
        if (text >= CLOSE_TEXT_FLOOR && sc >= NEAREST_MIN && (!best || sc > best.s)) best = { name: e.name, s: sc };
      }
      if (best) item.nearest = best.name;
    }
    outside.push(item);
  });
  return { players: out, assigned, outside };
}

export interface SharedName {
  name: string;
  homeJersey: string;
  awayJersey: string;
}

/**
 * שם שמופיע בשתי טבלאות המשחק. שחקן יכול להיות רשום בכמה קבוצות, ולכן כפילות כזאת לא נחסמת ולא משתנה,
 * אבל במשחק אחד הוא משחק בצד אחד בלבד, ולכן היא מדווחת לבדיקה מול הטופס.
 */
export function sharedPlayerNames(home: DecodedPlayer[] | undefined, away: DecodedPlayer[] | undefined): SharedName[] {
  // גרשיים וגרש נמחקים (בוז'נה = בוזנה), מקפים ונקודות הופכים לרווח, ורווחים מתכווצים
  const key = (p: DecodedPlayer) =>
    String(p?.name || "")
      .replace(/["״׳'`]/g, "")
      .replace(/[.,\-()]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  const awayByName = new Map<string, DecodedPlayer>();
  for (const p of away || []) {
    const k = key(p);
    if (k && !awayByName.has(k)) awayByName.set(k, p);
  }
  const out: SharedName[] = [];
  const seen = new Set<string>();
  for (const p of home || []) {
    const k = key(p);
    const other = k ? awayByName.get(k) : undefined;
    if (!other || seen.has(k)) continue;
    seen.add(k);
    out.push({ name: String(p.name).replace(/\s+/g, " ").trim(), homeJersey: String(p?.number ?? "").trim(), awayJersey: String(other?.number ?? "").trim() });
  }
  return out;
}
