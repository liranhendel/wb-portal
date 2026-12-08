/** קריאות לספקי הפענוח (Gemini, ואופציונלית Claude) בתוך תקציב זמן. מופרד מהנתיב כדי שאפשר יהיה לבדוק אותו. */

import { callClaude, isClaudeModel } from "./claude";

/**
 * תוצאה של קריאה אחת. בכוונה מבנה שטוח ולא union מסוג { ok: true } | { ok: false }: ב-tsconfig של הפרויקט
 * strict כבוי, ושם TypeScript לא מצמצם union לפי השדה ok והבנייה בוורסל נכשלת.
 * ok: הצליח ו-json מלא. אחרת status ו-text מתארים את הכישלון.
 */
export interface GeminiResult {
  ok: boolean;
  status: number;
  text: string;
  json?: { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  ms: number;
}

export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
/** מודלים שתומכים בהגבלת "חשיבה". בלי הגבלה מודלי flash חדשים חושבים עשרות שניות לפני שהם עונים. */
const supportsThinkingBudget = (model: string) => /^gemini-(2\.5|[3-9])/i.test(model);

/**
 * קריאה אחת ל-Gemini עם זמן מוגדר. לא זורקת שגיאה.
 * אם המודל דוחה את הגדרת החשיבה (400), חוזרים על אותה קריאה בלעדיה.
 */
export async function callGemini(
  model: string,
  apiKey: string,
  contents: unknown,
  timeoutMs: number,
  external?: AbortSignal,
  temperature = 0
): Promise<GeminiResult> {
  const t0 = Date.now();
  const once = async (limitThinking: boolean): Promise<GeminiResult> => {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    external?.addEventListener("abort", onAbort);
    const timer = setTimeout(() => controller.abort(), Math.max(1_000, timeoutMs - (Date.now() - t0)));
    try {
      const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature,
            responseMimeType: "application/json",
            ...(limitThinking && supportsThinkingBudget(model) ? { thinkingConfig: { thinkingBudget: 1024 } } : {})
          }
        }),
        signal: controller.signal
      });
      if (res.ok) return { ok: true, status: res.status, text: "", json: await res.json(), ms: Date.now() - t0 };
      return { ok: false, status: res.status, text: await res.text(), ms: Date.now() - t0 };
    } catch (e: unknown) {
      return { ok: false, status: 504, text: e instanceof Error ? e.message : "Timeout", ms: Date.now() - t0 };
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  };
  const first = await once(true);
  if (!first.ok && first.status === 400 && /thinking/i.test(first.text) && Date.now() - t0 < timeoutMs - 5_000) {
    return once(false);
  }
  return first;
}

/** מפתחות הספקים. מחרוזת בודדת היא מפתח Gemini (תאימות לאחור). */
export type ApiKeys = string | { gemini?: string; anthropic?: string };

export const providerOf = (model: string): "claude" | "gemini" => (isClaudeModel(model) ? "claude" : "gemini");

/** קריאה אחת למודל, אצל הספק הנכון לפי שם המודל. חסר מפתח לספק: כישלון קבוע (401) בלי קריאת רשת. */
export async function callModel(
  model: string,
  keys: ApiKeys,
  contents: unknown,
  timeoutMs: number,
  external?: AbortSignal,
  temperature = 0
): Promise<GeminiResult> {
  const provider = providerOf(model);
  const key = typeof keys === "string" ? (provider === "gemini" ? keys : "") : (provider === "claude" ? keys.anthropic : keys.gemini) || "";
  if (!key) return { ok: false, status: 401, text: `missing ${provider} api key`, ms: 0 };
  return provider === "claude"
    ? callClaude(model, key, contents, timeoutMs, external, temperature)
    : callGemini(model, key, contents, timeoutMs, external, temperature);
}

export interface ModelPlan {
  strong: string[];
  fallback: string[];
}

/** שמות מודלי Claude מהגדרה (ANTHROPIC_DECODE_MODEL, אפשר כמה מופרדים בפסיק). בלי הגדרה: ברירת המחדל. */
export function claudeModelsFromEnv(value?: string, fallback = "claude-sonnet-5-5"): string[] {
  const list = String(value || "")
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);
  return list.length ? list : [fallback];
}

