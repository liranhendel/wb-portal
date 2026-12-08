/** קריאות ל-Gemini API לפענוח טפסים (מופרד מהנתיב כדי שאפשר יהיה לבדוק אותו). */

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

export interface ModelPlan {
  strong: string[];
  fallback: string[];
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
 * בריאות מודלים בתוך מופע השרת: מודל שהחזיר 404 או נתקע זמן רב (504) יורד לסוף הרשימה ל-15 דקות.
 * זה לא נשמר בין מופעים, ולכן זה רק האצה: הנכונות נשענת על ההפעלה המדורגת.
 */
const TROUBLE_WINDOW_MS = 15 * 60_000;
const SLOW_TIMEOUT_MS = 18_000;
const trouble = new Map<string, number>();

export function noteModelHealth(model: string, r: GeminiResult, now = Date.now()): void {
  if (r.ok) trouble.delete(model);
  else if (r.status === 404 || (r.status === 504 && r.ms >= SLOW_TIMEOUT_MS)) trouble.set(model, now);
}

export function orderByHealth(models: string[], now = Date.now()): string[] {
  const bad = (m: string) => (trouble.get(m) ?? 0) > now - TROUBLE_WINDOW_MS;
  return [...models.filter(m => !bad(m)), ...models.filter(bad)];
}

export function resetModelHealth(): void {
  trouble.clear();
}

/**
 * מריץ את תוכנית המודלים בתוך תקציב זמן:
 *  - מודל lite אחד רץ מיד במקביל, כגיבוי.
 *  - מודלים חזקים: בזה אחר זה (ברירת מחדל) או בהפעלה מדורגת (staggerMs). הראשון שעונה מנצח והשאר מבוטלים.
 *  - אם כל המודלים החזקים נכשלים, מחכים לגיבוי.
 */
export async function runWithFallback(
  plan: ModelPlan,
  apiKey: string,
  contents: unknown,
  budgetMs = 54_000,
  opts: RunOptions = {}
): Promise<{ used: { model: string; result: GeminiResult } | null; lastFail: GeminiResult | null; attempts: string[] }> {
  const attempts: string[] = [];
  const note = (model: string, r: GeminiResult) => attempts.push(`${model}:${r.ok ? "ok" : r.status}:${Math.round(r.ms / 1000)}s`);
  const startedAt = Date.now();
  const hedgeModel = plan.fallback[0];
  const hedgeCtl = new AbortController();
  const temperature = opts.temperature ?? 0;
  const first = opts.firstTimeoutMs ?? 42_000;
  const later = opts.laterTimeoutMs ?? 26_000;
  const hedgeP = hedgeModel ? callGemini(hedgeModel, apiKey, contents, Math.min(32_000, budgetMs), hedgeCtl.signal, temperature) : null;

  let used: { model: string; result: GeminiResult } | null = null;
  let lastFail: GeminiResult | null = null;

  await new Promise<void>(resolve => {
    const inflight = new Map<number, { ctl: AbortController; model: string; startedAt: number }>();
    const cancelled = new Set<number>();
    let nextIdx = 0;
    let stop = false;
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
      if (stop || nextIdx >= plan.strong.length || remaining < 8_000) {
        if (inflight.size === 0) finish();
        return;
      }
      const i = nextIdx++;
      const model = plan.strong[i];
      const ctl = new AbortController();
      inflight.set(i, { ctl, model, startedAt: Date.now() });
      callGemini(model, apiKey, contents, Math.min(remaining, i === 0 || opts.staggerMs ? first : later), ctl.signal, temperature).then(r => {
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
        if (![400, 404, 429, 500, 503, 504].includes(r.status)) stop = true;
        launch();
      });
      if (opts.staggerMs && nextIdx < plan.strong.length) timer = setTimeout(launch, opts.staggerMs);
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
