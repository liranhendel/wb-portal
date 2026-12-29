import * as cheerio from "cheerio";
import { SEASON } from "@/lib/season";
import { isCentralStoreConfigured, redisCommand } from "@/lib/centralStore";

export interface StandingRow {
  id: string;
  name: string;
  gp: number;
  w: number;
  l: number;
  tech?: number;
  pf: number | null;
  pa: number | null;
  diff?: number;
  pts: number;
  /** Loglig מסמן "-" במקום מספר כשקבוצה חולקת מקום עם זו שמעליה (שוויון שלא הוכרע) */
  shared?: boolean;
}

export interface GameResult {
  id: string;
  round: number;
  date: string;
  time: string;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  venue: string;
  source: string;
  qHome: number[] | null;
  qAway: number[] | null;
  videoUrl?: string;
}

export interface UpcomingGame {
  round: number;
  date: string;
  time: string;
  home: string;
  away: string;
  venue: string;  /** קישור ישיר לשידור, אם כבר פורסם (רשמי מ-FIPIC או שידור שנמצא בערוץ יוטיוב מוכר). */
  videoUrl?: string;
  /** המשחק רץ עכשיו לפי המקור (בלי תוצאה חלקית). */
  live?: boolean;
}

export interface RosterPlayer {
  number?: string;
  name: string;
  classification?: string;
}

export interface LeagueSyncPayload {
  standings?: StandingRow[];
  results?: GameResult[];
  upcoming?: UpcomingGame[];
  teamLogos?: Record<string, string>;
  lastSync: string;
}

export interface DiscoveredVideo {
  title: string;
  url: string;
  publishedAt?: string;
  source: string;
  /** הזמן המוקדם ביותר האפשרי, כש-publishedAt הוא הערכה גסה ("לפני חודשיים") והוא הזמן המאוחר ביותר האפשרי */
  publishedFrom?: string;
  /** שידור מתוזמן או שידור חי: publishedAt הוא מועד השידור עצמו (ב-RSS מופיע מועד יצירת הקישור, לפעמים חודשים קודם) */
  start?: "scheduled" | "live";
  /** אורך הסרטון בשניות, אם ידוע (מדף /streams). משמש כדי לא להעדיף קטע קצר על השידור המלא. */
  durationSec?: number;
}

const DAILY_REVALIDATE = 86400; // 24 hours
const LOGLIG_REVALIDATE = 300; // 5 minutes for live Israeli results & standings
/**
 * חלון המשחקים באירופה: שישי עד ראשון, 08:00 עד 22:00 UTC (בישראל בערך 10:00 עד חצות).
 * רוב משחקי הליגות בספרד, באיטליה ובגרמניה מתקיימים בשבת ובימים שסביבה.
 */
export function isEuropeanGameWindow(now: Date = new Date()): boolean {
  const day = now.getUTCDay(); // 0 = ראשון, 5 = שישי, 6 = שבת
  const hour = now.getUTCHours();
  return (day === 5 || day === 6 || day === 0) && hour >= 8 && hour < 22;
}

/**
 * מדיניות המטמון של סריקת קישורי שידור (יוטיוב ולוח המשחקים של FIPIC).
 * בחלון המשחקים כל רענון של ה-CDN סורק מחדש בפועל (בלי מטמון נתונים, שהיה מגיש נתון ישן לגולש הראשון),
 * ובשאר השבוע הסריקה מתעדכנת פעם בחצי שעה, כדי לא להציף את יוטיוב.
 */
function videoScanCache(now: Date = new Date()): { cache: "no-store" } | { next: { revalidate: number } } {
  return isEuropeanGameWindow(now) ? { cache: "no-store" } : { next: { revalidate: 1800 } };
}
const FETCH_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; WheelchairHoopsPortal/2.1; +https://vercel.app)",
  "Accept-Language": "he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7"
};

const FETCH_TIMEOUT_MS = 12000;

/** fetch עם תקרת זמן, כדי שמקור חיצוני תקוע לא יתפוס את כל התשובה עד שהפונקציה נחתכת. */
function fetchT(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, { ...init, signal: init.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS) });
}

/**
 * קישור וידאו שנגרד מדף חיצוני. מקבלים רק https לכתובות יוטיוב ידועות ומחזירים את הכתובת המנורמלת.
 * כך `javascript:` או כתובת לאתר אחר לא מגיעים לדפדפן של הגולשים.
 */
