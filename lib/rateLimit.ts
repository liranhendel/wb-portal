import type { NextRequest } from "next/server";
import { isCentralStoreConfigured, redisCommand } from "@/lib/centralStore";

export type RateLimitResult = { allowed: boolean; retryAfterSec: number };

// גיבוי כשאין Redis (למשל בפיתוח מקומי). ב-Vercel כל instance סופר לבד, ולכן זו הגנה חלקית בלבד.
const memory = new Map<string, { n: number; resetAt: number }>();

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  const first = fwd ? fwd.split(",")[0].trim() : "";
  return first || req.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * חלון קבוע: עד `limit` בקשות לכל `windowSec` שניות לכל מפתח.
 * ב-Redis: SET NX EX יוצר את המונה יחד עם תוקף (לא נשאר מונה בלי תוקף), ואחריו INCR.
 */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<RateLimitResult> {
  if (isCentralStoreConfigured()) {
    try {
      const rk = `wb_portal:rl:${key}`;
      const created = await redisCommand<string>(["SET", rk, 1, "EX", windowSec, "NX"]);
      const n = created ? 1 : (await redisCommand<number>(["INCR", rk])) ?? 1;
      if (n > limit) {
        const ttl = (await redisCommand<number>(["TTL", rk])) ?? windowSec;
        return { allowed: false, retryAfterSec: ttl > 0 ? ttl : windowSec };
      }
      return { allowed: true, retryAfterSec: 0 };
    } catch {
      // אם Redis לא זמין נופלים לגיבוי בזיכרון ולא חוסמים משתמשים לגיטימיים.
    }
  }

  const now = Date.now();
  if (memory.size > 1000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  const cur = memory.get(key);
  if (!cur || cur.resetAt <= now) {
    memory.set(key, { n: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, retryAfterSec: 0 };
  }
  cur.n += 1;
  if (cur.n > limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}
