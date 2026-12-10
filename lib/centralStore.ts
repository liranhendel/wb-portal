export type CentralKind = "scoresheet" | "video" | "roster" | "cup";

/**
 * מפתחות ישנים: בלוק JSON אחד לכל סוג. כל שמירה קראה והחליפה את כולו, ולכן
 * שתי שמירות במקביל דרסו זו את זו. נשארים רק לקריאה ולמיגרציה חד-פעמית.
 */
const LEGACY_KEYS = {
  scoresheets: "wb_portal:scoresheets_v1",
  videos: "wb_portal:videos_v1",
  rosters: "wb_portal:rosters_v1"
} as const;

/** מפתחות חדשים: HASH עם שדה לכל פריט. HSET ו-HDEL אטומיים ולא נוגעים בשאר הפריטים. */
const HASH_KEYS = {
  scoresheets: "wb_portal:scoresheets_h1",
  videos: "wb_portal:videos_h1",
  rosters: "wb_portal:rosters_h1",
  /** תוצאות גביע המדינה שהמנהל מזין (הגביע לא מנוהל ב-Loglig). מפתח: <ליגה>|<שלב>|<מספר> */
  cup: "wb_portal:cup_h1"
} as const;

const REDIS_TIMEOUT_MS = 8000;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

function getRedisCreds(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  ).trim().replace(/\/+$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isCentralStoreConfigured(): boolean {
  return Boolean(getRedisCreds());
}

export async function redisCommand<T = unknown>(args: (string | number)[]): Promise<T | null> {
  const creds = getRedisCreds();
  if (!creds) return null;
  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
  });
  if (!res.ok) {
    throw new Error(`Redis REST error ${res.status}`);
  }
  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) throw new Error(data.error);
  return (data.result ?? null) as T | null;
}

type PipelineItem = { result?: unknown; error?: string };