function safeYoutubeUrl(href: string | undefined): string | undefined {
  if (!href) return undefined;
  try {
    const u = new URL(href.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
    if (host !== "youtube.com" && host !== "youtu.be") return undefined;
    u.protocol = "https:";
    return u.href;
  } catch {
    return undefined;
  }
}

/** Official YouTube channels scanned daily (zero API key, public RSS + /streams) */
interface VideoChannel {
  label: string;
  handle?: string;
  channelId?: string;
}
export const AUTO_VIDEO_CHANNELS: VideoChannel[] = [
  // Spain & Europe
  { label: "Sí Puedes TV (Spain BSR)", handle: "@sipuedestv", channelId: "UCpCrwlxCQE0jlJ-HG1PQa-A" },
  { label: "IWBF Europe", handle: "@iwbfeurope2023", channelId: "UC68eItJhnqEceYQrHlzqS5A" },
  // Germany RBBL1
  { label: "Hannover United (RBBL1)", handle: "@hannover_united", channelId: "UCfSrRnB0mlA-dAiTwThLL0Q" },
  { label: "RBC Köln 99ers (RBBL1)", handle: "@koeln99ersde", channelId: "UClJxFYTNrZbhRdMg5dSTYRg" },
  { label: "RSV Lahn-Dill (RBBL1)", handle: "@rsv-lahndill", channelId: "UC17uQ0JCajNsGm1LXdW-oUg" },
  // קבוצות הבית משדרות את משחקיהן בערוץ שלהן (למשל Trier–Hannover שודר בערוץ של Trier, לא של Hannover)
  { label: "Doneck Dolphins Trier (RBBL1)", handle: "@doneckdolphinstrier", channelId: "UC7J0QJoCnggyYW0dSMPaGtA" },
  { label: "Spinto Münsterland (RBBL1)", handle: "@bbcmuensterland", channelId: "UCDOafCHyDih5OqUc_QmWgxw" },
  { label: "RBB München Iguanas (RBBL1)", handle: "@RBBMuenchenIguanas", channelId: "UChEjcxoYNww-AEeT3c1HrLQ" },
  { label: "Rhine River Rhinos (RBBL1)", handle: "@rhineriverrhinos-et7ff", channelId: "UCWcf0QofoZ4jKEt3XOus2Wg" },
  { label: "RB Zwickau Live (RBBL1)", handle: "@RBZwickaueVLive", channelId: "UCOiXuRhK4zJLGi40EcLLC1w" },
  { label: "RSB Thuringia Bulls (RBBL1)", handle: "@rsbthuringiabulls1314", channelId: "UCdxUxM_YX-HWM1uhvKA4gNg" },
  // Israel (club channels)
  { label: "אילן חיפה (יוטיוב)", handle: "@Haifa_Wheelchair_Basketball", channelId: "UCFjhk8KvVfLskhk-zg2bkuw" },
  // Italy Serie A FIPIC (club broadcast channels)
  { label: "Briantea84 Cantù (Serie A)", handle: "@Briantea84It" },
  { label: "Deco Amicacci Abruzzo (Serie A)", handle: "@AmicacciAbruzzo" },
  { label: "TwinsSebastiani · S. Stefano (Serie A)", handle: "@twinssebastiani" },
  { label: "Padova Millennium Basket (Serie A)", handle: "@PadovaMillenniumBasketOnlus" },
  { label: "Menarini Volpi Rosse (Serie A)", handle: "@volpirosse172" },
  { label: "SBS Special Bergamo Sport (Serie A)", handle: "@sbsbergamo" },
  { label: "Reggio Calabria BIC (Serie A)", handle: "@ReggioBiC" },
  { label: "Directa Sport Live TV (Serie A)", handle: "@DirectaSportLiveTV" },
  { label: "PDM Treviso (Serie A)", handle: "@pdmtreviso3687" },
  { label: "FIPIC Official (Serie A)", handle: "@federazioneitalianapallaca5456" },
  { label: "DINAMO TV · Sassari (Serie A)", handle: "@dinamosassaritv", channelId: "UCvrE_CVvoh--qoB_1rrOZgA" },
  // Turkey Süper Lig: ערוץ ההתאחדות. משדר גם כדורגל קטועים (נפסל ב-isFullMatchVideoTitle), ולכן ה-RSS (15 סרטונים) לא מספיק
  { label: "TBESF (Türkiye Süper Lig)", handle: "@bedenselengelliler", channelId: "UCfDEs930Z9khHaS2Ifd31Ww" }
];

const IL_NAME_NORMALIZE: Record<string, string> = {
  'חצי ראשון לציון': 'חזי ראשל״צ',
  'חזי ראשון לציון': 'חזי ראשל״צ',
  'צה"ל ת"א -בית הלוחם ת"א': 'צה״ל תל אביב',
  'כרישי חדרה-ביה"ל חיפה': 'כרישי חדרה',
  "מג'ד אל כרום - על": 'מג׳ד אל כרום',
  'Bet Halochem Beer Sheva': 'בית הלוחם באר שבע',
};

function normalizeIlTeam(raw: string): string {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (IL_NAME_NORMALIZE[trimmed]) return IL_NAME_NORMALIZE[trimmed];
  if (trimmed.includes('עתודה') && trimmed.includes('ספיבק')) return '(עתודה) אלון ספיבק ר״ג';
  return trimmed.replace(/"/g, '״').replace(/'/g, '׳');
}

function normalizeEsTeam(raw: string): string {
  const s = raw.replace(/\s+/g, " ").trim().toUpperCase();
  if (s.includes("AMIAB ALBACETE")) return "BSR AMIAB ALBACETE";
  if (s.includes("ILUNION")) return "CD ILUNION";
  if (s.includes("AMIVEL")) return "AMIVEL REYES GUTIÉRREZ";
  if (s.includes("BILBAO") || s.includes("BIDAIDEAK")) return "BBK BILBAO BSR";
  if (s.includes("ALIADOS")) return "FUNDACION ALIADOS";
  if (s.includes("ECONY")) return "ECONY GRAN CANARIA";
  if (s.includes("JOVENTUT")) return "MENARINI JOVENTUT";
  if (s.includes("MIDEBA")) return "MIDEBA EXTREMADURA";
  return s;
}

function slugId(prefix: string, home: string, away: string, date: string): string {
  const clean = `${home}_${away}_${date}`.toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, "_").slice(0, 48);
  return `${prefix}_${clean}`;
}

function normalizeForMatch(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ı/g, "i") // האות הטורקית ı לא מתפרקת ב-NFD: בלי זה "Bağcılar" ו-"BAĞCILAR" יוצאים שונים
    .replace(/[-_./,:|()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TEAM_TOKENS: Record<string, string[]> = {
  "bsr amiab albacete": ["albacete"],
  "cd ilunion": ["ilunion"],
  "amivel reyes gutierrez": ["amivel"],
  "bbk bilbao bsr": ["bilbao", "bidaideak"],
  "fundacion aliados": ["aliados", "valladolid"],
  "econy gran canaria": ["econy"],
  "menarini joventut": ["joventut"],
  "mideba extremadura": ["mideba"],
  "rsb thuringia bulls": ["thuringia", "bulls"],
  "rsv lahn dill": ["lahn dill", "lahndill"],
  "spinto munsterland": ["munsterland", "muensterland"],
  "hannover united": ["hannover"],
  "doneck dolphins trier": ["trier", "dolphins"],
  "rb zwickau e v": ["zwickau"],
  "rhine river rhinos": ["rhinos", "wiesbaden"],
  "rbc koln 99ers": ["koln", "koeln", "99ers"],
  "rbb munchen iguanas": ["munchen", "muenchen", "munich", "iguanas"],
  "asinara waves e ambiente": ["asinara", "porto torres"],
  "unipol briantea 84 ets": ["briantea", "cantu"],
  "dinamo lab arl banco di sardegna": ["dinamo", "sassari"],
  "s stefano kos group": ["stefano", "s stefano"],
  "crich pdm treviso": ["treviso", "trevso", "pdm"],
  "deco amicacci abruzzo": ["amicacci", "giulianova"],
  "padova millennium basket": ["padova", "millennium"],
  "menarini volpi rosse": ["volpi rosse", "volpi", "menarini", "firenze", "vr firenze"],
  "vumbaca mobility solutions rc": ["vumbaca", "reggio", "calabria"],
  "special bergamo sport montello": ["bergamo", "montello", "sbs"],
  // טורקיה: לפי הכותרות בפועל בערוץ ההתאחדות ("Ş.URFA BŞB VS BAĞCILAR BLD SK", "T.S.K REH. MERKEZİ", "İzmirbb VS Karabükdemirkartal")
  "galatasaray": ["galatasaray"],
  "fenerbahce": ["fenerbahce"],
  "besiktas": ["besiktas"],
  "amedspor": ["amed"],
  "pamukkale": ["pamukkale"],
  "kktc vakiflar": ["kktc", "vakiflar"],
  "bagcilar": ["bagcilar"],
  "iskenderun": ["iskenderun"],
  "sanliurfa": ["urfa"],
  "gazisehir gaziantep": ["gazisehir", "gaziantep"],
  "ordu": ["ordu"],
  "izmir bsb": ["izmir"],
  "karabuk demir kartal": ["karabuk"],
  "tsk rehabilitasyon": ["tsk", "t s k"],
  // ישראל: כותרות בערוץ של אילן חיפה באנגלית או בעברית ("Ilan Haifa - Spivak Harava", "אילן חיפה - נבחרת עתודה").
  // לקבוצות ספיבק כינוי מפורש, כי המילה "ספיבק" לבדה משותפת לכמה קבוצות.
  "אילן חיפה": ["אילן חיפה", "ilan haifa"],
  "ערבה ספיבק ר״ג": ["ערבה", "harava", "arava"],
  "עתודה אלון ספיבק ר״ג": ["עתודה", "אלון ספיבק", "alon spivak", "reserve", "u23"],
  "אילן ספיבק רמת גן": ["אילן ספיבק", "ilan spivak", "ilan ramat gan"],
  "ארז ספיבק ר״ג": ["ארז", "erez"]
};

function teamMatchesTitle(teamName: string, normTitle: string): boolean {
  const normTeam = normalizeForMatch(teamName);
  const aliases = TEAM_TOKENS[normTeam];
  if (aliases) return aliases.some(a => normTitle.includes(a));
  const words = normTeam.split(" ").filter(w => w.length >= 4);
  return words.length > 0 && words.some(w => normTitle.includes(w));
}

/** מיקום הקבוצה בכותרת מנורמלת (-1 אם לא מופיעה). משמש לזיהוי סדר "בית נגד חוץ" בכותרת. */
function teamIndexInTitle(teamName: string, normTitle: string): number {
  const normTeam = normalizeForMatch(teamName);
  const aliases = TEAM_TOKENS[normTeam] ?? normTeam.split(" ").filter(w => w.length >= 4);
  let best = -1;
  for (const a of aliases) {
    const i = normTitle.indexOf(a);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
}

function isFullMatchVideoTitle(title: string): boolean {
  // "gala" פוסל אירועי גאלה, ולא את Galatasaray
  const t = normalizeForMatch(title).replace(/galatasaray/g, " ");
  const reject = [
    "highlight", "gala", "trailer", "90 sekunden", "pk:", "pressekonferenz", "interview", "anthem", "presentation",
    // קליפים קצרים ותחרויות גביע אינם שידור של משחק הליגה
    "playoftheday", "play of the day", "recap", "pokal", "coppa",
    // כדורגל קטועים (ampute / ampüte futbol) בערוץ ההתאחדות הטורקית, לפעמים של אותם מועדונים
    "ampute", "futbol"
  ];
  return !reject.some(r => t.includes(r));
}

function computeStandingsFromResults(
  prefix: string,
  results: GameResult[],
  ptsWin: number,
  ptsLoss: number
): StandingRow[] {
  const map = new Map<string, { gp: number; w: number; l: number; pf: number; pa: number }>();
  for (const g of results) {
    if (!map.has(g.home)) map.set(g.home, { gp: 0, w: 0, l: 0, pf: 0, pa: 0 });
    if (!map.has(g.away)) map.set(g.away, { gp: 0, w: 0, l: 0, pf: 0, pa: 0 });
    const h = map.get(g.home)!;
    const a = map.get(g.away)!;
    h.gp += 1; h.pf += g.homeScore; h.pa += g.awayScore;
    a.gp += 1; a.pf += g.awayScore; a.pa += g.homeScore;
    if (g.homeScore >= g.awayScore) { h.w += 1; a.l += 1; }
    else { a.w += 1; h.l += 1; }
  }
  return Array.from(map.entries())
    .map(([name, s], idx) => ({
      id: `${prefix}_${idx}`,
      name,
      gp: s.gp,
      w: s.w,
      l: s.l,
      pf: s.pf,
      pa: s.pa,
      diff: s.pf - s.pa,
      pts: s.w * ptsWin + s.l * ptsLoss
    }))
    .sort((a, b) => (b.pts - a.pts) || ((b.diff ?? 0) - (a.diff ?? 0)) || ((b.pf ?? 0) - (a.pf ?? 0)));
}

/* ==========================================
   AUTO VIDEO DISCOVERY (YouTube RSS + Streams)
   ========================================== */
/** "1:30:29" או "46:52" לשניות */
function durationToSec(text: string): number | undefined {
  if (!/^\d{1,2}(:\d{2}){1,2}$/.test(text)) return undefined;
  return text.split(":").reduce((n, x) => n * 60 + Number(x), 0);
}

/**
 * סרטונים מדף /streams במבנה lockupViewModel. זמן השידור מוצג שם רק ביחס לעכשיו ("Streamed 9d ago"), מעוגל כלפי מטה,
 * ולכן התאריך המחושב לעולם לא מוקדם מהאמיתי. בחודשים ובשנים ההערכה גסה, ולכן נשמר גם הזמן המוקדם ביותר האפשרי.
 * שידור מתוזמן ("Scheduled for 1/23/27, 7:30 AM") מקבל את מועד השידור, ושידור חי את הזמן הנוכחי.
 */
export function parseStreamLockups(html: string, source: string, now: Date = new Date()): DiscoveredVideo[] {
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) return [];
  const out: DiscoveredVideo[] = [];
  const walk = (o: unknown): void => {
    if (!o || typeof o !== "object") return;
    const l = (o as { lockupViewModel?: { contentId?: unknown; metadata?: { lockupMetadataViewModel?: { title?: { content?: unknown } } } } }).lockupViewModel;
    if (!l) { Object.values(o).forEach(walk); return; }
    const title = l.metadata?.lockupMetadataViewModel?.title?.content;
    if (typeof l.contentId !== "string" || !/^[\w-]{11}$/.test(l.contentId) || typeof title !== "string") return;
    const raw = JSON.stringify(l);
    const durationSec = durationToSec(raw.match(/"thumbnailBadgeViewModel":\{"text":"([\d:]+)"/)?.[1] || "");
    const ago = raw.match(/"content":"[^"]*?(\d+)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?|w) ago"/i);
    const unitH = ago ? ({ m: 1 / 60, h: 1, d: 24, w: 168 } as Record<string, number>)[ago[2][0].toLowerCase()] : 0;
    const old = raw.match(/"content":"[^"]*?(\d+)\s*(months?|mos?|years?|yrs?|y) ago"/i);
    const sched = raw.match(/"content":"Scheduled for (\d{1,2})\/(\d{1,2})\/(\d{2,4}), (\d{1,2}):(\d{2})\s*([AP])M"/i);
    const daysAgo = (d: number) => new Date(now.getTime() - d * MS_DAY).toISOString();
    let when: Pick<DiscoveredVideo, "publishedAt" | "publishedFrom" | "start"> = {};
    if (ago) when = { publishedAt: daysAgo(Number(ago[1]) * unitH / 24) };
    else if (old) {
      const k = Number(old[1]);
      const [min, max] = old[2][0].toLowerCase() === "m" ? [28, 31] : [365, 366];
      when = { publishedAt: daysAgo(k * min), publishedFrom: daysAgo((k + 1) * max) };
    } else if (sched) {
      // בלי חשבון יוטיוב מציג את השעה לפי שעון החוף המערבי של ארה"ב (UTC-8). ההתאמה למשחק היא ברמת היום, עם מרווח של יום
      const year = Number(sched[3]) + (sched[3].length === 2 ? 2000 : 0);
      const hour = (Number(sched[4]) % 12) + (sched[6].toUpperCase() === "P" ? 12 : 0);
      const at = new Date(Date.UTC(year, Number(sched[1]) - 1, Number(sched[2]), hour + 8, Number(sched[5])));
      when = { publishedAt: at.toISOString(), start: "scheduled" };
    } else if (/"content":"[^"]*\bwatching"/.test(raw)) when = { publishedAt: now.toISOString(), start: "live" };
    out.push({
      title: title.replace(/\s+/g, " ").trim(),
      url: `https://www.youtube.com/watch?v=${l.contentId}`,
      source,
      ...when,
      ...(durationSec !== undefined ? { durationSec } : {})
    });
  };
  try { walk(JSON.parse(m[1])); } catch { return []; }
  return out;
}

async function fetchChannelVideos(ch: VideoChannel): Promise<DiscoveredVideo[]> {
  const found: DiscoveredVideo[] = [];
  const seenIds = new Set<string>();
  const byId = new Map<string, DiscoveredVideo>();
  let channelId = ch.channelId;

  // 1. Fetch /streams HTML to discover recent live/VOD streams & resolve channelId if needed
  if (ch.handle) {
    try {
      const res = await fetchT(`https://www.youtube.com/${ch.handle}/streams`, {
        ...videoScanCache(),
        headers: {
          ...FETCH_HEADERS,
          // parseStreamLockups קורא את זמן השידור מהטקסט ("Streamed 9d ago"), ולכן הדף צריך להגיע באנגלית
          "Accept-Language": "en-US,en;q=0.9",
          Cookie: "SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiA_LyaBg"
        }
      });
      if (res.ok) {
        const html = await res.text();
        if (!channelId) {
          const cid =
            html.match(/"(?:externalId|channelId|browseId)":"(UC[a-zA-Z0-9_-]{20,})"/) ||
            html.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{20,})/);
          if (cid) channelId = cid[1];
        }
        // Extract videoId + title pairs from YouTube initial data JSON (wide window for thumbnails)
        const regex = /"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,1800}?"title":\{"runs":\[\{"text":"([^"]+)"\}/g;
        let m: RegExpExecArray | null;
        while ((m = regex.exec(html)) !== null && found.length < 35) {
          const vid = m[1];
          const title = m[2].replace(/\\u0026/g, "&").replace(/\\"/g, '"');
          if (!seenIds.has(vid) && isFullMatchVideoTitle(title)) {
            seenIds.add(vid);
            const item: DiscoveredVideo = { title, url: `https://www.youtube.com/watch?v=${vid}`, source: ch.label };
            byId.set(vid, item);
            found.push(item);
          }
        }
        for (const item of parseStreamLockups(html, ch.label)) {
          const vid = item.url.slice(-11);
          // בלי תאריך אין דרך לדעת אם זה שידור מעונה קודמת. אם הסרטון חדש, ה-RSS יוסיף אותו עם תאריך מדויק
          if (!item.publishedAt || seenIds.has(vid) || !isFullMatchVideoTitle(item.title)) continue;
          seenIds.add(vid);
          byId.set(vid, item);
          found.push(item);
        }
      }
    } catch {
      // ignore channel HTML errors
    }
  }

  // 2. Fetch public YouTube Atom/RSS feed (fast, stable XML)
  if (channelId) {
    try {
      const rssRes = await fetchT(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      });
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const $ = cheerio.load(xml, { xmlMode: true });
        $("entry").each((_, el) => {
          const vid = $(el).find("yt\\:videoId, videoId").text().trim();
          const title = $(el).find("title").first().text().trim();
          const publishedAt = $(el).find("published").first().text().trim();
          // סרטון שכבר נמצא בדף /streams מקבל כאן תאריך פרסום (הוא נחוץ כדי לא לחבר שידור ישן למשחק קרוב).
          const known = byId.get(vid);
          // התאריך מהדף הוא הערכה בלבד, וה-RSS מדויק ולכן מחליף אותו. בשידור מתוזמן או חי ה-RSS נותן את מועד יצירת הקישור, ולכן לא.
          if (known && publishedAt && !known.start) {
            known.publishedAt = publishedAt;
            delete known.publishedFrom;
          }
          if (vid && title && !seenIds.has(vid) && isFullMatchVideoTitle(title)) {
            seenIds.add(vid);
            found.push({ title, url: `https://www.youtube.com/watch?v=${vid}`, publishedAt, source: ch.label });
          }
        });
      }
    } catch {
      // ignore RSS errors
    }
  }

  return found;
}

async function fetchFipicRisultatiVideos(): Promise<DiscoveredVideo[]> {
  const pages = [
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=10",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=20",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=30",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=40",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=60",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=80",
    "https://www.federipic.it/attivita-sportiva/campionati/serie-a/calendario-serie-a"
  ];
  const found: DiscoveredVideo[] = [];
  const seen = new Set<string>();
  const responses = await Promise.allSettled(
    pages.map(u => fetchT(u, { ...videoScanCache(), headers: FETCH_HEADERS }))
  );
  for (const r of responses) {
    if (r.status !== "fulfilled" || !r.value.ok) continue;
    const $ = cheerio.load(await r.value.text());
    $('a[href*="youtube.com"], a[href*="youtu.be"]').each((_, el) => {
      const href = safeYoutubeUrl($(el).attr("href")) || "";
      if (!href || seen.has(href)) return;
      if (!/(watch\?v=|youtu\.be\/|youtube\.com\/live\/)/i.test(href)) return;
      const rowText = $(el).closest("tr, li, .match, .row, div").text().replace(/\s+/g, " ").trim();
      const parentText = rowText.length >= 12 ? rowText : $(el).parent().parent().text().replace(/\s+/g, " ").trim();
      if (parentText && parentText.length >= 10) {
        seen.add(href);
        found.push({ title: parentText.slice(0, 180), url: href, source: "FIPIC · Serie A" });
      }
    });
  }
  return found;
}

export async function discoverAutoVideos(): Promise<DiscoveredVideo[]> {
  const [batches, fipicVideos] = await Promise.all([
    Promise.all(AUTO_VIDEO_CHANNELS.map(fetchChannelVideos)),
    fetchFipicRisultatiVideos()
  ]);
  const dedup = new Map<string, DiscoveredVideo>();
  for (const v of fipicVideos) {
    if (!dedup.has(v.url)) dedup.set(v.url, v);
  }
  for (const v of batches.flat()) {
    if (!dedup.has(v.url)) dedup.set(v.url, v);
  }
  return Array.from(dedup.values());
}

const MS_DAY = 86_400_000;

/** "21/11/2026" או "21.11.26" → תחילת היום ב-UTC. */
function parseGameDay(d: string): number | null {
  const m = (d || "").match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/);
  if (!m) return null;
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const t = Date.UTC(year, Number(m[2]) - 1, Number(m[1]));
  return Number.isNaN(t) ? null : t;
}

