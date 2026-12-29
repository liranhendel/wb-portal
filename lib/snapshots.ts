import crypto from "crypto";
import { hashToMap, isCentralStoreConfigured, redisCommand, redisPipeline } from "@/lib/centralStore";
import { SEASON } from "@/lib/season";
import type { LeagueSyncPayload } from "@/lib/syncSources";

/**
 * עותק אחרון תקין לכל ליגה.
 * כל משיכה מוצלחת מהמקור נשמרת (רק כשהנתונים השתנו), וכשמקור לא עונה, מחזיר נתונים חסרים
 * או מספר משחקים שירד פתאום, השרת מגיש את העותק האחרון ומסמן אותו כישן (stale) עם מועד העדכון שלו.
 * המפתחות כוללים את תווית העונה, כך שעונה חדשה לא נופלת לעותק של העונה הקודמת.
 */
const KEY_SUFFIX = SEASON.label.replace(/\W+/g, "_");
const DATA_KEY = `wb_portal:league_snap_data:${KEY_SUFFIX}`;
const META_KEY = `wb_portal:league_snap_meta:${KEY_SUFFIX}`;

/** כל כמה זמן לכל היותר מעדכנים את "נבדק לאחרונה" במטא-דאטה כשהנתונים לא השתנו (כדי לא לכתוב בכל בקשה). */
const META_TOUCH_MS = 60 * 60 * 1000;

export type LeagueBody = Omit<LeagueSyncPayload, "lastSync">;

export interface LeagueMeta {
  /** מתי הנתונים של הליגה השתנו לאחרונה */
  changedAt: string;
  /** מתי המקור החזיר לאחרונה נתונים תקינים */
  lastOkAt: string;
  hash: string;
  standings: number;
  results: number;
  upcoming: number;
  lastFailAt?: string;
  lastFailReason?: string;
}

export type LeagueState = "live" | "stale" | "missing";

/** ליגה שהנתונים שלה השתנו עכשיו: העותק הקודם (null אם אין) והחדש. משמש להתראות על תוצאות חדשות. */
export interface LeagueChange {
  id: string;
  before: LeagueBody | null;
  after: LeagueBody;
}

export interface LeagueStatus {
  id: string;
  state: LeagueState;
  /** מתי הנתונים שמוגשים נמשכו מהמקור */
  updatedAt: string | null;
  reason?: string;
  standings: number;
  results: number;
  upcoming: number;
}

/** הנתונים עצמם בלבד, בלי שדות תצוגה, כדי שה-hash ישתנה רק כשמשהו בליגה באמת השתנה. */
export function leagueBody(lg: Partial<LeagueSyncPayload> & Record<string, unknown>): LeagueBody {
  const out: LeagueBody = {};
  if (lg.standings) out.standings = lg.standings;
  if (lg.results) out.results = lg.results;
  if (lg.upcoming) out.upcoming = lg.upcoming;
  if (lg.teamLogos) out.teamLogos = lg.teamLogos;
  return out;
}

export function bodyHash(body: LeagueBody): string {
  return crypto.createHash("sha1").update(JSON.stringify(body)).digest("hex").slice(0, 16);
}

/**
 * למה אי אפשר לסמוך על הנתונים שהגיעו עכשיו מהמקור, או null אם הם תקינים.
 * ירידה חדה במספר התוצאות או הקבוצות לעומת העותק האחרון מעידה בדרך כלל על שינוי במבנה העמוד של המקור.
 */
export function freshProblem(fresh: LeagueBody | undefined, meta: LeagueMeta | undefined): string | null {
  if (!fresh) return "המקור לא החזיר נתונים";
  if (!fresh.standings || fresh.standings.length === 0) return "אין טבלה";
  if (!fresh.results) return "אין לוח תוצאות";
  if (meta) {
    if (meta.results >= 5 && fresh.results.length < Math.floor(meta.results * 0.6)) {
      return `ירידה חשודה במספר התוצאות (${fresh.results.length} במקום ${meta.results})`;
    }
    if (fresh.standings.length < meta.standings - 1) {
      return `ירידה חשודה במספר הקבוצות (${fresh.standings.length} במקום ${meta.standings})`;
    }
  }
  return null;
}

/** רבעים שכבר ידועים מהעותק האחרון: לפי מזהה משחק, עם התוצאה שאליה הם שייכים. */
export type KnownQuarters = Record<string, { hs: number; as: number; qHome: number[]; qAway: number[] }>;

/**
 * הרבעים של משחקים שכבר נגמרו, מתוך העותקים האחרונים. כך הסנכרון לא מושך שוב עמוד משחק שכבר יש לו פירוט,
 * והזמן המוגבל לכל סנכרון מוקדש למשחקים שעוד אין להם רבעים. כשל בקריאה מחזיר {} (פשוט מושכים מהמקור).
 */
