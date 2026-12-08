/** הרצת ניסיונות פענוח (ממודלים וספקים שונים) בתוך תקציב זמן. */

/**
 * תוצאה של ניסיון אחד. מבנה שטוח ולא union מסוג { ok: true } | { ok: false }: ב-tsconfig של הפרויקט strict כבוי,
 * ושם TypeScript לא מצמצם union לפי השדה ok והבנייה בוורסל נכשלת.
 * ok: הצליח, text הוא פלט המודל. אחרת status ו-text מתארים את הכישלון.
 */
export interface AttemptResult {
  ok: boolean;
  status: number;
  text: string;
  ms: number;
}

export interface Attempt {
  /** ספק ("gemini" / "claude"). שגיאה קבועה (למשל מפתח שגוי) מדלגת על שאר הניסיונות של אותו ספק. */
  provider: string;
  model: string;
  run: (timeoutMs: number, signal?: AbortSignal) => Promise<AttemptResult>;
}

/** סטטוסים שבהם שווה לנסות מודל אחר: מודל לא קיים, מכסה, עומס, זמן קצוב. */
const RETRYABLE = new Set([400, 404, 408, 429, 500, 502, 503, 504, 529]);

export interface RunOutcome {
  used: { provider: string; model: string; text: string } | null;
  lastFail: AttemptResult | null;
  attempts: string[];
}

/**
 * - ניסיון "גיבוי" אחד (אם יש) רץ מיד במקביל, ומשמש רק אם כל הניסיונות הראשיים נכשלו.
 * - הניסיונות הראשיים רצים בזה אחר זה: הראשון עד 42 שניות, הבאים עד 26 שניות, בתוך מה שנשאר מהתקציב.
 * - ברגע שניסיון ראשי מצליח, הגיבוי מבוטל.
 */
export async function runAttempts(main: Attempt[], hedge: Attempt | null, budgetMs = 54_000): Promise<RunOutcome> {
  const attempts: string[] = [];
  const note = (a: Attempt, r: AttemptResult) => attempts.push(`${a.model}:${r.ok ? "ok" : r.status}:${Math.round(r.ms / 1000)}s`);
  const startedAt = Date.now();
  const hedgeCtl = new AbortController();
  const hedgeP = hedge ? hedge.run(Math.min(32_000, budgetMs), hedgeCtl.signal) : null;

  let used: RunOutcome["used"] = null;
  let lastFail: AttemptResult | null = null;
  const deadProviders = new Set<string>();
  let tried = 0;
  for (const a of main) {
    if (deadProviders.has(a.provider)) continue;
    const remaining = budgetMs - (Date.now() - startedAt);
    if (remaining < 8_000) break;
    const r = await a.run(Math.min(remaining, tried === 0 ? 42_000 : 26_000));
    tried++;
    note(a, r);
    if (r.ok) {
      used = { provider: a.provider, model: a.model, text: r.text };
      break;
    }
    lastFail = r;
    if (!RETRYABLE.has(r.status)) deadProviders.add(a.provider);
  }
  if (used) {
    hedgeCtl.abort();
  } else if (hedgeP && hedge) {
    const r = await hedgeP;
    note(hedge, r);
    if (r.ok) used = { provider: hedge.provider, model: hedge.model, text: r.text };
    else lastFail = r;
  }
  return { used, lastFail, attempts };
}
