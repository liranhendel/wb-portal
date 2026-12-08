import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { GEMINI_BASE, claudeModelsFromEnv, claudeOutcome, planProviders, summarizeAttempts } from "@/lib/gemini";
import { runDecodePipeline, type DecodeImagePart } from "@/lib/decodePipeline";
import { assignClosestRosterNames, sharedPlayerNames, snapNamesToRosterDetailed, strongRosterNames, type ClosestAssign, type OutsideRoster, type WeakSnap } from "@/lib/rosterMatch";
import {
  assessDecodedSheet,
  enforceTeamRosterBoundary,
  planGeminiModels,
  reconcileTeamFromLog,
  type DecodedTeam,
  type RosterHint
} from "@/lib/scoresheetValidation";

export const maxDuration = 60;

/** שדה פנימי של בדיקת השמות: לא נשמר עם התוצאה. */
function stripNameLock<T extends { nameLocked?: boolean }>(players: T[]): T[] {
  return players.map(p => {
    const { nameLocked, ...rest } = p;
    return rest as T;
  });
}

interface ImagePartInput {
  /** תפקיד החיתוך: full / teamA / teamB / final לטבלאות, log12t / log12b / log34t / log34b לרישום השוטף. */
  role?: string;
  label?: string;
  mimeType: string;
  data: string;
}

interface DecodeRequestBody {
  fileDataUrl?: string;
  mimeType?: string;
  fileName?: string;
  imageParts?: ImagePartInput[];
  matchContext?: {
    home?: string;
    away?: string;
    date?: string;
    homeScore?: number;
    awayScore?: number;
    leagueName?: string;
    homeRoster?: RosterHint[];
    awayRoster?: RosterHint[];
  };
}

