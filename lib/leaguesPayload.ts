import videosData from "@/data/videos.json";
import rostersData from "@/data/rosters.json";
import {
  fetchLogligStandings,
  fetchLogligGames,
  fetchSpainFullSync,
  fetchFipicItalyFullSync,
  fetchGermanyFullSync,
  fetchTurkeyFullSync,
  fetchSpainTeamLogos,
  discoverAutoVideos,
  attachAutoVideosToResults,
  attachAutoVideosToUpcoming,
  type LeagueSyncPayload,
  type RosterPlayer,
  type StandingRow,
  type GameResult
} from "@/lib/syncSources";
import { applyIsraeliTiebreak } from "@/lib/ilTiebreak";
import { applyManualResults, type ManualResult } from "@/lib/manualResults";
import manualResultsData from "@/data/il-manual-results.json";
import { applySnapshots, readKnownQuarters, type LeagueStatus } from "@/lib/snapshots";
import { notifyResultChanges } from "@/lib/push";

/** כל הליגות שהאתר מציג, בסדר התצוגה. ליגה שחסרה כאן לא נבדקת בעותק האחרון ולא במצב המקורות. */
/** כמה זמן אחורה נשלחים סרטונים מתוארכים לדפדפן (discoveredFeed) */
const FEED_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export const ALL_LEAGUE_IDS = ["15751", "15752", "15753", "ES_SL", "IT_SA", "DE_RBBL1", "TR_SL"];

/** תאריך dd/mm/yyyy בשעון ישראל, אותו פורמט כמו בנתונים המובנים בדף. */
export function israelDate(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "numeric" }).formatToParts(d);
  const g = (t: string) => parts.find(x => x.type === t)?.value || "";
  return `${g("day")}/${g("month")}/${g("year")}`;
}

/**
 * מחיל את התוצאות הידניות השמורות (data/il-manual-results.json) על ליגות ישראל, במקום.
 * משמש את מה שמוגש לגולשים וגם את /api/health, כדי שמשחק שהוזן ידנית לא ידווח שם כממתין לתוצאה.
 */
export function applyStoredManualResults(leagues: Record<string, unknown>): void {
  const manual = ((manualResultsData as { results?: ManualResult[] }).results) || [];
  for (const id of ["15751", "15752", "15753"]) {
    if (leagues[id]) applyManualResults(id, leagues[id] as Parameters<typeof applyManualResults>[1], manual);
  }
}

/**
 * בונה את כל נתוני הליגות מהמקורות, ומחיל עליהם את העותק האחרון התקין (lib/snapshots.ts).
 * משמש גם את /api/leagues (גולשים, דרך ה-CDN) וגם את הסנכרון היומי /api/sync.
 * fresh: בלי מטמון נתונים מול Loglig. trustFresh: לקבל נתונים חדשים גם כשמספר המשחקים ירד (מנהל).
 */
