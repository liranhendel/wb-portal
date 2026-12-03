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
      ctx.home && ctx.away ? `Expected Match: ${ctx.home} (Home) vs ${ctx.away} (Away)` : "",
      ctx.date ? `Date: ${ctx.date}` : "",
      typeof ctx.homeScore === "number" && typeof ctx.awayScore === "number"
        ? `Expected Final Score: ${ctx.homeScore} - ${ctx.awayScore}`
        : ""
    ]
      .filter(Boolean)
      .join(" | ");

    const homeRosterHint = formatRosterHint(`Official Home Roster (${ctx.home || "Home"})`, ctx.homeRoster);
    const awayRosterHint = formatRosterHint(`Official Away Roster (${ctx.away || "Away"})`, ctx.awayRoster);
    const rosterBlock = [homeRosterHint, awayRosterHint].filter(Boolean).join("\n");

    const systemPrompt = `You are an expert wheelchair basketball (FIBA / Loglig / IWBF / BSR / FIPIC / RBBL) official scoresheet & boxscore OCR extractor.
Analyze the uploaded scoresheet image or PDF carefully. Extract EVERY readable statistic accurately without inventing or guessing numbers that are not visible.
${contextHint ? `Context: ${contextHint}` : ""}
${rosterBlock ? `\nOFFICIAL TEAM ROSTERS (USE FOR EXACT NAME SPELLING MATCHING):\n${rosterBlock}\n` : ""}
Return strictly valid JSON matching this schema:
{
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
        "classification": "string or null (wheelchair basketball point class like 1.0, 2.5, 4.0, 4.5 if shown)",
        "points": number,
        "fouls": number or null,
        "fg2Made": number or null,
        "fg3Made": number or null,
        "ftMade": number or null,
        "ftAttempted": number or null,
        "starter": boolean or null,
        "notes": "string or null"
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
  "referees": ["string"] or [],
  "tableOfficials": ["string"] or [],
  "venue": "string or null",
  "date": "string or null",
  "mvp": "string or null (top scorer / highest efficiency player)",
  "summaryHe": "2-3 sentences in natural Hebrew summarizing the key performers, top scorers, and quarter momentum based strictly on the extracted sheet",
  "confidenceNote": "string in Hebrew noting any illegible handwriting, missing columns, or if player points sum differs from team total (or null if 100% clear)"
}

Important rules:
1. ROSTER MATCHING (CRITICAL): When official roster lists are provided above, match each handwritten player row on the sheet (by handwriting similarity and/or jersey number) to the EXACT official spelling in the roster list so there are zero typos. Only keep a transcribed name if the player does not appear in the provided roster.
2. RUNNING SCORE VERIFICATION (CRITICAL): For FIBA/Israeli running-score scoresheets ("רישום שוטף" with columns א = Home, ב = Away):
   - Trace every scored point from 1 up to totalScore by reading the player's jersey number written next to each crossed-out/circled running-score number.
   - Each increment of +1 (dot or single mark) = 1 ftMade, +2 (diagonal slash) = 1 fg2Made, +3 (circled number) = 1 fg3Made.
   - Verify mathematically that SUM(player.points) for Home == homeTeam.totalScore and SUM(player.points) for Away == awayTeam.totalScore, AND SUM(quarterScores.home) == homeTeam.totalScore, AND SUM(quarterScores.away) == awayTeam.totalScore.
   - If your initial sum does not match totalScore, re-check the running score column before outputting!
3. Count crossed-out/X marks in the 1-5 foul boxes for each player's fouls.
4. Never invent players or stats. Use null for fields not shown on the sheet.`;

    const candidateModels = [
      "gemini-3.5-flash-lite",
      "gemini-3-flash-preview",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite"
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
        await new Promise(r => setTimeout(r, 1500));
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
        // Continue to next model on 404 (not found), 503/500 (high demand), or 429 (rate limit)
        if (![404, 429, 500, 503].includes(res.status)) break;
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
    return NextResponse.json({ ok: true, data: parsed });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "שגיאה לא צפויה בפענוח הטופס";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