export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) {
      return NextResponse.json({ error: "נדרשת התחברות מנהל לצורך פענוח טופס." }, { status: 401 });
    }
    const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
    const anthropicKey = process.env.ANTHROPIC_API_KEY || "";
    if (!geminiKey && !anthropicKey) {
      return NextResponse.json(
        {
          error:
            "חסר מפתח פענוח בהגדרות Vercel (Environment Variables): GEMINI_API_KEY (מפתח מ-Google AI Studio) או ANTHROPIC_API_KEY (מפתח מ-console.anthropic.com). הוסף אחד מהם ובצע Redeploy כדי להפעיל את פענוח הטפסים."
        },
        { status: 400 }
      );
    }

    const body = (await req.json()) as DecodeRequestBody;
    const ctx = body.matchContext || {};

    const parts: DecodeImagePart[] = [];
    if (Array.isArray(body.imageParts) && body.imageParts.length) {
      for (const part of body.imageParts.slice(0, 10)) {
        if (!part?.data || part.data.length < 100) continue;
        parts.push({ role: part.role, label: part.label, mimeType: part.mimeType || "image/jpeg", data: part.data });
      }
    } else {
      const rawUrl = body.fileDataUrl || "";
      const match = rawUrl.match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = body.mimeType || (match ? match[1] : "image/jpeg");
      const base64Data = match ? match[2] : rawUrl.replace(/^data:[^,]+,/, "");
      if (base64Data && base64Data.length >= 100) parts.push({ mimeType, data: base64Data });
    }
    if (!parts.length) {
      return NextResponse.json({ error: "קובץ הטופס לא תקין או ריק." }, { status: 400 });
    }

    // Gemini: רשימת המודלים הזמינים במפתח. מודלים חזקים (pro/flash) רצים אחד אחרי השני, ומודל lite אחד רץ במקביל
    // כגיבוי לקריאת הטבלאות, כדי שגם כשהחזקים נכשלים או נמשכים יותר מדי עדיין תתקבל תשובה, שעוברת את שער האיכות.
    let geminiPlan: { strong: string[]; fallback: string[] } | null = null;
    if (geminiKey) {
      let availableModels: string[] = [];
      try {
        const listRes = await fetch(`${GEMINI_BASE}?key=${encodeURIComponent(geminiKey)}`, { signal: AbortSignal.timeout(4_000) });
        if (listRes.ok) {
          const listJson = await listRes.json();
          availableModels = (listJson?.models || [])
            .filter((m: { name?: string; supportedGenerationMethods?: string[] }) =>
              m?.name && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent")
            )
            .map((m: { name: string }) => m.name.replace(/^models\//, ""));
        }
      } catch {}
      geminiPlan = availableModels.length
        ? planGeminiModels(availableModels, process.env.GEMINI_DECODE_MODEL)
        : planGeminiModels(
            ["gemini-3.8-flash", "gemini-3-flash-preview", "gemini-2.5-pro", "gemini-2.5-flash", "gemini-3.5-flash-lite"],
            process.env.GEMINI_DECODE_MODEL
          );
    }
    // Claude (אופציונלי, רק כשיש ANTHROPIC_API_KEY): ראשון, ו-Gemini אחריו. DECODE_PROVIDER=gemini הופך את הסדר.
    const plan = planProviders(geminiPlan, anthropicKey ? claudeModelsFromEnv(process.env.ANTHROPIC_DECODE_MODEL) : [], process.env.DECODE_PROVIDER);

    // הקשר שנשלח למודל: שמות הקבוצות והסגלים (שמות בלבד, למילון איות). התוצאה הרשמית לא נשלחת: היא משמשת לאימות בדיעבד,
    // וכשהמודל ידע אותה הוא נטה להמציא רישום שמסתכם בדיוק בה.
    // בדיקת השמות (קריאה קטנה על כתב יד) יכולה לרוץ על מודל חזק יותר: ANTHROPIC_NAMES_MODEL, כשיש מפתח Anthropic
    const namesModels = anthropicKey
      ? String(process.env.ANTHROPIC_NAMES_MODEL || "").split(",").map(x => x.trim()).filter(Boolean)
      : [];
    const result = await runDecodePipeline({
      apiKey: { gemini: geminiKey, anthropic: anthropicKey },
      plan,
      namesModels,
      parts,
      ctx: {
        home: ctx.home,
        away: ctx.away,
        date: ctx.date,
        leagueName: ctx.leagueName,
        homeRoster: ctx.homeRoster,
        awayRoster: ctx.awayRoster
      }
    });
    const attemptsLog = result.attempts;

    if (!result.ok) {
      const status = result.failStatus;
      const friendly =
        status === 504
          ? `הפענוח לקח יותר מדי זמן (${summarizeAttempts(attemptsLog).text}). נסה שוב, או העלה תמונה קטנה וחדה יותר.`
          : status === 503 || status === 429
            ? `עומס או מכסה זמנית אצל ספק הפענוח (${summarizeAttempts(attemptsLog).text}). נסה שוב בעוד דקה או השתמש בייבוא JSON.`
            : result.failText === "invalid-json"
              ? "המודל החזיר פלט לא תקין. נסה שוב, או צלם את הטופס חד יותר."
              : `שגיאה מספק הפענוח (${attemptsLog.join(", ")}): ${result.failText.slice(0, 180)}`;
      return NextResponse.json({ error: friendly, attempts: attemptsLog }, { status: 502 });
    }
    const parsed = result.parsed!;
    const modelUsed = result.modelUsed;

    // הקריאה לא מחזירה נקודות: הן מתמלאות מהרישום השוטף רק כשהוא עקבי. מנרמלים כאן את שדות הטבלה.
    const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
    for (const key of ["homeTeam", "awayTeam"] as const) {
      const t = parsed[key] as DecodedTeam | undefined;
      if (!t) continue;
      t.players = (Array.isArray(t.players) ? t.players : []).map(p => ({
        ...p,
        number: p.number == null ? null : String(p.number).trim(),
        name: String(p.name || "").trim(),
        points: 0,
        fouls: p.fouls == null ? null : Math.max(0, Math.min(5, Math.round(Number(p.fouls)) || 0))
      }));
    }

    // 0. השמות נקראו כפי שהם כתובים. מעדכנים לאיות שבסגל של אותה קבוצה כשההתאמה ברורה (דמיון שם, ובמקרה גבולי גם סיווג זהה).
    // התאמות גבוליות מדווחות בהערה, כדי שאפשר יהיה לוודא אותן. אחר כך שורה שנשארה בלי שם מהסגל מקבלת את השם הקרוב ביותר
    // שעוד לא נתפס, כשיש לכך בסיס (דמיון וסיווג). שורה בלי בסיס כזה נשארת כפי שנקראה, ומדווחת כשחקן שאינו בסגל
    const weakSnaps: { label: string; list: WeakSnap[] }[] = [];
    const closest: { label: string; list: ClosestAssign[] }[] = [];
    const outsideRoster: { label: string; list: OutsideRoster[] }[] = [];
    // שחקן יכול להיות רשום בכמה קבוצות, אבל במשחק אחד הוא משחק בצד אחד: שם שהצד השני מחזיק בביטחון לא מוצמד לשורה כאן
    const heldHome = strongRosterNames(parsed.homeTeam?.players, ctx.homeRoster);
    const heldAway = strongRosterNames(parsed.awayTeam?.players, ctx.awayRoster);
    for (const side of [
      { team: parsed.homeTeam, roster: ctx.homeRoster, label: ctx.home || "קבוצת הבית", blocked: heldAway },
      { team: parsed.awayTeam, roster: ctx.awayRoster, label: ctx.away || "קבוצת החוץ", blocked: heldHome }
    ]) {
      if (!side.team) continue;
      const r = snapNamesToRosterDetailed(side.team.players, side.roster, side.blocked);
      const c = assignClosestRosterNames(r.players, side.roster, side.blocked);
      side.team.players = stripNameLock(c.players);
      if (r.weak.length) weakSnaps.push({ label: side.label, list: r.weak });
      if (c.assigned.length) closest.push({ label: side.label, list: c.assigned });
      if (c.outside.length && (side.roster || []).length) outsideRoster.push({ label: side.label, list: c.outside });
    }

    // אותו שם בשתי הטבלאות: מותר (שחקן רשום בכמה קבוצות), אבל במשחק אחד הוא משחק בצד אחד, ולכן מדווח לבדיקה
    const sharedNames = sharedPlayerNames(parsed.homeTeam?.players, parsed.awayTeam?.players);

    // 1. גבול קשיח: שם של שחקן מהסגל של היריבה לא נכנס לקבוצה הזאת
    if (parsed.homeTeam) {
      parsed.homeTeam.players = enforceTeamRosterBoundary(parsed.homeTeam.players, ctx.homeRoster, ctx.awayRoster);
    }
    if (parsed.awayTeam) {
      parsed.awayTeam.players = enforceTeamRosterBoundary(parsed.awayTeam.players, ctx.awayRoster, ctx.homeRoster);
    }

    // 2. נקודות לשחקנים מהרישום השוטף, רק כשהרישום עקבי עם התוצאה שנקראה מהטופס עצמו
    const readHome = parsed.finalScoreRead?.home ?? parsed.homeTeam?.totalScore;
    const readAway = parsed.finalScoreRead?.away ?? parsed.awayTeam?.totalScore;
    if (parsed.homeTeam && isNum(readHome)) parsed.homeTeam.totalScore = readHome;
    if (parsed.awayTeam && isNum(readAway)) parsed.awayTeam.totalScore = readAway;
    const logHome = reconcileTeamFromLog(parsed.homeTeam, result.home.compact, readHome);
    const logAway = reconcileTeamFromLog(parsed.awayTeam, result.away.compact, readAway);

    // 3. שער איכות בלתי תלוי: מה שנקרא מהטופס מול התוצאה הרשמית, חתימות של המצאה, סכומים
    const review = assessDecodedSheet(parsed, ctx, modelUsed, { home: logHome.unassignedPoints, away: logAway.unassignedPoints });
    const hExp = typeof ctx.homeScore === "number" ? ctx.homeScore : parsed.homeTeam?.totalScore;
    const aExp = typeof ctx.awayScore === "number" ? ctx.awayScore : parsed.awayTeam?.totalScore;
    const sum = (t?: { players?: { points: number }[] }) => (t?.players || []).reduce((acc, p) => acc + (Number(p.points) || 0), 0);
    parsed.mathVerified =
      review.level !== "reject" &&
      (typeof hExp === "number" ? sum(parsed.homeTeam) === hExp : true) &&
      (typeof aExp === "number" ? sum(parsed.awayTeam) === aExp : true);
    parsed.modelUsed = modelUsed;

    // למה הנקודות לא חושבו מהרישום השוטף: מופיע בהערה, כדי שלא יישאר "אפס" בלי הסבר
    const logReason = (rec: { applied: boolean; reason?: string; unassignedPoints?: number }, out: typeof result.home, label: string) => {
      if (rec.applied) {
        return rec.unassignedPoints ? `${label}: ${rec.unassignedPoints} נקודות ברישום השוטף לא שויכו לשחקן כי מספר החולצה לא היה קריא` : "";
      }
      const why = !out.compact.length && out.structuralReason ? out.structuralReason : rec.reason;
      if (!why) return "";
      return `${label}: ${why}${out.samples > 1 ? ` (אחרי ${out.samples} ניסיונות קריאה)` : ""}`;
    };
    const logNotes = [
      logReason(logHome, result.home, ctx.home || "קבוצת הבית"),
      logReason(logAway, result.away, ctx.away || "קבוצת החוץ"),
      ...result.logNotes,
      ...weakSnaps.map(w => `${w.label}: שמות שהותאמו לסגל לפי דמיון וסיווג, כדאי לוודא: ${w.list.map(x => `${x.from} ← ${x.to}`).join("; ")}`),
      ...closest.map(w => `${w.label}: שמות שהוחלפו לשם הקרוב ביותר בסגל (דמיון אותיות וסיווג), כדאי לוודא: ${w.list.map(x => `חולצה ${x.jersey}: ${x.from} ← ${x.to}`).join("; ")}`),
      ...(sharedNames.length
        ? [`אותו שחקן מופיע בשתי הקבוצות (שחקן יכול להיות רשום בכמה קבוצות, אבל במשחק אחד הוא משחק בצד אחד): ${sharedNames.map(x => `${x.name} (חולצה ${x.homeJersey || "?"} אצל ${ctx.home || "הבית"}, חולצה ${x.awayJersey || "?"} אצל ${ctx.away || "החוץ"})`).join("; ")}. כדאי לבדוק מול הטופס`]
        : []),
      ...outsideRoster.map(
        w => `${w.label}: שחקנים שאינם בסגל, מחליפים או שם שלא נקרא בבירור. השם נשאר כפי שנקרא ולא הוחלף בשם אחר מהסגל (כדאי לבדוק מול הטופס): ${w.list.map(x => `חולצה ${x.jersey}: ${x.name}${x.nearest ? ` (הקרוב בסגל: ${x.nearest})` : ""}`).join("; ")}`
      )
    ].filter(Boolean);
    // מפתח Anthropic מוגדר אבל Claude לא ענה (מפתח שנדחה, מכסה, עומס): אחרת הפענוח פשוט רץ על Gemini ואי אפשר לדעת למה
    if (anthropicKey && !/^claude-/i.test(modelUsed)) {
      const cl = claudeOutcome(attemptsLog);
      if (cl.tried && !cl.answered) {
        logNotes.push(
          `Claude לא ענה (${cl.statuses.join(", ")}) והפענוח נעשה ב-${modelUsed}${cl.statuses.some(x => x === "401" || x === "403") ? ". מפתח Anthropic נדחה, כדאי לבדוק את ANTHROPIC_API_KEY" : ""}`
        );
      }
    }
    // ניסיונות הפענוח נשמרים עם הטופס: אם נכשל מודל חזק ונענה מודל קל, רואים למה (סטטוס ושניות)
    parsed.decodeAttempts = attemptsLog;
    const noteParts = [parsed.confidenceNote, ...review.reasons, ...logNotes];
    // כשהפענוח נפגע (מודל קל, או רישום שוטף שלא נקרא): מה קרה בקריאות ל-Gemini, בשורה אחת ובלי הצפה
    const summary = summarizeAttempts(attemptsLog);
    const degraded = /lite|nano|8b/i.test(modelUsed) || !result.home.compact.length || !result.away.compact.length;
    if (degraded && summary.rateLimited) {
      noteParts.push(
        summary.dayQuota
          ? `מכסה יומית אצל ספק הפענוח מוצתה${summary.free ? " (חבילה חינמית)" : ""}, ולכן חלק מהמודלים לא ענו. כדאי להמתין, או לבדוק את המכסה בחשבון של הספק`
          : `מגבלת קצב אצל ספק הפענוח (429)${summary.free ? " בחבילה חינמית" : ""}: כדאי להמתין כדקה בין פענוחים`
      );
    }
    if (degraded && attemptsLog.length) noteParts.push(`ניסיונות פענוח: ${summary.text}`);
    if (noteParts.some(Boolean) && (review.reasons.length || logNotes.length || /lite|nano|8b/i.test(modelUsed))) {
      parsed.confidenceNote = noteParts.filter(Boolean).join(" · ");
    }

    return NextResponse.json({ ok: true, data: parsed, review, attempts: attemptsLog });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "שגיאה לא צפויה בפענוח הטופס";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
