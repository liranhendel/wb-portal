/**
 * Claude (Anthropic Messages API) כספק פענוח, לצד Gemini. פעיל רק כשמוגדר ANTHROPIC_API_KEY.
 *
 * הצינור (lib/decodePipeline.ts) בונה בקשות בפורמט של Gemini (חלקים עם text ו-inline_data) וקורא את התשובה מהמבנה של Gemini.
 * כאן מתרגמים את הבקשה לבלוקים של Claude, ואת התשובה חזרה למבנה של Gemini, כך שכל השאר (קריאות ממוקדות, אימות, קריאות חוזרות)
 * עובד בלי שינוי עם כל אחד מהספקים.
 */

import type { GeminiResult } from "./gemini";

export const CLAUDE_URL = "https://api.anthropic.com/v1/messages";
export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-5";

export const isClaudeModel = (model: string) => /^claude-/i.test(String(model || ""));

type ClaudeBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

/** מתרגם את חלקי הבקשה (פורמט Gemini) לבלוקים של Claude, באותו סדר: תווית, תמונה, תווית, תמונה... */
export function toClaudeBlocks(contents: unknown): ClaudeBlock[] {
  const parts: Record<string, unknown>[] = [];
  for (const c of Array.isArray(contents) ? contents : []) {
    for (const p of (c as { parts?: Record<string, unknown>[] })?.parts || []) parts.push(p);
  }
  const out: ClaudeBlock[] = [];
  for (const p of parts) {
    const inline = p.inline_data as { mime_type?: string; data?: string } | undefined;
    if (typeof p.text === "string") {
      if (p.text.trim()) out.push({ type: "text", text: p.text });
    } else if (inline?.data) {
      const mime = inline.mime_type || "image/jpeg";
      if (mime === "application/pdf") out.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: inline.data } });
      else out.push({ type: "image", source: { type: "base64", media_type: mime, data: inline.data } });
    }
  }
  return out;
}

const SYSTEM_PROMPT =
  "You transcribe handwritten sports scoresheets exactly as written. Reply with a single JSON object and nothing else: no explanation, no markdown fences.";
const MAX_TOKENS = 8_000;

/**
 * קריאה אחת ל-Claude, עם התוצאה במבנה של GeminiResult (json.candidates[0].content.parts[0].text), כדי ש-extractJson יעבוד.
 * לא זורקת שגיאה. פלט שנקטע (max_tokens) נחשב כישלון ולא כ-JSON חצי.
 */
export async function callClaude(
  model: string,
  apiKey: string,
  contents: unknown,
  timeoutMs: number,
  external?: AbortSignal,
  temperature = 0
): Promise<GeminiResult> {
  const t0 = Date.now();
  const content = toClaudeBlocks(contents);
  const once = async (withTemperature: boolean): Promise<GeminiResult> => {
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    external?.addEventListener("abort", onAbort);
    const timer = setTimeout(() => controller.abort(), Math.max(1_000, timeoutMs - (Date.now() - t0)));
    try {
      const res = await fetch(CLAUDE_URL, {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model,
          max_tokens: MAX_TOKENS,
          ...(withTemperature ? { temperature: Math.min(1, Math.max(0, temperature)) } : {}),
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content }]
        }),
        signal: controller.signal
      });
      if (!res.ok) return { ok: false, status: res.status, text: await res.text(), ms: Date.now() - t0 };
      const json = (await res.json()) as { content?: { type?: string; text?: string }[]; stop_reason?: string };
      if (json.stop_reason === "max_tokens") return { ok: false, status: 502, text: "הפלט נקטע (max_tokens)", ms: Date.now() - t0 };
      const text = (json.content || []).filter(b => b?.type === "text").map(b => b.text || "").join("");
      return { ok: true, status: res.status, text: "", json: { candidates: [{ content: { parts: [{ text }] } }] }, ms: Date.now() - t0 };
    } catch (e: unknown) {
      return { ok: false, status: 504, text: e instanceof Error ? e.message : "Timeout", ms: Date.now() - t0 };
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  };
  const first = await once(true);
  // חלק מהמודלים החדשים לא מקבלים temperature: חוזרים על הקריאה בלעדיו
  if (!first.ok && first.status === 400 && /temperature/i.test(first.text) && Date.now() - t0 < timeoutMs - 5_000) return once(false);
  return first;
}
