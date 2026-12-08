/**
 * זרימת הפענוח: קריאות ממוקדות במקביל, ואימות הרישום השוטף עם ניסיונות חוזרים.
 *
 *  סבב 1 (במקביל): טבלאות הקבוצות + עבירות + תוצאה סופית + רבעים | רישום שוטף של בית | רישום שוטף של חוץ.
 *    כל קריאה רצה בהפעלה מדורגת של מודלים: אם הראשון לא ענה אחרי כמה שניות מפעילים גם את הבא, והראשון שעונה מנצח.
 *    (במציאות מודל חדש נתקע 26 שניות ב-504 בכל הקריאות, ומודל סמוך ענה תוך 2 שניות.)
 *  בדיקת שמות (במקביל לסבב 2, קריאה אחת לכל קבוצה): שורות ששמן לא הותאם לסגל בביטחון נבדקות על חיתוך מוגדל של עמודת השמות,
 *    והמודל בוחר שם מהסגל או "אחר" (lib/nameCheck.ts).
 *  - בדיקת עבירות במקביל: ספירת הקופסאות לכל שורה על חיתוך מוגדל של עמודות העבירות (lib/foulsCheck.ts).
 *  סבב 2 (אם יש זמן):
 *    - הטבלאות נקראו רק במודל קל, או לא נקראו: קוראים אותן שוב במודל חזק שכבר הוכיח שהוא עונה.
 *    - רישום שוטף לא עקבי: קריאה חוזרת עם הפניה לבעיה (איפה חסר אירוע), ועוד קריאה בטמפרטורה גבוהה.
 *  רישום "עקבי" = הסכומים עולים בצעדים של 1-3, הסכום האחרון שווה לתוצאה הסופית שנקראה מהטופס, וכל מספר חולצה קיים בטבלה.
 *  רישום שלא עקבי לא משמש לחישוב נקודות. שגיאות מוצגות עם סיבה, ולא מתמלאות במספרים סבירים.
 */

import { orderByHealth, runWithFallback, type ApiKeys, type GeminiResult, type ModelPlan } from "./gemini";
import { buildLogPrompt, buildTablesPrompt, LOG_ROLE_LABELS, type LogFeedback, type PromptContext } from "./scoresheetPrompts";
import { fillUnreadableJerseys, parseRunningEvents, repairUnknownJerseys, type LogParse } from "./runningScore";
import { checkTeamLog, type DecodedSheet, type DecodedTeam } from "./scoresheetValidation";
import { applyNameChoices, buildNamesPrompt, parseNameChoices, planNameCheck, type NameChoice } from "./nameCheck";
import { strongRosterNames } from "./rosterMatch";
import { applyFoulCounts, buildFoulsPrompt, parseFoulCounts, planFoulsCheck, type FoulCount } from "./foulsCheck";

export interface DecodeImagePart {
  role?: string;
  label?: string;
  mimeType: string;
  data: string;
}

export interface LogOutcome {
  /** הרישום שנבחר בפורמט "<חולצה>:<נקודות>" (רישום עקבי, או הניסיון הקרוב ביותר כשאף אחד לא עקבי). */
  compact: string[];
  /** סיבה למה הרישום לא נקרא כלל (כשאין compact). */
  structuralReason?: string;
  /** מספר הניסיונות שנעשו. */
  samples: number;
  /** הרישום עבר את כל הבדיקות מול הטבלה והתוצאה. */
  valid: boolean;
  quarterEnds: number[];
}

/** תוצאה שטוחה (strict כבוי בפרויקט, ולכן בלי union לפי שדה ok). */
export interface PipelineResult {
  /** הטבלאות נקראו. אחרת failStatus ו-failText מתארים את הכישלון. */
  ok: boolean;
  parsed: DecodedSheet | null;
  modelUsed: string;
  home: LogOutcome;
  away: LogOutcome;
  logNotes: string[];
  attempts: string[];
  failStatus: number;
  failText: string;
}

const emptyOutcome = (reason: string): LogOutcome => ({ compact: [], structuralReason: reason, samples: 0, valid: false, quarterEnds: [] });
const isLite = (m: string) => /lite|nano|8b/i.test(m);