/**
 * האם בכותרת מופיע תאריך (21/11, 21.11.2026) ואם כן, האם הוא תאריך המשחק.
 * מפרידים עם "/" או "." בלבד, כדי שתוצאה כמו 12-10 לא תיקרא כתאריך.
 */
function titleDateRelation(rawTitle: string, gameDate: string): "match" | "other" | "none" {
  const g = (gameDate || "").match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/);
  if (!g) return "none";
  const day = Number(g[1]);
  const mon = Number(g[2]);
  const year = g[3].length === 2 ? 2000 + Number(g[3]) : Number(g[3]);
  let seen = false;
  const re = /(?<!\d)(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?(?!\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rawTitle)) !== null) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (d < 1 || d > 31 || mo < 1 || mo > 12) continue;
    seen = true;
    // תאריך עם שנה אחרת (למשל 21.11.2025 לעומת משחק ב-2026) הוא של עונה אחרת ולא התאמה
    const ty = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : year;
    if (d === day && mo === mon && ty === year) return "match";
  }
  return seen ? "other" : "none";
}

const pairKeyOf = (a: string, b: string) => [a, b].sort().join("|");

function countPairs(games: { home: string; away: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of games) counts.set(pairKeyOf(f.home, f.away), (counts.get(pairKeyOf(f.home, f.away)) ?? 0) + 1);
  return counts;
}

/** בכותרת "בית נגד חוץ" הפוכה מהמשחק (אצל קבוצות שנפגשות פעמיים בעונה זה הסימן להבדיל בין שני המפגשים). */
function titleOrderReversed(g: { home: string; away: string }, normTitle: string): boolean {
  const ih = teamIndexInTitle(g.home, normTitle);
  const ia = teamIndexInTitle(g.away, normTitle);
  return ih >= 0 && ia >= 0 && ih > ia;
}

/** שידור חוזר או הקלטה יכולים לעלות עד 21 ימים אחרי המשחק (למשל משחק שנדחה), אבל לא לפניו. */
const RESULT_VIDEO_MAX_LAG_DAYS = 21;

/** קטע קצר (שידור שנקטע, בדיקת שידור): נבחר רק כשאין למשחק סרטון ארוך יותר. אורך לא ידוע לא נחשב קצר. */
const SHORT_CLIP_SEC = 30 * 60;
const isShortClip = (v: DiscoveredVideo) => v.durationSec !== undefined && v.durationSec < SHORT_CLIP_SEC;

/**
 * מחבר קישור שידור למשחקים שנגמרו. הקישור חייב להתאים לפי כל הכללים:
 *  - שמות שתי הקבוצות בכותרת, והכותרת אינה קליפ, גביע או תקציר.
 *  - תאריך: תאריך בכותרת חייב להיות תאריך המשחק (כולל שנה). בלי תאריך בכותרת, תאריך הפרסום ביוטיוב חייב
 *    להיות מיום לפני המשחק ועד 21 ימים אחריו. שידור בלי שום תאריך מתקבל רק לזוג שנפגש פעם אחת בלבד.
 *    כך שידורים מהעונה הקודמת ושידורים שנקבעו מראש למשחק עתידי לא מתחברים למשחק שכבר שוחק.
 *  - שתי קבוצות שנפגשות פעמיים בעונה: סדר "בית נגד חוץ" בכותרת חייב להתאים למשחק.
 *  - משחק ששודר בכמה סרטונים: קטע קצר רק אם אין ארוך, ובין סרטונים שאורכם ידוע הארוך ביותר קודם.
 *  - קישור אחד משמש משחק אחד, והקרוב ביותר לתאריך המשחק מקבל קדימות.
 * `opts.fixtures` הם כל משחקי הליגה (שוחקו וקרובים), ובעזרתם ספרים כמה פעמים כל זוג נפגש.
 */
export function attachAutoVideosToResults(
  results: GameResult[],
  discovered: DiscoveredVideo[],
  opts: { fixtures?: { home: string; away: string }[] } = {}
): { results: GameResult[]; matchedByKey: Record<string, string> } {
  const matchedByKey: Record<string, string> = {};
  const pairCounts = countPairs(opts.fixtures ?? results);
  const used = new Set(results.filter(g => g.videoUrl).map(g => g.videoUrl as string));
  const normTitles = discovered.map(v => normalizeForMatch(v.title));
  const cands: { gi: number; vi: number; score: number }[] = [];

  results.forEach((g, gi) => {
    if (g.videoUrl) return;
    const gameDay = parseGameDay(g.date);
    if (gameDay === null) return;
    const twice = (pairCounts.get(pairKeyOf(g.home, g.away)) ?? 1) > 1;
    discovered.forEach((v, vi) => {
      const nt = normTitles[vi];
      if (!teamMatchesTitle(g.home, nt) || !teamMatchesTitle(g.away, nt)) return;
      if (!isFullMatchVideoTitle(v.title)) return;
      if (twice && titleOrderReversed(g, nt)) return;
      const rel = titleDateRelation(v.title, g.date);
      if (rel === "other") return;
      let score: number;
      if (rel === "match") {
        score = 1000;
      } else if (v.publishedAt) {
        const pub = Date.parse(v.publishedAt);
        if (Number.isNaN(pub)) return;
        const lag = (Math.floor(pub / MS_DAY) * MS_DAY - gameDay) / MS_DAY;
        // תאריך גס ("לפני חודשיים") הוא טווח: מספיק שחלק ממנו נופל בחלון של המשחק, ותאריך מדויק יותר קודם לו
        const from = v.publishedFrom ? Date.parse(v.publishedFrom) : pub;
        const minLag = (Math.floor(from / MS_DAY) * MS_DAY - gameDay) / MS_DAY;
        if (lag < -1 || minLag > RESULT_VIDEO_MAX_LAG_DAYS) return;
        score = v.publishedFrom ? 100 : 500 - Math.abs(lag);
      } else {
        if (twice) return;
        score = 1;
      }
      cands.push({ gi, vi, score });
    });
  });

  const byLength = (a: DiscoveredVideo, b: DiscoveredVideo) =>
    a.durationSec !== undefined && b.durationSec !== undefined ? b.durationSec - a.durationSec : 0;
  cands.sort((a, b) =>
    Number(isShortClip(discovered[a.vi])) - Number(isShortClip(discovered[b.vi])) ||
    b.score - a.score || byLength(discovered[a.vi], discovered[b.vi]) || a.vi - b.vi || a.gi - b.gi);
  const chosen = new Map<number, string>();
  for (const c of cands) {
    const url = discovered[c.vi].url;
    if (chosen.has(c.gi) || used.has(url)) continue;
    chosen.set(c.gi, url);
    used.add(url);
  }
  const updated = results.map((g, gi) => {
    const url = chosen.get(gi);
    if (!url) return g;
    matchedByKey[`${g.home}|${g.away}|${g.date}`] = url;
    return { ...g, videoUrl: url };
  });
  return { results: updated, matchedByKey };
}

/**
 * מחבר קישור שידור למשחקים קרובים ברגע שהוא קיים (ליגות אירופה).
 *
 * שתי קבוצות משחקות זו מול זו פעמיים בעונה, ולכן התאמה לפי שמות הקבוצות בלבד עלולה להדביק
 * שידור חוזר של המפגש הקודם למשחק הבא. הכללים כדי למנוע את זה:
 *  - קישור שכבר מחובר למשחק שנגמר (taken) לא משמש שוב.
 *  - תאריך בכותרת שאינו תאריך המשחק פוסל את הקישור; תאריך זהה מקבל קדימות.
 *  - בלי תאריך בכותרת: המשחק חייב להיות בטווח של 2 ימים אחורה עד 3 ימים קדימה, ואם יש תאריך
 *    פרסום, הוא חייב להיות בין 7 ימים לפני המשחק ליום אחריו. בלי תאריך פרסום, מקבלים רק זוג
 *    קבוצות שעוד לא שיחק בליגה.
 *  - קישור אחד משמש משחק אחד.
 */