export async function buildLeaguesPayload(opts: { fresh?: boolean; debug?: boolean; trustFresh?: boolean } = {}): Promise<{ body: Record<string, unknown>; sources: LeagueStatus[] }> {
  const fresh = Boolean(opts.fresh);
  const debug = Boolean(opts.debug);
  const nowStr = israelDate(new Date());

  // Loglig נבדק פעם ביום בלבד: בסנכרון היומי (/api/sync) או ברענון ידני של מנהל (fresh). בכל שאר הפניות
  // (גולשים, דרך ה-CDN) ליגות ישראל מוגשות מהעותק השמור, בלי לפנות ל-Loglig. החלטה של לירן, דצמבר 2026.
  const fetchLoglig = fresh;
  const IL_IDS = ["15751", "15752", "15753"];
  const none = Promise.resolve(null);

  // רבעים שכבר ידועים מהעותק האחרון, כדי למשוך מ-Loglig רק משחקים שעוד אין להם פירוט
  const knownQuarters = fetchLoglig ? readKnownQuarters(IL_IDS) : Promise.resolve({});

  const [
    il15751S, il15751G,
    il15752S, il15752G,
    il15753S, il15753G,
    esFull,
    itFull,
    deFull,
    trFull,
    discoveredVideos,
    spainLogos
  ] = await Promise.all([
    fetchLoglig ? fetchLogligStandings("15751", fresh) : none,
    fetchLoglig ? fetchLogligGames("15751", fresh, knownQuarters) : none,
    fetchLoglig ? fetchLogligStandings("15752", fresh) : none,
    fetchLoglig ? fetchLogligGames("15752", fresh, knownQuarters) : none,
    fetchLoglig ? fetchLogligStandings("15753", fresh) : none,
    fetchLoglig ? fetchLogligGames("15753", fresh, knownQuarters) : none,
    fetchSpainFullSync(),
    fetchFipicItalyFullSync(),
    fetchGermanyFullSync(),
    fetchTurkeyFullSync(),
    discoverAutoVideos(),
    fetchSpainTeamLogos()
  ]);

  const leagues: Record<string, LeagueSyncPayload> = {};
  const videosByMatchKey: Record<string, string> = {};
  const teamLogos: Record<string, string> = {
    ...(spainLogos || {}),
    ...(itFull?.teamLogos || {}),
    ...(trFull?.teamLogos || {})
  };

  const teamRosters: Record<string, RosterPlayer[]> = {};
  for (const [k, pls] of Object.entries(rostersData as Record<string, RosterPlayer[]>)) {
    teamRosters[k] = pls;
  }
  // סגלים: רק הסגל המובנה (data/rosters.json) והסגלים שהמנהל ערך. סריקת עמודי הקבוצות ב-Loglig בוטלה (דצמבר 2026):
  // כ-30 עמודים בבת אחת בכל יום, בשביל שמות של שחקנים חדשים בלבד.

  // קישורי שידור למשחקים קרובים נתלים רק בליגות אירופה, שערוצי היוטיוב שלהן נסרקים.
  const EUROPEAN_LEAGUE_KEYS = new Set(["ES_SL", "IT_SA", "DE_RBBL1", "TR_SL"]);

  const attach = (lg: Omit<LeagueSyncPayload, "lastSync"> | null, key: string) => {
    if (!lg) return;
    let results = lg.results;
    if (results && results.length) {
      const attached = attachAutoVideosToResults(results, discoveredVideos, {
        fixtures: [...results, ...(lg.upcoming || [])]
      });
      results = attached.results;
      Object.assign(videosByMatchKey, attached.matchedByKey);
      results.forEach(g => {
        if (g.videoUrl) {
          videosByMatchKey[`${g.home}|${g.away}|${g.date}`] = g.videoUrl;
          discoveredVideos.push({ title: `${g.home} vs ${g.away}`, url: g.videoUrl, source: g.source });
        }
      });
    }
    let upcoming = lg.upcoming;
    if (EUROPEAN_LEAGUE_KEYS.has(key) && upcoming && upcoming.length) {
      const attachedUp = attachAutoVideosToUpcoming(
        upcoming,
        results || [],
        discoveredVideos,
        new Set(Object.values(videosByMatchKey))
      );
      upcoming = attachedUp.upcoming;
      Object.assign(videosByMatchKey, attachedUp.matchedByKey);
    }
    leagues[key] = {
      ...lg,
      ...(results ? { results } : {}),
      ...(upcoming ? { upcoming } : {}),
      lastSync: nowStr
    };
  };

  // סדר השוויון בטבלאות ישראל מחושב כאן לפי תקנון ההתאחדות (מפגשים ישירים), ולא נלקח מ-Loglig,
  // כי העמוד הישן והחדש של Loglig מכריעים שוויון בדרכים שונות.
  const ilOrder = (s: StandingRow[] | null, g: { results: GameResult[] } | null) =>
    s && g ? applyIsraeliTiebreak(s, g.results) : s;

  if (il15751S || il15751G) {
    attach({ ...(il15751S ? { standings: ilOrder(il15751S, il15751G) } : {}), ...(il15751G ? { results: il15751G.results, upcoming: il15751G.upcoming } : {}) }, "15751");
  }
  if (il15752S || il15752G) {
    attach({ ...(il15752S ? { standings: ilOrder(il15752S, il15752G) } : {}), ...(il15752G ? { results: il15752G.results, upcoming: il15752G.upcoming } : {}) }, "15752");
  }
  if (il15753S || il15753G) {
    attach({ ...(il15753S ? { standings: ilOrder(il15753S, il15753G) } : {}), ...(il15753G ? { results: il15753G.results, upcoming: il15753G.upcoming } : {}) }, "15753");
  }
  attach(esFull, "ES_SL");
  attach(itFull, "IT_SA");
  attach(deFull, "DE_RBBL1");
  attach(trFull, "TR_SL");

  const videos: Record<string, string> = {};
  for (const [k, v] of Object.entries(videosData)) {
    if (!k.startsWith("_") && typeof v === "string") videos[k] = v;
  }


  // debug: כיסוי הרבעים לכל ליגה (בלי פנייה נוספת ל-Loglig)
  const quarterCoverage = (g: { results: { qHome: number[] | null }[] } | null) =>
    g ? { results: g.results.length, withQuarters: g.results.filter(x => Array.isArray(x.qHome) && x.qHome.length >= 4).length } : null;
  const debugSample: unknown = debug
    ? { quarterCoverage: { "15751": quarterCoverage(il15751G), "15752": quarterCoverage(il15752G), "15753": quarterCoverage(il15753G) } }
    : undefined;


  // תוצאה חדשה בליגה שהשתנתה: התראה למנויים של שתי הקבוצות (lib/push.ts)
  const sources = await applySnapshots(leagues as Record<string, LeagueSyncPayload & Record<string, unknown>>, ALL_LEAGUE_IDS, {
    trustFresh: opts.trustFresh,
    fromSnapshot: fetchLoglig ? [] : IL_IDS,
    onChanged: async changes => { await notifyResultChanges(changes); }
  });
  for (const st of sources) {
    const lg = leagues[st.id];
    if (lg && st.updatedAt) lg.lastSync = israelDate(new Date(st.updatedAt));
  }

  // תוצאות שהוזנו ידנית (data/il-manual-results.json): רק על משחקים שעוד לא קיבלו תוצאה מ-Loglig.
  // חלות על מה שמוגש לגולשים ולא נשמרות בעותק, כך שהעותק נשאר נתוני Loglig בלבד.
  applyStoredManualResults(leagues);

  return {
    sources,
    body: {
      syncedAt: new Date().toISOString(),
      schedule: "daily (21:30 UTC)",
      autoVideosDiscovered: discoveredVideos.length,
      leagues,
      sources,
      videos,
      videosByMatchKey,
      teamLogos,
      teamRosters,
      // הדפדפן משתמש בפיד רק כדי לחבר שידור למשחקים קרובים באירופה, ולכן נשלחים רק סרטונים בלי תאריך
      // (שידורים מתוזמנים וחיים) ומהשבועיים האחרונים. ההתאמה למשחקים שנגמרו נעשית כאן בשרת.
      discoveredFeed: discoveredVideos
        .filter(v => !v.publishedAt || Date.parse(v.publishedAt) >= Date.now() - FEED_MAX_AGE_MS)
        .slice(0, 300),
      ...(debug ? { debugSample } : {})
    }
  };
}
