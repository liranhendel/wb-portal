/**
 * הגדרות העונה במקום אחד בצד השרת. במעבר עונה מעדכנים כאן, ואת הקבוע SEASON בראש הסקריפט ב-public/portal.html.
 * גם המפתחות של העותקים השמורים (lib/snapshots.ts) תלויים בתווית העונה, כך שעונה חדשה מתחילה בלי עותקים מהעונה הקודמת.
 */
export const SEASON = {
  label: "2026/27",
  /** שנת הפתיחה. חודשים ספטמבר עד דצמבר שייכים לה, ינואר עד אוגוסט לשנה שאחריה (תאריכים בלי שנה, איטליה). */
  startYear: 2026,
  /** Loglig: מזהה העונה של כל ליגות איגוד 31 */
  logligSeasonId: "1795",
  logligUnion: "31",
  /** ספרד: עמוד התוצאות של BBK Bilbao BSR. המועדון ממחזר את אותו עמוד גם בעונה החדשה, ולכן הכתובת עדיין 2025-26. */
  spainCalendarUrl: "https://www.bilbaobsr.com/calendar-2025-26-2/",
  /** טורקיה: מזהה הליגה והעונה באתר ההתאחדות, סוף הכתובת של https://www.tbesf.org.tr/tr/<link> */
  turkeyLeagueLink: "2026--2027-2-tsb-super-lig"
} as const;

export const logligQuery = (): string => `seasonId=${SEASON.logligSeasonId}&union=${SEASON.logligUnion}`;