/**
 * תוכנית מודלים משני ספקים. Claude ראשון (כשיש לו מפתח) ו-Gemini אחריו, אלא אם נבחר first="gemini".
 * מודל lite של Gemini כגיבוי מקבילי נשאר רק כש-Gemini ראשון: כש-Claude ראשון הוא היה נקרא בכל פענוח סתם, והטבלאות שלו גרועות יותר.
 */
export function planProviders(gemini: ModelPlan | null, claudeModels: string[], first?: string): ModelPlan {
  const claude = claudeModels.filter(Boolean);
  if (!claude.length) return gemini || { strong: [], fallback: [] };
  if (!gemini || !gemini.strong.length) return { strong: claude, fallback: gemini ? gemini.fallback : [] };
  return String(first || "").toLowerCase() === "gemini"
    ? { strong: [...gemini.strong, ...claude], fallback: gemini.fallback }
    : { strong: [...claude, ...gemini.strong], fallback: [] };
}

export interface RunOptions {
  /** טמפרטורה (0 = דטרמיניסטי). לניסיון חוזר על רישום שוטף משתמשים בערך גבוה יותר כדי לקבל קריאה שונה. */
  temperature?: number;
  /** זמן מרבי לניסיון הראשון (ברירת מחדל 42 שניות). */
  firstTimeoutMs?: number;
  /** זמן מרבי לניסיונות הבאים (ברירת מחדל 26 שניות). */
  laterTimeoutMs?: number;
  /**
   * הפעלה מדורגת: אם המודל הנוכחי לא ענה אחרי כמה מילישניות מפעילים גם את הבא, בלי לבטל את הקודם, והראשון שעונה מנצח.
   * בלי ערך (ברירת מחדל) המודלים רצים בזה אחר זה. מודל שנכשל מפעיל את הבא מיד בשני המצבים.
   * הצורך: מודל חדש שנתקע (504 אחרי 26 שניות) בזבז את כל תקציב הזמן, ומודל סמוך ענה תוך 2 שניות.
   */
  staggerMs?: number;
}

/**
 * 429 מ-Gemini: מגבלת קצב (לדקה) או מכסה (ליום). הגוף כולל בדרך כלל RetryInfo ("retryDelay": "34s"),
 * ו-QuotaFailure עם quotaId שמכיל PerMinute / PerDay ולרוב גם FreeTier. מחלצים את זה כדי לדעת כמה זמן לא כדאי לפנות שוב למודל,
 * וכדי שהפענוח יוכל להסביר מה קרה במקום מספר שגיאה.
 */
export interface RateLimitInfo {
  kind: "day" | "minute" | "unknown";
  free: boolean;
  retryMs: number | null;
}

export function parseRateLimit(text: string): RateLimitInfo {
  const raw = String(text || "");
  let retryMs: number | null = null;
  const m = /"retryDelay"\s*:\s*"([\d.]+)s"/i.exec(raw) || /retry in ([\d.]+)\s*s/i.exec(raw);
  if (m) {
    const sec = parseFloat(m[1]);
    if (Number.isFinite(sec)) retryMs = Math.round(sec * 1000);
  }
  const kind = /PerDay|per_day|requests_per_day/i.test(raw) ? "day" : /PerMinute|per_minute|requests_per_minute/i.test(raw) ? "minute" : "unknown";
  return { kind, free: /free_?tier/i.test(raw), retryMs };
}

/** תיאור קצר של 429 להוספה לרשימת הניסיונות, ריק כשאין מידע. */
export function rateLimitTag(text: string): string {
  const i = parseRateLimit(text);
  return [i.kind !== "unknown" ? i.kind : "", i.free ? "free" : ""].filter(Boolean).join("-");
}

/**
 * בריאות מודלים בתוך מופע השרת: מודל שהחזיר 404 או 401/403 (מפתח שגוי או חסר הרשאה) או נתקע זמן רב (504) יורד לסוף הרשימה ל-15 דקות.
 * מודל שהחזיר 429 יורד לסוף הרשימה לזמן שגוגל ביקשה (ברירת מחדל חצי דקה, ולמכסה יומית שעה), כדי לא להמשיך לפנות אליו
 * בכל קריאה חוזרת. זה לא נשמר בין מופעים, ולכן זה רק האצה: הנכונות נשענת על ההפעלה המדורגת.
 */