export function attachAutoVideosToUpcoming(
  upcoming: UpcomingGame[],
  results: GameResult[],
  discovered: DiscoveredVideo[],
  taken: Set<string> = new Set(),
  now: Date = new Date()
): { upcoming: UpcomingGame[]; matchedByKey: Record<string, string> } {
  const matchedByKey: Record<string, string> = {};
  const used = new Set(taken);
  const nowDay = Math.floor(now.getTime() / MS_DAY) * MS_DAY;
  const pairKey = pairKeyOf;
  const played = new Set(results.map(r => pairKey(r.home, r.away)));
  const pairCounts = countPairs([...results, ...upcoming]);

  const out = upcoming.map(g => {
    if (g.videoUrl) {
      used.add(g.videoUrl);
      matchedByKey[`${g.home}|${g.away}|${g.date}`] = g.videoUrl;
      return g;
    }
    const gameDay = parseGameDay(g.date);
    if (gameDay === null) return g;

    let best: { v: DiscoveredVideo; score: number } | null = null;
    for (const v of discovered) {
      if (used.has(v.url)) continue;
      const normTitle = normalizeForMatch(v.title);
      if (!teamMatchesTitle(g.home, normTitle) || !teamMatchesTitle(g.away, normTitle)) continue;
      if (!isFullMatchVideoTitle(v.title)) continue;
      if ((pairCounts.get(pairKey(g.home, g.away)) ?? 1) > 1 && titleOrderReversed(g, normTitle)) continue;

      const rel = titleDateRelation(v.title, g.date);
      if (rel === "other") continue;

      let score = 0;
      if (rel === "match") {
        if (gameDay - nowDay > 30 * MS_DAY || nowDay - gameDay > 2 * MS_DAY) continue;
        score = 1_000;
      } else {
        const daysAhead = (gameDay - nowDay) / MS_DAY;
        if (daysAhead < -2 || daysAhead > 3) continue;
        if (v.publishedAt) {
          const pub = Date.parse(v.publishedAt);
          if (Number.isNaN(pub) || pub < gameDay - 7 * MS_DAY || pub > gameDay + MS_DAY) continue;
          score = pub / MS_DAY; // הפרסום החדש ביותר קודם
        } else if (played.has(pairKey(g.home, g.away))) {
          continue;
        }
      }
      if (isShortClip(v)) score -= 1_000_000; // קטע קצר רק אם אין שידור אחר
      if (!best || score > best.score) best = { v, score };
    }
    if (!best) return g;
    used.add(best.v.url);
    matchedByKey[`${g.home}|${g.away}|${g.date}`] = best.v.url;
    return { ...g, videoUrl: best.v.url };
  });
  return { upcoming: out, matchedByKey };
}

/* ===========================
   1. ISRAEL — LOGLIG (FULL)
   =========================== */

/* ---------- Loglig: העמודים החדשים (TeamSports) ----------
   בעמוד /TeamSports/Games/{leagueId} כל נתוני הליגה (קבוצות, משחקים, טבלה) מוטמעים כ-JSON בתוך
   <script id="tsp-data">. עמוד משחק /TeamSports/Game/{id} מחזיר JSON עם הרבעים (periods).
   אלה המקור הראשי. העמודים הישנים (LeagueTable) נשארים גיבוי. */
export interface TeamSportsGame {
  id: number;
  start?: string;
  venue?: string | null;
  status?: string;
  round?: number | string | null;
  homeId?: number;
  awayId?: number;
  homeLabel?: string | null;
  awayLabel?: string | null;
  homeScore?: number | null;
  awayScore?: number | null;
  broadcastLink?: string | null;
}

export interface TeamSportsPage {
  teams?: Record<string, { id: number; name: string }>;
  games?: TeamSportsGame[];
  standings?: Array<{ title?: string; columns?: string[]; rows?: Array<{ teamId?: number; values?: string[] }> }>;
}