export async function redisPipeline(cmds: (string | number)[][]): Promise<PipelineItem[] | null> {
  const creds = getRedisCreds();
  if (!creds) return null;
  const res = await fetch(`${creds.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(cmds),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS)
  });
  if (!res.ok) {
    throw new Error(`Redis REST error ${res.status}`);
  }
  return (await res.json()) as PipelineItem[];
}

/** בלוק JSON ישן -> מפה, בלי מפתחות מסוכנים. */
function parseJsonMap<T>(raw: unknown): Record<string, T> {
  const out: Record<string, T> = {};
  if (!raw || typeof raw !== "string") return out;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const [k, v] of Object.entries(parsed)) {
        if (!DANGEROUS_KEYS.has(k)) out[k] = v as T;
      }
    }
  } catch {}
  return out;
}

/** תוצאת HGETALL (מערך שטוח field,value,... או אובייקט) -> מפה. כל ערך שמור כ-JSON. */
export function hashToMap<T>(raw: unknown): Record<string, T> {
  const out: Record<string, T> = {};
  const put = (field: unknown, val: unknown) => {
    if (typeof field !== "string" || DANGEROUS_KEYS.has(field) || typeof val !== "string") return;
    try {
      out[field] = JSON.parse(val) as T;
    } catch {}
  };
  if (Array.isArray(raw)) {
    for (let i = 0; i + 1 < raw.length; i += 2) put(raw[i], raw[i + 1]);
  } else if (raw && typeof raw === "object") {
    for (const [f, v] of Object.entries(raw as Record<string, unknown>)) put(f, v);
  }
  return out;
}

export async function readCentralPortalData(): Promise<{
  configured: boolean;
  scoresheets: Record<string, unknown>;
  videos: Record<string, string>;
  rosters: Record<string, unknown[]>;
  cup: Record<string, unknown>;
}> {
  const empty = { configured: true, scoresheets: {}, videos: {}, rosters: {}, cup: {} };
  if (!isCentralStoreConfigured()) {
    return { ...empty, configured: false };
  }
  try {
    const items = await redisPipeline([
      ["HGETALL", HASH_KEYS.scoresheets],
      ["HGETALL", HASH_KEYS.videos],
      ["HGETALL", HASH_KEYS.rosters],
      ["GET", LEGACY_KEYS.scoresheets],
      ["GET", LEGACY_KEYS.videos],
      ["GET", LEGACY_KEYS.rosters],
      ["HGETALL", HASH_KEYS.cup]
    ]);
    if (!items) return empty;
    // פריטים שעוד לא עברו מיגרציה נקראים מהבלוק הישן; HASH גובר עליהם.
    return {
      configured: true,
      scoresheets: {
        ...parseJsonMap<unknown>(items[3]?.result),
        ...hashToMap<unknown>(items[0]?.result)
      },
      videos: {
        ...parseJsonMap<string>(items[4]?.result),
        ...hashToMap<string>(items[1]?.result)
      },
      rosters: {
        ...parseJsonMap<unknown[]>(items[5]?.result),
        ...hashToMap<unknown[]>(items[2]?.result)
      },
      cup: hashToMap<unknown>(items[6]?.result)
    };
  } catch {
    return empty;
  }
}

/**
 * מיגרציה חד-פעמית: מעתיק את הבלוק הישן ל-HASH (HSETNX, כלומר בלי לדרוס ערכים חדשים יותר)
 * ואז מעביר אותו לשם גיבוי. לא מוחקים נתונים: אם משהו נכשל, הבלוק הישן נשאר כמו שהיה.
 */
async function migrateLegacyBlock(hashKey: string, legacyKey: string): Promise<void> {
  const raw = await redisCommand<string>(["GET", legacyKey]);
  if (!raw || typeof raw !== "string") return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error(`[centralStore] ${legacyKey}: JSON לא תקין, מדלג על מיגרציה ומשאיר את הבלוק כמו שהוא`);
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    console.error(`[centralStore] ${legacyKey}: מבנה לא צפוי, מדלג על מיגרציה`);
    return;
  }

  const cmds = Object.entries(parsed as Record<string, unknown>)
    .filter(([k]) => !DANGEROUS_KEYS.has(k))
    .map(([k, v]) => ["HSETNX", hashKey, k, JSON.stringify(v)] as (string | number)[]);

  if (cmds.length) {
    const results = await redisPipeline(cmds);
    if (!results || results.some(r => r?.error)) {
      throw new Error("מיגרציית נתונים ל-Redis נכשלה, הנתונים הישנים לא נגעו");
    }
  }

  try {
    await redisCommand(["RENAME", legacyKey, `${legacyKey}:migrated`]);
  } catch (err) {
    // מי שרץ במקביל כבר העביר את הבלוק: זה תקין.
    if (!(err instanceof Error && /no such key/i.test(err.message))) throw err;
  }
}

export async function writeCentralPortalItem(
  kind: CentralKind,
  key: string,
  value: unknown | null
): Promise<{ ok: boolean; configured: boolean; error?: string }> {
  if (!isCentralStoreConfigured()) {
    return {
      ok: false,
      configured: false,
      error: "חסרים משתני סביבה של Upstash Redis ב-Vercel (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)"
    };
  }
  if (DANGEROUS_KEYS.has(key)) {
    return { ok: false, configured: true, error: "מפתח לא תקין" };
  }

  const hashKey =
    kind === "scoresheet"
      ? HASH_KEYS.scoresheets
      : kind === "video"
        ? HASH_KEYS.videos
        : kind === "cup"
          ? HASH_KEYS.cup
          : HASH_KEYS.rosters;
  const legacyKey =
    kind === "scoresheet"
      ? LEGACY_KEYS.scoresheets
      : kind === "video"
        ? LEGACY_KEYS.videos
        : LEGACY_KEYS.rosters;

  try {
    if (kind !== "cup") await migrateLegacyBlock(hashKey, legacyKey);
    if (value === null || value === undefined || value === "") {
      await redisCommand(["HDEL", hashKey, key]);
    } else {
      await redisCommand(["HSET", hashKey, key, JSON.stringify(value)]);
    }
    return { ok: true, configured: true };
  } catch (err) {
    console.error("[centralStore] write failed:", err);
    return {
      ok: false,
      configured: true,
      error: "שגיאה בשמירה לשרת"
    };
  }
}
