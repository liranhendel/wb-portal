/**
 * הנחיות לפענוח טופס משחק (הטופס של האיגוד הישראלי לספורט נכים).
 *
 * הפענוח מפוצל לקריאות ממוקדות, כי קריאה אחת שמבקשת הכול (שמות, סיווג, עבירות, רישום שוטף של שתי קבוצות)
 * החזירה שמות סבירים אבל נקודות ועבירות ריקות:
 *  - קריאת הטבלאות: שמות, מספרי חולצה, סיווג, עבירות, תוצאה סופית ורבעים.
 *  - קריאת הרישום השוטף של קבוצה אחת: רשימת אירועי קליעה "<חולצה>@<סכום>".
 * הסגל השמור נשלח לטבלאות כמילון איות בלבד (שמות בלי מספרים), ולרישום השוטף לא נשלח כלום מלבד מבנה הטופס.
 */

import type { RosterHint } from "./scoresheetValidation";

export interface PromptContext {
  home?: string;
  away?: string;
  date?: string;
  leagueName?: string;
  homeRoster?: RosterHint[];
  awayRoster?: RosterHint[];
}

function namesOnly(label: string, roster?: RosterHint[]): string {
  if (!Array.isArray(roster) || !roster.length) return "";
  const names = roster
    .map(p => String(p?.name || "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "he"));
  return names.length ? `${label}: ${names.join(", ")}` : "";
}

export function buildTablesPrompt(ctx: PromptContext): string {
  const contextHint = [
    ctx.leagueName ? `League: ${ctx.leagueName}` : "",
    ctx.home && ctx.away ? `The sheet should be for: ${ctx.home} (Home, "קבוצה א'") vs ${ctx.away} (Away, "קבוצה ב'")` : "",
    ctx.date ? `Date: ${ctx.date}` : ""
  ]
    .filter(Boolean)
    .join(" | ");
  const dictionary = [namesOnly(`Home (${ctx.home || "Home"})`, ctx.homeRoster), namesOnly(`Away (${ctx.away || "Away"})`, ctx.awayRoster)]
    .filter(Boolean)
    .join("\n");

  return `You are a careful transcriber of an Israeli wheelchair basketball scoresheet (the Israeli Association for Disabled Sports form, FIBA style). The images are crops of ONE handwritten sheet: the whole sheet, the Home team block, the Away team block, and the final score with the quarter results.

YOU TRANSCRIBE WHAT IS WRITTEN, NOT WHAT IS EXPECTED. Never use a value just because it is plausible.
${contextHint ? `Context: ${contextHint}\n` : ""}${dictionary ? `\nSPELLING DICTIONARY (names only, alphabetical, NOT an answer key and NOT in sheet order):\n${dictionary}\nUse it only to spell a name you can already read. Never add a player who is not written on the sheet. Jersey numbers always come from the sheet, never from memory.\n` : ""}
HOW EACH TEAM BLOCK IS LAID OUT (the form is Hebrew, so it reads right to left):
- Above the table: "קבוצה א' (מארחת)" = HOME or "קבוצה ב' (אורחת)" = AWAY, with the team name handwritten next to it.
- The table has one row per player. Columns, from the right edge to the left:
  1. "עבירות" 1 2 3 4 5: five small boxes. Each personal foul is recorded by writing or scribbling in the next box (often a letter such as P, T, U or D is written inside, or the box is filled or crossed). "fouls" = the number of boxes in THAT player's row that contain any ink. 0 when all five boxes are empty. Never more than 5.
  2. "מס' שחקן": the jersey number, handwritten.
  3. "שם השחקן": the player's name, handwritten, often slanted and written across the printed line.
  4. "ניקוד" (far left): the player's CLASSIFICATION, a value like 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5. It is not the points he scored.
- A row is one horizontal band between two printed lines. Read the jersey number, the name, the classification and the fouls of the SAME band. Handwriting drifts up or down, so follow the band, and do not shift a name to the neighbouring jersey number.
- Rows with no jersey number and no name are empty: skip them. Players are listed in the order of the rows.
- Below the table: "מאמן" is the coach (handwritten) and "עוזר מאמן" the assistant coach.
- Team fouls boxes, timeout boxes and colour fields are not needed.

FINAL SCORE: the row "תוצאה סופית: קבוצה א' ___ קבוצה ב' ___". Read the number written next to "קבוצה א'" (Home) and next to "קבוצה ב'" (Away). Use null when not legible. Do not infer it from anything else.

QUARTER RESULTS ("תוצאות"): rows "רבע ראשון", "רבע שני", "רבע שלישי", "רבע רביעי", "הארכה"; in each row the number written next to "א" is Home and next to "ב" is Away. These are the points scored IN that quarter, not cumulative. Leave out an overtime row that is empty. Use null when not legible.

If the images are not a scoresheet, are cut off or unreadable, return {"unreadable": true, "unreadableReason": "short reason in Hebrew"} and nothing else.
Never invent a value: use null for anything you cannot read and mention it in "confidenceNote".

Return strictly valid JSON:
{
  "unreadable": false,
  "unreadableReason": null,
  "finalScoreRead": { "home": number or null, "away": number or null },
  "homeTeam": {
    "name": "team name as written",
    "coach": "string or null",
    "players": [ { "number": "string", "name": "string", "classification": "string or null", "fouls": number } ]
  },
  "awayTeam": { ...same structure... },
  "quarterScores": { "home": [Q1, Q2, Q3, Q4] or null, "away": [Q1, Q2, Q3, Q4] or null },
  "referees": ["string"],
  "venue": "string or null",
  "date": "string or null",
  "confidenceNote": "string in Hebrew noting anything uncertain (or null if clear)"
}`;
}

/** הפניה לקריאה חוזרת: איפה הקריאה הקודמת של אותו מודל לא עקבית. לא כוללת את התוצאה הסופית ולא את הסגל. */
export interface LogFeedback {
  previous: string[];
  problem: { kind: "gap" | "order" | "format" | "unknownJersey"; from?: number; to?: number; jerseys?: string[] };
}

function feedbackBlock(fb: LogFeedback, side: "home" | "away"): string {
  const col = side === "home" ? "right-hand (HOME)" : "left-hand (AWAY)";
  const p = fb.problem;
  let issue = "It was not a valid list of events.";
  if (p.kind === "gap" && p.from != null && p.to != null)
    issue = `Between total ${p.from} and total ${p.to} no event was listed, but a basket is at most 3 points. Look again at the printed numbers ${p.from + 1} to ${p.to} in the ${col} column, and list every mark there with its handwritten jersey number.`;
  else if (p.kind === "order" && p.from != null && p.to != null)
    issue = `Total ${p.to} was listed after total ${p.from}, but totals must keep rising. Re-read that part of the column in order.`;
  else if (p.kind === "unknownJersey" && (p.jerseys || []).includes("?"))
    issue = `Several scorer jersey numbers were written as "?". Look at each handwritten number again and give your best reading of its digits; use "?" only when you cannot tell at all.`;
  else if (p.kind === "unknownJersey")
    issue = `Some jersey numbers could not be matched to a player on the team table (${(p.jerseys || []).join(", ")}). Re-read those handwritten numbers carefully, they may be misread.`;
  return `\nA PREVIOUS READING of this column had a problem. Its events were: ${JSON.stringify(fb.previous.slice(0, 60))}.\nProblem: ${issue}\nRead the whole column again from the beginning, looking at the images rather than at the previous list, and return the complete corrected list. Do not copy the previous list.\n`;
}

export function buildLogPrompt(side: "home" | "away", feedback?: LogFeedback): string {
  const isHome = side === "home";
  const teamWord = isHome ? "HOME" : "AWAY";
  const printedCol = isHome ? "RIGHT-hand" : "LEFT-hand";
  const letter = isHome ? '"א"' : '"ב"';
  const scorerSide = isHome ? "to the RIGHT of the right-hand number column" : "to the LEFT of the left-hand number column";
  const otherWord = isHome ? "AWAY" : "HOME";
  const fb = feedback ? feedbackBlock(feedback, side) : "";
  return `You read the running score ("רישום שוטף") of a handwritten wheelchair basketball scoresheet and list every scoring event of the ${teamWord} team, in order. The images are crops of the running-score area of ONE sheet.

YOU TRANSCRIBE WHAT IS WRITTEN. Only list an event when you can see both its mark and the handwritten jersey number beside it. An empty or shorter list is better than a guessed one.

HOW THE RUNNING SCORE IS LAID OUT:
- It is printed as groups of columns side by side. Left to right the groups hold totals 1-40, 41-80, 81-120 and 121-160 (each crop says which group it shows). Inside one group there are two printed number columns next to each other, both numbered top to bottom, with the header letters "ב" over the left column (AWAY) and "א" over the right column (HOME).
- The ${teamWord} team uses the ${printedCol} printed number column of each group (header ${letter}). Ignore the ${otherWord} column completely.
- Scoring is marked on the printed numbers of the team's column: ONE point = a dot or small mark on a number; TWO points = a diagonal slash drawn across two consecutive numbers; THREE points = a circle around a number. The HIGHEST number covered by a mark is the team's running total after that basket. Numbers that are not marked were not scored in a separate event.
- Next to each mark, OUTSIDE the two printed columns, the scorer wrote the JERSEY NUMBER of the player who scored, by hand (1-2 digits, blue or black ink): ${scorerSide}, in the row of the marked number or the row right next to it. Printed numbers are never jersey numbers. Several events in a row often have the same jersey number.
- A thick vertical line separates the groups. Every group has its own scorer-number column on each side, so the handwriting at the left edge of group 2 belongs to group 2's left (AWAY) column, not to group 1's right (HOME) column.
- A thick horizontal line across a group marks the end of a quarter, right below the last number scored in that quarter.
- Empty groups (nothing written) have no events.

OUTPUT, in order from the first basket of the game to the last:
- "events": strings "<jersey>@<total>", where total is the highest printed number covered by the mark. Example: "23@2" = player 23 scored and the team now has 2 points; "15@4" = player 15 scored next, now 4 points; "9@5" = player 9 made a free throw, now 5. Continue through the later groups (41-80, ...) in the same way.
- Check as you go: every total is higher than the previous one, and the step between two consecutive totals is 1, 2 or 3. The first total is 1, 2 or 3. A step bigger than 3 means you skipped an event: look again at the numbers in between. A total never repeats.
- If you cannot tell a jersey number at all write "?" for it. If it is only partly legible, give your best reading of the digits you see (look at both digits). Use "?" rarely.
- "quarterEnds": the totals right above each thick horizontal quarter-end line, in order (for example [12, 27, 41, 55]).
- "lastTotal": the highest marked number of the team.
- "notes": short Hebrew remark if something was hard to read, else null.

${fb}
Return strictly valid JSON:
{ "events": ["23@2", "15@4", "9@5"], "quarterEnds": [number], "lastTotal": number or null, "notes": "string or null" }`;
}

export const LOG_ROLE_LABELS: Record<string, string> = {
  log12t: "RUNNING SCORE, groups 1-2 (totals 1-80), upper half (rows 1-20 of each group):",
  log12b: "RUNNING SCORE, groups 1-2 (totals 1-80), lower half (rows 21-40 of each group):",
  log34t: "RUNNING SCORE, groups 3-4 (totals 81-160), upper half (rows 1-20 of each group):",
  log34b: "RUNNING SCORE, groups 3-4 (totals 81-160), lower half (rows 21-40 of each group):"
};
