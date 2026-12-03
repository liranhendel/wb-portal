import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

interface RosterHint {
  number?: string;
  name: string;
  classification?: string;
}

interface DecodeRequestBody {
  fileDataUrl?: string;
  mimeType?: string;
  fileName?: string;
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

interface ScoreLogEntry {
  to?: number;
  num?: string;
  pts?: number;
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

function reconcileTeamFromLog(
  team: { totalScore?: number | null; players?: DecodedPlayer[] } | undefined,
  log: ScoreLogEntry[] | undefined,
  expectedScore?: number
) {
  if (!team || !Array.isArray(team.players) || !Array.isArray(log) || !log.length) return;
  const target = typeof expectedScore === "number" ? expectedScore : team.totalScore;
  if (typeof target !== "number" || target <= 0) return;

  const tally = new Map<string, { pts: number; fg2: number; fg3: number; ft: number }>();
  let logSum = 0;
  for (const ev of log) {
    const num = String(ev?.num ?? "").trim().replace(/^#/, "");
    const pts = Number(ev?.pts) || 0;
    if (!num || pts <= 0 || pts > 3) continue;
    logSum += pts;
    const cur = tally.get(num) || { pts: 0, fg2: 0, fg3: 0, ft: 0 };
    cur.pts += pts;
    if (pts === 1) cur.ft += 1;
    else if (pts === 2) cur.fg2 += 1;
    else if (pts === 3) cur.fg3 += 1;
    tally.set(num, cur);
  }

  // Only override player totals from runningScoreLog when the log matches the official final score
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
    const rawUrl = body.fileDataUrl || "";
    const match = rawUrl.match(/^data:([^;]+);base64,(.+)$/);
    const mimeType = body.mimeType || (match ? match[1] : "image/jpeg");
    const base64Data = match ? match[2] : rawUrl.replace(/^data:[^,]+,/, "");

    if (!base64Data || base64Data.length < 100) {
      return NextResponse.json({ error: "קובץ הטופס לא תקין או ריק." }, { status: 400 });
    }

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
Carefully inspect the uploaded scoresheet image or PDF. Do NOT guess or hallucinate numbers or names.
${contextHint ? `Context: ${contextHint}` : ""}
${rosterBlock ? `\n${rosterBlock}\n` : ""}
CRITICAL RULES FOR ACCURACY:
1. STRICT TEAM SEPARATION:
   - Top-Left player table ("קבוצה א' מארחת") belongs EXCLUSIVELY to ${ctx.home || "Home Team"}. Match handwritten names ONLY to OFFICIAL HOME ROSTER (never pick a name from the Away roster!). If a player is clearly written on the sheet (e.g. a new/guest player) and is NOT in the Home roster, transcribe their actual handwritten name instead of forcing a wrong roster name!
   - Bottom-Left player table ("קבוצה ב' אורחת") belongs EXCLUSIVELY to ${ctx.away || "Away Team"}. Match handwritten names ONLY to OFFICIAL AWAY ROSTER (never pick a name from the Home roster!).
   - Read each player's exact handwritten jersey number ("מס' שחקן"), classification ("ניקוד", e.g. 1.0, 1.5, 2.0, 2.5, 3.0, 4.5), and count the X/slash marks in the 5 foul boxes ("עבירות 1 2 3 4 5").
2. STEP-BY-STEP RUNNING SCORE TRACING ("רישום שוטף"):
   - Before filling player point totals, trace the center running-score columns ("א" = Home, "ב" = Away) from 1 up to the final score (${ctx.homeScore ?? "total"} for Home, ${ctx.awayScore ?? "total"} for Away).
   - For EVERY scored increment in column "א" (Home), record { "to": <cumulative_score>, "num": "<jersey_number>", "pts": <1|2|3> } in "runningScoreLog.home".
   - For EVERY scored increment in column "ב" (Away), record { "to": <cumulative_score>, "num": "<jersey_number>", "pts": <1|2|3> } in "runningScoreLog.away".
   - Note: "/" (diagonal slash) across a number = 2 pts (fg2Made), a dot/single mark = 1 pt (ftMade), a circled number = 3 pts (fg3Made).
   - Sum of "pts" in runningScoreLog.home MUST equal homeTeam.totalScore, and sum of "pts" in runningScoreLog.away MUST equal awayTeam.totalScore!
3. QUARTER SCORES ("תוצאות: רבע ראשון..רבע רביעי"):
   - Column "א" = Home, Column "ב" = Away. Verify Q1+Q2+Q3+Q4 == totalScore.

Return strictly valid JSON matching this schema:
{
  "runningScoreLog": {
    "home": [{ "to": 2, "num": "0", "pts": 2 }],
    "away": [{ "to": 2, "num": "22", "pts": 2 }]
  },
  "homeTeam": {
    "name": "string",
    "coach": "string or null",
    "totalScore": number or null,
    "teamFoulsPerQuarter": [number] or null,
    "timeouts": number or null,
    "players": [
      {
        "number": "string or null",
        "name": "string",
        "classification": "string or null",
        "points": number,
        "fouls": number or null,
        "fg2Made": number or null,
        "fg3Made": number or null,
        "ftMade": number or null,
        "ftAttempted": number or null,
        "starter": boolean or null
      }
    ]
  },
  "awayTeam": {
    "name": "string",
    "coach": "string or null",
    "totalScore": number or null,
    "teamFoulsPerQuarter": [number] or null,
    "timeouts": number or null,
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
  "summaryHe": "2-3 sentences in natural Hebrew summarizing the key performers and quarter momentum strictly from the extracted data",
  "confidenceNote": "string in Hebrew noting any uncertain handwriting (or null if clear)"
}`;

    // Prefer full-reasoning vision models first (Pro / Flash), fallback to Lite only if needed
    const candidateModels = [
      "gemini-2.5-pro",
      "gemini-3-flash-preview",
      "gemini-2.5-flash",
      "gemini-3.5-flash-lite"
    ];
    let geminiRes: Response | null = null;
    let lastErrTxt = "";
    let lastStatus = 502;

    const payloadBody = JSON.stringify({
      contents: [
        {
          parts: [
            { text: systemPrompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json"
      }
    });

    for (let attempt = 0; attempt < 2 && !geminiRes; attempt++) {
      if (attempt > 0) {
        await new Promise(r => setTimeout(r, 1200));
      }
      for (const model of candidateModels) {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payloadBody
        });
        if (res.ok) {
          geminiRes = res;
          break;
        }
        lastStatus = res.status;
        lastErrTxt = await res.text();
        if (![400, 404, 429, 500, 503].includes(res.status)) break;
      }
    }

    if (!geminiRes) {
      return NextResponse.json(
        { error: `שגיאה מ-Gemini API (${lastStatus}): ${lastErrTxt.slice(0, 220)}` },
        { status: 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!rawText) {
      return NextResponse.json({ error: "המודל לא החזיר פלט שניתן לפענח." }, { status: 502 });
    }

    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned);

    // Mathematically reconcile player points from runningScoreLog when log matches team total
    reconcileTeamFromLog(parsed.homeTeam, parsed.runningScoreLog?.home, ctx.homeScore);
    reconcileTeamFromLog(parsed.awayTeam, parsed.runningScoreLog?.away, ctx.awayScore);
    delete parsed.runningScoreLog;

    return NextResponse.json({ ok: true, data: parsed });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "שגיאה לא צפויה בפענוח הטופס";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