/** מחלץ אובייקט JSON מתשובת Gemini (מתעלם מגדרות ```json אם יש). */
export function extractJson(result: GeminiResult | null | undefined): Record<string, any> | null {
  const raw = result?.json?.candidates?.[0]?.content?.parts?.map(p => p?.text || "").join("") || "";
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const obj = JSON.parse(start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned);
    return obj && typeof obj === "object" ? obj : null;
  } catch {
    return null;
  }
}

function toGeminiParts(parts: DecodeImagePart[], labelOf: (p: DecodeImagePart) => string | undefined): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const p of parts) {
    if (!p?.data || p.data.length < 100) continue;
    const label = labelOf(p);
    if (label) out.push({ text: label });
    out.push({ inline_data: { mime_type: p.mimeType || "image/jpeg", data: p.data } });
  }
  return out;
}

interface Candidate {
  parse: LogParse;
  model: string;
  ms: number;
}

const FIRST_TIMEOUT_MS = 22_000;
const STAGGER_MS = 6_000;

async function readLog(
  side: "home" | "away",
  models: string[],
  apiKey: ApiKeys,
  logParts: DecodeImagePart[],
  budgetMs: number,
  temperature: number,
  attempts: string[],
  tag: string,
  feedback?: LogFeedback
): Promise<Candidate> {
  const contents = [
    {
      parts: [
        { text: buildLogPrompt(side, feedback) },
        ...toGeminiParts(logParts, p => (p.role && LOG_ROLE_LABELS[p.role]) || p.label)
      ]
    }
  ];
  const { used, attempts: a, lastFail } = await runWithFallback({ strong: models, fallback: [] }, apiKey, contents, budgetMs, {
    temperature,
    firstTimeoutMs: Math.min(budgetMs, FIRST_TIMEOUT_MS),
    staggerMs: STAGGER_MS
  });
  for (const x of a) attempts.push(`${tag}|${x}`);
  if (!used) {
    return {
      parse: {
        ok: false,
        compact: [],
        lastTotal: null,
        quarterEnds: [],
        eventCount: 0,
        reason: `הקריאה של הרישום השוטף נכשלה (${lastFail ? lastFail.status : "?"})`,
        problem: { kind: "format" }
      },
      model: "",
      ms: 0
    };
  }
  const json = extractJson(used.result);
  return { parse: parseRunningEvents(json?.events, json?.quarterEnds), model: used.model, ms: used.result.ms };
}