/** מוציא את ה-JSON מתוך <script id="tsp-data">. מחזיר null כשהוא חסר או לא תקין. */
export function parseTeamSportsHtml(html: string): TeamSportsPage | null {
  const m = html.match(/<script[^>]*\bid=["']tsp-data["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    const page = data && typeof data === "object" ? (data.page ?? data) : null;
    return page && Array.isArray(page.games) ? (page as TeamSportsPage) : null;
  } catch {
    return null;
  }
}

const LOGLIG_TS_ORIGIN = "https://loglig.com:2053";

/* ---------- השהיה כש-Loglig חוסם ----------
   מאז 17/12/2026 ה-Cloudflare של Loglig עונה לשרת שלנו 429 "גישה אוטומטית חסומה". כשמתקבלת חסימה (429/403),
   לא פונים ל-Loglig בכלל במשך LOGLIG_BLOCK_PAUSE_MS: לא לעמודי הליגה ולא לעמודי המשחקים. בזמן הזה מוצג העותק
   השמור. הזמן נשמר במאגר המרכזי, כדי שגם הפעלות אחרות של השרת יכבדו אותו, ובזיכרון למקרה שהמאגר לא זמין. */
const LOGLIG_BLOCK_KEY = "wb_portal:loglig_block_until";
const LOGLIG_BLOCK_PAUSE_MS = 6 * 60 * 60 * 1000;
/** הסימון נשמר יותר מההשהיה עצמה, כדי שהבדיקה היומית (שעות אחרי הסנכרון) תדע שהכשל היה חסימה. ההשהיה נקבעת לפי הערך, לא לפי התפוגה. */
const LOGLIG_BLOCK_KEEP_MS = 48 * 60 * 60 * 1000;
let logligBlockedUntilMem = 0;
let logligBlockCheck: { at: number; until: number } | null = null;

export async function logligBlockedUntil(): Promise<number> {
  if (logligBlockCheck && Date.now() - logligBlockCheck.at < 30_000) return Math.max(logligBlockCheck.until, logligBlockedUntilMem);
  let until = 0;
  if (isCentralStoreConfigured()) {
    try { until = Number(await redisCommand<string>(["GET", LOGLIG_BLOCK_KEY])) || 0; } catch {}
  }
  logligBlockCheck = { at: Date.now(), until };
  return Math.max(until, logligBlockedUntilMem);
}

/** מתי Loglig חסם אותנו לאחרונה (ms), או 0 אם לא ידוע על חסימה ביומיים האחרונים. */
export async function logligLastBlockedAt(): Promise<number> {
  const until = await logligBlockedUntil();
  return until ? until - LOGLIG_BLOCK_PAUSE_MS : 0;
}

async function markLogligBlocked(status: number): Promise<void> {
  const until = Date.now() + LOGLIG_BLOCK_PAUSE_MS;
  logligBlockedUntilMem = until;
  logligBlockCheck = { at: Date.now(), until };
  if (isCentralStoreConfigured()) {
    try { await redisCommand(["SET", LOGLIG_BLOCK_KEY, String(until), "PX", LOGLIG_BLOCK_KEEP_MS]); } catch {}
  }
  console.warn(`Loglig answered ${status}; pausing Loglig requests until ${new Date(until).toISOString()}`);
}

/** האם התשובה היא חסימה של Loglig (ולא סתם שגיאה). */
function isLogligBlock(status: number): boolean {
  return status === 429 || status === 403;
}

const teamSportsCache = new Map<string, { at: number; p: Promise<TeamSportsPage | null> }>();
const TEAM_SPORTS_MEMO_MS = 30_000;

/** טבלה ומשחקים נלקחים מאותו עמוד, ולכן הוא נמשך פעם אחת לכל סנכרון. */
export function fetchLogligTeamSports(leagueId: string, fresh = false): Promise<TeamSportsPage | null> {
  const key = `${leagueId}:${fresh ? 1 : 0}`;
  const hit = teamSportsCache.get(key);
  if (hit && Date.now() - hit.at < TEAM_SPORTS_MEMO_MS) return hit.p;
  const p = (async () => {
    try {
      if ((await logligBlockedUntil()) > Date.now()) return null;
      const url = `${LOGLIG_TS_ORIGIN}/TeamSports/Games/${leagueId}?seasonId=${SEASON.logligSeasonId}`;
      const res = await fetchT(url, fresh ? { cache: "no-store", headers: FETCH_HEADERS } : { next: { revalidate: LOGLIG_REVALIDATE }, headers: FETCH_HEADERS });
      if (isLogligBlock(res.status)) { await markLogligBlocked(res.status); return null; }
      if (!res.ok) return null;
      return parseTeamSportsHtml(await res.text());
    } catch {
      return null;
    }
  })();
  teamSportsCache.set(key, { at: Date.now(), p });
  return p;
}

function tsTeamName(page: TeamSportsPage, label: string | null | undefined, id: number | undefined): string {
  const raw = (label && label.trim()) || (id != null ? page.teams?.[String(id)]?.name : "") || "";
  return normalizeIlTeam(raw);
}

function safeHttpsUrl(href: string | null | undefined): string | undefined {
  if (!href) return undefined;
  try {
    const u = new URL(href.trim());
    return u.protocol === "https:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/**
 * ממיר את משחקי העמוד החדש למבנה הקיים. המזהים (slugId משמות מנורמלים ותאריך dd/mm/yyyy) זהים
 * לאלה שהעמוד הישן נתן, כך שסרטונים וטפסי משחק ששמורים לפי מזהה ממשיכים להתאים.
 */
export function mapTeamSportsGames(page: TeamSportsPage, leagueId: string): {
  results: GameResult[];
  upcoming: UpcomingGame[];
  gamePages: Array<{ idx: number; href: string }>;
} | null {
  const results: GameResult[] = [];
  const upcoming: UpcomingGame[] = [];
  const gamePages: Array<{ idx: number; href: string }> = [];
  for (const g of page.games || []) {
    const sm = String(g.start || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/);
    if (!sm) continue;
    const date = `${sm[3]}/${sm[2]}/${sm[1]}`;
    const time = sm[4] || "";
    const home = tsTeamName(page, g.homeLabel, g.homeId);
    const away = tsTeamName(page, g.awayLabel, g.awayId);
    if (!home || !away || home === away) continue;
    const round = parseInt(String(g.round ?? ""), 10) || 1;
    const venue = (g.venue || "").replace(/\s+/g, " ").trim();
    const videoUrl = safeHttpsUrl(g.broadcastLink);
    const hs = typeof g.homeScore === "number" ? g.homeScore : NaN;
    const as = typeof g.awayScore === "number" ? g.awayScore : NaN;
    const ended = g.status === "ended" && Number.isFinite(hs) && Number.isFinite(as) && (hs > 0 || as > 0);
    if (ended) {
      results.push({
        id: slugId(`il${leagueId}`, home, away, date),
        round, date, time, home, away,
        homeScore: hs,
        awayScore: as,
        venue,
        source: `Loglig · מחזור ${round}`,
        qHome: null,
        qAway: null,
        ...(videoUrl ? { videoUrl } : {})
      });
      if (g.id) gamePages.push({ idx: results.length - 1, href: `${LOGLIG_TS_ORIGIN}/TeamSports/Game/${g.id}?seasonId=${SEASON.logligSeasonId}` });
    } else {
      upcoming.push({ round, date, time, home, away, venue, ...(videoUrl ? { videoUrl } : {}) });
    }
  }
  return results.length + upcoming.length >= 3 ? { results, upcoming, gamePages } : null;
}

/** ממיר את טבלת העמוד החדש לפי שמות העמודות (ולא לפי מיקום), כדי ששינוי בסדר העמודות לא ישבור. */
export function mapTeamSportsStandings(page: TeamSportsPage, leagueId: string): StandingRow[] | null {
  const table = (page.standings || [])[0];
  if (!table || !Array.isArray(table.rows) || !Array.isArray(table.columns)) return null;
  const cols = table.columns.map(c => String(c || "").replace(/\s+/g, " ").trim());
  const col = (name: string) => cols.indexOf(name);
  const iName = col("קבוצה"), iGp = col("משחקים"), iW = col("ניצחונות"), iL = col("הפסדים");
  const iTech = col("טכני"), iRatio = col("יחס סלים"), iPts = col("ניקוד");
  if (iGp < 0 || iW < 0 || iL < 0 || iPts < 0) return null;
  const num = (v: string | undefined) => parseInt(String(v ?? "").trim(), 10);
  const rows: StandingRow[] = [];
  table.rows.forEach((r, idx) => {
    const v = r.values || [];
    const rawName = (iName >= 0 ? v[iName] : "") || (r.teamId != null ? page.teams?.[String(r.teamId)]?.name : "") || "";
    const name = normalizeIlTeam(rawName);
    const gp = num(v[iGp]);
    if (!name || Number.isNaN(gp)) return;
    let pf: number | null = null, pa: number | null = null;
    const rm = String(iRatio >= 0 ? v[iRatio] : "").match(/(\d+)\s*[-:]\s*(\d+)/);
    if (rm) {
      // Loglig מציג "נגד - בעד" (למשל "129 - 244" לקבוצה עם הפרש שלילי), ולכן הגדול מבין השניים
      // לא בהכרח "בעד". מכריעים לפי עמודת ההפרש שאחרי היחס, ובלעדיה לפי הסדר "נגד - בעד".
      const a = parseInt(rm[1], 10), b = parseInt(rm[2], 10);
      const diffCell = num(v[iRatio + 1]);
      if (!Number.isNaN(diffCell) && a - b === diffCell) { pf = a; pa = b; }
      else { pf = b; pa = a; }
    }
    rows.push({
      id: `${leagueId}_${idx}`,
      name,
      gp,
      w: num(v[iW]) || 0,
      l: num(v[iL]) || 0,
      tech: iTech >= 0 ? num(v[iTech]) || 0 : 0,
      pf, pa,
      pts: num(v[iPts]) || 0
    });
  });
  return rows.length >= 6 ? rows : null;
}

/** רבעים מה-JSON של עמוד משחק. אותם כללים כמו בעמוד הישן: לפחות 4 רבעים, וסכום שווה לתוצאה. */
export function parseTeamSportsQuarters(body: string, homeScore: number, awayScore: number): LogligQuarters | null {
  let data: { periods?: Array<{ home?: number; away?: number; isPenalties?: boolean }> };
  try {
    data = JSON.parse(body);
  } catch {
    return null;
  }
  const periods = (data?.periods || []).filter(p => !p?.isPenalties);
  const qHome: number[] = [];
  const qAway: number[] = [];
  for (const p of periods) {
    if (typeof p.home !== "number" || typeof p.away !== "number") return null;
    qHome.push(p.home);
    qAway.push(p.away);
  }
  while (qHome.length > 4 && qHome[qHome.length - 1] === 0 && qAway[qAway.length - 1] === 0) {
    qHome.pop();
    qAway.pop();
  }
  if (qHome.length < 4 || qHome.length > 8) return null;
  const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
  if (sum(qHome) !== homeScore || sum(qAway) !== awayScore) return null;
  return { qHome, qAway };
}

export async function fetchLogligStandings(leagueId: string, fresh = false): Promise<StandingRow[] | null> {
  // רק העמוד החדש. הגיבוי לעמודים הישנים בוטל (דצמבר 2026): הוא הכפיל את מספר הפניות ל-Loglig בדיוק כשיש תקלה,
  // והעמוד החדש כולל את כל מה שצריך. כשהוא לא זמין מוצג העותק השמור.
  const page = await fetchLogligTeamSports(leagueId, fresh);
  return page ? mapTeamSportsStandings(page, leagueId) : null;
}


/* ---------- Loglig: תוצאות רבעים מעמוד המשחק ----------
   בלוח המשחקים של Loglig מופיעה רק התוצאה הסופית. הרבעים נמצאים בעמוד של כל משחק (הכפתור "למשחק",
   כתובת /LeagueTable/GameSet/{id}), בטבלה table.quarter-scores: שורה לכל רבע, העמודה הראשונה היא הקבוצה
   הראשונה בשורת המשחק (הבית) והשנייה האורחת. בהארכה יש שורת Q5, ובמשחק בלי פירוט (טכני או שלא הוזן)
   יש שורה אחת שמכילה רק את התוצאה הסופית. */
export interface LogligQuarters {
  qHome: number[];
  qAway: number[];
}

/**
 * מפרש את טבלת הרבעים מעמוד משחק של Loglig. מחזיר null כשאין פירוט אמיתי (פחות מ-4 רבעים)
 * או כשסכום הרבעים לא שווה לתוצאה הסופית, כדי שלא יוצגו לגולש רבעים שגויים.
 * שורת Q5 ריקה (0:0) במשחק בלי הארכה נזרקת.
 */
export function parseLogligQuarters(html: string, homeScore: number, awayScore: number): LogligQuarters | null {
  const $ = cheerio.load(html);
  const qHome: number[] = [];
  const qAway: number[] = [];
  let bad = false;
  $("table.quarter-scores tr").each((_, tr) => {
    const cells = $(tr).find("td").map((__, td) => $(td).text().replace(/\s+/g, " ").trim()).get();
    if (cells.length < 4 || !/^Q\s*\d+$/i.test(cells[0])) return;
    if (!/^\d{1,3}$/.test(cells[1]) || !/^\d{1,3}$/.test(cells[3])) { bad = true; return; }
    qHome.push(parseInt(cells[1], 10));
    qAway.push(parseInt(cells[3], 10));
  });
  if (bad) return null;
  while (qHome.length > 4 && qHome[qHome.length - 1] === 0 && qAway[qAway.length - 1] === 0) {
    qHome.pop();
    qAway.pop();
  }
  if (qHome.length < 4 || qHome.length > 8) return null;
  const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
  if (sum(qHome) !== homeScore || sum(qAway) !== awayScore) return null;
  return { qHome, qAway };
}

const LOGLIG_ORIGIN = "https://www.loglig.com:2053";
const QUARTER_HIT_TTL_MS = 6 * 60 * 60 * 1000; // רבעים שנמצאו: משחק שנגמר כמעט לא משתנה
const QUARTER_MISS_TTL_MS = 15 * 60 * 1000; // משחק בלי פירוט: בודקים שוב כל רבע שעה, אולי הפירוט הוזן בינתיים
const QUARTER_BUDGET_MS = 12000; // תקרת זמן לכל הבקשות של ליגה אחת, כדי לא לחרוג מ-maxDuration של הראוט
const QUARTER_TIMEOUT_MS = 6000;
const QUARTER_CONCURRENCY = 6;

const quarterCache = new Map<string, { hs: number; as: number; q: LogligQuarters | null; at: number }>();
let quarterSlots = QUARTER_CONCURRENCY;
const quarterWaiters: Array<() => void> = [];

/** מגביל כמה עמודי משחק נמשכים במקביל מול Loglig, בכל הליגות יחד. */
async function withQuarterSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (quarterSlots <= 0) await new Promise<void>(resolve => quarterWaiters.push(resolve));
  else quarterSlots--;
  try {
    return await fn();
  } finally {
    const next = quarterWaiters.shift();
    if (next) next();
    else quarterSlots++;
  }
}

/**
 * ממלא qHome/qAway במשחקים שנגמרו, מתוך עמוד המשחק ב-Loglig. המשחקים החדשים ביותר נמשכים קודם,
 * ותוצאות מאוחסנות בזיכרון, כך שרענון רגיל כמעט לא פונה ל-Loglig. כל כשל משאיר את המשחק בלי רבעים
 * (הלקוח ממשיך להציג את מה שכבר ידוע לו) והבדיקה חוזרת בסנכרון הבא.
 */
async function attachLogligQuarters(
  leagueId: string,
  results: GameResult[],
  pages: Array<{ idx: number; href: string }>,
  fresh: boolean
): Promise<void> {
  const deadline = Date.now() + QUARTER_BUDGET_MS;
  const dateKey = (d: string) => d.split("/").reverse().join("");
  const todo = [...pages].sort((a, b) => dateKey(results[b.idx].date).localeCompare(dateKey(results[a.idx].date)));
  if (quarterCache.size > 2000) quarterCache.clear();

  if ((await logligBlockedUntil()) > Date.now()) return;
  await Promise.all(todo.map(p => withQuarterSlot(async () => {
    if (Date.now() > deadline || logligBlockedUntilMem > Date.now()) return;
    const g = results[p.idx];
    const apply = (q: LogligQuarters | null) => {
      if (!q) return;
      g.qHome = [...q.qHome];
      g.qAway = [...q.qAway];
    };
    try {
      const url = new URL(p.href, LOGLIG_ORIGIN);
      if (!/(^|\.)loglig\.com$/i.test(url.hostname)) return;
      const jsonId = url.pathname.match(/\/TeamSports\/Game\/(\d+)/)?.[1];
      const gameId = jsonId || url.pathname.match(/\/GameSet\/(\d+)/)?.[1];
      if (!gameId) return;
      const key = `${leagueId}:${jsonId ? "ts" : "gs"}:${gameId}`;
      const hit = quarterCache.get(key);
      if (!fresh && hit && hit.hs === g.homeScore && hit.as === g.awayScore && Date.now() - hit.at < (hit.q ? QUARTER_HIT_TTL_MS : QUARTER_MISS_TTL_MS)) {
        apply(hit.q);
        return;
      }
      const res = await fetchT(url.href, {
        headers: FETCH_HEADERS,
        ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: LOGLIG_REVALIDATE } }),
        signal: AbortSignal.timeout(QUARTER_TIMEOUT_MS)
      });
      if (isLogligBlock(res.status)) { await markLogligBlocked(res.status); return; }
      if (!res.ok) return;
      const body = await res.text();
      const q = jsonId
        ? parseTeamSportsQuarters(body, g.homeScore, g.awayScore)
        : parseLogligQuarters(body, g.homeScore, g.awayScore);
      quarterCache.set(key, { hs: g.homeScore, as: g.awayScore, q, at: Date.now() });
      apply(q);
    } catch {
      // כשל נקודתי (זמן קצוב, רשת): המשחק נשאר בלי רבעים עד הסנכרון הבא
    }
  })));
}

/** רבעים ידועים מראש לפי מזהה משחק (מהעותק האחרון), עם התוצאה שאליה הם שייכים. */
export type KnownQuarterMap = Record<string, { hs: number; as: number; qHome: number[]; qAway: number[] }>;

/**
 * ממלא רבעים שכבר ידועים, ומחזיר רק את עמודי המשחק שעוד צריך למשוך. רבעים נלקחים רק כשהתוצאה זהה,
 * כך שתיקון תוצאה במקור גורם למשיכה מחדש.
 */
export function applyKnownQuarters(
  results: GameResult[],
  pages: Array<{ idx: number; href: string }>,
  known: KnownQuarterMap | null | undefined
): Array<{ idx: number; href: string }> {
  if (!known) return pages;
  return pages.filter(p => {
    const g = results[p.idx];
    const k = known[g.id];
    if (!k || k.hs !== g.homeScore || k.as !== g.awayScore) return true;
    g.qHome = [...k.qHome];
    g.qAway = [...k.qAway];
    return false;
  });
}