const TROUBLE_WINDOW_MS = 15 * 60_000;
const SLOW_TIMEOUT_MS = 18_000;
const RATE_LIMIT_DEFAULT_MS = 30_000;
const RATE_LIMIT_MIN_MS = 10_000;
const RATE_LIMIT_MAX_MS = 5 * 60_000;
const RATE_LIMIT_DAY_MS = 60 * 60_000;
const trouble = new Map<string, number>();
const limitedUntil = new Map<string, number>();

export function noteModelHealth(model: string, r: GeminiResult, now = Date.now()): void {
  if (r.ok) {
    trouble.delete(model);
    limitedUntil.delete(model);
  } else if (r.status === 404 || r.status === 401 || r.status === 403 || (r.status === 504 && r.ms >= SLOW_TIMEOUT_MS)) trouble.set(model, now);
  else if (r.status === 429) {
    const info = parseRateLimit(r.text);
    const wait = info.kind === "day" ? RATE_LIMIT_DAY_MS : Math.min(RATE_LIMIT_MAX_MS, Math.max(RATE_LIMIT_MIN_MS, info.retryMs ?? RATE_LIMIT_DEFAULT_MS));
    limitedUntil.set(model, now + wait);
  }
}

export function orderByHealth(models: string[], now = Date.now()): string[] {
  const bad = (m: string) => (trouble.get(m) ?? 0) > now - TROUBLE_WINDOW_MS || (limitedUntil.get(m) ?? 0) > now;
  return [...models.filter(m => !bad(m)), ...models.filter(bad)];
}

export function resetModelHealth(): void {
  trouble.clear();
  limitedUntil.clear();
}

export interface AttemptsSummary {
  /** "3.8-flash: 429×6 · 3.6-flash: ok, 504×3": שורה אחת במקום רשימה של כל קריאה. */
  text: string;
  rateLimited: boolean;
  dayQuota: boolean;
  free: boolean;
}

/** מה קרה בקריאות ל-Claude: האם נוסה, האם ענה, ובאילו סטטוסים נכשל (בלי קריאות שבוטלו). */
export function claudeOutcome(attempts: string[]): { tried: boolean; answered: boolean; statuses: string[] } {
  const statuses: string[] = [];
  let answered = false;
  for (const a of attempts) {
    const m = /(?:^|\|)claude-[^:|]+:([^:|]+)/.exec(a);
    if (!m || m[1] === "cancelled") continue;
    if (m[1] === "ok") answered = true;
    else if (!statuses.includes(m[1])) statuses.push(m[1]);
  }
  return { tried: answered || statuses.length > 0, answered, statuses };
}

/** מסכם את רשימת הניסיונות ("home|gemini-3.8-flash:429:0s:day-free") לפי מודל וסטטוס. קריאות שבוטלו לא נספרות. */
export function summarizeAttempts(attempts: string[]): AttemptsSummary {
  const perModel = new Map<string, Map<string, number>>();
  let rateLimited = false;
  let dayQuota = false;
  let free = false;
  for (const a of attempts || []) {
    const body = a.includes("|") ? a.slice(a.indexOf("|") + 1) : a;
    const [model, status, , tag] = body.split(":");
    if (!model || !status || status === "cancelled") continue;
    if (status === "429") {
      rateLimited = true;
      if (tag && /day/.test(tag)) dayQuota = true;
      if (tag && /free/.test(tag)) free = true;
    }
    const m = perModel.get(model) || new Map<string, number>();
    m.set(status, (m.get(status) || 0) + 1);
    perModel.set(model, m);
  }
  const text = [...perModel.entries()]
    .map(([model, counts]) => `${model.replace(/^gemini-/, "")}: ${[...counts.entries()].map(([st, n]) => (n > 1 ? `${st}×${n}` : st)).join(", ")}`)
    .join(" · ");
  return { text, rateLimited, dayQuota, free };
}

/**
 * מריץ את תוכנית המודלים בתוך תקציב זמן:
 *  - מודל lite אחד רץ מיד במקביל, כגיבוי.
 *  - מודלים חזקים: בזה אחר זה (ברירת מחדל) או בהפעלה מדורגת (staggerMs). הראשון שעונה מנצח והשאר מבוטלים.
 *  - אם כל המודלים החזקים נכשלים, מחכים לגיבוי.
 */
