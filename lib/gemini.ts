/** קריאות ל-Gemini API לפענוח טפסים (מופרד מהנתיב כדי שאפשר יהיה לבדוק אותו). */

import { runAttempts, type Attempt, type AttemptResult } from "./decodeRunner";

/** תוצאה שטוחה (ראו הסבר ב-lib/decodeRunner.ts): ok, status, text, json אופציונלי, ms. */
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
  external?: AbortSignal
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
            temperature: 0,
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

const geminiText = (r: GeminiResult) =>
  r.json?.candidates?.[0]?.content?.parts?.map(p => p?.text || "").join("") || "";

/** ניסיון פענוח במודל Gemini אחד, בצורה שמתאימה ל-runAttempts. */
export function geminiAttempt(model: string, apiKey: string, contents: unknown): Attempt {
  return {
    provider: "gemini",
    model,
    run: async (timeoutMs, signal): Promise<AttemptResult> => {
      const r = await callGemini(model, apiKey, contents, timeoutMs, signal);
      return r.ok ? { ok: true, status: r.status, text: geminiText(r), ms: r.ms } : { ok: false, status: r.status, text: r.text, ms: r.ms };
    }
  };
}

/** תוכנית של מודלי Gemini: חזקים בזה אחר זה ומודל lite אחד כגיבוי במקביל. */
export function runWithFallback(plan: ModelPlan, apiKey: string, contents: unknown, budgetMs = 54_000) {
  return runAttempts(
    plan.strong.map(m => geminiAttempt(m, apiKey, contents)),
    plan.fallback[0] ? geminiAttempt(plan.fallback[0], apiKey, contents) : null,
    budgetMs
  );
}