export async function fetchLogligGames(
  leagueId: string,
  fresh = false,
  known?: Promise<KnownQuarterMap> | KnownQuarterMap
): Promise<{ results: GameResult[]; upcoming: UpcomingGame[] } | null> {
  const page = await fetchLogligTeamSports(leagueId, fresh);
  const fromNew = page ? mapTeamSportsGames(page, leagueId) : null;
  if (fromNew) {
    const todo = applyKnownQuarters(fromNew.results, fromNew.gamePages, await Promise.resolve(known).catch(() => undefined));
    if (todo.length) await attachLogligQuarters(leagueId, fromNew.results, todo, fresh);
    return { results: fromNew.results, upcoming: fromNew.upcoming };
  }
  return null;   // בלי גיבוי לעמודים הישנים (ראו fetchLogligStandings)
}


/* ===========================
   2. SPAIN — SUPERLIGA BSR (FULL)
   =========================== */
export async function fetchSpainFullSync(): Promise<Omit<LeagueSyncPayload, "lastSync"> | null> {
  try {
    const res = await fetchT(SEASON.spainCalendarUrl, {
      ...videoScanCache(),
      headers: FETCH_HEADERS
    });
    if (!res.ok) return null;
    const $ = cheerio.load(await res.text());
    const results: GameResult[] = [];
    const upcoming: UpcomingGame[] = [];

    let currentRound = 1;
    let currentDate = "";

    $("table tr").each((_, tr) => {
      const cells = $(tr).find("th, td").map((__, c) => $(c).text().replace(/\s+/g, " ").trim()).get();
      if (!cells.length) return;
      const joined = cells.join(" ");
      const rMatch = joined.match(/Jornada\s*(\d+)/i);
      const dMatch = joined.match(/(\d{2}\/\d{2}\/\d{4})/);
      if (rMatch) currentRound = parseInt(rMatch[1], 10);
      if (dMatch) currentDate = dMatch[1];

      if (cells.length >= 3 && !rMatch) {
        const home = normalizeEsTeam(cells[0]);
        const mid = cells[1];
        const away = normalizeEsTeam(cells[2]);
        const scoreMatch = mid.match(/^(\d{1,3})\s*[-–:]\s*(\d{1,3})$/);
        if (home && away && scoreMatch) {
          results.push({
            id: slugId("es", home, away, currentDate || `r${currentRound}`),
            round: currentRound,
            date: currentDate || "",
            time: "", // האתר לא מפרסם שעות, ומשחק בלי שעה מוצג "שעה טרם פורסמה"
            home,
            away,
            homeScore: parseInt(scoreMatch[1], 10),
            awayScore: parseInt(scoreMatch[2], 10),
            venue: "SuperLiga BSR",
            source: `BSR España · מחזור ${currentRound}`,
            qHome: null,
            qAway: null
          });
        } else if (home && away && home.length > 3 && away.length > 3 && !/resultados/i.test(home)) {
          upcoming.push({
            round: currentRound,
            date: currentDate || "",
            time: "", // האתר לא מפרסם שעות, ומשחק בלי שעה מוצג "שעה טרם פורסמה"
            home,
            away,
            venue: "SuperLiga BSR"
          });
        }
      }
    });

    if (results.length < 16) return null;
    results.sort((a, b) => b.round - a.round);
    const standings = computeStandingsFromResults("es", results, 2, 1);
    return { standings, results, upcoming };
  } catch {
    return null;
  }
}

/* ==========================================
   3. ITALY — SERIE A FIPIC (FULL + RIVEDI LINKS)
   ========================================== */
const IT_MONTHS: Record<string, string> = {
  gennaio: "01", febbraio: "02", marzo: "03", aprile: "04", maggio: "05", giugno: "06",
  luglio: "07", agosto: "08", settembre: "09", ottobre: "10", novembre: "11", dicembre: "12",
  gen: "01", feb: "02", mar: "03", apr: "04", mag: "05", giu: "06",
  lug: "07", ago: "08", set: "09", ott: "10", nov: "11", dic: "12"
};

function parseItalianDate(raw: string): string {
  const m = raw.toLowerCase().match(/(\d{1,2})\s+([a-zà]+)\s*(\d{4})?/);
  if (!m) return "";
  const day = m[1].padStart(2, "0");
  const mon = IT_MONTHS[m[2]] || "";
  if (!mon) return "";
  const year = m[3] || String(parseInt(mon, 10) >= 9 ? SEASON.startYear : SEASON.startYear + 1);
  return `${day}/${mon}/${year}`;
}

export async function fetchFipicItalyFullSync(): Promise<Omit<LeagueSyncPayload, "lastSync"> | null> {
  try {
    const [standingsRes, resP0, resP10, resP20, resP30, resP40, calRes] = await Promise.all([
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/classifica-serie-a", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=10", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=20", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=30", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/risultati?start=40", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      }),
      fetchT("https://www.federipic.it/attivita-sportiva/campionati/serie-a/calendario-serie-a", {
        ...videoScanCache(),
        headers: FETCH_HEADERS
      })
    ]);

    const standings: StandingRow[] = [];
    const teamLogos: Record<string, string> = {};
    if (standingsRes.ok) {
      const $ = cheerio.load(await standingsRes.text());
      $("table tbody tr").each((idx, tr) => {
        const cells = $(tr).find("td").map((_, td) => $(td).text().trim()).get();
        if (cells.length < 9) return;
        const name = (cells[1] || "").trim();
        const gp = parseInt(cells[2], 10);
        const pts = parseInt(cells[3], 10);
        const pf = parseInt(cells[7], 10);
        const pa = parseInt(cells[8], 10);
        if (!name || Number.isNaN(gp) || Number.isNaN(pts)) return;
        const w = Math.floor(pts / 2);
        const l = Math.max(0, gp - w);
        standings.push({ id: `it_${idx}`, name, gp, w, l, pf: Number.isNaN(pf) ? 0 : pf, pa: Number.isNaN(pa) ? 0 : pa, pts });
        const imgSrc = $(tr).find("img").first().attr("src")?.trim();
        if (imgSrc && !imgSrc.startsWith("data:")) {
          try {
            teamLogos[name] = new URL(imgSrc, "https://www.federipic.it/").toString();
          } catch {}
        }
      });
    }

    const seen = new Set<string>();
    const seenUpcoming = new Set<string>();
    const upcomingFromResults: UpcomingGame[] = [];
    const results: GameResult[] = [];
    for (const r of [resP0, resP10, resP20, resP30, resP40]) {
      if (!r.ok) continue;
      const $ = cheerio.load(await r.text());
      let curDate = "";
      $("h3, h4, tr").each((_, el) => {
        const txt = $(el).text().replace(/\s+/g, " ").trim();
        const d = parseItalianDate(txt);
        const isHeading = $(el).is("h3, h4");
        const cells = isHeading ? [] : $(el).find("td, th").map((__, td) => $(td).text().replace(/\s+/g, " ").trim()).get();
        // כותרת תאריך: או כותרת h3/h4, או שורת טבלה עם תא אחד ("שבת, 24 אוקטובר 2026")
        if (d && (isHeading || cells.length <= 1)) { curDate = d; return; }
        if (isHeading) return;
        // תא השעה ("15:30") נראה כמו תוצאה, ולכן מחפשים תוצאה רק מהעמודה השנייה
        const scoreIdx = cells.findIndex((c, i) => i >= 1 && /^\d{1,3}\s*:\s*\d{1,3}$/.test(c));
        const vsIdx = cells.findIndex((c, i) => i >= 1 && /^-\s*:\s*-$/.test(c));
        if (vsIdx >= 1 && vsIdx < cells.length - 1 && scoreIdx < 0) {
          // משחק שעוד לא שוחק: אותו עמוד תוצאות מציג גם את המשך העונה כ-"- : -"
          const uHome = cells[vsIdx - 1], uAway = cells[vsIdx + 1];
          const uTime = (cells[0] || "").match(/\d{2}:\d{2}/);
          const uDate = parseItalianDate(cells[0] || "") || curDate;
          const uKey = `${uHome}|${uAway}|${uDate}`;
          if (uHome && uAway && uDate && !seenUpcoming.has(uKey)) {
            seenUpcoming.add(uKey);
            const uLink = safeYoutubeUrl($(el).find('a[href*="youtube.com"], a[href*="youtu.be"]').first().attr("href"));
            upcomingFromResults.push({
              round: 1,
              date: uDate,
              time: uTime ? uTime[0] : "16:00",
              home: uHome,
              away: uAway,
              venue: (cells[vsIdx + 2] || "Italia").replace(/RIVEDI|LIVE/gi, "").trim() || "Italia",
              ...(uLink ? { videoUrl: uLink } : {})
            });
          }
          return;
        }
        if (scoreIdx < 1 || scoreIdx >= cells.length - 1) return;
        const [hs, as] = cells[scoreIdx].split(":").map(n => parseInt(n.trim(), 10));
        const home = cells[scoreIdx - 1];
        const away = cells[scoreIdx + 1];
        const timeMatch = (cells[0] || "").match(/\d{2}:\d{2}/);
        const date = parseItalianDate(cells[0] || "") || curDate;
        const key = `${home}|${away}|${hs}|${as}`;
        if (!home || !away || seen.has(key)) return;
        seen.add(key);

        // Automatically extract official FIPIC RIVEDI / LIVE YouTube link from the row
        const ytLink = safeYoutubeUrl($(el).find('a[href*="youtube.com"], a[href*="youtu.be"]').first().attr("href"));

        results.push({
          id: slugId("it", home, away, date),
          round: 0, // נקבע בסוף לפי ימי המשחקים (roundsByGameDays)
          date,
          time: timeMatch ? timeMatch[0] : "15:30",
          home,
          away,
          homeScore: hs,
          awayScore: as,
          venue: (cells[scoreIdx + 2] || "Italia").replace(/RIVEDI|LIVE/gi, "").trim(),
          source: "FIPIC · Serie A",
          qHome: null,
          qAway: null,
          ...(ytLink ? { videoUrl: ytLink } : {})
        });
      });
    }

    const dayKey = (d: string) => { const [dd, mm, yy] = d.split("/").map(Number); return yy * 10000 + mm * 100 + dd; };
    const upcoming: UpcomingGame[] = upcomingFromResults
      .sort((x, y) => dayKey(x.date) - dayKey(y.date))
      .slice(0, 25);
    if (upcoming.length < 5 && calRes.ok) {
      upcoming.length = 0;
      const $ = cheerio.load(await calRes.text());
      let curDate = "";
      $("h3, h4, tr").each((_, el) => {
        const txt = $(el).text().replace(/\s+/g, " ").trim();
        const d = parseItalianDate(txt);
        if (d && $(el).is("h3, h4")) { curDate = d; return; }
        if (!$(el).is("tr")) return;
        const cells = $(el).find("td").map((__, td) => $(td).text().replace(/\s+/g, " ").trim()).get();
        const vsIdx = cells.findIndex(c => /^(- : -|vs)$/i.test(c));
        if (vsIdx < 1 || vsIdx >= cells.length - 1) return;
        const home = cells[vsIdx - 1];
        const away = cells[vsIdx + 1];
        const timeMatch = (cells[0] || "").match(/\d{2}:\d{2}/);
        const date = parseItalianDate(cells[0] || "") || curDate;
        // קישור LIVE רשמי מהשורה בלוח המשחקים, ברגע ש-FIPIC מפרסמת אותו
        const ytLink = safeYoutubeUrl($(el).find('a[href*="youtube.com"], a[href*="youtu.be"]').first().attr("href"));
        if (home && away && upcoming.length < 25) {
          upcoming.push({
            round: 6,
            date,
            time: timeMatch ? timeMatch[0] : "16:00",
            home,
            away,
            venue: (cells[vsIdx + 2] || "Italia").replace(/RIVEDI|LIVE/gi, "").trim() || "Italia",
            ...(ytLink ? { videoUrl: ytLink } : {})
          });
        }
      });
    }

    // ל-FIPIC אין מספרי מחזור בעמוד. המחזור נקבע לפי ימי המשחקים (תוצאות ומשחקים קרובים יחד),
    // כך שמשחק שנדחה לא מזיז את המספור של שאר המשחקים.
    const itRounds = roundsByGameDays([...results, ...upcoming].map(g => g.date));
    for (const g of [...results, ...upcoming]) g.round = itRounds.get(dmyToDay(g.date)) ?? g.round;
    if (standings.length < 6 && results.length < 10) return null;
    return {
      ...(standings.length >= 6 ? { standings } : {}),
      ...(results.length >= 10 ? { results } : {}),
      ...(upcoming.length >= 5 ? { upcoming } : {}),
      ...(Object.keys(teamLogos).length ? { teamLogos } : {})
    };
  } catch {
    return null;
  }
}

