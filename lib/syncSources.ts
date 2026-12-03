import * as cheerio from "cheerio";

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
}

const NAME_NORMALIZE: Record<string, string> = {
  'חצי ראשון לציון': 'חזי ראשל״צ',
  'חזי ראשון לציון': 'חזי ראשל״צ',
  'צה"ל ת"א -בית הלוחם ת"א': 'צה״ל תל אביב',
  'כרישי חדרה-ביה"ל חיפה': 'כרישי חדרה',
  "מג'ד אל כרום - על": 'מג׳ד אל כרום',
  'Bet Halochem Beer Sheva': 'בית הלוחם באר שבע',
};

function normalizeTeamName(raw: string): string {
  const trimmed = raw.trim();
  if (NAME_NORMALIZE[trimmed]) return NAME_NORMALIZE[trimmed];
  if (trimmed.includes('עתודה') && trimmed.includes('ספיבק')) return '(עתודה) אלון ספיבק ר״ג';
  return trimmed.replace(/"/g, '״').replace(/'/g, '׳');
}

export async function fetchLogligStandings(leagueId: string): Promise<StandingRow[] | null> {
  try {
    const url = `https://www.loglig.com:2053/LeagueTable/Index?id=${leagueId}&seasonId=1795&union=31`;
    const res = await fetch(url, { next: { revalidate: 14400 }, headers: { "User-Agent": "WheelchairHoopsPortal/1.0" } });
    if (!res.ok) return null;
    const html = await res.text();
    const $ = cheerio.load(html);
    const rows: StandingRow[] = [];

    $("table tbody tr").each((idx, tr) => {
      const cells = $(tr).find("td").map((_, td) => $(td).text().trim()).get();
      if (cells.length < 8) return;
      const name = normalizeTeamName(cells[1] || "");
      const gp = parseInt(cells[2], 10);
      const w = parseInt(cells[3], 10);
      const l = parseInt(cells[4], 10);
      if (!name || Number.isNaN(gp)) return;
      const hasTech = cells.length >= 10;
      const tech = hasTech ? parseInt(cells[5], 10) || 0 : 0;
      const ratioStr = hasTech ? cells[6] : cells[5];
      const pts = parseInt(cells[cells.length - 1], 10) || 0;
      const parts = ratioStr.split(/[-:]/).map(x => parseInt(x.trim(), 10));
      const pf = parts.length === 2 && !Number.isNaN(parts[0]) ? Math.max(parts[0], parts[1]) : 0;
      const pa = parts.length === 2 && !Number.isNaN(parts[1]) ? Math.min(parts[0], parts[1]) : 0;
      rows.push({ id: `${leagueId}_${idx}`, name, gp, w, l, tech, pf, pa, pts });
    });
    return rows.length >= 6 ? rows : null;
  } catch {
    return null;
  }
}

export async function fetchFipicItalyStandings(): Promise<StandingRow[] | null> {
  try {
    const res = await fetch("https://www.federipic.it/attivita-sportiva/campionati/serie-a/classifica-serie-a", {
      next: { revalidate: 14400 },
      headers: { "User-Agent": "WheelchairHoopsPortal/1.0" }
    });
    if (!res.ok) return null;
    const html = await res.text();
    const $ = cheerio.load(html);
    const rows: StandingRow[] = [];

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
      rows.push({ id: `it_${idx}`, name, gp, w, l, pf: Number.isNaN(pf) ? 0 : pf, pa: Number.isNaN(pa) ? 0 : pa, pts });
    });
    return rows.length >= 6 ? rows : null;
  } catch {
    return null;
  }
}
