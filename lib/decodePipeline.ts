/**
 * זרימת הפענוח: קריאות ממוקדות במקביל, ואימות הרישום השוטף עם ניסיונות חוזרים.
 *
 *  סבב 1 (במקביל): טבלאות הקבוצות + עבירות + תוצאה סופית + רבעים | רישום שוטף של בית | רישום שוטף של חוץ.
 *  סבב 2 (רק אם יש זמן ורישום לא עקבי): שני ניסיונות נוספים לרישום הבעייתי, בטמפרטורה גבוהה יותר כדי לקבל קריאה שונה.
 *  רישום "עקבי" = הסכומים עולים בצעדים של 1-3, הסכום האחרון שווה לתוצאה הסופית שנקראה מהטופס, וכל מספר חולצה קיים בטבלה.
 *  רישום שלא עקבי לא משמש לחישוב נקודות. שגיאות מוצגות עם סיבה, ולא מתמלאות במספרים סבירים.
 */

import { runWithFallback, type GeminiResult, type ModelPlan } from "./gemini";
import { buildLogPrompt, buildTablesPrompt, LOG_ROLE_LABELS, type PromptContext } from "./scoresheetPrompts";
import { parseRunningEvents, quarterEndsNote, type LogParse } from "./runningScore";
import { checkTeamLog, type DecodedSheet, type DecodedTeam } from "./scoresheetValidation";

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
}

async function readLog(
  side: "home" | "away",
  plan: ModelPlan,
  apiKey: string,
  logParts: DecodeImagePart[],
  budgetMs: number,
  temperature: number,
  attempts: string[],
  tag: string
): Promise<Candidate> {
  const contents = [
    {
      parts: [
        { text: buildLogPrompt(side) },
        ...toGeminiParts(logParts, p => (p.role && LOG_ROLE_LABELS[p.role]) || p.label)
      ]
    }
  ];
  const { used, attempts: a, lastFail } = await runWithFallback({ strong: plan.strong, fallback: [] }, apiKey, contents, budgetMs, {
    temperature,
    firstTimeoutMs: Math.min(budgetMs, 26_000),
    laterTimeoutMs: 14_000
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
        reason: `הקריאה של הרישום השוטף נכשלה (${lastFail ? lastFail.status : "?"})`
      },
      model: ""
    };
  }
  const json = extractJson(used.result);
  return { parse: parseRunningEvents(json?.events, json?.quarterEnds), model: used.model };
}

export async function runDecodePipeline(input: {
  apiKey: string;
  plan: ModelPlan;
  parts: DecodeImagePart[];
  ctx: PromptContext;
  budgetMs?: number;
}): Promise<PipelineResult> {
  const { apiKey, plan, parts, ctx } = input;
  const budget = input.budgetMs ?? 54_000;
  const t0 = Date.now();
  const left = () => budget - (Date.now() - t0);
  const attempts: string[] = [];

  const logParts = parts.filter(p => p.role && p.role.startsWith("log"));
  // טופס שנשלח בלי תפקידים (לקוח ישן): כל התמונות משמשות לשתי הקריאות
  const effLogParts = logParts.length ? logParts : parts;
  const tableParts = parts.filter(p => !(p.role && p.role.startsWith("log")));

  const tablesContents = [{ parts: [{ text: buildTablesPrompt(ctx) }, ...toGeminiParts(tableParts.length ? tableParts : parts, p => p.label)] }];

  // סבב 1: שלוש קריאות במקביל
  const round1Budget = Math.min(38_000, budget);
  const [tbl, homeC, awayC] = await Promise.all([
    runWithFallback(plan, apiKey, tablesContents, round1Budget, { firstTimeoutMs: 26_000, laterTimeoutMs: 14_000 }),
    readLog("home", plan, apiKey, effLogParts, round1Budget - 2_000, 0, attempts, "home"),
    readLog("away", plan, apiKey, effLogParts, round1Budget - 2_000, 0, attempts, "away")
  ]);
  for (const x of tbl.attempts) attempts.push(`tables|${x}`);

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

  if (!tbl.used) return fail(tbl.lastFail ? tbl.lastFail.status : 502, tbl.lastFail ? tbl.lastFail.text : "");
  const parsed = extractJson(tbl.used.result) as DecodedSheet | null;
  if (!parsed) return fail(502, "invalid-json");
  const modelUsed = tbl.used.model;

  const outcomes: Record<"home" | "away", LogOutcome> = {
    home: emptyOutcome("לא נקרא"),
    away: emptyOutcome("לא נקרא")
  };
  const sides: { key: "home" | "away"; team?: DecodedTeam; score?: number | null; first: Candidate }[] = [
    { key: "home", team: parsed.homeTeam, score: parsed.finalScoreRead?.home ?? parsed.homeTeam?.totalScore, first: homeC },
    { key: "away", team: parsed.awayTeam, score: parsed.finalScoreRead?.away ?? parsed.awayTeam?.totalScore, first: awayC }
  ];

  const evaluate = (s: (typeof sides)[number], c: Candidate) => ({
    cand: c,
    check: c.parse.ok ? checkTeamLog(s.team, c.parse.compact, s.score) : { valid: false, reason: c.parse.reason }
  });

  const pools: Record<"home" | "away", ReturnType<typeof evaluate>[]> = { home: [], away: [] };
  for (const s of sides) pools[s.key].push(evaluate(s, s.first));

  // סבב 2: ניסיונות חוזרים לרישום לא עקבי, בטמפרטורה גבוהה יותר. רק כשהטבלה נקראה, יש תוצאה לאמת מולה ונשאר זמן.
  if (!parsed.unreadable && left() >= 14_000) {
    const retryModel = tbl.used.model;
    const retryPlan: ModelPlan = { strong: [retryModel], fallback: [] };
    const jobs: Promise<void>[] = [];
    for (const s of sides) {
      const needs = !pools[s.key].some(e => e.check.valid);
      const scoreKnown = typeof s.score === "number" && s.score > 0;
      if (!needs || !scoreKnown) continue;
      for (const [i, temp] of [0.5, 0.9].entries()) {
        const budgetMs = Math.min(left() - 1_000, 26_000);
        jobs.push(
          readLog(s.key, retryPlan, apiKey, effLogParts, budgetMs, temp, attempts, `${s.key}#${i + 2}`).then(c => {
            pools[s.key].push(evaluate(s, c));
          })
        );
      }
    }
    await Promise.all(jobs);
  }

  const notes: string[] = [];
  for (const s of sides) {
    const pool = pools[s.key];
    const valid = pool.find(e => e.check.valid);
    // כשאף ניסיון לא עקבי: ניסיון שנקרא מבנית קודם (כדי שהסיבה תהיה ספציפית), אחרת הראשון
    const best = valid || pool.find(e => e.cand.parse.ok) || pool[0];
    outcomes[s.key] = {
      compact: best.cand.parse.ok ? best.cand.parse.compact : [],
      structuralReason: best.cand.parse.ok ? undefined : best.cand.parse.reason,
      samples: pool.length,
      valid: !!valid,
      quarterEnds: best.cand.parse.quarterEnds
    };
    if (valid) {
      const label = s.key === "home" ? ctx.home || "קבוצת הבית" : ctx.away || "קבוצת החוץ";
      const qs = s.key === "home" ? parsed.quarterScores?.home : parsed.quarterScores?.away;
      const note = quarterEndsNote(label, valid.cand.parse.quarterEnds, qs);
      if (note) notes.push(note);
    }
  }

  return { ok: true, parsed, modelUsed, home: outcomes.home, away: outcomes.away, logNotes: notes, attempts, failStatus: 0, failText: "" };
}