/* ===========================
   4. GERMANY — RBBL1 (FULL)
   =========================== */
const EN_MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
};

function parseGeniusDate(raw: string): { date: string; time: string } {
  const m = raw.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2}),\s*(\d{4}),\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return { date: "", time: "18:00" };
  const mon = EN_MONTHS[m[1].toLowerCase()] || "01";
  const day = m[2].padStart(2, "0");
  let hr = parseInt(m[4], 10);
  if (m[6].toUpperCase() === "PM" && hr < 12) hr += 12;
  if (m[6].toUpperCase() === "AM" && hr === 12) hr = 0;
  return { date: `${day}/${mon}/${m[3]}`, time: `${String(hr).padStart(2, "0")}:${m[5]}` };
}

/**
 * rollstuhlbasketball.de מציג את הלוח והטבלה דרך ווידג'ט של Genius Sports שנטען בצד הלקוח, ולכן קריאת דף האתר עצמו לא מחזירה כלום.
 * הווידג'ט שואב את הנתונים מכתובת JSON ציבורית (בלי טוקן ובלי התחברות) שמחזירה את אותו HTML מוכן, ואותה אנחנו קוראים.
 * ההגדרה ("WHBA") היא של הפדרציה הגרמנית, והעונה הנוכחית היא ברירת המחדל של הווידג'ט, כך שאין מזהה עונה שצריך לעדכן ידנית.
 */
const GENIUS_RBBL_EMBED = "https://hosted.dcd.shared.geniussports.com/embednf/WHBA/en/";
const GENIUS_RBBL_QS =
  "?&iurl=" + encodeURIComponent("https://rollstuhlbasketball.de/ergebnisse/") + "&_cc=1&_lc=1&_nv=1&_mf=1";

/** האתר לא מפרסם אולם, אז משתמשים בעיר הבית של הקבוצה (כמו בנתוני הגיבוי). */
const GERMANY_CITY_BY_TEAM: Record<string, string> = {
  "Spinto Münsterland": "Warendorf",
  "RSV Lahn-Dill": "Wetzlar",
  "RSB Thuringia Bulls": "Elxleben",
  "Rhine River Rhinos": "Wiesbaden",
  "RBB München Iguanas": "München",
  "Doneck Dolphins Trier": "Trier",
  "RBC Köln 99ers": "Köln",
  "Hannover United": "Hannover",
  "RB Zwickau e.V.": "Zwickau"
};

async function fetchGeniusEmbedHtml(page: "schedule" | "standings"): Promise<string | null> {
  try {
    const res = await fetchT(GENIUS_RBBL_EMBED + page + GENIUS_RBBL_QS, {
      ...videoScanCache(),
      headers: { ...FETCH_HEADERS, Accept: "application/json" }
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { html?: unknown };
    return typeof body.html === "string" ? body.html : null;
  } catch {
    return null;
  }
}

function dmyToDay(dmy: string): number {
  const [d, m, y] = dmy.split("/").map(Number);
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86400000);
}

/**
 * מספרי מחזור לפי ימי משחק: ימים שהמרחק ביניהם עד 3 ימים (סוף שבוע אחד) הם מחזור אחד,
 * ופער גדול יותר פותח מחזור חדש. מחזיר מפה מיום (dmyToDay) למספר המחזור.
 */
export function roundsByGameDays(dates: string[]): Map<number, number> {
  const days = Array.from(new Set(dates.filter(d => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(d)).map(dmyToDay))).sort((a, b) => a - b);
  const out = new Map<number, number>();
  let round = 0;
  let prev = -1000;
  for (const day of days) {
    if (day - prev > 3) round++;
    out.set(day, round);
    prev = day;
  }
  return out;
}

function parseGeniusStandings(html: string): { name: string; gp: number; w: number; l: number; pts: number; diff: number }[] {
  const $ = cheerio.load(html);
  const out: { name: string; gp: number; w: number; l: number; pts: number; diff: number }[] = [];
  $("table.standings tr").each((_, tr) => {
    const row = $(tr);
    const name = row.find(".team-name-full").first().text().trim();
    const num = (sel: string) => parseInt(row.find(sel).first().text().trim(), 10);
    const gp = num(".STANDINGS_played");
    const w = num(".STANDINGS_won");
    const l = num(".STANDINGS_lost");
    const pts = num(".STANDINGS_standingPoints");
    const diff = num(".STANDINGS_pointsDiff");
    if (!name || [gp, w, l, pts].some(n => !Number.isFinite(n))) return;
    out.push({ name, gp, w, l, pts, diff: Number.isFinite(diff) ? diff : 0 });
  });
  return out;
}

export async function fetchGermanyFullSync(): Promise<Omit<LeagueSyncPayload, "lastSync"> | null> {
  try {
    const [scheduleHtml, standingsHtml] = await Promise.all([
      fetchGeniusEmbedHtml("schedule"),
      fetchGeniusEmbedHtml("standings")
    ]);
    if (!scheduleHtml) return null;

    const $ = cheerio.load(scheduleHtml);
    type Row = { id: string; date: string; time: string; home: string; away: string; homeScore: number; awayScore: number; done: boolean; live: boolean };
    const rows: Row[] = [];
    $(".match-wrap").each((_, el) => {
      const wrap = $(el);
      const cls = wrap.attr("class") || "";
      const done = /\bSTATUS_COMPLETE\b/.test(cls);
      // משחק שרץ כרגע נשאר ברשימת המשחקים הקרובים עם סימון live (בלי תוצאה חלקית), כדי שקישור השידור החי
      // מהערוץ של הקבוצה יוצג בזמן המשחק. קודם משחק כזה נעלם עד שנגמר, ובדיוק אז לא היה איפה להציג את השידור.
      const live = /\bSTATUS_IN_PROGRESS\b/.test(cls);
      if (!done && !live && !/\bSTATUS_SCHEDULED\b/.test(cls)) return;
      const { date, time } = parseGeniusDate(wrap.find(".match-time span").first().text().trim());
      const home = wrap.find(".home-team .team-name-full").first().text().trim();
      const away = wrap.find(".away-team .team-name-full").first().text().trim();
      if (!date || !home || !away) return;
      const homeScore = parseInt(wrap.find(".homescore .fake-cell").first().text().trim(), 10);
      const awayScore = parseInt(wrap.find(".awayscore .fake-cell").first().text().trim(), 10);
      if (done && (!Number.isFinite(homeScore) || !Number.isFinite(awayScore))) return;
      rows.push({
        id: (wrap.attr("id") || "").replace(/^extfix_/, ""),
        date,
        time,
        home,
        away,
        homeScore: done ? homeScore : 0,
        awayScore: done ? awayScore : 0,
        done,
        live: !done && live
      });
    });

    // דף שנראה לא כמו לוח משחקים (שינוי מבנה, עונה אחרת בברירת המחדל) לא מחליף את הנתונים הקיימים.
    if (rows.length < 10) return null;

    // לאתר אין מספרי מחזור. משחקים בטווח של עד 3 ימים זה מזה (סוף שבוע, כולל משחק באמצע השבוע של אותו מחזור) נחשבים מחזור אחד.
    const days = Array.from(new Set(rows.map(r => dmyToDay(r.date)))).sort((a, b) => a - b);
    const roundByDay = new Map<number, number>();
    let round = 0;
    let prevDay = -1000;
    for (const d of days) {
      if (d - prevDay > 3) round += 1;
      roundByDay.set(d, round);
      prevDay = d;
    }
    const roundOf = (date: string) => roundByDay.get(dmyToDay(date)) ?? 1;
    const whenKey = (r: Row) => {
      const [hh, mm] = r.time.split(":").map(Number);
      return dmyToDay(r.date) * 1440 + (hh || 0) * 60 + (mm || 0);
    };
    const venueOf = (home: string) => GERMANY_CITY_BY_TEAM[home] || "RBBL1";

    const results: GameResult[] = rows
      .filter(r => r.done)
      .sort((a, b) => whenKey(b) - whenKey(a))
      .map(r => ({
        id: r.id ? `de_${r.id}` : slugId("de", r.home, r.away, r.date),
        round: roundOf(r.date),
        date: r.date,
        time: r.time,
        home: r.home,
        away: r.away,
        homeScore: r.homeScore,
        awayScore: r.awayScore,
        venue: venueOf(r.home),
        source: `RBBL1 · מחזור ${roundOf(r.date)}`,
        qHome: null,
        qAway: null
      }));
    const upcoming: UpcomingGame[] = rows
      .filter(r => !r.done)
      .sort((a, b) => whenKey(a) - whenKey(b))
      .map(r => ({ round: roundOf(r.date), date: r.date, time: r.time, home: r.home, away: r.away, venue: venueOf(r.home), ...(r.live ? { live: true } : {}) }));

    // הטבלה הרשמית קובעת סדר (שוברי שוויון) ונקודות. נקודות זכות/חובה מחושבות מהתוצאות, כי הווידג'ט לא מפרסם אותן.
    const computed = results.length ? computeStandingsFromResults("de", results, 2, 0) : [];
    const official = standingsHtml ? parseGeniusStandings(standingsHtml) : [];
    let standings: StandingRow[] | undefined;
    if (official.length >= 2) {
      const byName = new Map(computed.map(s => [s.name, s]));
      standings = official.map(o => {
        const c = byName.get(o.name);
        return {
          id: `de_${o.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`,
          name: o.name,
          gp: o.gp,
          w: o.w,
          l: o.l,
          pf: c ? c.pf : 0,
          pa: c ? c.pa : 0,
          diff: o.diff,
          pts: o.pts
        };
      });
    } else if (computed.length) {
      standings = computed;
    }

    return {
      standings,
      results: results.length ? results : undefined,
      upcoming: upcoming.length ? upcoming : undefined
    };
  } catch {
    return null;
  }
}

/* ===================================================
   TURKEY — TBESF (Tekerlekli Sandalye Basketbol Süper Ligi)
   =================================================== */
const TBESF_API = "https://www.tbesf.org.tr/tbesf-api/webservis.php";
const TBESF_LOGO_BASE = "https://www.tbesf.org.tr/userFiles/upload/takim/kucuk/";

/** שם קצר לתצוגה לפי takimID. השמות במקור כוללים ספונסרים ומשתנים, והמזהה קבוע. */
const TURKEY_TEAM_NAMES: Record<string, string> = {
  "95": "Galatasaray",
  "94": "Fenerbahçe",
  "93": "Beşiktaş",
  "32": "Amedspor",
  "39": "Pamukkale",
  "42": "KKTC Vakıflar",
  "19": "Bağcılar",
  "22": "İskenderun",
  "29": "Şanlıurfa",
  "96": "Gazişehir Gaziantep",
  "27": "Ordu",
  "23": "İzmir BŞB",
  "26": "Karabük Demir Kartal",
  "31": "TSK Rehabilitasyon"
};

interface TbesfTeam { takimID?: unknown; baslik?: unknown; oynananMac?: unknown; galibiyet?: unknown; maglubiyet?: unknown; attigiGol?: unknown; yedigiGol?: unknown; averaj?: unknown; puan?: unknown; resim?: unknown }
interface TbesfGame { macID?: unknown; hafta?: unknown; evSahibiID?: unknown; deplasmanID?: unknown; evSahibiBaslik?: unknown; deplasmanBaslik?: unknown; evSahibiSkor?: unknown; deplasmanSkor?: unknown; macTarihi?: unknown; macYeri?: unknown; macDurumu?: unknown }

/** מספר, או null כשאין ערך. Number(null) הוא 0, ולכן בלי הבדיקה משחק עתידי היה מקבל תוצאה 0:0. */
function numOrNull(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  return typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null;
}

const cleanText = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

const turkeyTeamName = (id: unknown, title: unknown): string => TURKEY_TEAM_NAMES[String(id)] || cleanText(title);

function wallClockIn(ms: number, timeZone: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms));
  return Object.fromEntries(parts.map(p => [p.type, p.value]));
}

