export type CentralKind = "scoresheet" | "video" | "roster";

const KEYS = {
  scoresheets: "wb_portal:scoresheets_v1",
  videos: "wb_portal:videos_v1",
  rosters: "wb_portal:rosters_v1"
} as const;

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

async function redisCommand<T = unknown>(args: (string | number)[]): Promise<T | null> {
  const creds = getRedisCreds();
  if (!creds) return null;
  const res = await fetch(creds.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(args),
    cache: "no-store"
  });
  if (!res.ok) {
    throw new Error(`Redis REST error ${res.status}`);
  }
  const data = (await res.json()) as { result?: T; error?: string };
  if (data.error) throw new Error(data.error);
  return (data.result ?? null) as T | null;
}

function parseJsonMap<T>(raw: unknown): Record<string, T> {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, T>)
      : {};
  } catch {
    return {};
  }
}

export async function readCentralPortalData(): Promise<{
  configured: boolean;
  scoresheets: Record<string, unknown>;
  videos: Record<string, string>;
  rosters: Record<string, unknown[]>;
}> {
  const creds = getRedisCreds();
  if (!creds) {
    return { configured: false, scoresheets: {}, videos: {}, rosters: {} };
  }
  try {
    const res = await fetch(`${creds.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        ["GET", KEYS.scoresheets],
        ["GET", KEYS.videos],
        ["GET", KEYS.rosters]
      ]),
      cache: "no-store"
    });
    if (!res.ok) {
      return { configured: true, scoresheets: {}, videos: {}, rosters: {} };
    }
    const items = (await res.json()) as { result?: string | null }[];
    return {
      configured: true,
      scoresheets: parseJsonMap<unknown>(items?.[0]?.result),
      videos: parseJsonMap<string>(items?.[1]?.result),
      rosters: parseJsonMap<unknown[]>(items?.[2]?.result)
    };
  } catch {
    return { configured: true, scoresheets: {}, videos: {}, rosters: {} };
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

  const redisKey =
    kind === "scoresheet"
      ? KEYS.scoresheets
      : kind === "video"
        ? KEYS.videos
        : KEYS.rosters;

  try {
    const raw = await redisCommand<string>(["GET", redisKey]);
    const current = parseJsonMap<unknown>(raw);
    if (value === null || value === undefined || value === "") {
      delete current[key];
    } else {
      current[key] = value;
    }
    await redisCommand(["SET", redisKey, JSON.stringify(current)]);
    return { ok: true, configured: true };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : "שגיאה בשמירה לשרת"
    };
  }
}
