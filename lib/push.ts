import crypto from "crypto";
import webpush from "web-push";
import { hashToMap, isCentralStoreConfigured, redisCommand } from "@/lib/centralStore";
import type { LeagueChange } from "@/lib/snapshots";
import type { GameResult } from "@/lib/syncSources";

/**
 * התראות לנייד (Web Push) על תוצאה חדשה של "הקבוצה שלי".
 * - מפתחות VAPID: ממשתני הסביבה VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY אם הוגדרו, ואחרת נוצרים פעם אחת ונשמרים ב-Redis.
 * - מנוי: נקודת הקצה של הדפדפן ומפתחותיה, והקבוצה (ליגה + שם). נשמר ב-HASH לפי hash של נקודת הקצה.
 * - שליחה: כשליגה השתנתה (lib/snapshots.ts), כל תוצאה שלא הייתה בעותק הקודם נשלחת למנויים של שתי הקבוצות.
 *   כל תוצאה נשלחת פעם אחת בלבד, גם כשכמה שרתים בונים את הנתונים במקביל (SADD).
 */
const VAPID_KEY = "wb_portal:push_vapid";
const SUBS_KEY = "wb_portal:push_subs_h1";
const SENT_KEY = "wb_portal:push_sent_results";
const MAX_SUBSCRIPTIONS = 5000;
const SUBJECT = "https://wheelchair-basketball.vercel.app";

export interface PushTeam {
  league: string;
  name: string;
}

export interface StoredSubscription {
  sub: { endpoint: string; keys: { p256dh: string; auth: string } };
  team: PushTeam | null;
  createdAt: string;
}

let vapidReady: { publicKey: string } | null = null;