export async function readKnownQuarters(ids: string[]): Promise<KnownQuarters> {
  if (!isCentralStoreConfigured() || !ids.length) return {};
  try {
    const raw = (await redisCommand<(string | null)[]>(["HMGET", DATA_KEY, ...ids])) || [];
    const out: KnownQuarters = {};
    for (const r of raw) {
      if (!r) continue;
      const body = JSON.parse(r) as LeagueBody;
      for (const g of body.results || []) {
        if (g && g.id && Array.isArray(g.qHome) && Array.isArray(g.qAway) && g.qHome.length >= 4) {
          out[g.id] = { hs: g.homeScore, as: g.awayScore, qHome: g.qHome, qAway: g.qAway };
        }
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** העותקים האחרונים עצמם (לא המטא-דאטה), לפי מזהה ליגה. ליגה בלי עותק או כשל בקריאה: חסרה בתוצאה. */
export async function readSnapshotBodies(ids: string[]): Promise<Record<string, LeagueBody>> {
  if (!isCentralStoreConfigured() || !ids.length) return {};
  try {
    const raw = (await redisCommand<(string | null)[]>(["HMGET", DATA_KEY, ...ids])) || [];
    const out: Record<string, LeagueBody> = {};
    ids.forEach((id, i) => {
      const r = raw[i];
      if (!r) return;
      try {
        out[id] = JSON.parse(r) as LeagueBody;
      } catch {
        // עותק פגום: מדלגים עליו
      }
    });
    return out;
  } catch {
    return {};
  }
}

export async function readSnapshotMeta(): Promise<Record<string, LeagueMeta>> {
  if (!isCentralStoreConfigured()) return {};
  try {
    return hashToMap<LeagueMeta>(await redisCommand(["HGETALL", META_KEY]));
  } catch {
    return {};
  }
}

/**
 * מחיל את מנגנון העותק האחרון על הליגות שנבנו עכשיו. משנה את `leagues` במקום:
 * ליגה תקינה נשארת ומקבלת updatedAt של עכשיו; ליגה שנכשלה מוחלפת בעותק האחרון (stale: true),
 * ואם אין עותק היא מוסרת, והדפדפן נשאר עם הנתונים המובנים בדף.
 * `trustFresh` (מנהל שמבקש רענון טרי): מקבלים נתונים חדשים גם כשהמספרים ירדו, למשל בתחילת עונה.
 */
export async function applySnapshots(
  leagues: Record<string, LeagueSyncPayload & Record<string, unknown>>,
  expectedIds: string[],
  opts: {
    trustFresh?: boolean;
    now?: Date;
    onChanged?: (changes: LeagueChange[]) => Promise<void> | void;
    /** ליגות שבכוונה לא נמשכו עכשיו (Loglig נבדק פעם ביום): מוצג העותק האחרון כרגיל, בלי סימון "לא עדכני" ובלי רישום כשל */
    fromSnapshot?: string[];
  } = {}
): Promise<LeagueStatus[]> {
  const now = opts.now ?? new Date();
  const nowIso = now.toISOString();
  const configured = isCentralStoreConfigured();
  const meta = configured ? await readSnapshotMeta() : {};

  const statuses: LeagueStatus[] = [];
  const dataWrites: string[] = [];
  const metaWrites: string[] = [];
  const needSnapshot: { id: string; reason: string; quiet?: boolean }[] = [];
  const skip = new Set(opts.fromSnapshot || []);
  const changedLeagues: { id: string; after: LeagueBody; hadCopy: boolean }[] = [];

  for (const id of expectedIds) {
    if (skip.has(id)) { needSnapshot.push({ id, reason: "", quiet: true }); continue; }
    const current = leagues[id];
    const fresh = current ? leagueBody(current) : undefined;
    const m = meta[id];
    const problem = opts.trustFresh && fresh?.standings?.length && fresh.results ? null : freshProblem(fresh, m);

    if (!problem && fresh) {
      const hash = bodyHash(fresh);
      const changed = !m || m.hash !== hash;
      const next: LeagueMeta = {
        changedAt: changed ? nowIso : m.changedAt,
        lastOkAt: nowIso,
        hash,
        standings: fresh.standings?.length ?? 0,
        results: fresh.results?.length ?? 0,
        upcoming: fresh.upcoming?.length ?? 0,
        ...(m?.lastFailAt ? { lastFailAt: m.lastFailAt, lastFailReason: m.lastFailReason } : {})
      };
      if (changed) dataWrites.push(id, JSON.stringify(fresh));
      if (changed || !m || now.getTime() - Date.parse(m.lastOkAt) > META_TOUCH_MS) metaWrites.push(id, JSON.stringify(next));
      if (changed) changedLeagues.push({ id, after: fresh, hadCopy: Boolean(m) });
      leagues[id] = { ...current, updatedAt: nowIso } as LeagueSyncPayload & Record<string, unknown>;
      statuses.push({ id, state: "live", updatedAt: nowIso, standings: next.standings, results: next.results, upcoming: next.upcoming });
    } else {
      const reason = problem || "לא ידוע";
      needSnapshot.push({ id, reason });
      if (m && (m.lastFailReason !== reason || !m.lastFailAt || now.getTime() - Date.parse(m.lastFailAt) > META_TOUCH_MS)) {
        metaWrites.push(id, JSON.stringify({ ...m, lastFailAt: nowIso, lastFailReason: reason }));
      }
    }
  }

  if (needSnapshot.length) {
    let snaps: (string | null)[] = [];
    if (configured) {
      try {
        snaps = (await redisCommand<(string | null)[]>(["HMGET", DATA_KEY, ...needSnapshot.map(x => x.id)])) || [];
      } catch {
        snaps = [];
      }
    }
    needSnapshot.forEach(({ id, reason, quiet }, i) => {
      let body: LeagueBody | null = null;
      try {
        body = snaps[i] ? (JSON.parse(snaps[i] as string) as LeagueBody) : null;
      } catch {
        body = null;
      }
      const m = meta[id];
      // ליגה שלא נמשכה עכשיו בכוונה: "לא עדכני" רק אם הבדיקה האחרונה שלה (בסנכרון היומי) נכשלה
      const lastCheckFailed = Boolean(m?.lastFailAt && (!m.lastOkAt || Date.parse(m.lastFailAt) > Date.parse(m.lastOkAt)));
      if (body && body.standings?.length && quiet && !lastCheckFailed) {
        const updatedAt = m?.lastOkAt || m?.changedAt || null;
        leagues[id] = { ...body, lastSync: leagues[id]?.lastSync ?? "", updatedAt } as LeagueSyncPayload & Record<string, unknown>;
        statuses.push({ id, state: "live", updatedAt, standings: body.standings?.length ?? 0, results: body.results?.length ?? 0, upcoming: body.upcoming?.length ?? 0 });
      } else if (body && body.standings?.length && quiet) {
        const updatedAt = m?.lastOkAt || m?.changedAt || null;
        const why = m?.lastFailReason || "המקור לא החזיר נתונים";
        leagues[id] = { ...body, lastSync: leagues[id]?.lastSync ?? "", stale: true, staleReason: why, updatedAt } as LeagueSyncPayload & Record<string, unknown>;
        statuses.push({ id, state: "stale", updatedAt, reason: why, standings: body.standings?.length ?? 0, results: body.results?.length ?? 0, upcoming: body.upcoming?.length ?? 0 });
      } else if (body && body.standings?.length) {
        const updatedAt = m?.lastOkAt || m?.changedAt || null;
        leagues[id] = { ...body, lastSync: leagues[id]?.lastSync ?? "", stale: true, staleReason: reason, updatedAt } as LeagueSyncPayload & Record<string, unknown>;
        statuses.push({ id, state: "stale", updatedAt, reason, standings: body.standings?.length ?? 0, results: body.results?.length ?? 0, upcoming: body.upcoming?.length ?? 0 });
      } else {
        delete leagues[id];
        statuses.push({ id, state: "missing", updatedAt: null, reason, standings: 0, results: 0, upcoming: 0 });
      }
    });
  }

  // העותקים הקודמים של ליגות שהשתנו (רק כשמישהו מאזין לשינויים, ולפני שהם נדרסים)
  let changes: LeagueChange[] = [];
  if (opts.onChanged && configured && changedLeagues.length) {
    const withCopy = changedLeagues.filter(c => c.hadCopy);
    let before: (string | null)[] = [];
    if (withCopy.length) {
      try {
        before = (await redisCommand<(string | null)[]>(["HMGET", DATA_KEY, ...withCopy.map(c => c.id)])) || [];
      } catch {
        before = [];
      }
    }
    changes = changedLeagues.map(c => {
      const i = withCopy.indexOf(c);
      let prev: LeagueBody | null = null;
      try {
        prev = i >= 0 && before[i] ? (JSON.parse(before[i] as string) as LeagueBody) : null;
      } catch {
        prev = null;
      }
      return { id: c.id, before: prev, after: c.after };
    });
  }

  if (configured && (dataWrites.length || metaWrites.length)) {
    const cmds: (string | number)[][] = [];
    if (dataWrites.length) cmds.push(["HSET", DATA_KEY, ...dataWrites]);
    if (metaWrites.length) cmds.push(["HSET", META_KEY, ...metaWrites]);
    try {
      await redisPipeline(cmds);
    } catch {
      // שמירה נכשלה: הבקשה הבאה תנסה שוב. לא מפילים בגלל זה את התשובה לגולש.
    }
  }

  if (changes.length && opts.onChanged) {
    try {
      await opts.onChanged(changes);
    } catch {
      // התראות הן תוספת: כשל בהן לא משפיע על הנתונים לגולש
    }
  }

  statuses.sort((a, b) => expectedIds.indexOf(a.id) - expectedIds.indexOf(b.id));
  return statuses;
}