/** "2027-01-02 14:00:00" בשעון טורקיה → תאריך ושעה בשעון ישראל. דרך אזורי הזמן, כי בחורף יש שעה הפרש ובקיץ אין. */
export function turkeyTimeToIsrael(raw: unknown): { date: string; time: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(cleanText(raw));
  if (!m) return null;
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  if (!Number.isFinite(wall)) return null;
  const tr = wallClockIn(wall, "Europe/Istanbul");
  const offset = Date.UTC(Number(tr.year), Number(tr.month) - 1, Number(tr.day), Number(tr.hour), Number(tr.minute)) - wall;
  const il = wallClockIn(wall - offset, "Asia/Jerusalem");
  return { date: `${il.day}/${il.month}/${il.year}`, time: `${il.hour}:${il.minute}` };
}

/** ממפה את תשובת ההתאחדות. null כשהמבנה לא מוכר או שהלוח חלקי, ואז מוגש העותק האחרון התקין. */
export function mapTurkeyLeague(data: unknown): Omit<LeagueSyncPayload, "lastSync"> | null {
  const d = data as { puanTablosu?: unknown; fikstur?: unknown } | null;
  if (!d || !Array.isArray(d.puanTablosu) || !d.puanTablosu.length || !d.fikstur || typeof d.fikstur !== "object") return null;

  const rows = (Object.values(d.fikstur).flat() as (TbesfGame | null)[]).flatMap(g => {
    const when = turkeyTimeToIsrael(g?.macTarihi);
    const home = turkeyTeamName(g?.evSahibiID, g?.evSahibiBaslik);
    const away = turkeyTeamName(g?.deplasmanID, g?.deplasmanBaslik);
    if (!g || !when || !home || !away) return [];
    const [dd, mm, yy] = when.date.split("/");
    return [{
      ...when, home, away,
      key: `${yy}${mm}${dd}${when.time}`,
      id: g.macID != null ? `tr_${g.macID}` : slugId("tr", home, away, when.date),
      round: numOrNull(g.hafta) ?? 0,
      venue: cleanText(g.macYeri),
      homeScore: numOrNull(g.evSahibiSkor),
      awayScore: numOrNull(g.deplasmanSkor),
      played: numOrNull(g.macDurumu) === 1
    }];
  });
  if (rows.length < 10) return null;

  const teamLogos: Record<string, string> = {};
  const standings: StandingRow[] = (d.puanTablosu as (TbesfTeam | null)[]).flatMap(t => {
    const name = turkeyTeamName(t?.takimID, t?.baslik);
    if (!t || !name) return [];
    const logo = cleanText(t.resim);
    if (logo) teamLogos[name] = TBESF_LOGO_BASE + encodeURIComponent(logo);
    const pf = numOrNull(t.attigiGol), pa = numOrNull(t.yedigiGol);
    return [{
      id: `tr_${t.takimID ?? name}`,
      name,
      gp: numOrNull(t.oynananMac) ?? 0,
      w: numOrNull(t.galibiyet) ?? 0,
      l: numOrNull(t.maglubiyet) ?? 0,
      pf,
      pa,
      diff: numOrNull(t.averaj) ?? (pf ?? 0) - (pa ?? 0),
      pts: numOrNull(t.puan) ?? 0
    }];
  });
  if (!standings.length) return null;

  const results: GameResult[] = [];
  const upcoming: UpcomingGame[] = [];
  for (const r of rows.sort((a, b) => a.key.localeCompare(b.key))) {
    const base = { round: r.round, date: r.date, time: r.time, home: r.home, away: r.away, venue: r.venue };
    if (r.played && r.homeScore !== null && r.awayScore !== null) {
      results.unshift({ id: r.id, ...base, homeScore: r.homeScore, awayScore: r.awayScore, source: `TBESF · מחזור ${r.round}`, qHome: null, qAway: null });
    } else {
      upcoming.push(base);
    }
  }
  return { standings, results, upcoming, teamLogos };
}

/** ה-endpoint שדף הליגה באתר ההתאחדות קורא לו בעצמו (POST). הוא לא API מתועד, ולכן כל שינוי במבנה מחזיר null. */
export async function fetchTurkeyFullSync(): Promise<Omit<LeagueSyncPayload, "lastSync"> | null> {
  try {
    const form = new FormData();
    form.append("data[link]", SEASON.turkeyLeagueLink);
    form.append("serviceName", "takim");
    form.append("methodName", "ligSezonBilgileri");
    const res = await fetchT(TBESF_API, { method: "POST", body: form, ...videoScanCache(), headers: FETCH_HEADERS });
    return res.ok ? mapTurkeyLeague(await res.json()) : null;
  } catch {
    return null;
  }
}

/* ===================================================
   5. EUROPEAN CLUB SITE LOGOS LIVE EXTRACTOR (ES + IT + DE)
   =================================================== */
const CLUB_HOMEPAGES: Record<string, string[]> = {
  // Spain
  "BSR AMIAB ALBACETE": ["https://www.amiab.com/", "https://www.youtube.com/channel/UCD0luvKnlV3o10YrLum5wHw"],
  "FUNDACION ALIADOS": ["https://www.bsrvalladolid.com/", "https://www.youtube.com/channel/UCtjjAmshy3dft4Pfnk1jEdw"],
  "MIDEBA EXTREMADURA": ["https://midebaextremadura.es/"],
  "CD ILUNION": ["https://www.cdilunion.com/"],
  // Italy
  "Crich PDM Treviso": ["https://www.youtube.com/@pdmtreviso3687", "https://pdmtreviso.it/"],
  "Menarini Volpi Rosse": ["https://www.volpirosse.it/"],
  "Vumbaca Mobility Solutions RC": ["https://reggiobic.it/"],
  // Germany
  "RSB Thuringia Bulls": ["https://www.youtube.com/@rsbthuringiabulls", "https://thbulls.com/"]
};

function isGenericPlatformLogo(url: string): boolean {
  return /youtube\.com\/img|yt_1200|ytimg\.com|gstatic\.com|google\.com\/favicon/i.test(url);
}

function extractSiteLogoFromHtml(html: string, baseUrl: string): string | null {
  // Special safe extractor for YouTube channel pages: ONLY accept yt3.googleusercontent.com avatar!
  if (/youtube\.com/i.test(baseUrl)) {
    const ytAvatar = html.match(/https:\/\/yt3\.googleusercontent\.com\/[a-zA-Z0-9_=-]+/);
    if (ytAvatar) return ytAvatar[0];
    return null;
  }

  const $ = cheerio.load(html);
  const candidates: string[] = [];

  // Priority 1: explicit header / navbar / custom-logo images
  $("header img, .custom-logo, .site-logo img, .navbar-brand img, .logo img, img.logo, img[class*='logo' i], img[alt*='logo' i]").each((_, el) => {
    const raw = ($(el).attr("data-src") || $(el).attr("data-lazy-src") || $(el).attr("src") || "").trim();
    if (raw && !raw.startsWith("data:") && !/cookie|flag|facebook|twitter|instagram|youtube|whatsapp|search/i.test(raw)) {
      candidates.push(raw);
    }
  });

  // Priority 2: high-res apple-touch-icon / site icon
  $("link[rel='apple-touch-icon'], link[rel='icon'][sizes*='192'], link[rel='icon'][sizes*='180'], link[rel='icon'][sizes*='152'], link[rel='shortcut icon'], link[rel='icon']").each((_, el) => {
    const href = ($(el).attr("href") || "").trim();
    if (href && !href.startsWith("data:")) candidates.push(href);
  });

  // Priority 3: og:image fallback
  const og = $("meta[property='og:image']").attr("content")?.trim();
  if (og) candidates.push(og);

  for (const c of candidates) {
    try {
      const abs = new URL(c, baseUrl).toString();
      if (!isGenericPlatformLogo(abs)) return abs;
    } catch {}
  }
  return null;
}

export async function fetchSpainTeamLogos(): Promise<Record<string, string>> {
  const logos: Record<string, string> = {};

  // 1. Fetch official club homepages / YouTube channel avatars in parallel
  const entries = Object.entries(CLUB_HOMEPAGES);
  const siteResults = await Promise.allSettled(
    entries.map(async ([teamName, urls]) => {
      for (const url of urls) {
        try {
          const isYt = /youtube\.com/i.test(url);
          const res = await fetchT(url, {
            next: { revalidate: DAILY_REVALIDATE },
            headers: isYt
              ? { ...FETCH_HEADERS, Cookie: "SOCS=CAESHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzIaAmVuIAEaBgiA_LyaBg" }
              : FETCH_HEADERS
          });
          if (!res.ok) continue;
          const logo = extractSiteLogoFromHtml(await res.text(), url);
          if (logo) return [teamName, logo] as const;
        } catch {}
      }
      return null;
    })
  );
  for (const r of siteResults) {
    if (r.status === "fulfilled" && r.value) {
      logos[r.value[0]] = r.value[1];
    }
  }

  // 2. Also scan bilbaobsr.com teams directory for Amivel & any missing Spanish crests
  try {
    const res = await fetchT("https://www.bilbaobsr.com/equipos-division-de-honor/", {
      next: { revalidate: DAILY_REVALIDATE },
      headers: FETCH_HEADERS
    });
    if (res.ok) {
      const $ = cheerio.load(await res.text());
      const esKeys: [string, string[]][] = [
        ["AMIVEL REYES GUTIÉRREZ", ["amivel"]],
        ["BSR AMIAB ALBACETE", ["amiab", "albacete"]],
        ["CD ILUNION", ["ilunion"]],
        ["MIDEBA EXTREMADURA", ["mideba"]],
        ["MENARINI JOVENTUT", ["joventut"]],
        ["FUNDACION ALIADOS", ["aliados", "valladolid", "grupo-norte"]],
        ["ECONY GRAN CANARIA", ["econy", "canaria"]],
        ["BBK BILBAO BSR", ["bilbao", "bidaideak"]]
      ];
      $("img").each((_, el) => {
        const raw = ($(el).attr("data-src") || $(el).attr("src") || "").trim();
        if (!raw || raw.startsWith("data:")) return;
        const meta = normalizeForMatch(`${$(el).attr("alt") || ""} ${$(el).attr("title") || ""} ${raw}`);
        for (const [club, keys] of esKeys) {
          if (!logos[club] && keys.some(k => meta.includes(k))) {
            try {
              const abs = new URL(raw, "https://www.bilbaobsr.com/").toString();
              if (!isGenericPlatformLogo(abs)) logos[club] = abs;
            } catch {}
          }
        }
      });
    }
  } catch {}

  return logos;
}