/** מפתחות VAPID, נוצרים בפעם הראשונה. null כשאין שמירה מרכזית ואין משתני סביבה. */
export async function getVapid(): Promise<{ publicKey: string } | null> {
  if (vapidReady) return vapidReady;
  let publicKey = (process.env.VAPID_PUBLIC_KEY || "").trim();
  let privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  if (!publicKey || !privateKey) {
    if (!isCentralStoreConfigured()) return null;
    const raw = await redisCommand<string>(["GET", VAPID_KEY]);
    let keys: { publicKey: string; privateKey: string } | null = null;
    try {
      keys = raw ? JSON.parse(raw) : null;
    } catch {
      keys = null;
    }
    if (!keys?.publicKey || !keys?.privateKey) {
      const generated = webpush.generateVAPIDKeys();
      // SET NX: אם שרת אחר יצר מפתחות במקביל, משתמשים בשלו
      await redisCommand(["SET", VAPID_KEY, JSON.stringify(generated), "NX"]);
      const again = await redisCommand<string>(["GET", VAPID_KEY]);
      keys = again ? JSON.parse(again) : generated;
    }
    publicKey = keys!.publicKey;
    privateKey = keys!.privateKey;
  }
  webpush.setVapidDetails(SUBJECT, publicKey, privateKey);
  vapidReady = { publicKey };
  return vapidReady;
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** בודק ומנקה מנוי שהגיע מהדפדפן. null אם הוא לא תקין. */
export function normalizeSubscription(value: unknown): StoredSubscription["sub"] | null {
  if (!value || typeof value !== "object") return null;
  const v = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof v.endpoint !== "string" || v.endpoint.length > 1000) return null;
  try {
    const u = new URL(v.endpoint);
    if (u.protocol !== "https:") return null;
  } catch {
    return null;
  }
  const p256dh = v.keys?.p256dh, auth = v.keys?.auth;
  if (typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (!B64URL.test(p256dh) || !B64URL.test(auth) || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint: v.endpoint, keys: { p256dh, auth } };
}

export function normalizeTeam(value: unknown): PushTeam | null {
  if (!value || typeof value !== "object") return null;
  const v = value as { league?: unknown; name?: unknown };
  if (typeof v.league !== "string" || typeof v.name !== "string") return null;
  if (!/^(1575\d|ES_SL|IT_SA|DE_RBBL1|TR_SL)$/.test(v.league) || !v.name.trim() || v.name.length > 120) return null;
  return { league: v.league, name: v.name.trim() };
}

const subId = (endpoint: string) => crypto.createHash("sha1").update(endpoint).digest("hex");

export async function saveSubscription(sub: StoredSubscription["sub"], team: PushTeam | null): Promise<{ ok: boolean; error?: string }> {
  if (!isCentralStoreConfigured()) return { ok: false, error: "השמירה המרכזית לא מחוברת" };
  const id = subId(sub.endpoint);
  const exists = await redisCommand<number>(["HEXISTS", SUBS_KEY, id]);
  if (!exists) {
    const count = (await redisCommand<number>(["HLEN", SUBS_KEY])) ?? 0;
    if (count >= MAX_SUBSCRIPTIONS) return { ok: false, error: "הגענו למספר המנויים המרבי" };
  }
  const value: StoredSubscription = { sub, team, createdAt: new Date().toISOString() };
  await redisCommand(["HSET", SUBS_KEY, id, JSON.stringify(value)]);
  return { ok: true };
}

export async function removeSubscription(endpoint: string): Promise<void> {
  if (!isCentralStoreConfigured()) return;
  await redisCommand(["HDEL", SUBS_KEY, subId(endpoint)]);
}

export interface PushMessage {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

/** שולח הודעה למנוי אחד. מנוי שפג (404/410) נמחק. מחזיר true כשנשלח. */
export async function sendToSubscription(s: StoredSubscription, msg: PushMessage): Promise<boolean> {
  if (!(await getVapid())) return false;
  try {
    await webpush.sendNotification(s.sub, JSON.stringify(msg), { TTL: 6 * 60 * 60, urgency: "normal" });
    return true;
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) await removeSubscription(s.sub.endpoint);
    return false;
  }
}

/** התוצאות שנוספו עכשיו לליגה (לא היו בעותק הקודם). בלי עותק קודם לא מתריעים, כדי לא לשלוח את כל העונה. */
export function newResults(change: LeagueChange): GameResult[] {
  if (!change.before || !Array.isArray(change.before.results)) return [];
  const seen = new Set(change.before.results.map(r => `${r.home}|${r.away}|${r.date}`));
  return (change.after.results || []).filter(r => !seen.has(`${r.home}|${r.away}|${r.date}`));
}

export function resultMessage(leagueId: string, leagueName: string, r: GameResult, team: string, country: string): PushMessage {
  const mine = r.home === team ? r.homeScore : r.awayScore;
  const theirs = r.home === team ? r.awayScore : r.homeScore;
  const verdict = mine > theirs ? "ניצחון" : "הפסד";
  return {
    title: `${verdict} ל${team}`,
    body: `${r.home} ${r.homeScore} : ${r.awayScore} ${r.away} · ${leagueName}`,
    url: `/#/${country}/${leagueId}/match/${encodeURIComponent(r.id)}`,
    tag: `result-${leagueId}-${r.id}`
  };
}

const LEAGUE_META: Record<string, { name: string; country: string }> = {
  "15751": { name: "ליגת העל", country: "IL" },
  "15752": { name: "לאומית א׳", country: "IL" },
  "15753": { name: "לאומית ב׳", country: "IL" },
  ES_SL: { name: "ספרד", country: "ES" },
  IT_SA: { name: "איטליה", country: "IT" },
  DE_RBBL1: { name: "גרמניה", country: "DE" },
  TR_SL: { name: "טורקיה", country: "TR" }
};

/** נקרא מ-applySnapshots כשליגות השתנו: שולח התראה על כל תוצאה חדשה למנויים של הקבוצות שלה. */
export async function notifyResultChanges(changes: LeagueChange[]): Promise<number> {
  if (!isCentralStoreConfigured()) return 0;
  const fresh = changes.flatMap(c => newResults(c).map(r => ({ league: c.id, r })));
  if (!fresh.length) return 0;
  if (!(await getVapid())) return 0;
  const subs = Object.values(hashToMap<StoredSubscription>(await redisCommand(["HGETALL", SUBS_KEY])));
  let sent = 0;
  for (const { league, r } of fresh) {
    const added = await redisCommand<number>(["SADD", SENT_KEY, `${league}:${r.home}|${r.away}|${r.date}`]);
    if (!added) continue; // שרת אחר כבר שלח על התוצאה הזו
    const meta = LEAGUE_META[league] || { name: league, country: "IL" };
    const targets = subs.filter(s => s.team && s.team.league === league && (s.team.name === r.home || s.team.name === r.away));
    const results = await Promise.all(targets.map(s => sendToSubscription(s, resultMessage(league, meta.name, r, s.team!.name, meta.country))));
    sent += results.filter(Boolean).length;
  }
  return sent;
}
