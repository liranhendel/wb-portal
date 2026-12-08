import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { GEMINI_BASE, runWithFallback } from "@/lib/gemini";
import {
  assessDecodedSheet,
  enforceTeamRosterBoundary,
  planGeminiModels,
  reconcileTeamFromLog,
  type DecodedSheet,
  type RosterHint
} from "@/lib/scoresheetValidation";

export const maxDuration = 60;

interface ImagePartInput {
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

function formatRosterHint(label: string, roster?: RosterHint[]): string {
  if (!Array.isArray(roster) || !roster.length) return "";
  const items = roster
    .filter(p => p && p.name)
    .map(p => {
      const parts = [p.number ? `#${p.number}` : "", p.name, p.classification ? `(${p.classification})` : ""].filter(Boolean);
      return parts.join(" ");
    });
  return items.length ? `${label}: ${items.join(", ")}` : "";
}

export async function POST(req: NextRequest) {
  try {
    if (!isAdminRequest(req)) {
      return NextResponse.json({ error: "נדרשת התחברות מנהל לצורך פענוח טופס." }, { status: 401 });
    }
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "חסר מפתח GEMINI_API_KEY בהגדרות Vercel (Environment Variables). הוסף מפתח חינמי מ-Google AI Studio ובצע Redeploy כדי להפעיל את פענוח הטפסים."
        },
        { status: 400 }
      );
    }

    const body = (await req.json()) as DecodeRequestBody;
    const contentParts: Record<string, unknown>[] = [];

    const ctx = body.matchContext || {};
    // ההקשר נשלח למודל רק כדי לזהות את המשחק. התוצאה הרשמית לא נשלחת: היא משמשת לאימות בדיעבד בשרת,
    // וכשהמודל ידע אותה הוא נטה להמציא רישום שמסתכם בדיוק בה.
    const contextHint = [
      ctx.leagueName ? `League: ${ctx.leagueName}` : "",
      ctx.home && ctx.away ? `The sheet should be for: ${ctx.home} (Home, "קבוצה א'") vs ${ctx.away} (Away, "קבוצה ב'")` : "",
      ctx.date ? `Date: ${ctx.date}` : ""
    ]
      .filter(Boolean)
      .join(" | ");

    const homeRosterHint = formatRosterHint(`Known spellings, home team (${ctx.home || "Home"})`, ctx.homeRoster);
    const awayRosterHint = formatRosterHint(`Known spellings, away team (${ctx.away || "Away"})`, ctx.awayRoster);
    const rosterBlock = [homeRosterHint, awayRosterHint].filter(Boolean).join("\n");

    const systemPrompt = `You are a careful transcriber of Israeli wheelchair basketball (IWBF / FIBA style) official scoresheets. The images are a photo or scan of a handwritten form.
You are given the whole sheet first, then zoomed regions of it (left side with the two team tables, and the running score with the quarter results).

YOUR JOB IS TO TRANSCRIBE WHAT IS WRITTEN, NOT TO FILL IN WHAT IS EXPECTED.
${contextHint ? `Context: ${contextHint}` : ""}
${rosterBlock ? `\nSPELLING DICTIONARY (not an answer key):\n${rosterBlock}\n` : ""}
RULES:
1. Only report players who are actually written on the sheet. The dictionary above is only for correcting the spelling of a name you can already read. Never copy the dictionary, never add a dictionary player that is not on the sheet, and keep a name or number as written when it is not in the dictionary.
2. Team tables: "קבוצה א'" is Home, "קבוצה ב'" is Away. For each player read the jersey number ("מס' שחקן"), classification ("ניקוד"), and count the marks in the 5 foul boxes ("עבירות"). A player's points are NOT their jersey number.
3. Final score: read the final score written on the sheet for each team and return it in "finalScoreRead". Do not infer it. Use null when it is not legible.
4. Running score ("רישום שוטף"): column "א" is Home and column "ב" is Away. Go through each column from 1 up to the last number that is actually marked, and list who scored each point as "<jerseyNum>:<pts>" in chronological order in "homeLog" and "awayLog". A slash is 2 points, a single dot or mark is 1 point, a circled number is 3 points. If you cannot read the running score reliably, return empty arrays. An empty log is better than a guessed one.
5. Quarter scores ("תוצאות"): column "א" is Home, column "ב" is Away. Return null when not legible.
6. If the image is not a scoresheet, is cut off, blurred or unreadable, return {"unreadable": true, "unreadableReason": "short reason in Hebrew"} and nothing else.
7. Never invent a value. Use null for anything you cannot read, and mention it in "confidenceNote".

Return strictly valid JSON:
{
  "unreadable": false,
  "unreadableReason": null,
  "finalScoreRead": { "home": number or null, "away": number or null },
  "homeLog": ["0:2", "22:2"],
  "awayLog": ["22:2", "76:2"],
  "homeTeam": {
    "name": "string as written",
    "coach": "string or null",
    "totalScore": number or null,
    "players": [
      {
        "number": "string or null",
        "name": "string",
        "classification": "string or null",
        "points": number or null,
        "fouls": number or null,
        "fg2Made": number or null,
        "fg3Made": number or null,
        "ftMade": number or null
      }
    ]
  },
  "awayTeam": { ...same structure... },
  "quarterScores": { "home": [Q1, Q2, Q3, Q4] or null, "away": [Q1, Q2, Q3, Q4] or null },
  "referees": ["string"],
  "venue": "string or null",
  "date": "string or null",
  "mvp": "string or null",
  "summaryHe": "2-3 sentences in natural Hebrew about key performers and quarter momentum, based only on what was read",
  "confidenceNote": "string in Hebrew noting anything uncertain (or null if clear)"
}`;

    contentParts.push({ text: systemPrompt });

    if (Array.isArray(body.imageParts) && body.imageParts.length) {
      for (const part of body.imageParts.slice(0, 5)) {
        if (!part?.data || part.data.length < 100) continue;
        if (part.label) contentParts.push({ text: part.label });
        contentParts.push({
          inline_data: {
            mime_type: part.mimeType || "image/jpeg",
            data: part.data
          }
        });
      }
    } else {
      const rawUrl = body.fileDataUrl || "";
      const match = rawUrl.match(/^data:([^;]+);base64,(.+)$/);
      const mimeType = body.mimeType || (match ? match[1] : "image/jpeg");
      const base64Data = match ? match[2] : rawUrl.replace(/^data:[^,]+,/, "");
      if (!base64Data || base64Data.length < 100) {
        return NextResponse.json({ error: "קובץ הטופס לא תקין או ריק." }, { status: 400 });
      }
      contentParts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Data
        }
      });
    }

    // רשימת המודלים הזמינים במפתח הזה. מודלים חזקים (pro/flash) רצים אחד אחרי השני, ומודל lite אחד רץ במקביל
    // כגיבוי, כדי שגם כשהחזקים נכשלים או נמשכים יותר מדי עדיין תתקבל תשובה, שעוברת את שער האיכות.
    let availableModels: string[] = [];
    try {
      const listRes = await fetch(`${GEMINI_BASE}?key=${encodeURIComponent(apiKey)}`);
      if (listRes.ok) {
        const listJson = await listRes.json();
        availableModels = (listJson?.models || [])
          .filter((m: { name?: string; supportedGenerationMethods?: string[] }) =>
            m?.name && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent")
          )
          .map((m: { name: string }) => m.name.replace(/^models\//, ""));
      }
    } catch {}
    const plan = availableModels.length
      ? planGeminiModels(availableModels, process.env.GEMINI_DECODE_MODEL)
      : planGeminiModels(
          ["gemini-3.8-flash", "gemini-3-flash-preview", "gemini-2.5-pro", "gemini-2.5-flash", "gemini-3.5-flash-lite"],
          process.env.GEMINI_DECODE_MODEL
        );

    const contents = [{ parts: contentParts }];
    const { used, lastFail, attempts: attemptsLog } = await runWithFallback(plan, apiKey, contents);

    if (!used) {
      const status = lastFail ? lastFail.status : 502;
      const friendly =
        status === 504
          ? `הפענוח לקח יותר מדי זמן (${attemptsLog.join(", ")}). נסה שוב, או העלה תמונה קטנה וחדה יותר.`
          : status === 503 || status === 429
            ? `עומס או מכסה זמנית בשרתי Google AI (${attemptsLog.join(", ")}). נסה שוב בעוד דקה או השתמש בייבוא JSON.`
            : `שגיאה מ-Gemini API (${attemptsLog.join(", ")}): ${(lastFail ? lastFail.text : "").slice(0, 180)}`;
      return NextResponse.json({ error: friendly, attempts: attemptsLog }, { status: 502 });
    }
    const modelUsed = used.model;

    const rawText = used.result.json?.candidates?.[0]?.content?.parts?.map(p => p?.text || "").join("") || "";
    if (!rawText) {
      return NextResponse.json({ error: "המודל לא החזיר פלט שניתן לפענח.", attempts: attemptsLog }, { status: 502 });
    }

    let parsed: DecodedSheet;
    try {
      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      parsed = JSON.parse(start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned) as DecodedSheet;
    } catch {
      return NextResponse.json({ error: "המודל החזיר פלט לא תקין. נסה שוב, או צלם את הטופס חד יותר." }, { status: 502 });
    }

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
    const logHome = reconcileTeamFromLog(parsed.homeTeam, parsed.homeLog, readHome);
    const logAway = reconcileTeamFromLog(parsed.awayTeam, parsed.awayLog, readAway);
    delete parsed.homeLog;
    delete parsed.awayLog;
    for (const t of [parsed.homeTeam, parsed.awayTeam]) {
      for (const p of t?.players || []) p.points = Number(p.points) || 0;
    }

    // 3. שער איכות בלתי תלוי: מה שנקרא מהטופס מול התוצאה הרשמית, חתימות של המצאה, סכומים
    const review = assessDecodedSheet(parsed, ctx, modelUsed);
    const hExp = typeof ctx.homeScore === "number" ? ctx.homeScore : parsed.homeTeam?.totalScore;
    const aExp = typeof ctx.awayScore === "number" ? ctx.awayScore : parsed.awayTeam?.totalScore;
    const sum = (t?: { players?: { points: number }[] }) => (t?.players || []).reduce((acc, p) => acc + (Number(p.points) || 0), 0);
    parsed.mathVerified =
      review.level !== "reject" &&
      (typeof hExp === "number" ? sum(parsed.homeTeam) === hExp : true) &&
      (typeof aExp === "number" ? sum(parsed.awayTeam) === aExp : true);
    parsed.modelUsed = modelUsed;
    // למה הנקודות לא חושבו מהרישום השוטף: מופיע בהערה, כדי שלא יישאר "אפס" בלי הסבר
    const logNotes = [
      !logHome.applied && logHome.reason ? `${ctx.home || "קבוצת הבית"}: ${logHome.reason}` : "",
      !logAway.applied && logAway.reason ? `${ctx.away || "קבוצת החוץ"}: ${logAway.reason}` : ""
    ].filter(Boolean);
    // ניסיונות הפענוח נשמרים עם הטופס: אם נכשל מודל חזק ונענה מודל קל, רואים למה (סטטוס ושניות)
    parsed.decodeAttempts = attemptsLog;
    const noteParts = [parsed.confidenceNote, ...review.reasons, ...logNotes];
    if (/lite|nano|8b/i.test(modelUsed) && attemptsLog.length) noteParts.push(`ניסיונות פענוח: ${attemptsLog.join(", ")}`);
    if (noteParts.some(Boolean) && (review.reasons.length || logNotes.length || /lite|nano|8b/i.test(modelUsed))) {
      parsed.confidenceNote = noteParts.filter(Boolean).join(" · ");
    }

    return NextResponse.json({ ok: true, data: parsed, review, attempts: attemptsLog });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "שגיאה לא צפויה בפענוח הטופס";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
