/** פענוח טפסים עם Claude (Anthropic Messages API). פועל רק כשמוגדר ANTHROPIC_API_KEY. */

import type { Attempt, AttemptResult } from "./decodeRunner";

export const CLAUDE_URL = "https://api.anthropic.com/v1/messages";
export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-5";

export type ClaudeBlock =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

/** מתרגם את חלקי הבקשה (בפורמט של Gemini) לבלוקים של Claude. תמונות וקבצי PDF לפני הטקסט הסופי. */
export function toClaudeBlocks(parts: Record<string, unknown>[]): ClaudeBlock[] {
  const out: ClaudeBlock[] = [];
  for (const p of parts) {
    const inline = p.inline_data as { mime_type?: string; data?: string } | undefined;
    if (typeof p.text === "string") {
      out.push({ type: "text", text: p.text });
    } else if (inline?.data) {
      const mime = inline.mime_type || "image/jpeg";
      if (mime === "application/pdf") out.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: inline.data } });
      else out.push({ type: "image", source: { type: "base64", media_type: mime, data: inline.data } });
    }
  }
  return out;
}

export async function callClaude(
  model: string,
  apiKey: string,
  system: string,
  content: ClaudeBlock[],
  timeoutMs: number,
  external?: AbortSignal
): Promise<AttemptResult> {
  const t0 = Date.now();
  const once = async (withTemperature: boolean): Promise<AttemptResult> => {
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
          max_tokens: 10_000,
          ...(withTemperature ? { temperature: 0 } : {}),
          system,
          messages: [{ role: "user", content }]
        }),
        signal: controller.signal
      });
      if (!res.ok) return { ok: false, status: res.status, text: await res.text(), ms: Date.now() - t0 };
      const json = (await res.json()) as { content?: { type?: string; text?: string }[]; stop_reason?: string };
      const text = (json.content || []).filter(b => b?.type === "text").map(b => b.text || "").join("");
      if (json.stop_reason === "max_tokens") return { ok: false, status: 502, text: "הפלט נקטע (max_tokens)", ms: Date.now() - t0 };
      return { ok: true, status: res.status, text, ms: Date.now() - t0 };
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

export function claudeAttempt(model: string, apiKey: string, system: string, content: ClaudeBlock[]): Attempt {
  return { provider: "claude", model, run: (timeoutMs, signal) => callClaude(model, apiKey, system, content, timeoutMs, signal) };
}