export async function runDecodePipeline(input: {
  apiKey: ApiKeys;
  plan: ModelPlan;
  parts: DecodeImagePart[];
  ctx: PromptContext;
  budgetMs?: number;
  /** מודלים לבדיקת השמות בלבד (נוסו קודם, לפני שאר המודלים). למשל מודל חזק יותר לכתב יד. */
  namesModels?: string[];
}): Promise<PipelineResult> {
  const { apiKey, plan, parts, ctx } = input;
  const budget = input.budgetMs ?? 54_000;
  const t0 = Date.now();
  const left = () => budget - (Date.now() - t0);
  const attempts: string[] = [];

  const logParts = parts.filter(p => p.role && p.role.startsWith("log"));
  // טופס שנשלח בלי תפקידים (לקוח ישן): כל התמונות משמשות לשתי הקריאות
  const effLogParts = logParts.length ? logParts : parts;
  // חיתוכי השמות המוגדלים משמשים רק לבדיקת השמות, לא לקריאת הטבלאות
  const tableParts = parts.filter(
    p => !(p.role && (p.role.startsWith("log") || p.role === "namesA" || p.role === "namesB" || p.role === "foulsA" || p.role === "foulsB"))
  );
  const namesParts = (side: "home" | "away"): DecodeImagePart[] => {
    const pick = (role: string) => parts.find(p => p.role === role);
    const one = pick(side === "home" ? "namesA" : "namesB") || pick(side === "home" ? "teamA" : "teamB");
    return one ? [one] : [];
  };
  // חיתוך עמודות העבירות המוגדל: רק לספירת העבירות (בלי חיתוך כזה אין בדיקה, כי קריאה חוזרת של אותה טבלה לא תוסיף מידע)
  const foulsParts = (side: "home" | "away"): DecodeImagePart[] => {
    const one = parts.find(p => p.role === (side === "home" ? "foulsA" : "foulsB"));
    return one ? [one] : [];
  };
  const tablesContents = [{ parts: [{ text: buildTablesPrompt(ctx) }, ...toGeminiParts(tableParts.length ? tableParts : parts, p => p.label)] }];

  const strongNoLite = orderByHealth(plan.strong).filter(m => !isLite(m));
  const okModels: { model: string; ms: number }[] = [];

  // מצב משותף לקריאות (אובייקט ולא משתנים: TypeScript לא מזהה השמה בתוך callback ומצמצם משתנה let ל-null)
  const st: { tables: { parsed: DecodedSheet; model: string } | null; fail: GeminiResult | null; badJson: boolean } = {
    tables: null,
    fail: null,
    badJson: false
  };
  const takeTables = (res: { used: { model: string; result: GeminiResult } | null; lastFail: GeminiResult | null }): boolean => {
    if (!res.used) {
      st.fail = res.lastFail;
      return false;
    }
    const json = extractJson(res.used.result);
    if (!json) {
      st.badJson = true;
      return false;
    }
    st.tables = { parsed: json as DecodedSheet, model: res.used.model };
    if (!isLite(res.used.model)) okModels.push({ model: res.used.model, ms: res.used.result.ms });
    return true;
  };

  // סבב 1: שלוש קריאות במקביל. הטבלאות עם מודל lite כגיבוי מהרגע הראשון.
  const round1Budget = Math.min(30_000, budget);
  const tablesPlan: ModelPlan = { strong: strongNoLite, fallback: plan.fallback };
  const [tbl, homeC, awayC] = await Promise.all([
    runWithFallback(tablesPlan, apiKey, tablesContents, round1Budget, { firstTimeoutMs: FIRST_TIMEOUT_MS, staggerMs: STAGGER_MS }),
    readLog("home", strongNoLite, apiKey, effLogParts, round1Budget - 1_000, 0, attempts, "home"),
    readLog("away", strongNoLite, apiKey, effLogParts, round1Budget - 1_000, 0, attempts, "away")
  ]);
  for (const x of tbl.attempts) attempts.push(`tables|${x}`);
  takeTables(tbl);
  for (const c of [homeC, awayC]) if (c.model && !isLite(c.model)) okModels.push({ model: c.model, ms: c.ms });

  // מודלים שכבר הוכיחו שהם עונים קודם (המהיר ביותר ראשון), ואחריהם שאר המודלים החזקים
  const healthyModels = (): string[] => {
    const ok = [...okModels].sort((a, b) => a.ms - b.ms).map(m => m.model);
    return [...new Set([...ok, ...orderByHealth(plan.strong).filter(m => !isLite(m))])];
  };

  const sideInfo = (key: "home" | "away") => {
    const parsed = st.tables ? st.tables.parsed : null;
    const team: DecodedTeam | undefined = parsed ? (key === "home" ? parsed.homeTeam : parsed.awayTeam) : undefined;
    const score = parsed ? (key === "home" ? parsed.finalScoreRead?.home ?? team?.totalScore : parsed.finalScoreRead?.away ?? team?.totalScore) : undefined;
    return { team, score };
  };
  const evaluate = (key: "home" | "away", c: Candidate) => {
    const { team, score } = sideInfo(key);
    return c.parse.ok ? checkTeamLog(team, c.parse.compact, score) : { valid: false, reason: c.parse.reason, unknown: undefined as string[] | undefined };
  };

  const pools: Record<"home" | "away", Candidate[]> = { home: [homeC], away: [awayC] };
  // מספרי חולצה לא קריאים ("?") נמלאים מקריאות אחרות של אותה עמודה, לפי הסכום שאחרי הקליעה
  // ומספר שלא בטבלה שדומה בכתב יד למספר אחד בלבד בטבלה (14 במקום 11) מתוקן אליו, ומדווח
  const filled = (key: "home" | "away"): Candidate[] => {
    const jerseys = (sideInfo(key).team?.players || []).map(p => String(p.number ?? ""));
    return pools[key].map((c, i) => ({
      ...c,
      parse: repairUnknownJerseys(fillUnreadableJerseys(c.parse, pools[key].filter((_, j) => j !== i).map(o => o.parse)), jerseys)
    }));
  };

  // בדיקת שמות על חיתוך מוגדל: שורות שלא הותאמו לסגל בביטחון. רצה במקביל לסבב 2
  const nameChecks: Record<"home" | "away", Map<string, NameChoice> | null> = { home: null, away: null };
  const nameJobs: Promise<void>[] = [];
  if (st.tables && !st.tables.parsed.unreadable && left() >= 14_000) {
    const models = [...new Set([...(input.namesModels || []), ...healthyModels()])];
    if (models.length) {
      for (const key of ["home", "away"] as const) {
        // שחקן רשום בכמה קבוצות משחק בצד אחד: שם שהצד השני כבר מחזיק בביטחון לא מוצע כאן
        const other = key === "home" ? "away" : "home";
        const blocked = strongRosterNames(sideInfo(other).team?.players, other === "home" ? ctx.homeRoster : ctx.awayRoster);
        const plan = planNameCheck(sideInfo(key).team?.players, key === "home" ? ctx.homeRoster : ctx.awayRoster, blocked);
        const imgs = namesParts(key);
        if (!plan || !imgs.length) continue;
        const budgetMs = Math.min(left() - 1_000, 24_000);
        const contents = [{ parts: [{ text: buildNamesPrompt(key, plan) }, ...toGeminiParts(imgs, p => p.label)] }];
        nameJobs.push(
          runWithFallback({ strong: models, fallback: [] }, apiKey, contents, budgetMs, {
            temperature: 0,
            firstTimeoutMs: Math.min(budgetMs, FIRST_TIMEOUT_MS),
            staggerMs: STAGGER_MS
          })
            .then(res => {
              for (const x of res.attempts) attempts.push(`names-${key}|${x}`);
              if (res.used) nameChecks[key] = parseNameChoices(extractJson(res.used.result), plan);
            })
            .catch(() => {})
        );
      }
    }
  }

  // בדיקת עבירות על חיתוך מוגדל של עמודות העבירות, לכל שחקן עם מספר חולצה ברור. רצה במקביל לסבב 2
  const foulChecks: Record<"home" | "away", Map<string, FoulCount> | null> = { home: null, away: null };
  if (st.tables && !st.tables.parsed.unreadable && left() >= 14_000) {
    const models = [...new Set([...(input.namesModels || []), ...healthyModels()])];
    if (models.length) {
      for (const key of ["home", "away"] as const) {
        const rows = planFoulsCheck(sideInfo(key).team?.players);
        const imgs = foulsParts(key);
        if (!rows || !imgs.length) continue;
        const budgetMs = Math.min(left() - 1_000, 24_000);
        const contents = [{ parts: [{ text: buildFoulsPrompt(key, rows) }, ...toGeminiParts(imgs, p => p.label)] }];
        nameJobs.push(
          runWithFallback({ strong: models, fallback: [] }, apiKey, contents, budgetMs, {
            temperature: 0,
            firstTimeoutMs: Math.min(budgetMs, FIRST_TIMEOUT_MS),
            staggerMs: STAGGER_MS
          })
            .then(res => {
              for (const x of res.attempts) attempts.push(`fouls-${key}|${x}`);
              if (res.used) foulChecks[key] = parseFoulCounts(extractJson(res.used.result), rows);
            })
            .catch(() => {})
        );
      }
    }
  }

  // סבב 2
  if (left() >= 12_000) {
    const models = healthyModels();
    const jobs: Promise<void>[] = [];

    // 2א. טבלאות: נקראו רק במודל קל, או לא נקראו בכלל
    const tablesLiteOrMissing = !st.tables || isLite(st.tables.model);
    if (tablesLiteOrMissing && models.length) {
      const budgetMs = Math.min(left() - 1_000, 30_000);
      jobs.push(
        runWithFallback({ strong: models, fallback: [] }, apiKey, tablesContents, budgetMs, {
          firstTimeoutMs: Math.min(budgetMs, FIRST_TIMEOUT_MS),
          staggerMs: STAGGER_MS
        }).then(res => {
          for (const x of res.attempts) attempts.push(`tables#2|${x}`);
          if (!res.used) return;
          const json = extractJson(res.used.result);
          if (!json || (json as DecodedSheet).unreadable) return;
          st.tables = { parsed: json as DecodedSheet, model: res.used.model };
          okModels.push({ model: res.used.model, ms: res.used.result.ms });
        })
      );
    }

    // 2ב. רישום שוטף לא עקבי: קריאה חוזרת עם הפניה לבעיה, ועוד אחת בטמפרטורה גבוהה
    const unreadable = !!(st.tables && st.tables.parsed.unreadable);
    if (!unreadable && models.length) {
      for (const key of ["home", "away"] as const) {
        const evals = filled(key).map(c => ({ c, e: evaluate(key, c) }));
        if (evals.some(x => x.e.valid)) continue;
        const { score } = sideInfo(key);
        const first = evals[0];
        // רישום שנקרא תקין מבנית אבל אי אפשר לאמת (אין תוצאה סופית): קריאה חוזרת לא תעזור
        if (first.c.parse.ok && !(typeof score === "number" && score > 0)) continue;
        let feedback: LogFeedback | undefined;
        const prev = first.c.parse.rawEvents || [];
        if (!first.c.parse.ok && first.c.parse.problem && first.c.parse.problem.kind !== "format" && prev.length) {
          feedback = { previous: prev, problem: first.c.parse.problem };
        } else if (first.c.parse.ok && first.e.unknown && first.e.unknown.length) {
          const valid = (sideInfo(key).team?.players || []).map(p => String(p.number ?? "").trim().replace(/^#/, "")).filter(Boolean);
          feedback = { previous: prev, problem: { kind: "unknownJersey", jerseys: first.e.unknown, validJerseys: valid } };
        }
        // הפניה לפער באירועים נשלחת לניסיון אחד (השני דגימה רגילה, לגיוון). הפניה למספר חולצה שלא בטבלה נשלחת לשניהם
        const both = feedback?.problem.kind === "unknownJersey";
        for (const [i, temp] of [feedback ? 0.3 : 0.5, both ? 0.6 : 0.9].entries()) {
          const budgetMs = Math.min(left() - 1_000, 26_000);
          jobs.push(
            readLog(key, models, apiKey, effLogParts, budgetMs, temp, attempts, `${key}#${i + 2}`, i === 0 || both ? feedback : undefined).then(c => {
              pools[key].push(c);
            })
          );
        }
      }
    }
    await Promise.all(jobs);
  }
  await Promise.all(nameJobs);

  const fail = (status: number, text: string): PipelineResult => ({
    ok: false,
    parsed: null,
    modelUsed: "",
    home: emptyOutcome("לא נקרא"),
    away: emptyOutcome("לא נקרא"),
    logNotes: [],
    attempts,
    failStatus: status,
    failText: text
  });

  if (!st.tables) {
    if (st.badJson) return fail(502, "invalid-json");
    return fail(st.fail ? st.fail.status : 502, st.fail ? st.fail.text : "");
  }
  const parsed = st.tables.parsed;
  const modelUsed = st.tables.model;

  // בחירת הרישום הסופי לכל קבוצה, מול הטבלה הסופית
  const outcomes: Record<"home" | "away", LogOutcome> = { home: emptyOutcome("לא נקרא"), away: emptyOutcome("לא נקרא") };
  const notes: string[] = [];

  // שמות שנבחרו בבדיקה על חיתוך מוגדל נקבעים בטבלה הסופית (לפי מספר חולצה), ומדווחים
  // לפני שמיישמים בחירות: השמות שכל צד מחזיק בביטחון מהקריאה עצמה, כדי שהסדר בין הקבוצות לא ישנה את התוצאה
  const heldRaw = {
    home: strongRosterNames(parsed.homeTeam?.players, ctx.homeRoster),
    away: strongRosterNames(parsed.awayTeam?.players, ctx.awayRoster)
  };
  for (const key of ["home", "away"] as const) {
    const choices = nameChecks[key];
    const team = key === "home" ? parsed.homeTeam : parsed.awayTeam;
    const plan = choices && team ? planNameCheck(team.players, key === "home" ? ctx.homeRoster : ctx.awayRoster, key === "home" ? heldRaw.away : heldRaw.home) : null;
    if (!choices || !team || !plan) continue;
    const applied = applyNameChoices(team.players, plan, choices);
    team.players = applied.players;
    if (applied.picks.length) {
      const label = key === "home" ? ctx.home || "קבוצת הבית" : ctx.away || "קבוצת החוץ";
      notes.push(`${label}: שמות שנבחרו מהסגל בבדיקה על חיתוך מוגדל של כתב היד, כדאי לוודא: ${applied.picks.map(x => `${x.from || "(ריק)"} ← ${x.to}`).join("; ")}`);
    }
    if (applied.suggestions.length) {
      const label = key === "home" ? ctx.home || "קבוצת הבית" : ctx.away || "קבוצת החוץ";
      notes.push(
        `${label}: הצעות שלא הוחלו, כי הסיווג בטופס רחוק מהרשום בסגל והשם שנקרא לא דומה (כדאי לבדוק מול הטופס): ${applied.suggestions.map(x => `חולצה ${x.jersey}: ${x.from || "(ריק)"} ← ${x.to}`).join("; ")}`
      );
    }
  }
  // עבירות שנספרו בחיתוך המוגדל (ביטחון sure/likely) מחליפות את הקריאה מהטבלה, ומדווחות
  for (const key of ["home", "away"] as const) {
    const counts = foulChecks[key];
    const team = key === "home" ? parsed.homeTeam : parsed.awayTeam;
    const rows = counts && team ? planFoulsCheck(team.players) : null;
    if (!counts || !team || !rows) continue;
    const applied = applyFoulCounts(team.players, rows, counts);
    team.players = applied.players;
    if (applied.changes.length) {
      const label = key === "home" ? ctx.home || "קבוצת הבית" : ctx.away || "קבוצת החוץ";
      notes.push(`${label}: עבירות שתוקנו בספירה על חיתוך מוגדל של עמודות העבירות, כדאי לוודא: ${applied.changes.map(x => `חולצה ${x.jersey}: ${x.from ?? "(ריק)"} ← ${x.to}`).join("; ")}`);
    }
  }
  for (const key of ["home", "away"] as const) {
    const pool = filled(key);
    const evals = pool.map(c => ({ c, e: evaluate(key, c) }));
    const valid = evals.find(x => x.e.valid);
    // כשאף ניסיון לא עקבי: ניסיון שנקרא מבנית קודם (כדי שהסיבה תהיה ספציפית), אחרת הראשון
    const best = valid || evals.find(x => x.c.parse.ok) || evals[0];
    outcomes[key] = {
      compact: best.c.parse.ok ? best.c.parse.compact : [],
      structuralReason: best.c.parse.ok ? undefined : best.c.parse.reason,
      samples: pool.length,
      valid: !!valid,
      quarterEnds: best.c.parse.quarterEnds
    };
    if (valid && valid.c.parse.repairs && valid.c.parse.repairs.length) {
      const label = key === "home" ? ctx.home || "קבוצת הבית" : ctx.away || "קבוצת החוץ";
      for (const r of valid.c.parse.repairs) {
        notes.push(`${label}: מספר החולצה ${r.from} ברישום השוטף (${r.events} ${r.events === 1 ? "אירוע" : "אירועים"}) לא בטבלה, ושויך ל-${r.to}, המספר הדומה היחיד בטבלה. כדאי לוודא.`);
      }
    }
  }

  return { ok: true, parsed, modelUsed, home: outcomes.home, away: outcomes.away, logNotes: notes, attempts, failStatus: 0, failText: "" };
}
