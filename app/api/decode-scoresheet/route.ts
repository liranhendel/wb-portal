import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/app/api/admin-auth/route";

export const maxDuration = 60;

interface RosterHint {
  number?: string;
  name: string;
  classification?: string;
}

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

interface DecodedPlayer {
  number?: string | null;
  name: string;
  classification?: string | null;
  points: number;
  fouls?: number | null;
  fg2Made?: number | null;
  fg3Made?: number | null;
  ftMade?: number | null;
  ftAttempted?: number | null;
  starter?: boolean | null;
  notes?: string | null;
}

function normName(s: string): string {
  return String(s || "")
    .replace(/["״׳']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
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

/**
 * Hard server-side boundary: NEVER allow a player from the opponent's roster
 * to leak into this team's box score.
 */
function enforceTeamRosterBoundary(
  players: DecodedPlayer[] | undefined,
  ownRoster?: RosterHint[],
  otherRoster?: RosterHint[]
): DecodedPlayer[] {
  if (!Array.isArray(players)) return [];
  const ownSet = new Set((ownRoster || []).map(r => normName(r.name)).filter(Boolean));
  const otherSet = new Set((otherRoster || []).map(r => normName(r.name)).filter(Boolean));

  return players.map(p => {
    const n = normName(p.name || "");
    // If name exists in opponent roster and NOT in own roster -> blocked!
    if (n && otherSet.has(n) && !ownSet.has(n)) {
      return {
        ...p,
        name: p.number ? `שחקן #${p.number} (בדוק שם)` : "שחקן לא מזוהה (בדוק שם)"
      };
    }
    return p;
  });
}

function reconcileTeamFromCompactLog(
  team: { totalScore?: number | null; players?: DecodedPlayer[] } | undefined,
  compactLog: string[] | undefined,
  expectedScore?: number
) {
  if (!team || !Array.isArray(team.players) || !Array.isArray(compactLog) || !compactLog.length) return;
  const target = typeof expectedScore === "number" ? expectedScore : team.totalScore;
  if (typeof target !== "number" || target <= 0) return;

  const tally = new Map<string, { pts: number; fg2: number; fg3: number; ft: number }>();
  let logSum = 0;
  for (const entry of compactLog) {
    const [rawNum, rawPts] = String(entry || "").split(":");
    const num = (rawNum || "").trim().replace(/^#/, "");
    const pts = parseInt(rawPts || "0", 10);
    if (!num || pts <= 0 || pts > 3) continue;
    logSum += pts;
    const cur = tally.get(num) || { pts: 0, fg2: 0, fg3: 0, ft: 0 };
    cur.pts += pts;
    if (pts === 1) cur.ft += 1;
    else if (pts === 2) cur.fg2 += 1;
    else if (pts === 3) cur.fg3 += 1;
    tally.set(num, cur);
  }

  if (logSum === target) {
    for (const p of team.players) {
      const pNum = String(p.number ?? "").trim().replace(/^#/, "");
      const rec = pNum ? tally.get(pNum) : undefined;
      if (rec) {
        p.points = rec.pts;
        p.fg2Made = rec.fg2;
        p.fg3Made = rec.fg3;
        p.ftMade = rec.ft;
      } else {
        p.points = 0;
        p.fg2Made = 0;
        p.fg3Made = 0;
        p.ftMade = 0;
      }
    }
    team.totalScore = target;
  }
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
    const contextHint = [
      ctx.leagueName ? `League: ${ctx.leagueName}` : "",
      ctx.home && ctx.away ? `Expected Match: קבוצה א' (Home) = ${ctx.home} | קבוצה ב' (Away) = ${ctx.away}` : "",
      ctx.date ? `Date: ${ctx.date}` : "",
      typeof ctx.homeScore === "number" && typeof ctx.awayScore === "number"
        ? `Expected Final Score: Home ${ctx.homeScore} - Away ${ctx.awayScore}`
        : ""
    ]
      .filter(Boolean)
      .join(" | ");

    const homeRosterHint = formatRosterHint(`OFFICIAL HOME ROSTER ONLY (${ctx.home || "Home"} - Top-Left Table "קבוצה א'")`, ctx.homeRoster);
    const awayRosterHint = formatRosterHint(`OFFICIAL AWAY ROSTER ONLY (${ctx.away || "Away"} - Bottom-Left Table "קבוצה ב'")`, ctx.awayRoster);
    const rosterBlock = [homeRosterHint, awayRosterHint].filter(Boolean).join("\n");

    const systemPrompt = `You are an expert wheelchair basketball (Israeli Basketball Association / FIBA / IWBF) official scoresheet OCR analyst.
You are given the full scoresheet AND zoomed-in high-resolution crops of:
- Crop 1: Home Team Table ("קבוצה א'")
- Crop 2: Away Team Table ("קבוצה ב'")
- Crop 3: Running Score ("רישום שוטף") & Quarter Scores ("תוצאות")

Do NOT guess or hallucinate numbers or names.
${contextHint ? `Context: ${contextHint}` : ""}
${rosterBlock ? `\n${rosterBlock}\n` : ""}
CRITICAL RULES FOR ACCURACY:
1. STRICT TEAM SEPARATION:
   - Use Crop 1 ("קבוצה א' מארחת") EXCLUSIVELY for ${ctx.home || "Home Team"}. Match handwritten names ONLY to OFFICIAL HOME ROSTER (never pick a name from the Away roster!). If a player written on the sheet is NOT in the Home roster (e.g. a new/guest player), transcribe their handwritten name accurately.
   - Use Crop 2 ("קבוצה ב' אורחת") EXCLUSIVELY for ${ctx.away || "Away Team"}. Match handwritten names ONLY to OFFICIAL AWAY ROSTER (never pick a name from the Home roster!).
   - Read each player's exact handwritten jersey number ("מס' שחקן"), classification ("ניקוד"), and count the X/slash marks in the 5 foul boxes ("עבירות").
2. COMPACT RUNNING SCORE LOG ("רישום שוטף" in Crop 3):
   - Trace column "א" (Home) from 1 up to ${ctx.homeScore ?? "total"} and column "ב" (Away) from 1 up to ${ctx.awayScore ?? "total"}.
   - Output compact strings "<jerseyNum>:<pts>" (pts is 1, 2, or 3) in "homeLog" and "awayLog" in chronological order (e.g. ["0:2", "22:2", "24:3"]).
   - "/" slash = 2 pts, single dot/mark = 1 pt, circled number = 3 pts.
3. QUARTER SCORES ("תוצאות"): Column "א" = Home, Column "ב" = Away. Verify Q1+Q2+Q3+Q4 == totalScore.

Return strictly valid JSON:
{
  "homeLog": ["0:2", "22:2"],
  "awayLog": ["22:2", "76:2"],
  "homeTeam": {
    "name": "string",
    "coach": "string or null",
    "totalScore": number or null,
    "players": [
      {
        "number": "string or null",
        "name": "string",
        "classification": "string or null",
        "points": number,
        "fouls": number or null,
        "fg2Made": number or null,
        "fg3Made": number or null,
        "ftMade": number or null
      }
    ]
  },
  "awayTeam": {
    "name": "string",
    "coach": "string or null",
    "totalScore": number or null,
    "players": [ ...same structure... ]
  },
  "quarterScores": {
    "home": [Q1, Q2, Q3, Q4] or null,
    "away": [Q1, Q2, Q3, Q4] or null
  },
  "referees": ["string"],
  "venue": "string or null",
  "date": "string or null",
  "mvp": "string or null",
  "summaryHe": "2-3 sentences in natural Hebrew summarizing key performers and quarter momentum",
  "confidenceNote": "string in Hebrew noting any uncertain handwriting (or null if clear)"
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

    // Discover active generateContent models on this key, prioritizing strongest Flash/Pro models
    let candidateModels = [
      "gemini-3.8-flash",
      "gemini-3-flash-preview",
      "gemini-2.5-flash",
      "gemini-3.5-flash-lite"
    ];
    try {
      const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
      if (listRes.ok) {
        const listJson = await listRes.json();
        const avail = (listJson?.models || [])
          .filter((m: { name?: string; supportedGenerationMethods?: string[] }) =>
            m?.name && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent")
          )
          .map((m: { name: string }) => m.name.replace(/^models\//, ""))
          .filter((n: string) => /gemini-(3|2\.5)/i.test(n) && !/embedding|tts|image|audio|live|thinking/i.test(n));
        if (avail.length) {
          // Put preferred order first, then any other discovered gemini-3 / 2.5 models
          const preferred = ["gemini-3.8-flash", "gemini-3-flash-preview", "gemini-3.0-flash", "gemini-2.5-pro", "gemini-2.5-flash", "gemini-3.5-flash-lite"];
          const ordered = [
            ...preferred.filter(p => avail.includes(p)),
            ...avail.filter((a: string) => !preferred.includes(a))
          ];
          if (ordered.length) candidateModels = ordered.slice(0, 5);
        }
      }
    } catch {}

    let geminiRes: Response | null = null;
    let modelUsed = "";
    let lastErrTxt = "";
    let lastStatus = 502;
    const attemptsLog: string[] = [];

    const payloadBody = JSON.stringify({
      contents: [{ parts: contentParts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json"
      }
    });

    for (const model of candidateModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payloadBody,
          signal: controller.signal
        });
        clearTimeout(timer);
        if (res.ok) {
          geminiRes = res;
          modelUsed = model;
          break;
        }
        lastStatus = res.status;
        lastErrTxt = await res.text();
        attemptsLog.push(`${model}:${res.status}`);
        if (![400, 404, 429, 500, 503].includes(res.status)) break;
      } catch (e: unknown) {
        clearTimeout(timer);
        lastStatus = 504;
        lastErrTxt = e instanceof Error ? e.message : "Timeout";
        attemptsLog.push(`${model}:timeout`);
      }
    }

    if (!geminiRes) {
      const friendly =
        lastStatus === 503 || lastStatus === 429
          ? `עומס זמני בשרתי Google AI (${attemptsLog.join(", ")}). נסה שוב בעוד דקה או השתמש בייבוא JSON.`
          : `שגיאה מ-Gemini API (${attemptsLog.join(", ")}): ${lastErrTxt.slice(0, 180)}`;
      return NextResponse.json({ error: friendly }, { status: 502 });
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!rawText) {
      return NextResponse.json({ error: "המודל לא החזיר פלט שניתן לפענח." }, { status: 502 });
    }

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);

    // 1. Hard team boundary: block any player name that leaked from the opponent's roster
    if (parsed.homeTeam) {
      parsed.homeTeam.players = enforceTeamRosterBoundary(parsed.homeTeam.players, ctx.homeRoster, ctx.awayRoster);
    }
    if (parsed.awayTeam) {
      parsed.awayTeam.players = enforceTeamRosterBoundary(parsed.awayTeam.players, ctx.awayRoster, ctx.homeRoster);
    }

    // 2. Reconcile points mathematically from compact log if it sums cleanly to target
    reconcileTeamFromCompactLog(parsed.homeTeam, parsed.homeLog, ctx.homeScore);
    reconcileTeamFromCompactLog(parsed.awayTeam, parsed.awayLog, ctx.awayScore);
    delete parsed.homeLog;
    delete parsed.awayLog;

    // 3. Validation gate metadata
    const hSum = (parsed.homeTeam?.players || []).reduce((s: number, p: DecodedPlayer) => s + (Number(p.points) || 0), 0);
    const aSum = (parsed.awayTeam?.players || []).reduce((s: number, p: DecodedPlayer) => s + (Number(p.points) || 0), 0);
    const hExp = typeof ctx.homeScore === "number" ? ctx.homeScore : parsed.homeTeam?.totalScore;
    const aExp = typeof ctx.awayScore === "number" ? ctx.awayScore : parsed.awayTeam?.totalScore;
    parsed.mathVerified = (typeof hExp === "number" ? hSum === hExp : true) && (typeof aExp === "number" ? aSum === aExp : true);
    parsed.modelUsed = modelUsed;

    return NextResponse.json({ ok: true, data: parsed });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "שגיאה לא צפויה בפענוח הטופס";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
