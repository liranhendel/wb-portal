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
}

/**
 * מריץ את תוכנית המודלים בתוך תקציב זמן:
 *  - מודל lite אחד רץ מיד במקביל, כגיבוי.
 *  - מודלים חזקים רצים בזה אחר זה: הראשון עד 42 שניות, הבאים עד 26 שניות ובתוך מה שנשאר מהתקציב.
 *  - ברגע שמודל חזק מצליח, הגיבוי מבוטל. אם כולם נכשלים, מחכים לגיבוי.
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
  for (const [i, model] of plan.strong.entries()) {
    const remaining = budgetMs - (Date.now() - startedAt);
    if (remaining < 8_000) break;
    const r = await callGemini(model, apiKey, contents, Math.min(remaining, i === 0 ? first : later), undefined, temperature);
    note(model, r);
    if (r.ok) {
      used = { model, result: r };
      break;
    }
    lastFail = r;
    if (![400, 404, 429, 500, 503, 504].includes(r.status)) break;
  }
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