/** Claude: זמן מרבי לקריאה הראשונה, וכמה זמן מחכים לפני שמפעילים גם את המודל הבא. */
const CLAUDE_MIN_FIRST_MS = 28_000;
const CLAUDE_STAGGER_MS = 14_000;

export async function runWithFallback(
  plan: ModelPlan,
  apiKey: ApiKeys,
  contents: unknown,
  budgetMs = 54_000,
  opts: RunOptions = {}
): Promise<{ used: { model: string; result: GeminiResult } | null; lastFail: GeminiResult | null; attempts: string[] }> {
  const attempts: string[] = [];
  const note = (model: string, r: GeminiResult) => {
    const tag = !r.ok && r.status === 429 ? rateLimitTag(r.text) : "";
    attempts.push(`${model}:${r.ok ? "ok" : r.status}:${Math.round(r.ms / 1000)}s${tag ? `:${tag}` : ""}`);
  };
  const startedAt = Date.now();
  const hedgeModel = plan.fallback[0];
  const hedgeCtl = new AbortController();
  const temperature = opts.temperature ?? 0;
  const first = opts.firstTimeoutMs ?? 42_000;
  const later = opts.laterTimeoutMs ?? 26_000;
  const hedgeP = hedgeModel ? callModel(hedgeModel, apiKey, contents, Math.min(32_000, budgetMs), hedgeCtl.signal, temperature) : null;

  let used: { model: string; result: GeminiResult } | null = null;
  let lastFail: GeminiResult | null = null;

  await new Promise<void>(resolve => {
    const inflight = new Map<number, { ctl: AbortController; model: string; startedAt: number }>();
    const cancelled = new Set<number>();
    let nextIdx = 0;
    // ספק שהחזיר שגיאה קבועה (מפתח שגוי, אין הרשאה): מדלגים על שאר המודלים שלו, ואלה של הספק האחר ממשיכים
    const deadProviders = new Set<string>();
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      for (const [i, f] of inflight) {
        cancelled.add(i);
        // נרשם מיד (ולא כשהקריאה המבוטלת חוזרת), כדי שהרשימה שלמה ברגע שהפונקציה מחזירה
        attempts.push(`${f.model}:cancelled:${Math.round((Date.now() - f.startedAt) / 1000)}s`);
        f.ctl.abort();
      }
      resolve();
    };

    const launch = () => {
      if (settled) return;
      if (timer) clearTimeout(timer);
      timer = null;
      const remaining = budgetMs - (Date.now() - startedAt);
      while (nextIdx < plan.strong.length && deadProviders.has(providerOf(plan.strong[nextIdx]))) nextIdx++;
      if (nextIdx >= plan.strong.length || remaining < 8_000) {
        if (inflight.size === 0) finish();
        return;
      }
      const i = nextIdx++;
      const model = plan.strong[i];
      const ctl = new AbortController();
      inflight.set(i, { ctl, model, startedAt: Date.now() });
      // Claude עונה לאט יותר על הטבלאות (פלט ארוך), ולכן מקבל זמן ארוך יותר והפעלה מדורגת איטית יותר: אחרת בכל קריאה
      // היה מופעל גם הספק השני כשהראשון עוד עובד רגיל
      const claude = providerOf(model) === "claude";
      const limit = i === 0 || opts.staggerMs ? (claude ? Math.max(first, CLAUDE_MIN_FIRST_MS) : first) : later;
      callModel(model, apiKey, contents, Math.min(remaining, limit), ctl.signal, temperature).then(r => {
        inflight.delete(i);
        if (cancelled.has(i)) return;
        note(model, r);
        noteModelHealth(model, r);
        if (settled) return;
        if (r.ok) {
          used = { model, result: r };
          finish();
          return;
        }
        lastFail = r;
        if (![400, 404, 429, 500, 502, 503, 504, 529].includes(r.status)) deadProviders.add(providerOf(model));
        launch();
      });
      if (opts.staggerMs && nextIdx < plan.strong.length) timer = setTimeout(launch, claude ? Math.max(opts.staggerMs, CLAUDE_STAGGER_MS) : opts.staggerMs);
    };
    launch();
  });

  if (used) {
    hedgeCtl.abort();
  } else if (hedgeP && hedgeModel) {
    const r = await hedgeP;
    note(hedgeModel, r);
    if (r.ok) used = { model: hedgeModel, result: r };
    else lastFail = r;
  }
  return { used, lastFail, attempts };
}
