    // ---- הגנת XSS: כל נתון חיצוני שנכנס ל-innerHTML עובר דרך esc(), וכל כתובת דרך safeUrl() ----
    function esc(v) {
      return String(v ?? '').replace(/[&<>"']/g, ch => (
        { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
      ));
    }
    // כתובת http/https בלבד (כתובת יחסית הופכת למוחלטת). javascript:, data: וכו' מוחלפים במחרוזת ריקה.
    function safeUrl(u) {
      try {
        const t = String(u ?? '').trim();
        if (!t) return '';   // new URL('', base) מחזיר את הבסיס, כלומר את כתובת האתר עצמו
        const x = new URL(t, location.href);
        return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : '';
      } catch (e) { return ''; }
    }
    // הודעת השגיאה של השרת בכניסת מנהל (קוד שגוי / יותר מדי ניסיונות / ניהול לא זמין).
    async function adminAuthError(res) {
      try { const j = await res.json(); if (j && typeof j.error === 'string' && j.error) return j.error; } catch (e) {}
      return 'קוד ניהול שגוי';
    }
    // תצוגה מקדימה של טופס שהועלה: תמונות base64 בלבד.
    function safeImageDataUrl(u) {
      const s = String(u ?? '');
      return /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : '';
    }

    // ===================== העונה: מקום אחד בצד הדפדפן =====================
    // במעבר עונה מעדכנים כאן ובקובץ lib/season.ts בשרת. הנתונים המובנים למטה (LEAGUES, CUP_DATA) הם של העונה הזו.
    const SEASON = { label: '2026/27', logligSeasonId: '1795', logligUnion: '31' };
    const LOGLIG_Q = `seasonId=${SEASON.logligSeasonId}&union=${SEASON.logligUnion}`;

    const LEAGUES = {
      '15751': {
        id: '15751',
        name: 'ליגת העל',
        seasonId: SEASON.logligSeasonId,
        synced: true,
        partialStandings: false,
        lastSync: '03/12/2026',
        tableUrl: `https://loglig.com:2053/LeagueTable/Index?id=15751&${LOGLIG_Q}`,
        scheduleUrl: `https://loglig.com:2053/LeagueTable/Schedules/15751?${LOGLIG_Q}`,
        standings: [
          { id: 's_ilan', name: 'אילן ספיבק רמת גן', gp: 4, w: 4, l: 0, tech: 0, pf: 269, pa: 105, pts: 8 },
          { id: 's_tlv', name: 'בית הלוחם תל-אביב', gp: 4, w: 4, l: 0, tech: 0, pf: 291, pa: 200, pts: 8 },
          { id: 's_sharks', name: 'כרישי חדרה', gp: 4, w: 3, l: 1, tech: 0, pf: 272, pa: 227, pts: 7 },
          { id: 's_lions', name: 'אריות חיפה', gp: 4, w: 2, l: 2, tech: 0, pf: 254, pa: 242, pts: 6 },
          { id: 's_majd', name: 'מג׳ד אל כרום', gp: 3, w: 2, l: 1, tech: 0, pf: 174, pa: 192, pts: 5 },
          { id: 's_idf', name: 'צה״ל תל אביב', gp: 3, w: 1, l: 2, tech: 0, pf: 202, pa: 160, pts: 4 },
          { id: 's_erez', name: 'ארז ספיבק ר״ג', gp: 4, w: 0, l: 4, tech: 0, pf: 140, pa: 309, pts: 4 },
          { id: 's_hezi', name: 'חזי ראשל״צ', gp: 3, w: 0, l: 3, tech: 0, pf: 159, pa: 232, pts: 3 },
          { id: 's_hosen', name: 'חוסן ב״ש', gp: 3, w: 0, l: 2, tech: 1, pf: 83, pa: 177, pts: 2 }
        ],
        results: [
          { id: 'p0', date: '02/12/2026', time: '20:30', home: 'מג׳ד אל כרום', away: 'חזי ראשל״צ', homeScore: 71, awayScore: 60, venue: 'מג׳ד אל כרום', source: "Loglig · מאומת", qHome: [14, 22, 17, 18], qAway: [16, 20, 13, 11] },
          { id: 'p0b', date: '01/12/2026', time: '20:15', home: 'צה״ל תל אביב', away: 'חוסן ב״ש', homeScore: 82, awayScore: 23, venue: 'ביה״ל תל אביב שמואל ברקאי 49', source: "Loglig · מאומת", qHome: null, qAway: null },
          { id: 'p0c', date: '01/12/2026', time: '18:30', home: 'בית הלוחם תל-אביב', away: 'ארז ספיבק ר״ג', homeScore: 80, awayScore: 45, venue: 'ביה״ל תל אביב שמואל ברקאי 49', source: "Loglig · מאומת", qHome: null, qAway: null },
          { id: 'p1', date: '24/11/2026', time: '20:15', home: 'אילן ספיבק רמת גן', away: 'מג׳ד אל כרום', homeScore: 92, awayScore: 39, venue: 'ספיבק רמת גן - רוקח 123 רמת גן', source: "Loglig · מאומת", qHome: [20, 22, 28, 22], qAway: [10, 12, 4, 13] },
          { id: 'p2', date: '24/11/2026', time: '19:15', home: 'כרישי חדרה', away: 'חזי ראשל״צ', homeScore: 74, awayScore: 49, venue: 'עין הים חדרה', source: "Loglig · מאומת", qHome: [18, 20, 19, 17], qAway: [11, 18, 10, 10] },
          { id: 'p3', date: '22/11/2026', time: '20:30', home: 'חוסן ב״ש', away: 'אריות חיפה', homeScore: 60, awayScore: 75, venue: 'חוסן באר שבע - תיכון רגר', source: "Loglig · מאומת", qHome: [15, 6, 23, 16], qAway: [12, 16, 20, 27] },
          { id: 'p4', date: '22/11/2026', time: '19:30', home: 'חזי ראשל״צ', away: 'בית הלוחם תל-אביב', homeScore: 50, awayScore: 87, venue: 'ראשון לציון - אבני החושן 1', source: "Loglig · מאומת", qHome: [16, 6, 13, 15], qAway: [12, 26, 29, 20] },
          { id: 'p5', date: '17/11/2026', time: '20:15', home: 'בית הלוחם תל-אביב', away: 'כרישי חדרה', homeScore: 62, awayScore: 47, venue: 'ביה״ל תל אביב שמואל ברקאי 49', source: "Loglig · מאומת", qHome: [11, 14, 10, 27], qAway: [10, 11, 16, 10] },
          { id: 'p6', date: '17/11/2026', time: '18:30', home: 'אריות חיפה', away: 'ארז ספיבק ר״ג', homeScore: 75, awayScore: 39, venue: 'ביה״ל חיפה - דרך צרפת 101 חיפה', source: "Loglig · מאומת", qHome: [29, 14, 16, 16], qAway: [7, 6, 14, 12] },
          { id: 'p7', date: '10/11/2026', time: '18:30', home: 'אריות חיפה', away: 'אילן ספיבק רמת גן', homeScore: 50, awayScore: 67, venue: 'ביה״ל חיפה - דרך צרפת 101 חיפה', source: "Loglig · מאומת", qHome: [8, 17, 12, 13], qAway: [12, 20, 16, 19] },
          { id: 'p8', date: '10/11/2026', time: '19:30', home: 'כרישי חדרה', away: 'צה״ל תל אביב', homeScore: 75, awayScore: 62, venue: 'עין הים חדרה', source: "Loglig · מאומת", qHome: [22, 9, 20, 24], qAway: [16, 12, 12, 22] },
          { id: 'p9', date: '10/11/2026', time: '19:00', home: 'ארז ספיבק ר״ג', away: 'מג׳ד אל כרום', homeScore: 40, awayScore: 64, venue: 'ספיבק רמת גן - רוקח 123 רמת גן', source: "Loglig · מאומת", qHome: [15, 6, 10, 9], qAway: [16, 18, 15, 15] },
          { id: 'p10', date: '08/11/2026', time: '20:00', home: 'חוסן ב״ש', away: 'אילן ספיבק רמת גן', homeScore: 0, awayScore: 20, venue: 'חוסן באר שבע', source: "Loglig · טכני (אין פירוט רבעים)", qHome: null, qAway: null },
          { id: 'p11', date: '03/11/2026', time: '20:00', home: 'אילן ספיבק רמת גן', away: 'ארז ספיבק ר״ג', homeScore: 90, awayScore: 16, venue: 'ספיבק רמת גן - רוקח 123 רמת גן', source: "Loglig · מאומת", qHome: [27, 17, 20, 26], qAway: [6, 2, 4, 4] },
          { id: 'p12', date: '03/11/2026', time: '19:30', home: 'צה״ל תל אביב', away: 'בית הלוחם תל-אביב', homeScore: 58, awayScore: 62, venue: 'ביה״ל תל אביב שמואל ברקאי 49', source: "Loglig · מאומת", qHome: [14, 10, 17, 17], qAway: [16, 16, 13, 17] },
          { id: 'p13', date: '03/11/2026', time: '18:30', home: 'אריות חיפה', away: 'כרישי חדרה', homeScore: 54, awayScore: 76, venue: 'ביה״ל חיפה - דרך צרפת 101 חיפה', source: "Loglig · מאומת", qHome: [22, 8, 10, 14], qAway: [23, 23, 15, 15] }
        ],
        upcoming: [
          { date: '06/12/2026', time: '19:15', home: 'צה״ל תל אביב', away: 'חזי ראשל״צ', venue: 'ביה״ל תל אביב שמואל ברקאי 49' },
          { date: '06/12/2026', time: '20:30', home: 'חוסן ב״ש', away: 'בית הלוחם תל-אביב', venue: 'חוסן באר שבע - תיכון רגר' },
          { date: '08/12/2026', time: '18:30', home: 'אילן ספיבק רמת גן', away: 'צה״ל תל אביב', venue: 'ספיבק רמת גן - רוקח 123' },
          { date: '08/12/2026', time: '20:15', home: 'ארז ספיבק ר״ג', away: 'כרישי חדרה', venue: 'ספיבק רמת גן - רוקח 123' },
          { date: '09/12/2026', time: '20:30', home: 'מג׳ד אל כרום', away: 'אריות חיפה', venue: 'מג׳ד אל כרום' },
          { date: '13/12/2026', time: '21:00', home: 'חזי ראשל״צ', away: 'אריות חיפה', venue: 'ראשון לציון - אבני החושן 1' },
          { date: '27/12/2026', time: '19:30', home: 'ארז ספיבק ר״ג', away: 'צה״ל תל אביב', venue: 'ספיבק רמת גן - רוקח 123' },
          { date: '06/01/2027', time: '20:00', home: 'חוסן ב״ש', away: 'מג׳ד אל כרום', venue: 'חוסן באר שבע - תיכון רגר' }
        ]
      },
      '15752': {
        id: '15752',
        name: 'ליגה לאומית א׳',
        seasonId: SEASON.logligSeasonId,
        synced: true,
        partialStandings: false,
        lastSync: '30/11/2026',
        tableUrl: `https://www.loglig.com:2053/LeagueTable/Index?id=15752&${LOGLIG_Q}`,
        scheduleUrl: `https://www.loglig.com:2053/LeagueTable/Schedules/15752?${LOGLIG_Q}`,
        standings: [
          { id: 'u23', name: '(עתודה) אלון ספיבק ר״ג', gp: 5, w: 5, l: 0, pf: 275, pa: 216, pts: 10 },
          { id: 'ihf', name: 'אילן חיפה', gp: 5, w: 3, l: 2, pf: 239, pa: 242, pts: 8 },
          { id: 'yng', name: 'צעירים לאומית א', gp: 4, w: 3, l: 1, pf: 196, pa: 137, pts: 7 },
          { id: 'tlv', name: 'ביה״ל תל אביב א', gp: 4, w: 3, l: 1, pf: 219, pa: 189, pts: 7 },
          { id: 'adi', name: 'עדי נגב - נחלת ערן', gp: 4, w: 3, l: 1, pf: 214, pa: 201, pts: 7 },
          { id: 'arv', name: 'ערבה ספיבק ר״ג', gp: 4, w: 1, l: 3, pf: 210, pa: 217, pts: 5 },
          { id: 'jer', name: 'בית הלוחם ירושלים', gp: 4, w: 1, l: 3, pf: 188, pa: 221, pts: 5 },
          { id: 'bhf', name: 'בית הלוחם חיפה', gp: 4, w: 1, l: 3, pf: 165, pa: 200, pts: 5 },
          { id: 'kbl', name: 'כאבול', gp: 4, w: 1, l: 3, pf: 159, pa: 214, pts: 5 },
          { id: 'idf', name: 'צה״ל ת״א -א', gp: 4, w: 0, l: 4, pf: 163, pa: 191, pts: 4 }
        ],
        results: [{"id": "a10", "round": 2, "date": "29/11/2026", "time": "20:15", "home": "בית הלוחם ירושלים", "away": "צעירים לאומית א", "homeScore": 55, "awayScore": 54, "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים", "source": "Loglig · מאומת", "qHome": [10, 14, 12, 19], "qAway": [15, 14, 12, 13]}, {"id": "a21", "round": 5, "date": "29/11/2026", "time": "20:00", "home": "אילן חיפה", "away": "(עתודה) אלון ספיבק ר״ג", "homeScore": 46, "awayScore": 56, "venue": "אילן חיפה-גורדוניה 7 קרית חיים", "source": "Loglig · מאומת", "qHome": [12, 13, 11, 10], "qAway": [12, 14, 20, 10]}, {"id": "a20", "round": 4, "date": "26/11/2026", "time": "18:00", "home": "בית הלוחם חיפה", "away": "כאבול", "homeScore": 52, "awayScore": 44, "venue": "ביה\"ל חיפה- דרך צרפת 101 חיפה", "source": "Loglig · מאומת", "qHome": [10, 13, 13, 16], "qAway": [14, 10, 9, 11]}, {"id": "a19", "round": 4, "date": "25/11/2026", "time": "20:15", "home": "ביה״ל תל אביב א", "away": "אילן חיפה", "homeScore": 63, "awayScore": 44, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [10, 20, 15, 18], "qAway": [12, 9, 15, 8]}, {"id": "a18", "round": 4, "date": "25/11/2026", "time": "18:30", "home": "צה״ל ת״א -א", "away": "צעירים לאומית א", "homeScore": 39, "awayScore": 43, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [4, 13, 10, 12], "qAway": [10, 11, 9, 13]}, {"id": "a17", "round": 4, "date": "22/11/2026", "time": "19:00", "home": "ערבה ספיבק ר״ג", "away": "עדי נגב - נחלת ערן", "homeScore": 69, "awayScore": 54, "venue": "ספיבק רמת גן-רוקח 123 רמת גן", "source": "Loglig · מאומת", "qHome": [15, 25, 14, 15], "qAway": [14, 10, 15, 15]}, {"id": "a15", "round": 3, "date": "18/11/2026", "time": "21:15", "home": "כאבול", "away": "בית הלוחם ירושלים", "homeScore": 60, "awayScore": 58, "venue": "כאבול", "source": "Loglig · מאומת", "qHome": [12, 18, 19, 11], "qAway": [12, 16, 14, 16]}, {"id": "a14", "round": 3, "date": "18/11/2026", "time": "20:15", "home": "צעירים לאומית א", "away": "בית הלוחם חיפה", "homeScore": 47, "awayScore": 22, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [6, 19, 8, 14], "qAway": [4, 5, 9, 4]}, {"id": "a13", "round": 3, "date": "18/11/2026", "time": "18:30", "home": "ביה״ל תל אביב א", "away": "(עתודה) אלון ספיבק ר״ג", "homeScore": 52, "awayScore": 53, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [6, 19, 14, 13], "qAway": [14, 18, 10, 11]}, {"id": "a12", "round": 3, "date": "17/11/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "צה״ל ת״א -א", "homeScore": 55, "awayScore": 54, "venue": "עדי נגב - נחלת ערן", "source": "Loglig · מאומת", "qHome": [8, 15, 15, 17], "qAway": [12, 13, 10, 19]}, {"id": "a11", "round": 3, "date": "15/11/2026", "time": "20:00", "home": "אילן חיפה", "away": "ערבה ספיבק ר״ג", "homeScore": 51, "awayScore": 45, "venue": "אילן חיפה-גורדוניה 7 קרית חיים", "source": "Loglig · מאומת", "qHome": [12, 10, 13, 16], "qAway": [12, 12, 10, 11]}, {"id": "a8", "round": 2, "date": "12/11/2026", "time": "19:00", "home": "(עתודה) אלון ספיבק ר״ג", "away": "כאבול", "homeScore": 52, "awayScore": 34, "venue": "ספיבק רמת גן-רוקח 123 רמת גן", "source": "Loglig · מאומת", "qHome": [22, 16, 9, 5], "qAway": [2, 9, 5, 18]}, {"id": "a9", "round": 2, "date": "12/11/2026", "time": "19:00", "home": "בית הלוחם חיפה", "away": "עדי נגב - נחלת ערן", "homeScore": 43, "awayScore": 57, "venue": "ביה\"ל חיפה- דרך צרפת 101 חיפה", "source": "Loglig · מאומת", "qHome": [15, 12, 6, 10], "qAway": [10, 14, 18, 15]}, {"id": "a7", "round": 2, "date": "11/11/2026", "time": "19:00", "home": "צה״ל ת״א -א", "away": "אילן חיפה", "homeScore": 30, "awayScore": 46, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [12, 0, 12, 6], "qAway": [14, 13, 5, 14]}, {"id": "a16", "round": 4, "date": "09/11/2026", "time": "21:00", "home": "(עתודה) אלון ספיבק ר״ג", "away": "בית הלוחם ירושלים", "homeScore": 59, "awayScore": 40, "venue": "ספיבק רמת גן-רוקח 123 רמת גן", "source": "Loglig · מאומת", "qHome": [15, 17, 9, 18], "qAway": [11, 12, 10, 7]}, {"id": "a5", "round": 1, "date": "09/11/2026", "time": "18:15", "home": "ביה״ל תל אביב א", "away": "צה״ל ת״א -א", "homeScore": 47, "awayScore": 40, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [10, 12, 11, 14], "qAway": [14, 10, 8, 8]}, {"id": "a6", "round": 2, "date": "08/11/2026", "time": "20:00", "home": "ערבה ספיבק ר״ג", "away": "ביה״ל תל אביב א", "homeScore": 52, "awayScore": 57, "venue": "ספיבק רמת גן-רוקח 123 רמת גן", "source": "Loglig · מאומת", "qHome": [8, 6, 15, 23], "qAway": [13, 16, 14, 14]}, {"id": "a4", "round": 1, "date": "05/11/2026", "time": "20:00", "home": "אילן חיפה", "away": "בית הלוחם חיפה", "homeScore": 52, "awayScore": 48, "venue": "אילן חיפה-גורדוניה 7 קרית חיים", "source": "Loglig · מאומת", "qHome": [12, 15, 7, 18], "qAway": [9, 8, 18, 13]}, {"id": "a3", "round": 1, "date": "04/11/2026", "time": "18:30", "home": "צעירים לאומית א", "away": "כאבול", "homeScore": 52, "awayScore": 21, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [17, 10, 7, 18], "qAway": [0, 9, 5, 7]}, {"id": "a2", "round": 1, "date": "03/11/2026", "time": "20:00", "home": "עדי נגב - נחלת ערן", "away": "בית הלוחם ירושלים", "homeScore": 48, "awayScore": 35, "venue": "עדי נגב - נחלת ערן", "source": "Loglig · מאומת", "qHome": [10, 14, 10, 14], "qAway": [7, 7, 11, 10]}, {"id": "a1", "round": 1, "date": "01/11/2026", "time": "19:00", "home": "ערבה ספיבק ר״ג", "away": "(עתודה) אלון ספיבק ר״ג", "homeScore": 44, "awayScore": 55, "venue": "ספיבק רמת גן-רוקח 123 רמת גן", "source": "Loglig · מאומת", "qHome": [6, 18, 8, 12], "qAway": [10, 15, 11, 19]}],
        upcoming: [{"round": 5, "date": "01/12/2026", "time": "20:00", "home": "עדי נגב - נחלת ערן", "away": "ביה״ל תל אביב א", "venue": "עדי נגב - נחלת ערן"}, {"round": 5, "date": "01/12/2026", "time": "20:15", "home": "בית הלוחם ירושלים", "away": "בית הלוחם חיפה", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 5, "date": "02/12/2026", "time": "18:30", "home": "צעירים לאומית א", "away": "ערבה ספיבק ר״ג", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 6, "date": "06/12/2026", "time": "19:00", "home": "ערבה ספיבק ר״ג", "away": "כאבול", "venue": "ספיבק רמת גן-רוקח 123 רמת גן"}, {"round": 6, "date": "06/12/2026", "time": "20:45", "home": "(עתודה) אלון ספיבק ר״ג", "away": "בית הלוחם חיפה", "venue": "ספיבק רמת גן-רוקח 123 רמת גן"}, {"round": 6, "date": "09/12/2026", "time": "18:30", "home": "ביה״ל תל אביב א", "away": "צעירים לאומית א", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 6, "date": "09/12/2026", "time": "20:15", "home": "צה״ל ת״א -א", "away": "בית הלוחם ירושלים", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 6, "date": "10/12/2026", "time": "20:00", "home": "אילן חיפה", "away": "עדי נגב - נחלת ערן", "venue": "אילן חיפה-גורדוניה 7 קרית חיים"}, {"round": 7, "date": "13/12/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "(עתודה) אלון ספיבק ר״ג", "venue": "עדי נגב - נחלת ערן"}, {"round": 7, "date": "15/12/2026", "time": "20:15", "home": "בית הלוחם ירושלים", "away": "ערבה ספיבק ר״ג", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 7, "date": "16/12/2026", "time": "21:15", "home": "כאבול", "away": "ביה״ל תל אביב א", "venue": "כאבול"}, {"round": 7, "date": "17/12/2026", "time": "18:00", "home": "בית הלוחם חיפה", "away": "צה״ל ת״א -א", "venue": "ביה\"ל חיפה- דרך צרפת 101 חיפה"}, {"round": 8, "date": "20/12/2026", "time": "19:00", "home": "ערבה ספיבק ר״ג", "away": "בית הלוחם חיפה", "venue": "ספיבק רמת גן-רוקח 123 רמת גן"}, {"round": 8, "date": "20/12/2026", "time": "20:00", "home": "אילן חיפה", "away": "כאבול", "venue": "אילן חיפה-גורדוניה 7 קרית חיים"}, {"round": 5, "date": "22/12/2026", "time": "20:30", "home": "כאבול", "away": "צה״ל ת״א -א", "venue": "כאבול"}, {"round": 7, "date": "23/12/2026", "time": "18:30", "home": "צעירים לאומית א", "away": "אילן חיפה", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 8, "date": "23/12/2026", "time": "20:15", "home": "ביה״ל תל אביב א", "away": "בית הלוחם ירושלים", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 8, "date": "24/12/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "צעירים לאומית א", "venue": "עדי נגב - נחלת ערן"}, {"round": 8, "date": "24/12/2026", "time": "20:00", "home": "(עתודה) אלון ספיבק ר״ג", "away": "צה״ל ת״א -א", "venue": "ספיבק רמת גן-רוקח 123 רמת גן"}, {"round": 9, "date": "27/12/2026", "time": "20:15", "home": "בית הלוחם ירושלים", "away": "אילן חיפה", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 9, "date": "29/12/2026", "time": "20:30", "home": "כאבול", "away": "עדי נגב - נחלת ערן", "venue": "כאבול"}, {"round": 9, "date": "30/12/2026", "time": "18:30", "home": "צה״ל ת״א -א", "away": "ערבה ספיבק ר״ג", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 9, "date": "30/12/2026", "time": "20:15", "home": "צעירים לאומית א", "away": "(עתודה) אלון ספיבק ר״ג", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 9, "date": "31/12/2026", "time": "18:00", "home": "בית הלוחם חיפה", "away": "ביה״ל תל אביב א", "venue": "ביה\"ל חיפה- דרך צרפת 101 חיפה"}]
      },
      '15753': {
        id: '15753',
        name: 'ליגה לאומית ב׳',
        seasonId: SEASON.logligSeasonId,
        synced: true,
        partialStandings: false,
        lastSync: '30/11/2026',
        tableUrl: `https://loglig.com:2053/LeagueTable/Index?id=15753&${LOGLIG_Q}`,
        scheduleUrl: `https://loglig.com:2053/LeagueTable/Schedules/15753?${LOGLIG_Q}`,
        standings: [
          { id: 'b_golan', name: 'הגולן- ביה״ל חיפה', gp: 4, w: 4, l: 0, pf: 241, pa: 130, pts: 8 },
          { id: 'b_shl', name: 'שלום ראשל״צ', gp: 4, w: 4, l: 0, pf: 203, pa: 141, pts: 8 },
          { id: 'b_bs', name: 'בית הלוחם באר שבע', gp: 5, w: 3, l: 2, pf: 252, pa: 193, pts: 8 },
          { id: 'b_yng', name: 'צעירים ב ביה״ל ת״א', gp: 4, w: 3, l: 1, pf: 205, pa: 124, pts: 7 },
          { id: 'b_krm', name: 'כרמיאל', gp: 4, w: 2, l: 2, pf: 174, pa: 190, pts: 6 },
          { id: 'b_ash', name: 'נשים ביה״ל אשדוד', gp: 5, w: 1, l: 4, pf: 127, pa: 241, pts: 6 },
          { id: 'b_shm', name: 'ב.הלוחם ים -שומר החומות', gp: 3, w: 2, l: 1, pf: 143, pa: 94, pts: 5 },
          { id: 'b_jer', name: 'בית הלוחם ירושלים', gp: 4, w: 1, l: 3, pf: 119, pa: 194, pts: 5 },
          { id: 'b_adi', name: 'עדי נגב - נחלת ערן', gp: 4, w: 0, l: 4, pf: 114, pa: 178, pts: 4 },
          { id: 'b_hsn', name: 'חוסן באר שבע', gp: 3, w: 0, l: 3, pf: 73, pa: 166, pts: 3 }
        ],
        results: [{"id": "b21", "round": 5, "date": "29/11/2026", "time": "18:30", "home": "נשים ביה״ל אשדוד", "away": "בית הלוחם באר שבע", "homeScore": 29, "awayScore": 49, "venue": "ביה\"ל אשדוד", "source": "Loglig · ללא פירוט רבעים", "qHome": null, "qAway": null}, {"id": "b19", "round": 4, "date": "26/11/2026", "time": "19:30", "home": "עדי נגב - נחלת ערן", "away": "שלום ראשל״צ", "homeScore": 29, "awayScore": 53, "venue": "עדי נגב - נחלת ערן", "source": "Loglig · מאומת", "qHome": [10, 6, 5, 8], "qAway": [12, 13, 13, 15]}, {"id": "b18", "round": 4, "date": "25/11/2026", "time": "19:45", "home": "הגולן- ביה״ל חיפה", "away": "נשים ביה״ל אשדוד", "homeScore": 59, "awayScore": 30, "venue": "אולם נטור", "source": "Loglig · מאומת", "qHome": [12, 22, 14, 11], "qAway": [14, 4, 4, 8]}, {"id": "b17", "round": 4, "date": "23/11/2026", "time": "20:30", "home": "בית הלוחם באר שבע", "away": "בית הלוחם ירושלים", "homeScore": 56, "awayScore": 32, "venue": "ביה\"ל באר שבע-בן ציון כרמל 9 באר שבע", "source": "Loglig · Q5 באתר", "qHome": [11, 26, 10, 3, 6], "qAway": [12, 2, 6, 6, 6]}, {"id": "b16", "round": 4, "date": "23/11/2026", "time": "19:30", "home": "כרמיאל", "away": "צעירים ב ביה״ל ת״א", "homeScore": 46, "awayScore": 48, "venue": "אולם ע\"ש רבין רח' חטיבת יפתח 200 כרמיאל", "source": "Loglig · הארכה (Q5)", "qHome": [10, 15, 6, 7, 8], "qAway": [8, 8, 11, 11, 10]}, {"id": "b10", "round": 2, "date": "19/11/2026", "time": "19:00", "home": "חוסן באר שבע", "away": "כרמיאל", "homeScore": 30, "awayScore": 45, "venue": "חוסן באר שבע-תיכון רגר -נפתלי הרץ אימבר", "source": "Loglig · מאומת", "qHome": [6, 4, 8, 12], "qAway": [16, 14, 5, 10]}, {"id": "b15", "round": 3, "date": "19/11/2026", "time": "18:00", "home": "בית הלוחם ירושלים", "away": "הגולן- ביה״ל חיפה", "homeScore": 20, "awayScore": 57, "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים", "source": "Loglig · מאומת", "qHome": [6, 1, 8, 5], "qAway": [10, 21, 13, 13]}, {"id": "b14", "round": 3, "date": "18/11/2026", "time": "19:30", "home": "חוסן באר שבע", "away": "צעירים ב ביה״ל ת״א", "homeScore": 14, "awayScore": 65, "venue": "חוסן באר שבע-תיכון רגר -נפתלי הרץ אימבר", "source": "Loglig · מאומת", "qHome": [2, 8, 0, 4], "qAway": [19, 14, 18, 14]}, {"id": "b13", "round": 3, "date": "16/11/2026", "time": "20:30", "home": "בית הלוחם באר שבע", "away": "כרמיאל", "homeScore": 47, "awayScore": 49, "venue": "ביה\"ל באר שבע-בן ציון כרמל 9 באר שבע", "source": "Loglig · מאומת", "qHome": [17, 8, 10, 12], "qAway": [12, 13, 11, 13]}, {"id": "b12", "round": 3, "date": "15/11/2026", "time": "19:30", "home": "שלום ראשל״צ", "away": "ב.הלוחם ים -שומר החומות", "homeScore": 49, "awayScore": 40, "venue": "ראשון לציון-אבני החושן 1 ראשון לציון", "source": "Loglig · מאומת", "qHome": [8, 12, 8, 21], "qAway": [7, 13, 12, 8]}, {"id": "b11", "round": 3, "date": "15/11/2026", "time": "18:30", "home": "נשים ביה״ל אשדוד", "away": "עדי נגב - נחלת ערן", "homeScore": 33, "awayScore": 32, "venue": "ביה\"ל אשדוד", "source": "Loglig · מאומת", "qHome": [8, 6, 7, 12], "qAway": [5, 8, 11, 8]}, {"id": "b9", "round": 2, "date": "11/11/2026", "time": "19:45", "home": "הגולן- ביה״ל חיפה", "away": "בית הלוחם באר שבע", "homeScore": 60, "awayScore": 46, "venue": "אולם נטור", "source": "Loglig · מאומת", "qHome": [14, 18, 12, 16], "qAway": [16, 8, 7, 15]}, {"id": "b8", "round": 2, "date": "10/11/2026", "time": "18:30", "home": "ב.הלוחם ים -שומר החומות", "away": "נשים ביה״ל אשדוד", "homeScore": 52, "awayScore": 16, "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים", "source": "Loglig · מאומת", "qHome": [10, 14, 12, 16], "qAway": [2, 7, 3, 4]}, {"id": "b7", "round": 2, "date": "08/11/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "בית הלוחם ירושלים", "homeScore": 30, "awayScore": 38, "venue": "עדי נגב - נחלת ערן", "source": "Loglig · מאומת", "qHome": [7, 7, 6, 10], "qAway": [12, 11, 4, 11]}, {"id": "b5", "round": 1, "date": "05/11/2026", "time": "18:00", "home": "בית הלוחם ירושלים", "away": "ב.הלוחם ים -שומר החומות", "homeScore": 29, "awayScore": 51, "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים", "source": "Loglig · מאומת", "qHome": [2, 8, 11, 8], "qAway": [14, 11, 8, 18]}, {"id": "b6", "round": 2, "date": "04/11/2026", "time": "20:15", "home": "צעירים ב ביה״ל ת״א", "away": "שלום ראשל״צ", "homeScore": 43, "awayScore": 45, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [6, 7, 11, 19], "qAway": [7, 12, 12, 14]}, {"id": "b4", "round": 1, "date": "04/11/2026", "time": "19:45", "home": "הגולן- ביה״ל חיפה", "away": "כרמיאל", "homeScore": 65, "awayScore": 34, "venue": "אולם נטור", "source": "Loglig · מאומת", "qHome": [16, 20, 14, 15], "qAway": [4, 10, 9, 11]}, {"id": "b3", "round": 1, "date": "02/11/2026", "time": "20:30", "home": "בית הלוחם באר שבע", "away": "עדי נגב - נחלת ערן", "homeScore": 54, "awayScore": 23, "venue": "ביה\"ל באר שבע-בן ציון כרמל 9 באר שבע", "source": "Loglig · מאומת", "qHome": [9, 14, 10, 21], "qAway": [1, 4, 9, 9]}, {"id": "b2", "round": 1, "date": "01/11/2026", "time": "19:45", "home": "צעירים ב ביה״ל ת״א", "away": "נשים ביה״ל אשדוד", "homeScore": 49, "awayScore": 19, "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב", "source": "Loglig · מאומת", "qHome": [12, 8, 14, 15], "qAway": [2, 5, 9, 3]}, {"id": "b1", "round": 1, "date": "01/11/2026", "time": "19:30", "home": "שלום ראשל״צ", "away": "חוסן באר שבע", "homeScore": 56, "awayScore": 29, "venue": "ראשון לציון-אבני החושן 1 ראשון לציון", "source": "Loglig · מאומת", "qHome": [16, 22, 4, 14], "qAway": [12, 2, 6, 9]}],
        upcoming: [{"round": 5, "date": "02/12/2026", "time": "20:15", "home": "צעירים ב ביה״ל ת״א", "away": "ב.הלוחם ים -שומר החומות", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 5, "date": "02/12/2026", "time": "20:30", "home": "חוסן באר שבע", "away": "עדי נגב - נחלת ערן", "venue": "חוסן באר שבע-תיכון רגר -נפתלי הרץ אימבר"}, {"round": 5, "date": "03/12/2026", "time": "18:00", "home": "בית הלוחם ירושלים", "away": "כרמיאל", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 6, "date": "06/12/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "צעירים ב ביה״ל ת״א", "venue": "עדי נגב - נחלת ערן"}, {"round": 6, "date": "07/12/2026", "time": "19:30", "home": "כרמיאל", "away": "ב.הלוחם ים -שומר החומות", "venue": "אולם ע\"ש רבין רח' חטיבת יפתח 200 כרמיאל"}, {"round": 6, "date": "07/12/2026", "time": "20:30", "home": "בית הלוחם באר שבע", "away": "שלום ראשל״צ", "venue": "ביה\"ל באר שבע-בן ציון כרמל 9 באר שבע"}, {"round": 6, "date": "09/12/2026", "time": "19:45", "home": "הגולן- ביה״ל חיפה", "away": "חוסן באר שבע", "venue": "אולם נטור"}, {"round": 6, "date": "10/12/2026", "time": "18:00", "home": "בית הלוחם ירושלים", "away": "נשים ביה״ל אשדוד", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 7, "date": "13/12/2026", "time": "18:30", "home": "נשים ביה״ל אשדוד", "away": "כרמיאל", "venue": "ביה\"ל אשדוד"}, {"round": 7, "date": "13/12/2026", "time": "19:30", "home": "שלום ראשל״צ", "away": "בית הלוחם ירושלים", "venue": "ראשון לציון-אבני החושן 1 ראשון לציון"}, {"round": 7, "date": "15/12/2026", "time": "18:30", "home": "ב.הלוחם ים -שומר החומות", "away": "עדי נגב - נחלת ערן", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 7, "date": "16/12/2026", "time": "20:15", "home": "צעירים ב ביה״ל ת״א", "away": "הגולן- ביה״ל חיפה", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 7, "date": "16/12/2026", "time": "20:30", "home": "חוסן באר שבע", "away": "בית הלוחם באר שבע", "venue": "חוסן באר שבע-תיכון רגר -נפתלי הרץ אימבר"}, {"round": 4, "date": "17/12/2026", "time": "18:00", "home": "ב.הלוחם ים -שומר החומות", "away": "חוסן באר שבע", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 8, "date": "20/12/2026", "time": "18:30", "home": "נשים ביה״ל אשדוד", "away": "שלום ראשל״צ", "venue": "ביה\"ל אשדוד"}, {"round": 8, "date": "21/12/2026", "time": "19:45", "home": "הגולן- ביה״ל חיפה", "away": "ב.הלוחם ים -שומר החומות", "venue": "אולם נטור"}, {"round": 8, "date": "21/12/2026", "time": "20:30", "home": "בית הלוחם באר שבע", "away": "צעירים ב ביה״ל ת״א", "venue": "ביה\"ל באר שבע-בן ציון כרמל 9 באר שבע"}, {"round": 8, "date": "23/12/2026", "time": "19:30", "home": "כרמיאל", "away": "עדי נגב - נחלת ערן", "venue": "אולם ע\"ש רבין רח' חטיבת יפתח 200 כרמיאל"}, {"round": 8, "date": "24/12/2026", "time": "18:00", "home": "בית הלוחם ירושלים", "away": "חוסן באר שבע", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 9, "date": "27/12/2026", "time": "18:30", "home": "ב.הלוחם ים -שומר החומות", "away": "בית הלוחם באר שבע", "venue": "ביה\"ל ירושלים-יצחק מודעי 1 ירושלים"}, {"round": 9, "date": "27/12/2026", "time": "19:00", "home": "עדי נגב - נחלת ערן", "away": "הגולן- ביה״ל חיפה", "venue": "עדי נגב - נחלת ערן"}, {"round": 9, "date": "27/12/2026", "time": "19:30", "home": "שלום ראשל״צ", "away": "כרמיאל", "venue": "ראשון לציון-אבני החושן 1 ראשון לציון"}, {"round": 9, "date": "28/12/2026", "time": "18:15", "home": "צעירים ב ביה״ל ת״א", "away": "בית הלוחם ירושלים", "venue": "ביה\"ל תל אביב שמואל ברקאי 49 תל אביב"}, {"round": 5, "date": "30/12/2026", "time": "19:30", "home": "שלום ראשל״צ", "away": "הגולן- ביה״ל חיפה", "venue": "ראשון לציון-אבני החושן 1 ראשון לציון"}, {"round": 9, "date": "30/12/2026", "time": "20:30", "home": "חוסן באר שבע", "away": "נשים ביה״ל אשדוד", "venue": "חוסן באר שבע-תיכון רגר -נפתלי הרץ אימבר"}]
      }
    };



    // ===================== VERIFIED 2026/27 EUROPEAN TOP LEAGUES =====================
    LEAGUES['ES_SL'] = {
      id: 'ES_SL',
      country: 'ES',
      name: 'SuperLiga BSR — בית A',
      seasonId: SEASON.label,
      synced: true,
      lastSync: '03/12/2026',
      sourceName: 'BBK Bilbao BSR',
      // הקישורים מובילים לאתר הרשמי של BSR España. הנתונים עצמם נמשכים מאתר BBK Bilbao BSR,
      // כי נתוני האתר הרשמי (אפליקציית Scored) לא פתוחים לגישה מבחוץ.
      tableUrl: 'https://www.bsrespana.es/bsr-competiciones/',
      scheduleUrl: 'https://www.bsrespana.es/bsr-competiciones/',
      standings: [
        { id: 'es_alb', name: 'BSR AMIAB ALBACETE', gp: 6, w: 6, l: 0, pf: 472, pa: 360, pts: 12 },
        { id: 'es_ilu', name: 'CD ILUNION', gp: 6, w: 5, l: 1, pf: 501, pa: 386, pts: 11 },
        { id: 'es_ami', name: 'AMIVEL REYES GUTIÉRREZ', gp: 6, w: 5, l: 1, pf: 441, pa: 354, pts: 11 },
        { id: 'es_bil', name: 'BBK BILBAO BSR', gp: 6, w: 3, l: 3, pf: 408, pa: 411, pts: 9 },
        { id: 'es_ali', name: 'FUNDACION ALIADOS', gp: 6, w: 3, l: 3, pf: 435, pa: 446, pts: 9 },
        { id: 'es_eco', name: 'ECONY GRAN CANARIA', gp: 6, w: 2, l: 4, pf: 395, pa: 464, pts: 8 },
        { id: 'es_jov', name: 'MENARINI JOVENTUT', gp: 6, w: 0, l: 6, pf: 382, pa: 452, pts: 6 },
        { id: 'es_mid', name: 'MIDEBA EXTREMADURA', gp: 6, w: 0, l: 6, pf: 305, pa: 466, pts: 6 }
      ],
      results: [
        { id: 'es1', round: 6, date: '21/11/2026', time: '', home: 'BSR AMIAB ALBACETE', away: 'BBK BILBAO BSR', homeScore: 84, awayScore: 63, venue: 'Pabellón Lepanto', source: 'BSR España · מחזור 6', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=jKEDOForenI' },
        { id: 'es2', round: 6, date: '21/11/2026', time: '', home: 'MENARINI JOVENTUT', away: 'CD ILUNION', homeScore: 79, awayScore: 90, venue: 'Palau Olímpic de Badalona', source: 'BSR España · מחזור 6', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=aF1Q78e-nFs' },
        { id: 'es3', round: 6, date: '21/11/2026', time: '', home: 'AMIVEL REYES GUTIÉRREZ', away: 'ECONY GRAN CANARIA', homeScore: 88, awayScore: 59, venue: 'Pabellón Vélez Málaga', source: 'BSR España · מחזור 6', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=opxSq5MA9Z4' },
        { id: 'es4', round: 6, date: '21/11/2026', time: '', home: 'FUNDACION ALIADOS', away: 'MIDEBA EXTREMADURA', homeScore: 82, awayScore: 50, venue: 'Pabellón Pilar Fernández Valderrama', source: 'BSR España · מחזור 6', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=dmqVjvqfMP4' },
        { id: 'es5', round: 5, date: '14/11/2026', time: '', home: 'ECONY GRAN CANARIA', away: 'CD ILUNION', homeScore: 62, awayScore: 83, venue: 'Ciudad Deportiva Gran Canaria', source: 'BSR España · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=W8uC1KLfrus' },
        { id: 'es6', round: 5, date: '14/11/2026', time: '', home: 'MENARINI JOVENTUT', away: 'FUNDACION ALIADOS', homeScore: 69, awayScore: 76, venue: 'Palau Olímpic de Badalona', source: 'BSR España · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=ls5dRDrzi2k' },
        { id: 'es7', round: 5, date: '14/11/2026', time: '', home: 'BBK BILBAO BSR', away: 'AMIVEL REYES GUTIÉRREZ', homeScore: 64, awayScore: 71, venue: 'Polideportivo de Txurdinaga', source: 'BSR España · מחזור 5', qHome: null, qAway: null },
        { id: 'es8', round: 5, date: '14/11/2026', time: '', home: 'MIDEBA EXTREMADURA', away: 'BSR AMIAB ALBACETE', homeScore: 50, awayScore: 83, venue: 'Pabellón Nuria Cabanillas', source: 'BSR España · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=XD6XC_-5cts' },
        { id: 'es9', round: 4, date: '07/11/2026', time: '', home: 'BSR AMIAB ALBACETE', away: 'FUNDACION ALIADOS', homeScore: 85, awayScore: 63, venue: 'Pabellón Lepanto', source: 'BSR España · מחזור 4', qHome: null, qAway: null },
        { id: 'es10', round: 4, date: '07/11/2026', time: '', home: 'CD ILUNION', away: 'BBK BILBAO BSR', homeScore: 78, awayScore: 64, venue: 'Pabellón Canal de Isabel II', source: 'BSR España · מחזור 4', qHome: null, qAway: null },
        { id: 'es11', round: 4, date: '07/11/2026', time: '', home: 'AMIVEL REYES GUTIÉRREZ', away: 'MIDEBA EXTREMADURA', homeScore: 70, awayScore: 41, venue: 'Pabellón Vélez Málaga', source: 'BSR España · מחזור 4', qHome: null, qAway: null },
        { id: 'es12', round: 4, date: '07/11/2026', time: '19:00', home: 'ECONY GRAN CANARIA', away: 'MENARINI JOVENTUT', homeScore: 75, awayScore: 67, venue: 'Ciudad Deportiva Gran Canaria', source: 'BSR España · מחזור 4', qHome: null, qAway: null },
        { id: 'es13', round: 1, date: '02/11/2026', time: '17:00', home: 'BSR AMIAB ALBACETE', away: 'CD ILUNION', homeScore: 65, awayScore: 61, venue: 'Pabellón Lepanto', source: 'BSR España · מחזור 1 (דחוי)', qHome: [17, 19, 16, 13], qAway: [10, 22, 14, 15] },
        { id: 'es14', round: 3, date: '31/10/2026', time: '16:00', home: 'MENARINI JOVENTUT', away: 'BSR AMIAB ALBACETE', homeScore: 54, awayScore: 79, venue: 'Palau Olímpic de Badalona', source: 'BSR España · מחזור 3', qHome: null, qAway: null },
        { id: 'es15', round: 3, date: '31/10/2026', time: '', home: 'FUNDACION ALIADOS', away: 'AMIVEL REYES GUTIÉRREZ', homeScore: 66, awayScore: 80, venue: 'Pabellón Pilar Fernández Valderrama', source: 'BSR España · מחזור 3', qHome: null, qAway: null },
        { id: 'es16', round: 3, date: '31/10/2026', time: '', home: 'MIDEBA EXTREMADURA', away: 'CD ILUNION', homeScore: 55, awayScore: 94, venue: 'Pabellón Nuria Cabanillas', source: 'BSR España · מחזור 3', qHome: null, qAway: null },
        { id: 'es17', round: 3, date: '31/10/2026', time: '18:30', home: 'BBK BILBAO BSR', away: 'ECONY GRAN CANARIA', homeScore: 80, awayScore: 63, venue: 'Polideportivo de Txurdinaga', source: 'BSR España · מחזור 3', qHome: null, qAway: null },
        { id: 'es18', round: 2, date: '24/10/2026', time: '', home: 'AMIVEL REYES GUTIÉRREZ', away: 'BSR AMIAB ALBACETE', homeScore: 69, awayScore: 76, venue: 'Pabellón Vélez Málaga', source: 'BSR España · מחזור 2', qHome: null, qAway: null },
        { id: 'es19', round: 2, date: '24/10/2026', time: '', home: 'CD ILUNION', away: 'FUNDACION ALIADOS', homeScore: 95, awayScore: 61, venue: 'Pabellón Canal de Isabel II', source: 'BSR España · מחזור 2', qHome: null, qAway: null },
        { id: 'es20', round: 2, date: '24/10/2026', time: '18:30', home: 'BBK BILBAO BSR', away: 'MENARINI JOVENTUT', homeScore: 69, awayScore: 65, venue: 'Polideportivo de Txurdinaga', source: 'BSR España · מחזור 2', qHome: null, qAway: null },
        { id: 'es21', round: 2, date: '24/10/2026', time: '19:00', home: 'ECONY GRAN CANARIA', away: 'MIDEBA EXTREMADURA', homeScore: 69, awayScore: 59, venue: 'Ciudad Deportiva Gran Canaria', source: 'BSR España · מחזור 2', qHome: null, qAway: null },
        { id: 'es22', round: 1, date: '17/10/2026', time: '16:00', home: 'MENARINI JOVENTUT', away: 'AMIVEL REYES GUTIÉRREZ', homeScore: 48, awayScore: 63, venue: 'Palau Olímpic de Badalona', source: 'BSR España · מחזור 1', qHome: null, qAway: null },
        { id: 'es23', round: 1, date: '17/10/2026', time: '18:30', home: 'MIDEBA EXTREMADURA', away: 'BBK BILBAO BSR', homeScore: 50, awayScore: 68, venue: 'Pabellón Nuria Cabanillas', source: 'BSR España · מחזור 1', qHome: null, qAway: null },
        { id: 'es24', round: 1, date: '18/10/2026', time: '12:00', home: 'FUNDACION ALIADOS', away: 'ECONY GRAN CANARIA', homeScore: 87, awayScore: 67, venue: 'Pabellón Pilar Fernández Valderrama', source: 'BSR España · מחזור 1', qHome: null, qAway: null }
      ],
      upcoming: [
        { round: 7, date: '12/12/2026', time: '13:00', home: 'ECONY GRAN CANARIA', away: 'BSR AMIAB ALBACETE', venue: 'Ciudad Deportiva Gran Canaria' },
        { round: 7, date: '12/12/2026', time: '16:00', home: 'MIDEBA EXTREMADURA', away: 'MENARINI JOVENTUT', venue: 'Pabellón Nuria Cabanillas' },
        { round: 7, date: '12/12/2026', time: '', home: 'CD ILUNION', away: 'AMIVEL REYES GUTIÉRREZ', venue: 'Pabellón Canal de Isabel II' },
        { round: 7, date: '12/12/2026', time: '', home: 'BBK BILBAO BSR', away: 'FUNDACION ALIADOS', venue: 'Polideportivo de Txurdinaga' }
      ]
    };

    LEAGUES['IT_SA'] = {
      id: 'IT_SA',
      country: 'IT',
      name: 'Serie A FIPIC — איטליה',
      seasonId: SEASON.label,
      synced: true,
      lastSync: '03/12/2026',
      sourceName: 'FIPIC',
      tableUrl: 'https://www.federipic.it/attivita-sportiva/campionati/serie-a/classifica-serie-a',
      scheduleUrl: 'https://www.federipic.it/attivita-sportiva/campionati/serie-a/calendario-serie-a',
      israeliPlayers: [
        { name: 'מאור לסרי', team: 'Unipol Briantea 84 Ets' },
        { name: 'שי ברביבאי', team: 'Vumbaca Mobility Solutions RC' },
        { name: 'נתן בוז׳נה', team: 'Vumbaca Mobility Solutions RC' }
      ],
      standings: [
        { id: 'it_asi', name: 'Asinara Waves E-Ambiente', gp: 5, w: 5, l: 0, pf: 364, pa: 232, pts: 10 },
        { id: 'it_bri', name: 'Unipol Briantea 84 Ets', gp: 5, w: 5, l: 0, pf: 380, pa: 249, pts: 10 },
        { id: 'it_din', name: 'Dinamo Lab ARL Banco di Sardegna', gp: 5, w: 5, l: 0, pf: 354, pa: 257, pts: 10 },
        { id: 'it_sst', name: 'S. Stefano Kos Group', gp: 5, w: 4, l: 1, pf: 336, pa: 270, pts: 8 },
        { id: 'it_tre', name: 'Crich PDM Treviso', gp: 5, w: 2, l: 3, pf: 254, pa: 289, pts: 4 },
        { id: 'it_ami', name: 'Deco Amicacci Abruzzo', gp: 5, w: 1, l: 4, pf: 242, pa: 302, pts: 2 },
        { id: 'it_pad', name: 'Padova Millennium Basket', gp: 4, w: 1, l: 3, pf: 189, pa: 261, pts: 2 },
        { id: 'it_vol', name: 'Menarini Volpi Rosse', gp: 5, w: 1, l: 4, pf: 255, pa: 370, pts: 2 },
        { id: 'it_reg', name: 'Vumbaca Mobility Solutions RC', gp: 4, w: 0, l: 4, pf: 217, pa: 287, pts: 0 },
        { id: 'it_ber', name: 'Special Bergamo Sport Montello', gp: 5, w: 0, l: 5, pf: 261, pa: 335, pts: 0 }
      ],
      results: [
        { id: 'it1', round: 5, date: '28/11/2026', time: '15:30', home: 'S. Stefano Kos Group', away: 'Unipol Briantea 84 Ets', homeScore: 62, awayScore: 67, venue: 'PalaPrincipi, Porto Potenza Picena', source: 'FIPIC · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=0UjdrU4tYVk' },
        { id: 'it2', round: 5, date: '28/11/2026', time: '17:00', home: 'Crich PDM Treviso', away: 'Vumbaca Mobility Solutions RC', homeScore: 67, awayScore: 55, venue: 'Treviso', source: 'FIPIC · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=Px0s5hpP11o' },
        { id: 'it3', round: 5, date: '28/11/2026', time: '15:30', home: 'Menarini Volpi Rosse', away: 'Deco Amicacci Abruzzo', homeScore: 62, awayScore: 59, venue: 'Firenze', source: 'FIPIC · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=sKsT4qpnEFM' },
        { id: 'it4', round: 5, date: '28/11/2026', time: '15:30', home: 'Dinamo Lab ARL Banco di Sardegna', away: 'Padova Millennium Basket', homeScore: 74, awayScore: 38, venue: 'PalaSerradimigni, Sassari', source: 'FIPIC · מחזור 5', qHome: null, qAway: null },
        { id: 'it5', round: 5, date: '28/11/2026', time: '15:30', home: 'Special Bergamo Sport Montello', away: 'Asinara Waves E-Ambiente', homeScore: 51, awayScore: 67, venue: 'Bergamo', source: 'FIPIC · מחזור 5', qHome: null, qAway: null },
        { id: 'it6', round: 4, date: '21/11/2026', time: '15:00', home: 'Vumbaca Mobility Solutions RC', away: 'Asinara Waves E-Ambiente', homeScore: 55, awayScore: 79, venue: 'PalaCalafiore, Reggio Calabria', source: 'FIPIC · מחזור 4', qHome: null, qAway: null },
        { id: 'it7', round: 4, date: '21/11/2026', time: '20:30', home: 'Unipol Briantea 84 Ets', away: 'Special Bergamo Sport Montello', homeScore: 76, awayScore: 49, venue: 'PalaMeda, Meda', source: 'FIPIC · מחזור 4', qHome: null, qAway: null },
        { id: 'it8', round: 4, date: '21/11/2026', time: '15:30', home: 'Menarini Volpi Rosse', away: 'Dinamo Lab ARL Banco di Sardegna', homeScore: 55, awayScore: 81, venue: 'Firenze', source: 'FIPIC · מחזור 4', qHome: null, qAway: null },
        { id: 'it9', round: 4, date: '21/11/2026', time: '16:00', home: 'Deco Amicacci Abruzzo', away: 'Crich PDM Treviso', homeScore: 36, awayScore: 56, venue: 'Giulianova', source: 'FIPIC · מחזור 4', qHome: null, qAway: null },
        { id: 'it10', round: 4, date: '21/11/2026', time: '16:30', home: 'Padova Millennium Basket', away: 'S. Stefano Kos Group', homeScore: 44, awayScore: 61, venue: 'Padova', source: 'FIPIC · מחזור 4', qHome: null, qAway: null },
        { id: 'it11', round: 3, date: '07/11/2026', time: '16:00', home: 'Deco Amicacci Abruzzo', away: 'Unipol Briantea 84 Ets', homeScore: 46, awayScore: 81, venue: 'PalaCastrum, Giulianova', source: 'FIPIC · מחזור 3', qHome: null, qAway: null },
        { id: 'it12', round: 3, date: '07/11/2026', time: '17:00', home: 'Asinara Waves E-Ambiente', away: 'Crich PDM Treviso', homeScore: 59, awayScore: 39, venue: 'PalaMura, Porto Torres', source: 'FIPIC · מחזור 3', qHome: null, qAway: null },
        { id: 'it13', round: 3, date: '07/11/2026', time: '15:30', home: 'S. Stefano Kos Group', away: 'Menarini Volpi Rosse', homeScore: 68, awayScore: 53, venue: 'PalaPrincipi, Porto Potenza Picena', source: 'FIPIC · מחזור 3', qHome: null, qAway: null },
        { id: 'it14', round: 3, date: '07/11/2026', time: '15:30', home: 'Dinamo Lab ARL Banco di Sardegna', away: 'Special Bergamo Sport Montello', homeScore: 64, awayScore: 54, venue: 'Sassari', source: 'FIPIC · מחזור 3', qHome: null, qAway: null },
        { id: 'it15', round: 2, date: '31/10/2026', time: '16:30', home: 'Padova Millennium Basket', away: 'Deco Amicacci Abruzzo', homeScore: 58, awayScore: 47, venue: 'Piombino Dese, Padova', source: 'FIPIC · מחזור 2', qHome: null, qAway: null },
        { id: 'it16', round: 2, date: '31/10/2026', time: '20:30', home: 'Unipol Briantea 84 Ets', away: 'Vumbaca Mobility Solutions RC', homeScore: 74, awayScore: 45, venue: 'PalaMeda, Meda', source: 'FIPIC · מחזור 2', qHome: null, qAway: null },
        { id: 'it17', round: 2, date: '31/10/2026', time: '17:00', home: 'Asinara Waves E-Ambiente', away: 'Menarini Volpi Rosse', homeScore: 80, awayScore: 38, venue: 'PalaMura, Porto Torres', source: 'FIPIC · מחזור 2', qHome: null, qAway: null },
        { id: 'it18', round: 2, date: '31/10/2026', time: '15:30', home: 'Crich PDM Treviso', away: 'Dinamo Lab ARL Banco di Sardegna', homeScore: 48, awayScore: 68, venue: 'Treviso', source: 'FIPIC · מחזור 2', qHome: null, qAway: null },
        { id: 'it19', round: 2, date: '31/10/2026', time: '15:30', home: 'Special Bergamo Sport Montello', away: 'S. Stefano Kos Group', homeScore: 62, awayScore: 74, venue: 'Bergamo', source: 'FIPIC · מחזור 2', qHome: null, qAway: null },
        { id: 'it20', round: 1, date: '24/10/2026', time: '15:30', home: 'Menarini Volpi Rosse', away: 'Unipol Briantea 84 Ets', homeScore: 47, awayScore: 82, venue: 'Firenze', source: 'FIPIC · מחזור 1', qHome: null, qAway: null },
        { id: 'it21', round: 1, date: '24/10/2026', time: '15:30', home: 'Padova Millennium Basket', away: 'Asinara Waves E-Ambiente', homeScore: 49, awayScore: 79, venue: 'Piombino Dese, Padova', source: 'FIPIC · מחזור 1', qHome: null, qAway: null },
        { id: 'it22', round: 1, date: '24/10/2026', time: '16:00', home: 'Deco Amicacci Abruzzo', away: 'Special Bergamo Sport Montello', homeScore: 54, awayScore: 45, venue: 'PalaCastrum, Giulianova', source: 'FIPIC · מחזור 1', qHome: null, qAway: null },
        { id: 'it23', round: 1, date: '24/10/2026', time: '15:00', home: 'Vumbaca Mobility Solutions RC', away: 'Dinamo Lab ARL Banco di Sardegna', homeScore: 62, awayScore: 67, venue: 'PalaCalafiore, Reggio Calabria', source: 'FIPIC · מחזור 1', qHome: null, qAway: null },
        { id: 'it24', round: 1, date: '24/10/2026', time: '15:30', home: 'S. Stefano Kos Group', away: 'Crich PDM Treviso', homeScore: 71, awayScore: 44, venue: 'PalaPrincipi, Porto Potenza Picena', source: 'FIPIC · מחזור 1', qHome: null, qAway: null }
      ],
      upcoming: [
        { round: 6, date: '05/12/2026', time: '14:00', home: 'Vumbaca Mobility Solutions RC', away: 'Menarini Volpi Rosse', venue: 'PalaCalafiore, Reggio Calabria' },
        { round: 6, date: '05/12/2026', time: '16:00', home: 'Deco Amicacci Abruzzo', away: 'S. Stefano Kos Group', venue: 'Giulianova' },
        { round: 6, date: '05/12/2026', time: '16:30', home: 'Padova Millennium Basket', away: 'Unipol Briantea 84 Ets', venue: 'Padova' },
        { round: 6, date: '05/12/2026', time: '17:00', home: 'Crich PDM Treviso', away: 'Special Bergamo Sport Montello', venue: 'Treviso' },
        { round: 6, date: '05/12/2026', time: '20:30', home: 'Asinara Waves E-Ambiente', away: 'Dinamo Lab ARL Banco di Sardegna', venue: 'Porto Torres' }
      ]
    };

    LEAGUES['DE_RBBL1'] = {
      id: 'DE_RBBL1',
      country: 'DE',
      name: 'RBBL1 Bundesliga — גרמניה',
      seasonId: SEASON.label,
      synced: true,
      lastSync: '08/12/2026',
      sourceName: 'RBBL Germany',
      tableUrl: 'https://rollstuhlbasketball.de/ergebnisse/?WHurl=%2Fstandings%3F',
      scheduleUrl: 'https://rollstuhlbasketball.de/ergebnisse/',
      israeliPlayers: [
        { name: 'עמית ויגודה', team: 'Hannover United' }
      ],
      standings: [
        { id: 'de_thu', name: 'RSB Thuringia Bulls', gp: 8, w: 8, l: 0, pf: 707, pa: 425, diff: 282, pts: 16 },
        { id: 'de_ld', name: 'RSV Lahn-Dill', gp: 7, w: 5, l: 2, pf: 510, pa: 458, diff: 52, pts: 10 },
        { id: 'de_han', name: 'Hannover United', gp: 7, w: 5, l: 2, pf: 474, pa: 438, diff: 36, pts: 10 },
        { id: 'de_mun', name: 'Spinto Münsterland', gp: 7, w: 4, l: 3, pf: 476, pa: 468, diff: 8, pts: 8 },
        { id: 'de_tri', name: 'Doneck Dolphins Trier', gp: 5, w: 3, l: 2, pf: 390, pa: 364, diff: 26, pts: 6 },
        { id: 'de_rhi', name: 'Rhine River Rhinos', gp: 6, w: 2, l: 4, pf: 325, pa: 410, diff: -85, pts: 4 },
        { id: 'de_zwi', name: 'RB Zwickau e.V.', gp: 6, w: 1, l: 5, pf: 307, pa: 402, diff: -95, pts: 2 },
        { id: 'de_kol', name: 'RBC Köln 99ers', gp: 4, w: 0, l: 4, pf: 243, pa: 287, diff: -44, pts: 0 },
        { id: 'de_igu', name: 'RBB München Iguanas', gp: 6, w: 0, l: 6, pf: 272, pa: 452, diff: -180, pts: 0 }
      ],
      results: [
        { id: 'de25', round: 7, date: '05/12/2026', time: '17:00', home: 'Rhine River Rhinos', away: 'RB Zwickau e.V.', homeScore: 61, awayScore: 44, venue: 'Wiesbaden', source: 'RBBL1 · מחזור 7', qHome: null, qAway: null },
        { id: 'de26', round: 7, date: '05/12/2026', time: '17:00', home: 'RBB München Iguanas', away: 'RSV Lahn-Dill', homeScore: 48, awayScore: 83, venue: 'München', source: 'RBBL1 · מחזור 7', qHome: null, qAway: null },
        { id: 'de27', round: 7, date: '05/12/2026', time: '17:00', home: 'Spinto Münsterland', away: 'RSB Thuringia Bulls', homeScore: 54, awayScore: 82, venue: 'Warendorf', source: 'RBBL1 · מחזור 7', qHome: null, qAway: null },
        { id: 'de28', round: 7, date: '05/12/2026', time: '16:30', home: 'Doneck Dolphins Trier', away: 'Hannover United', homeScore: 88, awayScore: 91, venue: 'Trier', source: 'RBBL1 · מחזור 7', qHome: null, qAway: null },
        { id: 'de1', round: 6, date: '22/11/2026', time: '15:00', home: 'Rhine River Rhinos', away: 'RSB Thuringia Bulls', homeScore: 42, awayScore: 72, venue: 'Wiesbaden', source: 'RBBL1 · מחזור 6', qHome: null, qAway: null },
        { id: 'de2', round: 6, date: '21/11/2026', time: '18:00', home: 'Hannover United', away: 'RBB München Iguanas', homeScore: 77, awayScore: 47, venue: 'Hannover', source: 'RBBL1 · מחזור 6', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=MwGj6AEWN3k' },
        { id: 'de3', round: 6, date: '21/11/2026', time: '18:00', home: 'RSV Lahn-Dill', away: 'RB Zwickau e.V.', homeScore: 77, awayScore: 48, venue: 'Wetzlar', source: 'RBBL1 · מחזור 6', qHome: null, qAway: null },
        { id: 'de4', round: 6, date: '21/11/2026', time: '17:00', home: 'RBC Köln 99ers', away: 'RSB Thuringia Bulls', homeScore: 61, awayScore: 79, venue: 'Köln', source: 'RBBL1 · מחזור 6', qHome: null, qAway: null },
        { id: 'de5', round: 6, date: '21/11/2026', time: '16:30', home: 'Doneck Dolphins Trier', away: 'Spinto Münsterland', homeScore: 91, awayScore: 71, venue: 'Trier', source: 'RBBL1 · מחזור 6', qHome: null, qAway: null },
        { id: 'de6', round: 5, date: '15/11/2026', time: '14:00', home: 'RB Zwickau e.V.', away: 'Hannover United', homeScore: 48, awayScore: 84, venue: 'Zwickau', source: 'RBBL1 · מחזור 5', qHome: null, qAway: null },
        { id: 'de7', round: 5, date: '15/11/2026', time: '14:00', home: 'Spinto Münsterland', away: 'RBC Köln 99ers', homeScore: 65, awayScore: 63, venue: 'Warendorf', source: 'RBBL1 · מחזור 5', qHome: null, qAway: null },
        { id: 'de8', round: 5, date: '14/11/2026', time: '18:00', home: 'RSB Thuringia Bulls', away: 'Rhine River Rhinos', homeScore: 94, awayScore: 52, venue: 'Elxleben', source: 'RBBL1 · מחזור 5', qHome: null, qAway: null },
        { id: 'de9', round: 5, date: '14/11/2026', time: '17:00', home: 'RBB München Iguanas', away: 'Doneck Dolphins Trier', homeScore: 47, awayScore: 77, venue: 'München', source: 'RBBL1 · מחזור 5', qHome: null, qAway: null },
        { id: 'de10', round: 5, date: '13/11/2026', time: '19:30', home: 'Hannover United', away: 'RSV Lahn-Dill', homeScore: 64, awayScore: 70, venue: 'Hannover', source: 'RBBL1 · מחזור 5', qHome: null, qAway: null, videoUrl: 'https://www.youtube.com/watch?v=0iSRCZ5yHrE' },
        { id: 'de11', round: 4, date: '08/11/2026', time: '16:00', home: 'RSV Lahn-Dill', away: 'RSB Thuringia Bulls', homeScore: 66, awayScore: 97, venue: 'Buderus Arena, Wetzlar', source: 'RBBL1 · מחזור 4', qHome: null, qAway: null },
        { id: 'de12', round: 4, date: '07/11/2026', time: '18:00', home: 'Hannover United', away: 'RBC Köln 99ers', homeScore: 58, awayScore: 52, venue: 'Hannover', source: 'RBBL1 · מחזור 4', qHome: null, qAway: null },
        { id: 'de13', round: 4, date: '07/11/2026', time: '17:00', home: 'Spinto Münsterland', away: 'RBB München Iguanas', homeScore: 68, awayScore: 54, venue: 'Warendorf', source: 'RBBL1 · מחזור 4', qHome: null, qAway: null },
        { id: 'de14', round: 4, date: '07/11/2026', time: '16:30', home: 'Doneck Dolphins Trier', away: 'RB Zwickau e.V.', homeScore: 68, awayScore: 57, venue: 'Trier', source: 'RBBL1 · מחזור 4', qHome: null, qAway: null },
        { id: 'de15', round: 3, date: '31/10/2026', time: '18:00', home: 'RSB Thuringia Bulls', away: 'Hannover United', homeScore: 90, awayScore: 46, venue: 'Elxleben', source: 'RBBL1 · מחזור 3', qHome: null, qAway: null },
        { id: 'de16', round: 3, date: '31/10/2026', time: '17:00', home: 'RB Zwickau e.V.', away: 'RBB München Iguanas', homeScore: 52, awayScore: 38, venue: 'Zwickau', source: 'RBBL1 · מחזור 3', qHome: null, qAway: null },
        { id: 'de17', round: 3, date: '31/10/2026', time: '17:00', home: 'RBC Köln 99ers', away: 'RSV Lahn-Dill', homeScore: 67, awayScore: 85, venue: 'Köln', source: 'RBBL1 · מחזור 3', qHome: null, qAway: null },
        { id: 'de18', round: 3, date: '31/10/2026', time: '17:00', home: 'Spinto Münsterland', away: 'Rhine River Rhinos', homeScore: 82, awayScore: 55, venue: 'Warendorf', source: 'RBBL1 · מחזור 3', qHome: null, qAway: null },
        { id: 'de19', round: 2, date: '24/10/2026', time: '17:00', home: 'RB Zwickau e.V.', away: 'Spinto Münsterland', homeScore: 58, awayScore: 74, venue: 'Zwickau', source: 'RBBL1 · מחזור 2', qHome: null, qAway: null },
        { id: 'de20', round: 2, date: '24/10/2026', time: '16:30', home: 'Doneck Dolphins Trier', away: 'RSB Thuringia Bulls', homeScore: 66, awayScore: 98, venue: 'Trier', source: 'RBBL1 · מחזור 2', qHome: null, qAway: null },
        { id: 'de21', round: 2, date: '23/10/2026', time: '19:30', home: 'RSV Lahn-Dill', away: 'Rhine River Rhinos', homeScore: 64, awayScore: 72, venue: 'Wetzlar', source: 'RBBL1 · מחזור 2', qHome: null, qAway: null },
        { id: 'de22', round: 1, date: '18/10/2026', time: '15:00', home: 'Rhine River Rhinos', away: 'Hannover United', homeScore: 43, awayScore: 54, venue: 'Wiesbaden', source: 'RBBL1 · מחזור 1', qHome: null, qAway: null },
        { id: 'de23', round: 1, date: '17/10/2026', time: '18:00', home: 'RSB Thuringia Bulls', away: 'RBB München Iguanas', homeScore: 95, awayScore: 38, venue: 'Elxleben', source: 'RBBL1 · מחזור 1', qHome: null, qAway: null },
        { id: 'de24', round: 1, date: '17/10/2026', time: '17:00', home: 'Spinto Münsterland', away: 'RSV Lahn-Dill', homeScore: 62, awayScore: 65, venue: 'Warendorf', source: 'RBBL1 · מחזור 1', qHome: null, qAway: null }
      ],
      upcoming: [
        { round: 8, date: '12/12/2026', time: '17:00', home: 'RBC Köln 99ers', away: 'RB Zwickau e.V.', venue: 'Köln' },
        { round: 8, date: '12/12/2026', time: '18:00', home: 'Hannover United', away: 'Spinto Münsterland', venue: 'Hannover' },
        { round: 8, date: '13/12/2026', time: '14:00', home: 'RBC Köln 99ers', away: 'Doneck Dolphins Trier', venue: 'Köln' },
        { round: 8, date: '13/12/2026', time: '15:00', home: 'Rhine River Rhinos', away: 'RBB München Iguanas', venue: 'Wiesbaden' },
        { round: 9, date: '19/12/2026', time: '16:30', home: 'Doneck Dolphins Trier', away: 'Rhine River Rhinos', venue: 'Trier' },
        { round: 9, date: '19/12/2026', time: '17:00', home: 'RBB München Iguanas', away: 'RBC Köln 99ers', venue: 'München' },
        { round: 9, date: '19/12/2026', time: '17:00', home: 'RB Zwickau e.V.', away: 'RSB Thuringia Bulls', venue: 'Zwickau' },
        { round: 10, date: '16/01/2027', time: '16:30', home: 'Doneck Dolphins Trier', away: 'RBC Köln 99ers', venue: 'Trier' },
        { round: 10, date: '16/01/2027', time: '17:00', home: 'RBB München Iguanas', away: 'RSB Thuringia Bulls', venue: 'München' },
        { round: 10, date: '16/01/2027', time: '18:00', home: 'Hannover United', away: 'Rhine River Rhinos', venue: 'Hannover' },
        { round: 10, date: '17/01/2027', time: '16:00', home: 'RSV Lahn-Dill', away: 'Spinto Münsterland', venue: 'Wetzlar' }
      ]
    };

    LEAGUES['TR_SL'] = {
      id: 'TR_SL',
      country: 'TR',
      name: 'Süper Lig — טורקיה',
      seasonId: SEASON.label,
      synced: true,
      lastSync: '29/12/2026',
      sourceName: 'TBESF',
      tableUrl: 'https://www.tbesf.org.tr/tr/2026--2027-2-tsb-super-lig',
      scheduleUrl: 'https://www.tbesf.org.tr/tr/2026--2027-2-tsb-super-lig',
      israeliPlayers: [],
      // כל השעות כאן כבר בשעון ישראל, כמו בנתונים שמגיעים מהשרת
      standings: [
        { id: 'tr_95', name: 'Galatasaray', gp: 10, w: 10, l: 0, pf: 849, pa: 539, diff: 310, pts: 20 },
        { id: 'tr_94', name: 'Fenerbahçe', gp: 10, w: 9, l: 1, pf: 911, pa: 592, diff: 319, pts: 19 },
        { id: 'tr_93', name: 'Beşiktaş', gp: 10, w: 8, l: 2, pf: 833, pa: 636, diff: 197, pts: 18 },
        { id: 'tr_32', name: 'Amedspor', gp: 10, w: 7, l: 3, pf: 833, pa: 737, diff: 96, pts: 17 },
        { id: 'tr_39', name: 'Pamukkale', gp: 10, w: 7, l: 3, pf: 733, pa: 672, diff: 61, pts: 17 },
        { id: 'tr_42', name: 'KKTC Vakıflar', gp: 10, w: 5, l: 5, pf: 737, pa: 702, diff: 35, pts: 15 },
        { id: 'tr_19', name: 'Bağcılar', gp: 10, w: 4, l: 6, pf: 662, pa: 699, diff: -37, pts: 14 },
        { id: 'tr_22', name: 'İskenderun', gp: 10, w: 4, l: 6, pf: 682, pa: 735, diff: -53, pts: 14 },
        { id: 'tr_29', name: 'Şanlıurfa', gp: 10, w: 4, l: 6, pf: 688, pa: 752, diff: -64, pts: 14 },
        { id: 'tr_96', name: 'Gazişehir Gaziantep', gp: 10, w: 4, l: 6, pf: 618, pa: 684, diff: -66, pts: 14 },
        { id: 'tr_27', name: 'Ordu', gp: 10, w: 4, l: 6, pf: 635, pa: 779, diff: -144, pts: 14 },
        { id: 'tr_23', name: 'İzmir BŞB', gp: 10, w: 3, l: 7, pf: 606, pa: 705, diff: -99, pts: 13 },
        { id: 'tr_26', name: 'Karabük Demir Kartal', gp: 10, w: 1, l: 9, pf: 462, pa: 779, diff: -317, pts: 11 },
        { id: 'tr_31', name: 'TSK Rehabilitasyon', gp: 10, w: 0, l: 10, pf: 455, pa: 693, diff: -238, pts: 10 }
      ],
      results: [
        { id: 'tr_858', round: 10, date: '27/12/2026', time: '13:00', home: 'Karabük Demir Kartal', away: 'Ordu', venue: '2500 Kişilik Ana salon', homeScore: 44, awayScore: 65, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_856', round: 10, date: '27/12/2026', time: '12:00', home: 'Pamukkale', away: 'Beşiktaş', venue: 'Engelsiz Spor ve Yaşam Merkesi', homeScore: 72, awayScore: 100, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_855', round: 10, date: '26/12/2026', time: '14:00', home: 'Galatasaray', away: 'Fenerbahçe', venue: 'Bahçelievler Spor Salonu', homeScore: 81, awayScore: 77, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_860', round: 10, date: '26/12/2026', time: '13:00', home: 'Bağcılar', away: 'TSK Rehabilitasyon', venue: 'Göztepe Spor Kompleksi', homeScore: 80, awayScore: 56, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_861', round: 10, date: '26/12/2026', time: '12:00', home: 'Şanlıurfa', away: 'İskenderun', venue: 'Karşıyaka Spor Salonu', homeScore: 73, awayScore: 65, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_859', round: 10, date: '26/12/2026', time: '12:00', home: 'Gazişehir Gaziantep', away: 'İzmir BŞB', venue: 'Talat Özkarslı Spor Salonu', homeScore: 56, awayScore: 53, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_857', round: 10, date: '26/12/2026', time: '11:00', home: 'KKTC Vakıflar', away: 'Amedspor', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 72, awayScore: 90, source: 'TBESF · מחזור 10', qHome: null, qAway: null },
        { id: 'tr_854', round: 9, date: '19/12/2026', time: '13:00', home: 'İskenderun', away: 'Fenerbahçe', venue: 'İskenderun Kapalı Spor Salonu', homeScore: 55, awayScore: 87, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_853', round: 9, date: '19/12/2026', time: '13:00', home: 'TSK Rehabilitasyon', away: 'Gazişehir Gaziantep', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.', homeScore: 46, awayScore: 53, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_848', round: 9, date: '19/12/2026', time: '13:00', home: 'İzmir BŞB', away: 'Karabük Demir Kartal', venue: 'Evka-4 Naim Süleymanoğlu Spor Salonu', homeScore: 82, awayScore: 40, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_852', round: 9, date: '19/12/2026', time: '12:00', home: 'Şanlıurfa', away: 'Bağcılar', venue: 'Karşıyaka Spor Salonu', homeScore: 56, awayScore: 58, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_850', round: 9, date: '19/12/2026', time: '12:00', home: 'Amedspor', away: 'Pamukkale', venue: 'Seyrantepe Spor Salonu', homeScore: 93, awayScore: 76, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_849', round: 9, date: '19/12/2026', time: '12:00', home: 'Ordu', away: 'KKTC Vakıflar', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 84, awayScore: 94, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_851', round: 9, date: '19/12/2026', time: '11:30', home: 'Beşiktaş', away: 'Galatasaray', venue: 'Bahçelievler Spor Salonu', homeScore: 58, awayScore: 68, source: 'TBESF · מחזור 9', qHome: null, qAway: null },
        { id: 'tr_845', round: 8, date: '13/12/2026', time: '13:00', home: 'Karabük Demir Kartal', away: 'TSK Rehabilitasyon', venue: '2500 Kişilik Ana salon', homeScore: 60, awayScore: 47, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_843', round: 8, date: '13/12/2026', time: '12:00', home: 'Pamukkale', away: 'Ordu', venue: 'Engelsiz Spor ve Yaşam Merkesi', homeScore: 87, awayScore: 68, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_842', round: 8, date: '12/12/2026', time: '14:00', home: 'Galatasaray', away: 'Amedspor', venue: 'Bahçelievler Spor Salonu', homeScore: 95, awayScore: 86, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_841', round: 8, date: '12/12/2026', time: '14:00', home: 'Fenerbahçe', away: 'Beşiktaş', venue: 'Metro Enerji Spor Salonu', homeScore: 77, awayScore: 73, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_847', round: 8, date: '12/12/2026', time: '13:00', home: 'Bağcılar', away: 'İskenderun', venue: 'Göztepe Spor Kompleksi', homeScore: 61, awayScore: 63, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_846', round: 8, date: '12/12/2026', time: '12:00', home: 'Gazişehir Gaziantep', away: 'Şanlıurfa', venue: 'Talat Özkarslı Spor Salonu', homeScore: 68, awayScore: 77, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_844', round: 8, date: '12/12/2026', time: '11:00', home: 'KKTC Vakıflar', away: 'İzmir BŞB', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 68, awayScore: 62, source: 'TBESF · מחזור 8', qHome: null, qAway: null },
        { id: 'tr_840', round: 7, date: '05/12/2026', time: '13:00', home: 'İskenderun', away: 'Beşiktaş', venue: 'İskenderun Kapalı Spor Salonu', homeScore: 70, awayScore: 86, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_839', round: 7, date: '05/12/2026', time: '13:00', home: 'TSK Rehabilitasyon', away: 'KKTC Vakıflar', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.', homeScore: 52, awayScore: 70, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_837', round: 7, date: '05/12/2026', time: '13:00', home: 'Bağcılar', away: 'Gazişehir Gaziantep', venue: 'Göztepe Spor Kompleksi', homeScore: 67, awayScore: 76, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_834', round: 7, date: '05/12/2026', time: '13:00', home: 'İzmir BŞB', away: 'Pamukkale', venue: 'Evka-4 Naim Süleymanoğlu Spor Salonu', homeScore: 75, awayScore: 59, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_838', round: 7, date: '05/12/2026', time: '12:00', home: 'Şanlıurfa', away: 'Karabük Demir Kartal', venue: 'Karşıyaka Spor Salonu', homeScore: 87, awayScore: 46, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_836', round: 7, date: '05/12/2026', time: '12:00', home: 'Amedspor', away: 'Fenerbahçe', venue: 'Seyrantepe Spor Salonu', homeScore: 75, awayScore: 91, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_835', round: 7, date: '05/12/2026', time: '12:00', home: 'Ordu', away: 'Galatasaray', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 47, awayScore: 83, source: 'TBESF · מחזור 7', qHome: null, qAway: null },
        { id: 'tr_832', round: 6, date: '29/11/2026', time: '13:00', home: 'Karabük Demir Kartal', away: 'Bağcılar', venue: '2500 Kişilik Ana salon', homeScore: 56, awayScore: 95, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_830', round: 6, date: '29/11/2026', time: '11:00', home: 'Pamukkale', away: 'TSK Rehabilitasyon', venue: 'Engelsiz Spor ve Yaşam Merkesi', homeScore: 58, awayScore: 48, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_829', round: 6, date: '28/11/2026', time: '14:00', home: 'Galatasaray', away: 'İzmir BŞB', venue: 'Bahçelievler Spor Salonu', homeScore: 85, awayScore: 43, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_828', round: 6, date: '28/11/2026', time: '13:00', home: 'Fenerbahçe', away: 'Ordu', venue: 'Metro Enerji Spor Salonu', homeScore: 107, awayScore: 34, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_833', round: 6, date: '28/11/2026', time: '12:00', home: 'Gazişehir Gaziantep', away: 'İskenderun', venue: 'Gazikent Spor Salonu', homeScore: 67, awayScore: 74, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_827', round: 6, date: '28/11/2026', time: '11:30', home: 'Beşiktaş', away: 'Amedspor', venue: 'Bahçelievler Spor Salonu', homeScore: 85, awayScore: 75, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_831', round: 6, date: '28/11/2026', time: '11:00', home: 'KKTC Vakıflar', away: 'Şanlıurfa', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 76, awayScore: 82, source: 'TBESF · מחזור 6', qHome: null, qAway: null },
        { id: 'tr_826', round: 5, date: '21/11/2026', time: '13:00', home: 'İskenderun', away: 'Amedspor', venue: 'İskenderun Kapalı Spor Salonu', homeScore: 71, awayScore: 94, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_820', round: 5, date: '21/11/2026', time: '13:00', home: 'İzmir BŞB', away: 'Fenerbahçe', venue: 'Evka-4 Naim Süleymanoğlu Spor Salonu', homeScore: 56, awayScore: 98, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_825', round: 5, date: '21/11/2026', time: '12:00', home: 'TSK Rehabilitasyon', away: 'Galatasaray', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.', homeScore: 30, awayScore: 73, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_824', round: 5, date: '21/11/2026', time: '12:00', home: 'Şanlıurfa', away: 'Pamukkale', venue: 'Karşıyaka Spor Salonu', homeScore: 77, awayScore: 82, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_823', round: 5, date: '21/11/2026', time: '12:00', home: 'Bağcılar', away: 'KKTC Vakıflar', venue: 'Göztepe Spor Kompleksi', homeScore: 72, awayScore: 64, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_822', round: 5, date: '21/11/2026', time: '12:00', home: 'Gazişehir Gaziantep', away: 'Karabük Demir Kartal', venue: 'Gazikent Spor Salonu', homeScore: 75, awayScore: 46, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_821', round: 5, date: '21/11/2026', time: '12:00', home: 'Ordu', away: 'Beşiktaş', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 81, awayScore: 101, source: 'TBESF · מחזור 5', qHome: null, qAway: null },
        { id: 'tr_819', round: 4, date: '15/11/2026', time: '13:00', home: 'Karabük Demir Kartal', away: 'İskenderun', venue: '2500 Kişilik Ana salon', homeScore: 54, awayScore: 70, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_817', round: 4, date: '15/11/2026', time: '13:00', home: 'Pamukkale', away: 'Bağcılar', venue: 'Engelsiz Spor ve Yaşam Merkesi', homeScore: 70, awayScore: 54, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_814', round: 4, date: '14/11/2026', time: '13:00', home: 'Beşiktaş', away: 'İzmir BŞB', venue: 'Bahçelievler Spor Salonu', homeScore: 87, awayScore: 39, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_815', round: 4, date: '14/11/2026', time: '12:00', home: 'Fenerbahçe', away: 'TSK Rehabilitasyon', venue: 'Metro Enerji Spor Salonu', homeScore: 94, awayScore: 49, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_813', round: 4, date: '14/11/2026', time: '12:00', home: 'Amedspor', away: 'Ordu', venue: 'Seyrantepe Spor Salonu', homeScore: 82, awayScore: 59, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_818', round: 4, date: '14/11/2026', time: '11:00', home: 'KKTC Vakıflar', away: 'Gazişehir Gaziantep', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 78, awayScore: 55, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_816', round: 4, date: '09/11/2026', time: '12:00', home: 'Galatasaray', away: 'Şanlıurfa', venue: 'Bahçelievler Spor Salonu', homeScore: 90, awayScore: 46, source: 'TBESF · מחזור 4', qHome: null, qAway: null },
        { id: 'tr_810', round: 3, date: '08/11/2026', time: '11:00', home: 'Fenerbahçe', away: 'Şanlıurfa', venue: 'Metro Enerji Spor Salonu', homeScore: 98, awayScore: 55, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_811', round: 3, date: '07/11/2026', time: '13:00', home: 'TSK Rehabilitasyon', away: 'Beşiktaş', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.', homeScore: 30, awayScore: 77, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_809', round: 3, date: '07/11/2026', time: '13:00', home: 'Bağcılar', away: 'Galatasaray', venue: 'Göztepe Spor Kompleksi', homeScore: 62, awayScore: 80, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_806', round: 3, date: '07/11/2026', time: '13:00', home: 'İzmir BŞB', away: 'Amedspor', venue: 'Evka-4 Naim Süleymanoğlu Spor Salonu', homeScore: 67, awayScore: 78, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_812', round: 3, date: '07/11/2026', time: '12:00', home: 'İskenderun', away: 'Ordu', venue: 'İskenderun Kapalı Spor Salonu', homeScore: 72, awayScore: 73, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_808', round: 3, date: '07/11/2026', time: '12:00', home: 'Gazişehir Gaziantep', away: 'Pamukkale', venue: 'Talat Özkarslı Spor Salonu', homeScore: 54, awayScore: 75, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_807', round: 3, date: '07/11/2026', time: '12:00', home: 'Karabük Demir Kartal', away: 'KKTC Vakıflar', venue: '2500 Kişilik Ana salon', homeScore: 48, awayScore: 70, source: 'TBESF · מחזור 3', qHome: null, qAway: null },
        { id: 'tr_804', round: 2, date: '01/11/2026', time: '13:00', home: 'Pamukkale', away: 'Karabük Demir Kartal', venue: 'Engelsiz Spor ve Yaşam Merkesi', homeScore: 76, awayScore: 31, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_802', round: 2, date: '01/11/2026', time: '11:00', home: 'Fenerbahçe', away: 'Bağcılar', venue: 'Metro Enerji Spor Salonu', homeScore: 96, awayScore: 53, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_803', round: 2, date: '31/10/2026', time: '14:00', home: 'Galatasaray', away: 'Gazişehir Gaziantep', venue: 'Bahçelievler Spor Salonu', homeScore: 82, awayScore: 53, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_800', round: 2, date: '31/10/2026', time: '12:00', home: 'Amedspor', away: 'TSK Rehabilitasyon', venue: 'Seyrantepe Spor Salonu', homeScore: 75, awayScore: 50, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_799', round: 2, date: '31/10/2026', time: '12:00', home: 'Ordu', away: 'İzmir BŞB', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 71, awayScore: 62, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_801', round: 2, date: '31/10/2026', time: '11:30', home: 'Beşiktaş', away: 'Şanlıurfa', venue: 'Bahçelievler Spor Salonu', homeScore: 84, awayScore: 64, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_805', round: 2, date: '31/10/2026', time: '11:00', home: 'KKTC Vakıflar', away: 'İskenderun', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 73, awayScore: 79, source: 'TBESF · מחזור 2', qHome: null, qAway: null },
        { id: 'tr_793', round: 1, date: '25/10/2026', time: '12:00', home: 'Karabük Demir Kartal', away: 'Galatasaray', venue: '2500 Kişilik Ana salon', homeScore: 37, awayScore: 112, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_798', round: 1, date: '24/10/2026', time: '16:00', home: 'İzmir BŞB', away: 'İskenderun', venue: 'Evka-4 Naim Süleymanoğlu Spor Salonu', homeScore: 67, awayScore: 63, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_797', round: 1, date: '24/10/2026', time: '14:00', home: 'TSK Rehabilitasyon', away: 'Ordu', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.', homeScore: 47, awayScore: 53, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_795', round: 1, date: '24/10/2026', time: '14:00', home: 'Bağcılar', away: 'Beşiktaş', venue: 'Göztepe Spor Kompleksi', homeScore: 60, awayScore: 82, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_796', round: 1, date: '24/10/2026', time: '13:00', home: 'Şanlıurfa', away: 'Amedspor', venue: 'Karşıyaka Spor Salonu', homeScore: 71, awayScore: 85, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_794', round: 1, date: '24/10/2026', time: '13:00', home: 'Gazişehir Gaziantep', away: 'Fenerbahçe', venue: 'Talat Özkarslı Spor Salonu', homeScore: 61, awayScore: 86, source: 'TBESF · מחזור 1', qHome: null, qAway: null },
        { id: 'tr_792', round: 1, date: '24/10/2026', time: '12:00', home: 'KKTC Vakıflar', away: 'Pamukkale', venue: 'Atatürk Kapalı Spor Salonu', homeScore: 72, awayScore: 78, source: 'TBESF · מחזור 1', qHome: null, qAway: null }
      ],
      upcoming: [
        { round: 11, date: '02/01/2027', time: '11:30', home: 'Beşiktaş', away: 'KKTC Vakıflar', venue: 'Bahçelievler Spor Salonu' },
        { round: 11, date: '02/01/2027', time: '12:00', home: 'Ordu', away: 'Gazişehir Gaziantep', venue: 'Atatürk Kapalı Spor Salonu' },
        { round: 11, date: '02/01/2027', time: '12:00', home: 'Amedspor', away: 'Karabük Demir Kartal', venue: 'Bağlar Spor Kompleksi' },
        { round: 11, date: '02/01/2027', time: '13:00', home: 'İzmir BŞB', away: 'Bağcılar', venue: 'Celal Atik Spor Salonu' },
        { round: 11, date: '02/01/2027', time: '13:00', home: 'TSK Rehabilitasyon', away: 'Şanlıurfa', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.' },
        { round: 11, date: '02/01/2027', time: '13:00', home: 'İskenderun', away: 'Galatasaray', venue: 'İskenderun Kapalı Spor Salonu' },
        { round: 11, date: '03/01/2027', time: '11:00', home: 'Fenerbahçe', away: 'Pamukkale', venue: 'Metro Enerji Spor Salonu' },
        { round: 12, date: '09/01/2027', time: '11:00', home: 'KKTC Vakıflar', away: 'Fenerbahçe', venue: 'Atatürk Kapalı Spor Salonu' },
        { round: 12, date: '09/01/2027', time: '12:00', home: 'Gazişehir Gaziantep', away: 'Amedspor', venue: 'Talat Özkarslı Spor Salonu' },
        { round: 12, date: '09/01/2027', time: '13:00', home: 'Bağcılar', away: 'Ordu', venue: 'Göztepe Spor Kompleksi' },
        { round: 12, date: '09/01/2027', time: '13:00', home: 'TSK Rehabilitasyon', away: 'İskenderun', venue: 'Gaziler Fiz.Ted. Eğit. Araş. Hast. SS.' },
        { round: 12, date: '10/01/2027', time: '12:00', home: 'Pamukkale', away: 'Galatasaray', venue: 'Engelsiz Spor ve Yaşam Merkesi' },
        { round: 12, date: '10/01/2027', time: '12:00', home: 'Şanlıurfa', away: 'İzmir BŞB', venue: 'Karşıyaka Spor Salonu' },
        { round: 12, date: '10/01/2027', time: '13:00', home: 'Karabük Demir Kartal', away: 'Beşiktaş', venue: '2500 Kişilik Ana salon' }
      ]
    };

    const COUNTRIES = {
      IL: { code: 'IL', flag: '🇮🇱', name: 'ישראל', title: 'כדורסל בכיסאות גלגלים - ישראל', sub: 'ליגת העל · לאומית א׳ · לאומית ב׳ · גביע המדינה', leagues: ['15751', '15752', '15753'], defaultLeague: '15751', hasCup: true, playoffSplit: 5, sourceLabel: 'Loglig · איגוד 31' },
      ES: { code: 'ES', flag: '🇪🇸', name: 'ספרד', title: 'SuperLiga BSR — ספרד', sub: 'הליגה הספרדית הראשונה (בית A) · תוצאות מאתר BBK Bilbao BSR', leagues: ['ES_SL'], defaultLeague: 'ES_SL', hasCup: false, sourceLabel: 'bilbaobsr.com', officialLabel: 'bsrespana.es' },
      IT: { code: 'IT', flag: '🇮🇹', name: 'איטליה', title: 'Serie A FIPIC — איטליה', sub: 'הליגה האיטלקית הראשונה · מאור לסרי, שי ברביבאי ונתן בוז׳נה', leagues: ['IT_SA'], defaultLeague: 'IT_SA', hasCup: false, sourceLabel: 'federipic.it' },
      DE: { code: 'DE', flag: '🇩🇪', name: 'גרמניה', title: 'RBBL1 Bundesliga — גרמניה', sub: 'הבונדסליגה הגרמנית הראשונה · עמית ויגודה (Hannover United)', leagues: ['DE_RBBL1'], defaultLeague: 'DE_RBBL1', hasCup: false, sourceLabel: 'rollstuhlbasketball.de' },
      TR: { code: 'TR', flag: '🇹🇷', name: 'טורקיה', title: 'Süper Lig — טורקיה', sub: 'הליגה הטורקית הראשונה · Tekerlekli Sandalye Basketbol Süper Ligi', leagues: ['TR_SL'], defaultLeague: 'TR_SL', hasCup: false, playoffSplit: 8, sourceLabel: 'tbesf.org.tr' }
    };

    function getTeamDiff(s) {
      return (typeof s.diff === 'number') ? s.diff : ((s.pf ?? 0) - (s.pa ?? 0));
    }

    // הדירוג הרשמי: לפי נקודות, ובשוויון לפי הסדר שמגיע מהשרת. בליגות ישראל השרת מחשב אותו לפי תקנון
    // ההתאחדות (מפגשים ישירים), ובאירופה זה הסדר של המקור (FIPIC, RBBL). לכן לא מכריעים כאן לפי הפרש סלים.
    function officialOrder(standings) {
      return (standings || []).map((s, i) => ({ s, i }))
        .sort((a, b) => (b.s.pts - a.s.pts) || (a.i - b.i))
        .map(x => x.s);
    }

    // תוצאה טכנית בכדורסל היא 20:0, ובמשחק כזה אין פירוט רבעים.
    function isTechnicalResult(g) {
      if (!g || g.qHome) return false;
      const h = Number(g.homeScore), a = Number(g.awayScore);
      return (h === 20 && a === 0) || (h === 0 && a === 20);
    }

    // משחק שלא נגמר: כשהתאריך כבר עבר מוצג "ממתין לתוצאה" (עד שבוע), ואחרי שבוע "נדחה",
    // כי המקור עדיין מציג אותו במועד המקורי בלי תוצאה.
    const POSTPONED_AFTER_DAYS = 7;
    function pendingGameStatus(g) {
      if (g && g.live) return { label: 'משחק חי', cls: 'bg-rose-600 text-white' };
      const p = String((g && g.date) || '').split('/').map(Number);
      if (p.length !== 3 || !p.every(Number.isFinite)) return null;
      const t = String(israelTodayStr()).split('/').map(Number);
      const days = Math.round((Date.UTC(t[2], t[1] - 1, t[0]) - Date.UTC(p[2], p[1] - 1, p[0])) / 86400000);
      if (days <= 0) return null;
      return days > POSTPONED_AFTER_DAYS
        ? { label: 'נדחה', cls: 'bg-slate-200 text-slate-700' }
        : { label: 'ממתין לתוצאה', cls: 'bg-amber-100 text-amber-800' };
    }

    // שעת משחק לתצוגה. מקור שלא מפרסם שעה (ספרד) נשאר בלי שעה, ובמשחק קרוב כותבים זאת במפורש.
    function gameTimeLabel(g) {
      if (g && g.time) return g.time;
      return g && g.ended === false ? 'שעה טרם פורסמה' : '';
    }

    // ===================== עדכניות הנתונים =====================
    // לכל ליגה: live (הגיעה מהשרת), updatedAt (מתי נמשכה מהמקור), stale (השרת הגיש עותק אחרון כי המקור לא זמין).
    // ליגה שלא הגיעה מהשרת מוצגת מהנתונים המובנים בדף, וזה מסומן לגולש רק אחרי שניסיון הטעינה הסתיים.
    let hydrateSettled = false;
    function relativeTimeHe(iso, now = Date.now()) {
      const t = Date.parse(iso);
      if (!Number.isFinite(t)) return '';
      const min = Math.max(0, Math.round((now - t) / 60000));
      if (min < 1) return 'עכשיו';
      if (min < 60) return `לפני ${min} דק׳`;
      const h = Math.round(min / 60);
      if (h < 24) return h === 1 ? 'לפני שעה' : `לפני ${h} שעות`;
      const d = new Date(t);
      return `ב-${d.toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric' })}`;
    }
    function dateTimeHe(iso) {
      const t = Date.parse(iso);
      if (!Number.isFinite(t)) return '';
      return new Date(t).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    // שורת עדכון פשוטה: מתי הנתונים עודכנו. בלי הערות על מקור לא זמין או על הזנה ידנית (החלטה של לירן, דצמבר 2026).
    function leagueFreshnessHtml(l, now = Date.now()) {
      if (!l || !hydrateSettled || !l.live || !l.updatedAt) return '';
      return `<span class="text-slate-500">עודכן ${esc(relativeTimeHe(l.updatedAt, now))}</span>`;
    }
    function renderFreshness() {
      const html = leagueFreshnessHtml(getLeague());
      ['standingsFreshness', 'calendarFreshness'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.innerHTML !== html) el.innerHTML = html;
      });
    }
    setInterval(renderFreshness, 60 * 1000);

    // ===================== OFFICIAL STATE CUP DRAWS (From uploaded PDFs) =====================
    const CUP_DATA = {
      '15751': {
        title: `גביע המדינה — ליגת העל (${SEASON.label})`,
        formatNote: 'מוקדמות: משחק אחד · רבע וחצי גמר: הטוב מ-2 משחקים (גומלין) · גמר: משחק אחד.',
        prelims: [
          { num: 1, teamA: 'מג׳ד אל כרום', teamB: 'אריות חיפה', dates: ['03/01/2027 · 20:30'] }
        ],
        quarters: [
          { num: 1, teamA: 'כרישי חדרה', teamB: 'בית הלוחם תל-אביב', dates: ['משחק א׳: 13/01/2027 · 19:15', 'גומלין: 15/01/2027 · 20:15'] },
          { num: 2, teamA: 'חזי ראשל״צ', teamB: 'מנצחת מוקדמות (מג׳ד אל כרום / אריות חיפה)', isTBD_B: true, fromPrelim: 1, dates: ['משחק א׳: 06/01/2027 · 19:30', 'גומלין: 10/01/2027 · 21:00'] },
          { num: 3, teamA: 'אילן ספיבק רמת גן', teamB: 'חוסן ב״ש', dates: ['משחק א׳: 06/01/2027 · 20:30', 'גומלין: 10/01/2027 · 18:30'] },
          { num: 4, teamA: 'צה״ל תל אביב', teamB: 'ארז ספיבק ר״ג', dates: ['משחק א׳: 03/01/2027 · 18:30', 'גומלין: 10/01/2027 · 20:15'] }
        ]
      },
      '15752': {
        title: `גביע המדינה — ליגה לאומית א׳ (${SEASON.label})`,
        formatNote: 'שני משחקי מוקדמות ומשחק נוק-אאוט אחד בכל שלב.',
        prelims: [
          // הוקדם ל-20/12/2026 (במקום 03/01/2027 בהגרלה). תוצאה: העתודה ניצחה 57:45 (מסר לירן)
          { num: 1, teamA: 'בית הלוחם ירושלים', teamB: '(עתודה) אלון ספיבק ר״ג', dates: ['20/12/2026'], result: { legs: [[45, 57]] } },
          { num: 2, teamA: 'צעירים לאומית א', teamB: 'כאבול', dates: ['06/01/2027 · 18:30'] }
        ],
        quarters: [
          { num: 1, teamA: 'ביה״ל תל אביב א', teamB: 'בית הלוחם חיפה', dates: ['06/01/2027 · 18:30'] },
          { num: 2, teamA: 'צה״ל ת״א -א', teamB: 'מנצחת מוקדמות (ירושלים / עתודה)', isTBD_B: true, fromPrelim: 1, dates: ['13/01/2027 · 18:30'] },
          { num: 3, teamA: 'עדי נגב - נחלת ערן', teamB: 'מנצחת מוקדמות (צעירים / כאבול)', isTBD_B: true, fromPrelim: 2, dates: ['05/01/2027 · 19:00'] },
          { num: 4, teamA: 'ערבה ספיבק ר״ג', teamB: 'אילן חיפה', dates: ['03/01/2027'] }
        ]
      },
      '15753': {
        title: `גביע המדינה — ליגה לאומית ב׳ (${SEASON.label})`,
        formatNote: 'שני משחקי מוקדמות ומשחק נוק-אאוט אחד בכל שלב.',
        prelims: [
          { num: 1, teamA: 'כרמיאל', teamB: 'עדי נגב - נחלת ערן', dates: ['04/01/2027 · 19:30'] },
          { num: 2, teamA: 'צעירים ב ביה״ל ת״א', teamB: 'חוסן באר שבע', dates: ['06/01/2027 · 19:45'] }
        ],
        quarters: [
          { num: 1, teamA: 'בית הלוחם באר שבע', teamB: 'בית הלוחם ירושלים', dates: ['04/01/2027 · 20:30'] },
          { num: 2, teamA: 'הגולן- ביה״ל חיפה', teamB: 'מנצחת מוקדמות (כרמיאל / עדי נגב)', isTBD_B: true, fromPrelim: 1, dates: ['13/01/2027 · 19:45'] },
          { num: 3, teamA: 'שלום ראשל״צ', teamB: 'מנצחת מוקדמות (צעירים ב׳ / חוסן ב״ש)', isTBD_B: true, fromPrelim: 2, dates: ['10/01/2027 · 19:30'] },
          { num: 4, teamA: 'ב.הלוחם ים -שומר החומות', teamB: 'נשים ביה״ל אשדוד', dates: ['05/01/2027 · 18:30'] }
        ]
      }
    };

    // ===================== גביע: תוצאות ועולות =====================
    // התוצאות נשמרות בשמירה המרכזית (המנהל מזין). עולה: סכום הנקודות בכל המשחקים של המפגש, ובשוויון בסיכום
    // ההכרעה הידנית (winner). חצי הגמר: מנצחת רבע 1 מול 2, ומנצחת 3 מול 4; הגמר: מנצחות חצי הגמר.
    let CUP_RESULTS = {};
    const cupKey = (lid, stage, num) => `${lid}|${stage}|${num}`;
    // תוצאה מובנית בנתוני ההגרלה (CUP_DATA), למשחק שהתוצאה שלו ידועה מראש. תוצאה שהמנהל הזין גוברת עליה.
    function builtinCupResult(lid, stage, num) {
      const d = CUP_DATA[lid];
      const list = d && (stage === 'prelims' ? d.prelims : stage === 'quarters' ? d.quarters : null);
      const t = list && list.find(x => x.num === num);
      return (t && t.result) || null;
    }
    function cupTieOutcome(lid, stage, num) {
      const r = CUP_RESULTS[cupKey(lid, stage, num)] || builtinCupResult(lid, stage, num);
      if (!r || !Array.isArray(r.legs) || !r.legs.length) return null;
      const a = r.legs.reduce((n, l) => n + Number(l[0] || 0), 0);
      const b = r.legs.reduce((n, l) => n + Number(l[1] || 0), 0);
      const winner = a > b ? 'A' : b > a ? 'B' : (r.winner === 'A' || r.winner === 'B' ? r.winner : null);
      return { legs: r.legs, a, b, winner };
    }
    function buildCupModel(lid) {
      const cup = CUP_DATA[lid];
      if (!cup) return null;
      const tie = (stage, num, A, B, extra = {}) => {
        const o = cupTieOutcome(lid, stage, num);
        return { stage, num, A, B, ...extra, outcome: o, winnerName: o && o.winner ? (o.winner === 'A' ? A : B) : null };
      };
      const prelims = cup.prelims.map(p => tie('prelims', p.num, p.teamA, p.teamB, { dates: p.dates }));
      const quarters = cup.quarters.map(q => {
        const fed = q.fromPrelim ? prelims.find(p => p.num === q.fromPrelim) : null;
        const B = q.isTBD_B ? (fed && fed.winnerName) || null : q.teamB;
        return tie('quarters', q.num, q.teamA, B, { dates: q.dates, labelB: q.isTBD_B ? q.teamB : '' });
      });
      const W = (arr, n) => (arr.find(x => x.num === n) || {}).winnerName || null;
      const semis = [tie('semis', 1, W(quarters, 1), W(quarters, 2), { labelA: 'מנצחת רבע גמר 1', labelB: 'מנצחת רבע גמר 2' }),
                     tie('semis', 2, W(quarters, 3), W(quarters, 4), { labelA: 'מנצחת רבע גמר 3', labelB: 'מנצחת רבע גמר 4' })];
      const final = tie('final', 1, W(semis, 1), W(semis, 2), { labelA: 'מנצחת חצי גמר 1', labelB: 'מנצחת חצי גמר 2' });
      return { prelims, quarters, semis, final, champion: final.winnerName };
    }
    // שורת קבוצה במפגש: שם (או "מנצחת ..." כשעוד לא ידוע), התוצאה, והדגשת העולה
    function cupSideHtml(t, side) {
      const name = side === 'A' ? t.A : t.B;
      const label = side === 'A' ? t.labelA : t.labelB;
      const o = t.outcome;
      const won = o && o.winner === side, lost = o && o.winner && o.winner !== side;
      const score = o ? (o.legs.length > 1 ? `${o.legs.map(l => side === 'A' ? l[0] : l[1]).join(' + ')} = ${side === 'A' ? o.a : o.b}` : String(side === 'A' ? o.a : o.b)) : '';
      const nameHtml = name
        ? `<button type="button" data-cup-team="${esc(name)}" class="flex items-center gap-2 min-w-0 text-right hover:text-[#0038b8] transition">${renderTeamBadge(name, 'w-7 h-7', 'text-[9px]')}<span class="text-xs sm:text-sm truncate ${won ? 'font-black text-slate-950' : lost ? 'font-semibold text-slate-400' : 'font-extrabold text-slate-900'}">${esc(name)}</span>${won ? '<span class="text-[10px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5">עולה</span>' : ''}</button>`
        : `<span class="text-xs italic text-slate-500">${esc(label || 'ייקבע')}</span>`;
      return `<div class="flex items-center justify-between gap-2 py-1">${nameHtml}${score ? `<span class="tabular-nums text-xs sm:text-sm ${won ? 'font-black text-slate-950' : 'font-bold text-slate-400'} shrink-0" dir="ltr">${esc(score)}</span>` : ''}</div>`;
    }
    function cupTieCardHtml(t, title, accent) {
      const canEdit = state.isAdmin && t.A && t.B;
      return `
        <div class="rounded-xl border ${accent === 'gold' ? 'border-2 border-amber-300 bg-amber-50/50' : 'border-slate-200 bg-white'} p-3 shadow-sm space-y-1">
          <div class="flex items-center justify-between gap-2"><span class="text-[10px] font-black ${accent === 'gold' ? 'text-amber-700' : 'text-slate-400'}">${esc(title)}</span>
            ${canEdit ? `<button type="button" data-cup-edit="${esc(t.stage)}|${esc(t.num)}" class="text-[10px] font-extrabold text-[#0038b8] hover:underline">${t.outcome ? '✏️ עריכה' : '+ תוצאה'}</button>` : ''}</div>
          ${cupSideHtml(t, 'A')}
          <div class="border-t border-slate-100"></div>
          ${cupSideHtml(t, 'B')}
          ${t.dates && t.dates.length ? `<div class="pt-1.5 mt-1 border-t border-slate-100 text-[10px] font-bold text-slate-500 tabular-nums">${esc(t.dates.join(' · '))}</div>` : ''}
        </div>`;
    }

    function renderCopa() {
      const cup = CUP_DATA[state.leagueId];
      if (!cup) return;
      const model = buildCupModel(state.leagueId);
      document.getElementById('copaHeaderBanner').innerHTML = `
        <div class="rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3" style="background: linear-gradient(115deg, #0a142f 0%, #0038b8 60%, #b45309 100%);">
          <div>
            <div class="inline-flex items-center gap-1.5 text-[11px] font-black bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full mb-1.5">🏆 הגרלת גביע המדינה הרשמית</div>
            <h2 class="text-xl sm:text-2xl font-black tracking-tight">${esc(cup.title)}</h2>
            <p class="text-xs text-blue-100/90 mt-1">${esc(cup.formatNote)}</p>
          </div>
          <div class="text-xs font-bold bg-white/15 border border-white/25 px-3.5 py-2 rounded-xl shrink-0">
            <div>מוקדמות: ${esc(cup.prelims.length)} משחקים</div>
            <div>רבעי גמר: 4 מפגשים</div>
          </div>
        </div>
      `;

      const container = document.getElementById('copaBracketContainer');
      const champ = model.champion;
      container.innerHTML = `
        <div class="grid grid-cols-5 gap-4 items-center">
          <!-- מימין לשמאל: מוקדמות, רבע גמר, חצי גמר, גמר, זוכה -->
          <div class="space-y-4">
            <div class="text-xs font-black text-[#0038b8] text-center pb-2 border-b-2 border-[#0038b8]">מוקדמות</div>
            ${model.prelims.map(t => cupTieCardHtml(t, `משחק מוקדמות ${model.prelims.length > 1 ? t.num : ''}`)).join('')}
          </div>
          <div class="space-y-3">
            <div class="text-xs font-black text-slate-900 text-center pb-2 border-b-2 border-slate-900">רבע גמר</div>
            ${model.quarters.map(t => cupTieCardHtml(t, `רבע גמר ${t.num}`)).join('')}
          </div>
          <div class="space-y-24">
            <div class="text-xs font-black text-slate-700 text-center pb-2 border-b-2 border-slate-300">חצי גמר</div>
            ${model.semis.map(t => cupTieCardHtml(t, `חצי גמר ${t.num}`)).join('')}
          </div>
          <div class="space-y-6">
            <div class="text-xs font-black text-amber-700 text-center pb-2 border-b-2 border-amber-400">גמר</div>
            ${cupTieCardHtml(model.final, 'גמר', 'gold')}
          </div>
          <div class="space-y-4 text-center">
            <div class="text-xs font-black text-amber-700 pb-2 border-b-2 border-amber-400">זוכת הגביע</div>
            <div class="rounded-2xl border-2 border-amber-300 bg-gradient-to-b from-amber-50 to-white p-5 shadow-sm">
              <div class="text-4xl mb-2">🏆</div>
              ${champ ? `<div class="flex justify-center mb-1.5">${renderTeamBadge(champ, 'w-12 h-12', 'text-xs')}</div><div class="text-sm font-black text-slate-950">${esc(champ)}</div>` : ''}
              <div class="text-xs font-black text-amber-900">מחזיקת גביע המדינה</div>
              <div class="text-[11px] text-amber-700 mt-0.5">${esc(SEASON.label)}</div>
            </div>
          </div>
        </div>
      `;

      // טלפון: שלב אחד בכל פעם, בלי גלילה לצדדים
      document.querySelectorAll('.copa-stage-btn').forEach(b => {
        const act = b.dataset.copaStage === state.copaMobileStage;
        b.classList.toggle('scored-pill-active', act);
        b.classList.toggle('text-slate-600', !act);
      });
      const mobileBox = document.getElementById('copaMobileContainer');
      if (mobileBox) {
        const stage = state.copaMobileStage;
        mobileBox.innerHTML = stage === 'prelims' ? model.prelims.map(t => cupTieCardHtml(t, `משחק מוקדמות ${model.prelims.length > 1 ? t.num : ''}`)).join('')
          : stage === 'quarters' ? model.quarters.map(t => cupTieCardHtml(t, `רבע גמר ${t.num}`)).join('')
          : stage === 'semis' ? model.semis.map(t => cupTieCardHtml(t, `חצי גמר ${t.num}`)).join('')
          : `${cupTieCardHtml(model.final, `גמר גביע המדינה ${SEASON.label}`, 'gold')}
             ${champ ? `<div class="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-center"><div class="text-3xl">🏆</div><div class="font-black text-slate-950 mt-1">${esc(champ)}</div><div class="text-xs font-bold text-amber-800">מחזיקת גביע המדינה ${esc(SEASON.label)}</div></div>` : ''}`;
      }
    }
    // לחיצות בגביע: קבוצה פותחת את עמוד הקבוצה; מנהל פותח הזנת תוצאה
    ['copaBracketContainer', 'copaMobileContainer'].forEach(id => document.getElementById(id)?.addEventListener('click', e => {
      const edit = e.target.closest('[data-cup-edit]');
      if (edit) { const [stage, num] = edit.dataset.cupEdit.split('|'); openCupResultModal(state.leagueId, stage, Number(num)); return; }
      const tm = e.target.closest('[data-cup-team]');
      if (tm) openTeamProfile(tm.dataset.cupTeam, state.leagueId);
    }));

    // ---- הזנת תוצאת גביע (מנהל). רבע וחצי גמר בליגת העל: שני משחקים (בית וגומלין) ----
    let cupEditing = null;
    function cupLegsCount(lid, stage) {
      const cup = CUP_DATA[lid];
      if (stage === 'quarters') return Math.max(1, ...cup.quarters.map(q => q.dates.length));
      if (stage === 'semis') return lid === '15751' ? 2 : 1;
      return 1;
    }
    function openCupResultModal(lid, stage, num) {
      const model = buildCupModel(lid);
      const t = stage === 'final' ? model.final : (model[stage] || []).find(x => x.num === num);
      if (!t || !t.A || !t.B) return;
      cupEditing = { lid, stage, num, t };
      const legs = cupLegsCount(lid, stage);
      const cur = CUP_RESULTS[cupKey(lid, stage, num)];
      const val = (i, j) => (cur && cur.legs && cur.legs[i] && Number.isFinite(cur.legs[i][j])) ? cur.legs[i][j] : '';
      const input = (i, j) => `<input type="number" inputmode="numeric" min="0" max="250" data-leg="${i}" data-side="${j}" value="${esc(val(i, j))}" class="w-20 text-center border border-slate-300 rounded-lg px-2 py-1.5 font-black tabular-nums">`;
      document.getElementById('cupResultTitle').textContent = `תוצאת גביע · ${stage === 'prelims' ? 'מוקדמות' : stage === 'quarters' ? 'רבע גמר' : stage === 'semis' ? 'חצי גמר' : 'גמר'} ${stage === 'final' ? '' : num}`;
      document.getElementById('cupResultFields').innerHTML = Array.from({ length: legs }, (_, i) => `
        <div class="rounded-xl border border-slate-200 p-2.5 space-y-1.5">
          ${legs > 1 ? `<div class="text-[11px] font-black text-slate-500">${i === 0 ? 'משחק א׳' : 'גומלין'}${t.dates && t.dates[i] ? ' · ' + esc(t.dates[i].replace(/^.*?:\s*/, '')) : ''}</div>` : ''}
          <div class="flex items-center justify-between gap-2"><span class="font-extrabold truncate">${esc(t.A)}</span>${input(i, 0)}</div>
          <div class="flex items-center justify-between gap-2"><span class="font-extrabold truncate">${esc(t.B)}</span>${input(i, 1)}</div>
        </div>`).join('') + `
        <label class="flex items-center gap-2 text-xs text-slate-600">הכרעה בשוויון בסיכום:
          <select id="cupWinnerSel" class="border border-slate-300 rounded-lg px-2 py-1">
            <option value="">אוטומטי לפי הסכום</option>
            <option value="A" ${cur && cur.winner === 'A' ? 'selected' : ''}>${esc(t.A)}</option>
            <option value="B" ${cur && cur.winner === 'B' ? 'selected' : ''}>${esc(t.B)}</option>
          </select></label>`;
      document.getElementById('cupResultErr').classList.add('hidden');
      document.getElementById('cupResultDelete').classList.toggle('hidden', !cur);
      document.getElementById('cupResultModal').classList.remove('hidden');
    }
    function closeCupResultModal() { document.getElementById('cupResultModal').classList.add('hidden'); cupEditing = null; }
    async function saveCupResult(value) {
      if (!cupEditing) return;
      const { lid, stage, num } = cupEditing;
      const key = cupKey(lid, stage, num);
      const err = document.getElementById('cupResultErr');
      try {
        const r = await fetch('/api/portal-data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'cup', key, value }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'השמירה נכשלה');
        if (value) CUP_RESULTS[key] = value; else delete CUP_RESULTS[key];
        closeCupResultModal();
        renderCopa();
      } catch (e) {
        err.textContent = e.message || 'השמירה נכשלה';
        err.classList.remove('hidden');
      }
    }
    document.getElementById('cupResultForm').addEventListener('submit', e => {
      e.preventDefault();
      if (!cupEditing) return;
      const legs = cupLegsCount(cupEditing.lid, cupEditing.stage);
      const inputs = [...document.querySelectorAll('#cupResultFields [data-leg]')];
      const value = { legs: Array.from({ length: legs }, (_, i) => [0, 1].map(j => inputs.find(x => x.dataset.leg == i && x.dataset.side == j).value.trim())) };
      // גומלין שעוד לא שוחק: שומרים רק את המשחק הראשון
      if (legs > 1 && value.legs[1].every(v => v === '')) value.legs = [value.legs[0]];
      const bad = value.legs.some(l => l.some(v => v === '' || !/^\d{1,3}$/.test(v)));
      if (bad) { const er = document.getElementById('cupResultErr'); er.textContent = 'יש להזין ניקוד מלא (מספרים בלבד)'; er.classList.remove('hidden'); return; }
      value.legs = value.legs.map(l => l.map(Number));
      const w = document.getElementById('cupWinnerSel').value;
      if (w) value.winner = w;
      saveCupResult(value);
    });
    document.getElementById('cupResultDelete').addEventListener('click', () => { if (cupEditing) saveCupResult(null); });
    document.getElementById('cupResultModal').addEventListener('click', e => {
      if (e.target.id === 'cupResultModal' || e.target.closest('[data-close-cup]')) closeCupResultModal();
    });

    const TEAM_COLORS = [
      '#0038b8', '#0f766e', '#b91c1c', '#1d4ed8', '#6d28d9',
      '#c2410c', '#0369a1', '#15803d', '#be123c', '#3730a3'
    ];
    function getTeamColor(teamName) {
      let hash = 0;
      for (let i = 0; i < teamName.length; i++) hash = (hash * 31 + teamName.charCodeAt(i)) >>> 0;
      return TEAM_COLORS[hash % TEAM_COLORS.length];
    }
    function getMonogram(name) {
      const clean = name.replace(/[()"״׳-]/g, ' ').trim().split(/\s+/);
      if (clean.length >= 2) return (clean[0][0] + clean[1][0]).toUpperCase();
      return name.slice(0, 2);
    }
    const TEAM_LOGOS = {
      // ליגת העל
      'אילן ספיבק רמת גן': 'https://loglig.com/assets/teams/logo_25012026154557509.png',
      'כרישי חדרה': 'https://loglig.com/assets/teams/logo_01022026214908913.png',
      'בית הלוחם תל-אביב': 'https://loglig.com/assets/teams/logo_25012026154706340.png',
      'אריות חיפה': 'https://loglig.com/assets/teams/logo_25012026154732622.png',
      'מג׳ד אל כרום': 'https://loglig.com/assets/teams/logo_29092021120054657.jpg',
      'ארז ספיבק ר״ג': 'https://loglig.com/assets/teams/logo_25012026154630483.png',
      'צה״ל תל אביב': 'https://loglig.com/assets/teams/logo_25012026154900421.png',
      'חזי ראשל״צ': 'https://loglig.com/assets/teams/logo_25012026154802128.png',
      'חוסן ב״ש': 'https://loglig.com/assets/teams/logo_25012026154926807.png',
      // לאומית א׳
      '(עתודה) אלון ספיבק ר״ג': 'https://loglig.com/assets/teams/logo_25012026153938206.png',
      'אילן חיפה': 'https://loglig.com/assets/teams/logo_21012026103031597.png',
      'צעירים לאומית א': 'https://loglig.com/assets/teams/logo_25012026154353057.png',
      'ביה״ל תל אביב א': 'https://loglig.com/assets/teams/logo_25012026154234756.png',
      'כאבול': 'https://loglig.com/assets/teams/logo_14012026133321842.jpg',
      'בית הלוחם חיפה': 'https://loglig.com/assets/teams/logo_02092025125745292.png',
      'בית הלוחם ירושלים': 'https://loglig.com/assets/teams/logo_02092025125815103.png',
      'ערבה ספיבק ר״ג': 'https://loglig.com/assets/teams/logo_25012026154045745.png',
      'צה״ל ת״א -א': 'https://loglig.com/assets/teams/logo_25012026154319774.png',
      // לאומית ב׳
      'הגולן- ביה״ל חיפה': 'https://loglig.com/assets/teams/logo_18012026085737464.jpg',
      'בית הלוחם באר שבע': 'https://loglig.com/assets/teams/logo_26012026210459072.jpg',
      'שלום ראשל״צ': 'https://loglig.com/assets/teams/logo_25012026155300765.png',
      'כרמיאל': 'https://loglig.com/assets/teams/logo_02092025125947174.png',
      'עדי נגב - נחלת ערן': 'https://loglig.com/assets/teams/logo_20112025073421916.jpg',
      'חוסן באר שבע': 'https://loglig.com/assets/teams/logo_25012026155336641.png',
      // 🇩🇪 גרמניה — RBBL1 Bundesliga (9/9)
      'RSB Thuringia Bulls': 'https://thbulls.com/fileadmin/user_upload/Startseite/SliderLogo.png',
      'RSV Lahn-Dill': 'https://rsvlahndill.de/wp-content/uploads/2023/06/2023_rsv_logo_ohne-claim-border.png',
      'Spinto Münsterland': 'https://bbc-muensterland.de/wp-content/uploads/2020/07/SpintoLogo-scaled.png',
      'Hannover United': 'https://yt3.googleusercontent.com/0VWKeFCUa72MijUdsmRpWcMw9e_886rsCUm2gCzfVXIyQgO4DkaFotA0O_LaUzglNdsmXsvIbw=s900-c-k-c0x00ffffff-no-rj',
      'Doneck Dolphins Trier': 'https://bbc-muensterland.de/wp-content/uploads/2024/07/doneck-Dolphins.png',
      'RB Zwickau e.V.': 'https://rbzwickau.de/wp-content/uploads/1Logos_Verein/RB-Zwickau-Logo-Vollfarbe.png',
      'Rhine River Rhinos': 'https://bbc-muensterland.de/wp-content/uploads/2024/07/RRRlogo.png',
      'RBC Köln 99ers': 'https://upload.wikimedia.org/wikipedia/de/d/d4/Koeln99er.svg',
      'RBB München Iguanas': 'https://rbb-muenchen.de/wp-content/uploads/2019/08/rbb_logo_cmyk_pos_small-scaled.png',
      // 🇪🇸 ספרד — SuperLiga BSR (verified static + live club-site extraction)
      'BBK BILBAO BSR': 'https://yt3.googleusercontent.com/ytc/AIdro_m9coWMQZiFGkqcDXZEzQA-FwrNXAtWg0wiBqy7Nz2oF3o=s900-c-k-c0x00ffffff-no-rj',
      'ECONY GRAN CANARIA': 'https://baloncestoecony.com/wp-content/uploads/2025/10/adm-econy-logo-2025.png',
      'MENARINI JOVENTUT': 'https://upload.wikimedia.org/wikipedia/commons/b/b3/Club_Joventut_de_Badalona_%28logo%29.svg',
      'CD ILUNION': 'https://api.clupik.com/clubs/7785/images/splash.png',
      // 🇮🇹 איטליה — Serie A FIPIC (7/10 verified static + 3/10 live club-site extraction)
      'Asinara Waves E-Ambiente': 'https://asinarawaves.it/wp-content/uploads/2025/04/logo-asinara-waves-892x1024.png',
      'Unipol Briantea 84 Ets': 'https://upload.wikimedia.org/wikipedia/it/4/44/Briantea-84-Logo.png',
      'Dinamo Lab Arl Banco di Sardegna': 'https://upload.wikimedia.org/wikipedia/commons/3/3d/Logo_dinamo.png',
      'S. Stefano Kos Group': 'https://www.sstefanosport.it/wp-content/uploads/2025/02/Logo_rotondo-300x300.png',
      'Deco Amicacci Abruzzo': 'https://upload.wikimedia.org/wikipedia/commons/0/02/Amicacci_Abruzzo_Logo.png',
      'Padova Millennium Basket': 'https://yt3.googleusercontent.com/eW47SuP80GkNdBkVRvyv0nJ50djJVODGwXWqjZ2Dt5NTAxDuAijDo57OaJRjly_SOcA_m9ao=s160-c-k-c0x00ffffff-no-rj',
      'Special Bergamo Sport Montello': 'https://yt3.googleusercontent.com/ytc/AIdro_k6ZYrRiAxanzTvfkCfEYWQpoTt8fvOBlzLbAwws1zncA=s900-c-k-c0x00ffffff-no-rj'
    };

    function isValidClubLogoUrl(u) {
      return !!u && !/youtube\.com\/img|yt_1200|ytimg\.com/i.test(u);
    }

    function getTeamLogoUrl(name) {
      if (!name) return '';
      if (isValidClubLogoUrl(TEAM_LOGOS[name])) return TEAM_LOGOS[name];
      const low = String(name).trim().toLowerCase();
      for (const [k, v] of Object.entries(TEAM_LOGOS)) {
        if (k.trim().toLowerCase() === low && isValidClubLogoUrl(v)) return v;
      }
      return '';
    }

    // לוגו מ-Loglig עובר דרך אופטימיזציית התמונות של Vercel (/_next/image): קובץ WebP קטן שנשמר שם 30 יום,
    // כך שהלוגו מוצג מהר וגם כש-Loglig איטי או לא זמין. אם הנתיב הזה נכשל, התמונה חוזרת לכתובת המקורית.
    function optimizedLogoSrc(url) {
      try {
        const u = new URL(url);
        if (u.protocol === 'https:' && !u.port && /^(www\.)?loglig\.com$/i.test(u.hostname)) {
          return `/_next/image?url=${encodeURIComponent(u.href)}&w=128&q=80`;
        }
      } catch (e) {}
      return url;
    }

    function renderTeamBadge(name, sizeCls, textCls) {
      const col = getTeamColor(name);
      const url = getTeamLogoUrl(name);
      const mono = getMonogram(name);
      if (url) {
        return `<span class="relative ${esc(sizeCls)} rounded-full bg-white shadow-md overflow-hidden inline-flex items-center justify-center shrink-0" style="border: 2px solid ${esc(col)}44;">
          <img src="${esc(safeUrl(optimizedLogoSrc(url)))}" data-orig="${esc(safeUrl(url))}" alt="${esc(name)}" class="w-full h-full object-contain ${esc(/thuringia|bulls/i.test(name) ? 'scale-[2.2]' : /stefano/i.test(name) ? 'scale-[1.28]' : 'scale-[1.12] p-0.5')}" loading="lazy" onerror="if(this.dataset.orig&&this.src!==this.dataset.orig){this.src=this.dataset.orig}else{this.style.display='none';this.nextElementSibling.style.display='flex'}" />
          <span style="display:none;background:${esc(col)}" class="w-full h-full rounded-full text-white ${esc(textCls)} font-black items-center justify-center">${esc(mono)}</span>
        </span>`;
      }
      return `<span class="${esc(sizeCls)} rounded-full text-white ${esc(textCls)} font-black inline-flex items-center justify-center shrink-0 shadow-md" style="background:${esc(col)}; border: 2px solid rgba(255,255,255,0.6);">${esc(mono)}</span>`;
    }


    const state = {
      country: 'IL',
      isAdmin: false,
      leagueId: '15751',
      mainTab: 'clasificacion',   // ברירת המחדל: טבלת הדירוג של הליגה
      mobileHome: true,   // טלפון: מסך הבית (משחקי היום + טבלת הליגה) הוא ברירת המחדל
      detailView: null,
      todayExpanded: false,
      selectedRound: 'ALL',
      filterTeam: '',
      filterVenue: '',
      showPast: true,
      videoOnly: false,
      customVideos: {},
      editingVideoMatchKey: null,
      sortCol: 'pts',
      sortDir: 'desc',
      standingsMode: 'table',
      playerSortCol: 'totalPts',
      playerSortDir: 'desc',
      playerFilterTeam: 'ALL',
      playerSearch: '',
      teamSearch: '',
      activeMatchId: null,
      activeMatchLeagueId: null,
      matchSubTab: 'resumen',
      activeTeamName: null,
      activeTeamLeagueId: null,
      copaMobileStage: 'quarters'
    };


    try {
      const savedVids = localStorage.getItem('wheelchair_portal_videos_v1');
      if (savedVids) state.customVideos = JSON.parse(savedVids) || {};
    } catch (e) {}

    function getMatchVideoUrl(match) {
      return state.customVideos[match.id] || match.videoUrl || '';
    }

    // שם הפלטפורמה של קישור שידור שאינו יוטיוב (נפתח בחלון חיצוני ולא מוטמע)
    function videoHostName(url) {
      try {
        const h = new URL(url).hostname.toLowerCase().replace(/^(www|m|web)\./, '');
        if (h === 'facebook.com' || h === 'fb.watch' || h.endsWith('.facebook.com')) return 'פייסבוק';
        if (h === 'instagram.com') return 'אינסטגרם';
        if (h === 'twitch.tv') return 'Twitch';
      } catch (e) {}
      return '';
    }
    // דפי שידור של קבוצות בישראל. אין בהם קישור למשחק מסוים, ולכן הם מוצגים כ"שידור אפשרי"
    // רק כשאין למשחק קישור צפייה משלו. MyPlay באולם ספיבק משדר רק בשידור חי, ולכן לא מוצג למשחק שנגמר.
    const IL_TEAM_BROADCASTS = [
      { team: 'מג׳ד אל כרום', url: 'https://www.facebook.com/groups/604588242898752/user/100090471961584/', host: 'פייסבוק', after: true },
      { team: 'אילן חיפה', url: 'https://www.youtube.com/@Haifa_Wheelchair_Basketball/streams', host: 'יוטיוב', after: true }
    ];
    const IL_VENUE_BROADCASTS = [
      { venue: 'ספיבק', url: 'https://share.myplay.com/public-live/Ramat_Gan_Ilan', host: 'MyPlay', after: false }
    ];
    function possibleBroadcast(m) {
      if (!m || getMatchVideoUrl(m)) return null;
      const t = IL_TEAM_BROADCASTS.find(b => (b.after || !m.ended) && (m.home === b.team || m.away === b.team));
      if (t) return t;
      const v = IL_VENUE_BROADCASTS.find(b => (b.after || !m.ended) && String(m.venue || '').includes(b.venue));
      return v || null;
    }
    function possibleBroadcastChip(m, small) {
      const b = possibleBroadcast(m);
      if (!b) return '';
      const label = m.ended ? `אולי צולם · ${b.host}` : `שידור אפשרי · ${b.host}`;
      const title = m.ended ? 'אם המשחק צולם, הוא יופיע בדף הזה' : 'הקבוצה משדרת חלק מהמשחקים. אין התחייבות לשידור של המשחק הזה';
      return `<a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer" title="${esc(title)}" class="inline-flex items-center gap-1 ${small ? 'px-2 py-0.5' : 'px-2.5 py-1 text-[11px]'} rounded-full font-bold border border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 transition whitespace-nowrap"><span>📺</span><span>${esc(label)}</span></a>`;
    }
    function extractYouTubeId(url) {
      if (!url) return null;
      const m = url.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
      return m ? m[1] : null;
    }

    function openVideoModal(matchId, label, currentUrl) {
      state.editingVideoMatchKey = matchId;
      document.getElementById('videoModalMatchLabel').textContent = label;
      document.getElementById('videoUrlInput').value = currentUrl || '';
      document.getElementById('videoModalErr').classList.add('hidden');
      document.getElementById('videoLinkModal').classList.remove('hidden');
    }

    function getLeague(id) { return LEAGUES[id || state.leagueId]; }
    function inferRound(item) {
      if (item.round) return item.round;
      const m = (item.source || '').match(/מחזור\s*(\d+)/);
      return m ? Number(m[1]) : 0;
    }
    function parseDateKey(dt) {
      const p = (dt || '01/01/2026').split('/');
      return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : dt;
    }
    function formatHebrewDate(dt) {
      const p = dt.split('/');
      if (p.length !== 3) return dt;
      const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
      const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
      const months = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
      return `יום ${days[d.getDay()]} · ${Number(p[0])} ${months[d.getMonth()]}`;
    }
    function getAllMatchesForLeague(league) {
      const past = league.results.map(r => ({ ...r, ended: true, roundNum: inferRound(r) }));
      const future = league.upcoming.map((u, idx) => ({
        ...u, id: `u_${league.id}_${idx}`, ended: false, roundNum: inferRound(u), homeScore: null, awayScore: null
      }));
      return [...past, ...future].sort((a, b) => parseDateKey(a.date).localeCompare(parseDateKey(b.date)) || (a.time || '').localeCompare(b.time || ''));
    }

    function getTeamForm(league, teamName) {
      return league.results
        .filter(r => r.home === teamName || r.away === teamName)
        .sort((a, b) => parseDateKey(a.date).localeCompare(parseDateKey(b.date)))
        .slice(-5)
        .map(r => (r.home === teamName && r.homeScore > r.awayScore) || (r.away === teamName && r.awayScore > r.homeScore));
    }

    // ===================== HEADER & LEAGUE SWITCHER =====================
    function renderHeaderAndLeagueCards() {
      const c = COUNTRIES[state.country];
      const l = getLeague();
      document.body.dataset.country = state.country;

      // Update header branding & country buttons
      document.getElementById('brandMainTitle').textContent = c.title;
      document.getElementById('brandSubTitle').textContent = c.sub;
      document.getElementById('headerLogligLink').href = safeUrl(l.tableUrl) || '#';
      document.getElementById('headerLogligLink').textContent = `${(c.officialLabel || c.sourceLabel).split(' ')[0]} ↗`;
      const ftEl = document.getElementById('portalFooterText');
      if (ftEl) {
        ftEl.textContent = state.country === 'IL'
          ? `פורטל תחרויות כדורסל בכיסאות גלגלים ישראל · נתוני אמת מ-Loglig (עונת ${SEASON.label} · ליגת העל, לאומית א׳ ולאומית ב׳)`
          : `פורטל כדורסל בכיסאות גלגלים · ${c.title} (עונת ${SEASON.label} · ${c.sourceLabel})`;
      }
      document.getElementById('countrySourceBadge').textContent = c.officialLabel
        ? `מקור רשמי: ${c.officialLabel} · נתונים: ${c.sourceLabel}`
        : `מקור רשמי: ${c.sourceLabel}`;

      document.querySelectorAll('.country-btn').forEach(btn => {
        const act = btn.dataset.country === state.country;
        btn.style.backgroundColor = act ? 'var(--theme-primary)' : '#f8fafc';
        btn.style.color = act ? '#ffffff' : '#1e293b';
        btn.style.borderColor = act ? 'var(--theme-primary)' : '#cbd5e1';
        btn.style.opacity = '1';
        btn.style.transform = 'scale(1)';
        btn.classList.toggle('shadow-md', act);
      });

      // Toggle Cup tab visibility (Israel only)
      const cupBtn = document.getElementById('tabBtnCopa');
      const tabsBar = document.getElementById('mainTabsBar');
      if (cupBtn && tabsBar) {
        cupBtn.classList.toggle('hidden', !c.hasCup);
        tabsBar.classList.toggle('grid-cols-4', c.hasCup);
        tabsBar.classList.toggle('grid-cols-3', !c.hasCup);
      }

      // Cross-fade Israel league images vs clean flag gradient for Europe
      ['15751', '15752', '15753'].forEach(id => {
        const bgEl = document.getElementById('bg-' + id);
        if (!bgEl) return;
        const on = state.country === 'IL' && id === state.leagueId;
        if (on && !bgEl.getAttribute('src') && bgEl.dataset.src) bgEl.src = bgEl.dataset.src;   // טעינה רק כשצריך
        bgEl.style.opacity = on ? '0.94' : '0';
      });

      const grid = document.getElementById('leagueCardsGrid');
      const euroBar = document.getElementById('euroIsraeliPlayersBar');

      if (state.country === 'IL') {
        grid.className = 'flex flex-wrap gap-2';
        euroBar.classList.add('hidden');
        grid.innerHTML = c.leagues.map(id => `<button type="button" data-pick-league="${esc(id)}" class="shrink-0 min-h-[40px] px-5 rounded-full text-sm font-extrabold border-2 transition ${id === state.leagueId ? 'scored-pill-active' : 'bg-white/95 text-slate-700 border-slate-200 hover:border-[#0038b8]'}">${esc(LEAGUES[id].name)}</button>`).join('');
        grid.querySelectorAll('[data-pick-league]').forEach(btn => {
          btn.addEventListener('click', () => pickLeague(btn.dataset.pickLeague));
        });
      } else {
        // Single-league European Country Hero Banner
        const leader = officialOrder(l.standings)[0];
        grid.className = 'grid grid-cols-1';
        grid.innerHTML = `
          <div class="fed-header-bg text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-white/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div class="inline-flex items-center gap-1.5 text-[11px] font-black bg-white/15 border border-white/25 px-3 py-0.5 rounded-full mb-2">
                <span class="inline-flex items-center">${flagSvg(c.code)}</span><span>ליגה ראשונה · עונת ${esc(SEASON.label)}</span>
              </div>
              <h2 class="text-2xl sm:text-3xl font-black tracking-tight">${esc(l.name)}</h2>
              <p class="text-xs sm:text-sm text-white/85 mt-1">מוליכת הטבלה: <strong class="text-amber-300">${esc(leader.name)} (${esc(leader.w)}-${esc(leader.l)})</strong> · ${esc(l.standings.length)} קבוצות · ${esc(l.results.length)} תוצאות אחרונות</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <a href="${esc(safeUrl(l.tableUrl))}" target="_blank" rel="noopener noreferrer" class="bg-white text-slate-900 font-extrabold text-xs px-4 py-2 rounded-full shadow hover:bg-slate-100 transition">לאתר ההתאחדות ↗</a>
            </div>
          </div>
        `;
        if (l.israeliPlayers && l.israeliPlayers.length) {
          euroBar.classList.remove('hidden');
          euroBar.innerHTML = `
            <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-3.5 shadow-sm flex flex-wrap items-center gap-2">
              <span class="text-xs font-black text-slate-900 inline-flex items-center gap-1.5 ml-1">🇮🇱 שחקנים ישראלים בליגה:</span>
              ${l.israeliPlayers.map(p => `
                <button data-iso-team="${esc(p.team)}" class="inline-flex items-center gap-1.5 text-xs font-extrabold px-3 py-1 rounded-full border transition hover:scale-[1.02] theme-soft-bg">
                  <span>${esc(p.name)}</span>
                  <span class="opacity-70">· ${esc(p.team)}</span>
                </button>
              `).join('')}
            </div>
          `;
          euroBar.querySelectorAll('[data-iso-team]').forEach(b => b.addEventListener('click', () => openTeamProfile(b.dataset.isoTeam, l.id)));
        } else {
          euroBar.classList.add('hidden');
        }
      }

      document.querySelectorAll('.main-tab-btn').forEach(btn => {
        const active = !state.detailView && btn.dataset.mainTab === state.mainTab;
        btn.classList.toggle('scored-tab-active', active);
        btn.classList.toggle('text-slate-600', !active);
      });
    }

    // ===================== VIEW A: CALENDARIO =====================
    let lastCalendarCount = 0;
    function renderMobileFilterRow(count) {
      const n = (state.filterTeam ? 1 : 0) + (state.filterVenue ? 1 : 0) + (state.showPast ? 0 : 1) + (state.videoOnly ? 1 : 0);
      const icon = document.getElementById('mobileFilterIcon');
      if (icon && !icon.firstChild) icon.innerHTML = mIcon('filter');
      const badge = document.getElementById('mobileFilterCount');
      badge.textContent = String(n);
      badge.classList.toggle('hidden', n === 0);
      badge.classList.toggle('inline-flex', n > 0);
      const cnt = count === 1 ? 'משחק אחד' : `${count} משחקים`;
      document.getElementById('mobileMatchCount').textContent = cnt;
      document.getElementById('mobileVideoChip').className = `inline-flex items-center gap-1 px-3 min-h-[40px] rounded-xl border text-xs font-extrabold ${state.videoOnly ? 'bg-rose-600 border-rose-600 text-white' : 'bg-slate-50 border-slate-200 text-rose-700 active:bg-slate-100'}`;
      const done = document.getElementById('sheetFilterDone');
      if (done) done.textContent = count === 1 ? 'הצג משחק אחד' : `הצג ${count} משחקים`;
    }
    // גולל ללוח המשחקים של היום, ואם אין משחקים היום – לתאריך הקרוב הבא (ואם הכול כבר עבר – לאחרון)
    // גלילה לאלמנט בלוח, מתחת לכותרת הדביקה
    function scrollCalTo(el, instant) {
      const hdr = document.querySelector('header');
      const top = el.getBoundingClientRect().top + window.scrollY - ((hdr ? hdr.getBoundingClientRect().height : 0) + 10);
      window.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
    }

    // ===================== סרגל מחזורים בצד הלוח =====================
    // סרגל צף בצד המסך: חזרה למעלה, ומספר לכל מחזור שגולל אל היום הראשון שלו. המחזור שעל המסך מודגש תוך כדי גלילה.
    // המחזור "של" יום משחקים: זה שרוב המשחקים באותו יום שייכים אליו (משחק נדחה ממחזור קודם לא משנה את זה)
    function mainRoundOf(list) {
      const cnt = new Map();
      list.forEach(m => { if (m.roundNum > 0) cnt.set(m.roundNum, (cnt.get(m.roundNum) || 0) + 1); });
      let best = 0, n = 0;
      cnt.forEach((c, r) => { if (c > n || (c === n && r < best)) { best = r; n = c; } });
      return best;
    }
    // נקודת העוגן של כל מחזור בלוח: היום הראשון שבו הוא המחזור העיקרי (ולא יום שבו יש רק משחק נדחה שלו).
    // העוגנים לא יורדים לאורך הסרגל, כדי שגרירה למטה תמיד תגלול למטה.
    function roundAnchors() {
      const hdr = document.querySelector('header');
      const off = (hdr ? hdr.getBoundingClientRect().height : 0) + 10;
      const groups = [...document.querySelectorAll('#calendarMatchesContainer [data-cal-rounds]')];
      const out = new Map();
      let floor = 0;
      [...document.querySelectorAll('#roundRail [data-rail-round]')].forEach(b => {
        const r = b.dataset.railRound;
        const g = groups.find(x => x.dataset.calMain === r) || groups.find(x => x.dataset.calRounds.split(',').includes(r));
        if (!g) return;
        const top = Math.max(floor, g.getBoundingClientRect().top + window.scrollY - off);
        floor = top;
        out.set(r, { el: g, top });
      });
      return out;
    }
    function renderRoundRail(rounds, currentRound) {
      const rail = document.getElementById('roundRail');
      if (!rail) return;
      const groups = [...document.querySelectorAll('#calendarMatchesContainer [data-cal-rounds]')];
      const calHidden = document.getElementById('view-calendario').classList.contains('hidden') || !!state.detailView;
      if (calHidden || state.selectedRound !== 'ALL' || rounds.length < 2 || groups.length < 2) { rail.classList.add('hidden'); rail.innerHTML = ''; return; }
      const present = new Set(groups.flatMap(g => g.dataset.calRounds.split(',').map(Number)));
      rail.innerHTML = `
        <button type="button" data-rail-top class="w-8 h-8 shrink-0 rounded-full text-sm font-black text-[#0038b8] hover:bg-blue-50 transition" title="חזרה למעלה" aria-label="חזרה למעלה">↑</button>
        ${rounds.filter(r => present.has(r)).map(r => `
          <button type="button" data-rail-round="${esc(r)}" class="relative w-8 h-8 max-sm:w-7 max-sm:h-7 shrink-0 rounded-full text-[11px] font-black tabular-nums border border-transparent text-slate-600 hover:bg-slate-100 transition" title="מחזור ${esc(r)}${r === currentRound ? ' · נוכחי' : ''}" aria-label="מחזור ${esc(r)}">
            ${esc(r)}${r === currentRound ? '<span class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white"></span>' : ''}
          </button>`).join('')}`;
      rail.classList.remove('hidden');
      updateRoundRailActive();
    }
    function updateRoundRailActive() {
      const rail = document.getElementById('roundRail');
      if (!rail || rail.classList.contains('hidden')) return;
      const hdr = document.querySelector('header');
      // מחזור "על המסך": היום האחרון שהכותרת שלו כבר עברה את השליש העליון של המסך
      const line = (hdr ? hdr.getBoundingClientRect().height : 0) + Math.round(window.innerHeight / 3);
      const groups = [...document.querySelectorAll('#calendarMatchesContainer [data-cal-rounds]')];
      let active = groups[0];
      for (const g of groups) { if (g.getBoundingClientRect().top <= line) active = g; else break; }
      const r = active ? (active.dataset.calMain || active.dataset.calRounds.split(',')[0]) : '';
      // בטלפון הסרגל מקופל (חץ למעלה + המחזור שעל המסך), כדי לא להסתיר את התוצאות בכרטיסים. לחיצה על המחזור פותחת את כל הרשימה.
      const collapsed = isMobile() && !railExpanded;
      rail.querySelectorAll('[data-rail-round]').forEach(b => {
        const on = b.dataset.railRound === r;
        b.classList.toggle('scored-pill-active', on);
        b.classList.toggle('text-slate-600', !on);
        b.classList.toggle('hidden', collapsed && !on);
        if (on && !railDrag && rail.scrollHeight > rail.clientHeight) {
          const bt = b.offsetTop, h = rail.clientHeight;
          if (bt < rail.scrollTop || bt > rail.scrollTop + h - b.offsetHeight) rail.scrollTop = bt - h / 2;
        }
      });
    }
    let railTick = false, railExpanded = false;
    window.addEventListener('scroll', () => {
      if (railTick) return;
      railTick = true;
      requestAnimationFrame(() => { railTick = false; updateRoundRailActive(); });
    }, { passive: true });
    // גרירה על הסרגל: מחליקים אצבע / עכבר לאורך המספרים, והלוח נגלל איתם ברציפות. בטלפון הגרירה גם פותחת את הסרגל המקופל.
    let railDrag = null, railDragged = false;
    // הלוח לא מדלג אל היעד אלא מחליק אליו (בכל פריים מתקרב חלק מהמרחק), כך שהתנועה רכה גם כשהאצבע זזה מהר.
    let scrubTarget = null, scrubRaf = 0;
    function scrubStep() {
      scrubRaf = 0;
      if (scrubTarget == null) return;
      const cur = window.scrollY, d = scrubTarget - cur;
      if (Math.abs(d) < 1) { window.scrollTo({ top: scrubTarget, behavior: 'instant' }); scrubTarget = null; return; }
      window.scrollTo({ top: cur + d * 0.28, behavior: 'instant' });
      scrubRaf = requestAnimationFrame(scrubStep);
    }
    function railScrub(clientY) {
      const anchors = roundAnchors();
      const pts = [...railEl.querySelectorAll('[data-rail-round]')].filter(b => !b.classList.contains('hidden') && anchors.has(b.dataset.railRound)).map(b => {
        const q = b.getBoundingClientRect();
        return { y: q.top + q.height / 2, top: anchors.get(b.dataset.railRound).top };
      });
      if (!pts.length) return;
      let top;
      if (clientY <= pts[0].y) top = pts[0].top;
      else if (clientY >= pts[pts.length - 1].y) {
        // מתחת למספר האחרון: ממשיכים עד סוף הלוח
        const last = pts[pts.length - 1];
        const end = Math.max(last.top, document.documentElement.scrollHeight - window.innerHeight);
        top = last.top + (end - last.top) * Math.min(1, (clientY - last.y) / 30);
      } else {
        const i = pts.findIndex((p, k) => k < pts.length - 1 && clientY >= p.y && clientY < pts[k + 1].y);
        const a = pts[i], b = pts[i + 1];
        top = a.top + (b.top - a.top) * ((clientY - a.y) / (b.y - a.y));
      }
      scrubTarget = Math.max(0, Math.min(top, document.documentElement.scrollHeight - window.innerHeight));
      if (!scrubRaf) scrubRaf = requestAnimationFrame(scrubStep);
    }
    const railEl = document.getElementById('roundRail');
    railEl.addEventListener('pointerdown', e => {
      if (!e.target.closest('[data-rail-round]')) return;
      railDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: null, moving: false };
      railDragged = false;
    });
    railEl.addEventListener('pointermove', e => {
      if (!railDrag || e.pointerId !== railDrag.id) return;
      if (!railDrag.moving) {
        if (Math.abs(e.clientY - railDrag.y) < 6) return;
        railDrag.moving = true;
        railDragged = true;
        try { railEl.setPointerCapture(e.pointerId); } catch (err) {}
        if (isMobile() && !railExpanded) { railExpanded = true; updateRoundRailActive(); }
      }
      e.preventDefault();
      // כשהסרגל ארוך מהמסך, גלילה שלו כשהאצבע ליד הקצוות
      const rb = railEl.getBoundingClientRect();
      if (railEl.scrollHeight > railEl.clientHeight) {
        if (e.clientY < rb.top + 24) railEl.scrollTop -= 12;
        else if (e.clientY > rb.bottom - 24) railEl.scrollTop += 12;
      }
      // גלילה רציפה: המיקום על הסרגל ממופה ישירות למיקום בלוח. בין שני מספרים הלוח נמצא באמצע הדרך בין שני המחזורים,
      // כך שהלוח מחליק עם האצבע ולא קופץ ממחזור למחזור.
      railDrag.y = e.clientY;
      if (!railDrag.raf) railDrag.raf = requestAnimationFrame(() => { if (railDrag) { railDrag.raf = 0; railScrub(railDrag.y); } });
    });
    const endRailDrag = e => {
      if (!railDrag || (e && e.pointerId !== railDrag.id)) return;
      const moved = railDrag.moving;
      if (railDrag.raf) cancelAnimationFrame(railDrag.raf);
      railDrag = null;
      if (moved && isMobile()) { railExpanded = false; updateRoundRailActive(); }
    };
    railEl.addEventListener('pointerup', endRailDrag);
    railEl.addEventListener('pointercancel', endRailDrag);
    railEl.addEventListener('click', e => {
      if (railDragged) { railDragged = false; return; }   // סוף גרירה אינו לחיצה
      if (e.target.closest('[data-rail-top]')) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const b = e.target.closest('[data-rail-round]');
      if (!b) return;
      if (isMobile() && !railExpanded) { railExpanded = true; updateRoundRailActive(); return; }
      railExpanded = false;
      const anc = roundAnchors().get(b.dataset.railRound);
      if (anc) scrollCalTo(anc.el);
      updateRoundRailActive();
    });

    function jumpToToday(instant) {
      const groups = [...document.querySelectorAll('#calendarMatchesContainer [data-cal-date]')].map(el => ({ el, n: dayNum(el.dataset.calDate) })).filter(g => Number.isFinite(g.n));
      if (!groups.length) return;
      const today = dayNum(israelTodayStr());
      const upcoming = groups.filter(g => g.n >= today).sort((a, b) => a.n - b.n)[0];
      const target = (upcoming || groups.sort((a, b) => b.n - a.n)[0]).el;
      const hdr = document.querySelector('header');
      const top = target.getBoundingClientRect().top + window.scrollY - ((hdr ? hdr.getBoundingClientRect().height : 0) + 10);
      window.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
      const pill = target.firstElementChild;
      if (pill && pill.animate) pill.animate([{ boxShadow: '0 0 0 0 rgba(0,56,184,.55)' }, { boxShadow: '0 0 0 10px rgba(0,56,184,0)' }], { duration: 900, delay: 250 });
    }
    document.getElementById('view-calendario').addEventListener('click', e => { if (e.target.closest('[data-jump-today]')) jumpToToday(); });
    // כניסה ללוח (או החלפת ליגה בלוח) פותחת אותו על היום / המשחק הקרוב, ולא על מחזור 1.
    // לא בחזרה אחורה בדפדפן (שם משוחזר מיקום הגלילה) ולא כשנבחר מחזור מסוים.
    let calendarJumpKey = null, calendarJumpAt = 0;
    function autoJumpCalendar() {
      const key = state.country + '|' + state.leagueId;
      if (calendarJumpKey === key) return;
      calendarJumpKey = key;
      if (nav.restoring || state.selectedRound !== 'ALL') return;
      calendarJumpAt = Date.now();
      requestAnimationFrame(() => jumpToToday(true));
    }
    // אחרי טעינת הנתונים החיים הלוח מצויר מחדש; אם הקפיצה הייתה ממש עכשיו, קופצים שוב למקום הנכון
    function rejumpCalendarIfRecent() {
      if (state.mainTab === 'calendario' && !state.detailView && Date.now() - calendarJumpAt < 15000) requestAnimationFrame(() => jumpToToday(true));
    }
    function renderCalendario() {
      renderFreshness();
      const l = getLeague();
      const all = getAllMatchesForLeague(l);
      const rounds = [...new Set(all.map(m => m.roundNum).filter(r => r > 0))].sort((a, b) => a - b);
      // המחזור הנוכחי: המחזור הנמוך ביותר שיש בו עוד משחק קרוב, מבין המחזורים שלא לפני המחזור האחרון ששוחק.
      // משחק שנדחה ממחזור קודם (למשל מחזור 2 שנדחה לדצמבר) לא הופך את המחזור הישן ל"נוכחי". אם העונה נגמרה – המחזור האחרון.
      const todayN = dayNum(israelTodayStr());
      const lastPlayedRound = Math.max(0, ...all.filter(m => m.ended).map(m => m.roundNum || 0));
      const futureRounds = all.filter(m => !m.ended && m.roundNum > 0 && dayNum(m.date) >= todayN).map(m => m.roundNum);
      const currentCandidates = futureRounds.filter(r => r >= lastPlayedRound);
      const currentRound = currentCandidates.length ? Math.min(...currentCandidates)
        : futureRounds.length ? Math.min(...futureRounds)
        : (rounds.length ? rounds[rounds.length - 1] : 0);

      const rc = document.getElementById('roundCarousel');
      rc.innerHTML = [
        `<button data-round="ALL" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition ${esc(state.selectedRound === 'ALL' ? 'scored-pill-active' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0038b8]')}">כל המחזורים</button>`,
        ...rounds.map(r => {
          const active = state.selectedRound === String(r);
          const isCurrent = (r === currentRound);
          return `<button data-round="${esc(r)}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition inline-flex items-center gap-1.5 ${esc(active ? 'scored-pill-active' : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0038b8]')}">
            <span>מחזור ${esc(r)}</span>
            ${isCurrent ? `<span class="text-[9px] px-1.5 py-0.5 rounded-full ${esc(active ? 'bg-white text-[#0038b8]' : 'bg-[#0038b8] text-white')}">נוכחי</span>` : ''}
          </button>`;
        })
      ].join('');
      rc.querySelectorAll('[data-round]').forEach(b => b.addEventListener('click', () => { state.selectedRound = b.dataset.round; renderCalendario(); }));

      const tSel = document.getElementById('filterTeamSelect');
      const vSel = document.getElementById('filterVenueSelect');
      const teams = l.standings.map(s => s.name);
      const venues = [...new Set(all.map(m => m.venue).filter(Boolean))].sort();
      tSel.innerHTML = `<option value="">כל הקבוצות (${esc(teams.length)})</option>` + teams.map(t => `<option value="${esc(t)}" ${esc(state.filterTeam === t ? 'selected' : '')}>${esc(t)}</option>`).join('');
      vSel.innerHTML = `<option value="">כל האולמות (${esc(venues.length)})</option>` + venues.map(v => `<option value="${esc(v)}" ${esc(state.filterVenue === v ? 'selected' : '')}>${esc(v)}</option>`).join('');
      document.getElementById('togglePastGames').checked = state.showPast;
      document.getElementById('toggleVideoOnly').checked = state.videoOnly;

      const filtered = all.filter(m => {
        if (state.selectedRound !== 'ALL' && String(m.roundNum) !== state.selectedRound) return false;
        if (state.filterTeam && m.home !== state.filterTeam && m.away !== state.filterTeam) return false;
        if (state.filterVenue && m.venue !== state.filterVenue) return false;
        if (!state.showPast && m.ended) return false;
        if (state.videoOnly && !getMatchVideoUrl(m)) return false;
        return true;
      });
      document.getElementById('matchCounterBadge').textContent = `${filtered.length} משחקים`;
      lastCalendarCount = filtered.length;
      renderMobileFilterRow(filtered.length);

      const chips = [];
      if (state.selectedRound !== 'ALL') chips.push({ label: `מחזור ${state.selectedRound}`, clear: 'round' });
      if (state.filterTeam) chips.push({ label: state.filterTeam, clear: 'team' });
      if (state.filterVenue) chips.push({ label: state.filterVenue, clear: 'venue' });
      if (!state.showPast) chips.push({ label: 'עתידיים בלבד', clear: 'past' });
      if (state.videoOnly) chips.push({ label: '▶ עם שידור בלבד', clear: 'video' });

      const bar = document.getElementById('activeFiltersBar');
      if (chips.length) {
        bar.classList.remove('hidden');
        bar.innerHTML = `<span class="text-[11px] font-bold text-slate-500">מסננים:</span>` +
          chips.map(c => `<button data-clear="${esc(c.clear)}" class="inline-flex items-center gap-1 bg-blue-50 text-[#0038b8] border border-blue-200 font-bold px-2.5 py-0.5 rounded-full">${esc(c.label)} <span>✕</span></button>`).join('') +
          `<button data-clear="all" class="text-slate-500 hover:text-rose-600 font-bold underline mr-1">נקה הכל</button>`;
        bar.querySelectorAll('[data-clear]').forEach(b => b.addEventListener('click', () => {
          const c = b.dataset.clear;
          if (c === 'round' || c === 'all') state.selectedRound = 'ALL';
          if (c === 'team' || c === 'all') state.filterTeam = '';
          if (c === 'venue' || c === 'all') state.filterVenue = '';
          if (c === 'past' || c === 'all') state.showPast = true;
          if (c === 'video' || c === 'all') state.videoOnly = false;
          renderCalendario();
        }));
      } else bar.classList.add('hidden');

      const container = document.getElementById('calendarMatchesContainer');
      if (!filtered.length) {
        container.innerHTML = `<div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">לא נמצאו משחקים התואמים למסננים שנבחרו.</div>`;
        renderRoundRail([], 0);
        return;
      }

      const groups = {};
      filtered.forEach(m => { if (!groups[m.date]) groups[m.date] = []; groups[m.date].push(m); });
      container.innerHTML = Object.entries(groups).map(([date, list]) => `
        <div class="space-y-2.5" data-cal-date="${esc(date)}" data-cal-rounds="${esc([...new Set(list.map(m => m.roundNum).filter(r => r > 0))].sort((a, b) => a - b).join(','))}" data-cal-main="${esc(mainRoundOf(list))}">
          <div class="flex items-center gap-2 text-xs font-black text-slate-900 bg-white/85 backdrop-blur-sm px-3 py-1 rounded-full w-fit shadow-sm">
            <span class="w-2.5 h-2.5 rounded-full bg-[#0038b8] ring-4 ring-blue-100"></span>
            <span>${esc(formatHebrewDate(date))}</span>
            <span class="text-slate-400 font-semibold tabular-nums">(${esc(date)})</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3.5">
            ${list.map(m => {
              const hc = getTeamColor(m.home), ac = getTeamColor(m.away);
              const hWin = m.ended && m.homeScore > m.awayScore;
              const aWin = m.ended && m.awayScore > m.homeScore;
              const isClose = m.ended && Math.abs(m.homeScore - m.awayScore) <= 5;
              return `
                <div ${m.ended ? `data-card-match="${esc(m.id)}"` : ''} class="dyn-card bg-white/95 backdrop-blur-[2px] rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between" style="border-right: 4px solid ${esc(hc)}; border-left: 4px solid ${esc(ac)};">
                  <div class="p-4 max-sm:p-3 space-y-3 max-sm:space-y-1.5">
                    <div class="flex items-center justify-between text-[11px]">
                      <span class="font-bold text-slate-500 tabular-nums">${esc([m.roundNum ? `מחזור ${m.roundNum}` : '', gameTimeLabel(m)].filter(Boolean).join(' · '))}</span>
                      <div class="flex items-center gap-1.5">
                        ${getMatchVideoUrl(m) ? (m.ended
                          ? `<button data-watch-match="${esc(m.id)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-black bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition" title="צפייה חוזרת במשחק"><span>▶</span><span>${esc(videoHostName(getMatchVideoUrl(m)) ? `צפייה ב${videoHostName(getMatchVideoUrl(m))}` : 'צפייה')}</span></button>`
                          : `<a href="${esc(safeUrl(getMatchVideoUrl(m)))}" target="_blank" rel="noopener noreferrer" title="קישור ישיר לשידור" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-black bg-rose-600 text-white shadow-sm"><span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span><span>קישור לשידור</span></a>`
                        ) : possibleBroadcastChip(m, true)}
                        ${isClose ? `<span class="px-2 py-0.5 rounded-full font-black bg-amber-100 text-amber-800">צמוד</span>` : ''}
                        ${m.ended && isTechnicalResult(m) ? `<span class="px-2 py-0.5 rounded-full font-black bg-amber-100 text-amber-800">טכני</span>` : ''}
                        ${(() => {
                          const ps = m.ended ? null : pendingGameStatus(m);
                          const cls = m.ended ? 'bg-[#0a142f] text-white' : ps ? ps.cls : 'bg-blue-50 text-[#0038b8]';
                          return `<span class="px-2.5 py-0.5 rounded-full font-extrabold ${esc(cls)}">${esc(m.ended ? 'נגמר' : ps ? ps.label : 'בהמתנה')}</span>`;
                        })()}
                      </div>
                    </div>
                    <div class="space-y-2 max-sm:space-y-1">
                      <div class="flex items-center justify-between gap-2">
                        <button data-open-team="${esc(m.home)}" class="flex items-center gap-2.5 text-right min-w-0 hover:text-[#0038b8] transition">
                          ${renderTeamBadge(m.home, 'w-8 h-8 sm:w-11 sm:h-11', 'text-[10px] sm:text-xs')}
                          <span class="text-sm truncate ${esc(hWin ? 'font-black text-slate-950' : 'font-semibold text-slate-600')}">${esc(m.home)}</span>
                        </button>
                        <span class="tabular-nums text-lg max-sm:text-base ${esc(hWin ? 'font-black text-slate-950' : 'font-bold text-slate-400')}">${esc(m.ended ? m.homeScore : '—')}</span>
                      </div>
                      <div class="flex items-center justify-between gap-2">
                        <button data-open-team="${esc(m.away)}" class="flex items-center gap-2.5 text-right min-w-0 hover:text-[#0038b8] transition">
                          ${renderTeamBadge(m.away, 'w-8 h-8 sm:w-11 sm:h-11', 'text-[10px] sm:text-xs')}
                          <span class="text-sm truncate ${esc(aWin ? 'font-black text-slate-950' : 'font-semibold text-slate-600')}">${esc(m.away)}</span>
                        </button>
                        <span class="tabular-nums text-lg max-sm:text-base ${esc(aWin ? 'font-black text-slate-950' : 'font-bold text-slate-400')}">${esc(m.ended ? m.awayScore : '—')}</span>
                      </div>
                    </div>
                  </div>
                  <div class="px-4 max-sm:px-3 py-2.5 max-sm:py-1.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
                    <span class="text-slate-500 truncate">${esc(m.venue || '')}</span>
                    ${m.ended
                      ? `<button data-open-match="${esc(m.id)}" class="font-black text-[#0038b8] hover:underline shrink-0">מרכז משחק ‹</button>`
                      : (state.isAdmin ? `<button data-add-live="${esc(m.id)}" data-add-label="${esc(m.home)} נגד ${esc(m.away)} (${esc(m.date)})" class="text-slate-500 hover:text-rose-600 font-bold shrink-0">${esc(getMatchVideoUrl(m) ? 'ערוך קישור שידור' : '+ קישור שידור')}</button>` : '')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `).join('');

      container.querySelectorAll('[data-open-match]').forEach(b => b.addEventListener('click', () => openMatchCenter(b.dataset.openMatch, state.leagueId, 'resumen')));
      // טלפון: לחיצה על כל הכרטיס של משחק שהסתיים פותחת את מרכז המשחק
      container.querySelectorAll('[data-card-match]').forEach(card => card.addEventListener('click', e => {
        if (!isMobile() || e.target.closest('button, a')) return;
        openMatchCenter(card.dataset.cardMatch, state.leagueId, 'resumen');
      }));
      container.querySelectorAll('[data-watch-match]').forEach(b => b.addEventListener('click', () => openMatchCenter(b.dataset.watchMatch, state.leagueId, 'video')));
      container.querySelectorAll('[data-add-live]').forEach(b => b.addEventListener('click', () => openVideoModal(b.dataset.addLive, b.dataset.addLabel, state.customVideos[b.dataset.addLive] || '')));
      container.querySelectorAll('[data-open-team]').forEach(b => b.addEventListener('click', () => openTeamProfile(b.dataset.openTeam, state.leagueId)));
      renderRoundRail(rounds, currentRound);
    }

    // ===================== VIEW B: CLASIFICACIÓN =====================
    // קו מקווקו בטבלת הדירוג אחרי הקבוצה ה-N (בלי כיתוב). ישראל: 5, מעל הקו פלייאוף עליון ומתחתיו תחתון. טורקיה: 8 עולות לפלייאוף.
    // מוצג רק בדירוג הרגיל (לפי נקודות, מהגבוה לנמוך), כי במיון אחר המקומות בטבלה לא משקפים דירוג.
    function playoffSplitFor(countryCode, sortCol, sortDir, teamCount) {
      const n = COUNTRIES[countryCode] && COUNTRIES[countryCode].playoffSplit;
      if (!Number.isInteger(n) || n < 1 || n >= teamCount) return 0;
      return (sortCol === 'pts' && sortDir === 'desc') ? n : 0;
    }
    const PLAYOFF_DIVIDER_HTML = `
          <tr class="playoff-divider" aria-hidden="true">
            <td colspan="14" class="p-0"><div class="border-t-2 border-dashed border-amber-400"></div></td>
          </tr>`;

    function renderClasificacion() {
      const l = getLeague();
      renderFreshness();
      const { decodedGamesCount } = aggregateLeaguePlayerStats(l);
      const badgeEl = document.getElementById('standingsDecodedBadge');
      if (badgeEl) badgeEl.textContent = decodedGamesCount
        ? `${decodedGamesCount === 1 ? 'משחק אחד' : `${decodedGamesCount} משחקים`} עם נתוני שחקנים, מתוך ${(l.results || []).length}`
        : 'העלה טופס משחק לחישוב מובילים';

      const isIL = /^1575/.test(String(l.id));
      const onHome = isMobile() && state.mobileHome && !state.detailView;   // בבית: הטבלה בלבד, בלי מעבר לסטטיסטיקת שחקנים
      const modeBar = document.getElementById('standingsModeBar');
      if (modeBar) modeBar.classList.toggle('hidden', !isIL || onHome);
      if (!isIL) state.standingsMode = 'table';

      const tblBtn = document.getElementById('standingsModeTableBtn');
      const plsBtn = document.getElementById('standingsModePlayersBtn');
      const tblWrap = document.getElementById('standingsTableWrap');
      const plsWrap = document.getElementById('leaguePlayersStatsWrap');
      if (tblBtn && plsBtn && tblWrap && plsWrap) {
        const isPlayers = isIL && !onHome && state.standingsMode === 'players';
        tblWrap.classList.toggle('hidden', isPlayers);
        plsWrap.classList.toggle('hidden', !isPlayers);
        tblBtn.className = `px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${!isPlayers ? 'bg-white text-[#0038b8] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
        plsBtn.className = `px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${isPlayers ? 'bg-white text-[#0038b8] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
        if (isPlayers) {
          renderLeaguePlayersLeaderboard(l);
          return;
        }
      }

      document.getElementById('standingsTitle').textContent = `טבלת דירוג — ${l.name} (שלב 1)`;
      const standingsSrcBtn = document.getElementById('standingsLogligBtn');
      standingsSrcBtn.href = safeUrl(l.tableUrl) || '#';
      standingsSrcBtn.textContent = state.country === 'IL'
        ? 'טבלה ב-Loglig ↗'
        : `טבלה ב-${(COUNTRIES[state.country].officialLabel || COUNTRIES[state.country].sourceLabel).split(' ')[0]} ↗`;

      const enriched = l.standings.map(s => {
        const hasPF = typeof s.pf === 'number' && typeof s.pa === 'number';
        const diff = getTeamDiff(s);
        return {
          ...s, tech: s.tech || 0, diff, hasPF,
          winPct: s.gp ? (s.w / s.gp) * 100 : 0,
          ppg: (hasPF && s.gp) ? s.pf / s.gp : -1,
          papg: (hasPF && s.gp) ? s.pa / s.gp : -1,
          form: getTeamForm(l, s.name)
        };
      });
      const officialRank = new Map(officialOrder(l.standings).map((s, i) => [s.name, i]));
      enriched.sort((a, b) => {
        const mult = state.sortDir === 'desc' ? -1 : 1;
        const va = a[state.sortCol], vb = b[state.sortCol];
        if (va !== vb) return (va > vb ? 1 : -1) * mult;
        // שוויון בעמודה שלפיה ממיינים: הסדר הרשמי של המקור
        return officialRank.get(a.name) - officialRank.get(b.name);
      });

      const tbody = document.getElementById('standingsTbody');
      const playoffSplit = playoffSplitFor(state.country, state.sortCol, state.sortDir, enriched.length);
      // מקום משותף כמו ב-Loglig: קבוצה שהמקור מסמן "-" (שוויון שלא הוכרע) מקבלת את אותו מספר כמו זו שמעליה
      const isDefaultSort = state.sortCol === 'pts' && state.sortDir === 'desc';
      let prevRank = 0;
      const displayRanks = enriched.map((s, idx) => (prevRank = (isDefaultSort && idx > 0 && s.shared) ? prevRank : idx + 1));
      tbody.innerHTML = enriched.map((s, idx) => {
        const col = getTeamColor(s.name);
        const rankPill = idx === 0 ? 'bg-amber-100 text-amber-800 border border-amber-300' : idx < 3 ? 'bg-blue-50 text-[#0038b8]' : 'text-slate-600';
        const rowHtml = `
          <tr data-row-team="${esc(s.name)}" class="cursor-pointer hover:bg-blue-50/70 transition ${isFavTeam(l.id, s.name) ? 'bg-amber-50' : ''}" style="border-right: 4px solid ${esc(col)};">
            <td class="py-2.5 sm:py-3 px-1 sm:px-2 text-center"><span class="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-[11px] sm:text-xs font-black tabular-nums ${esc(rankPill)}">${esc(displayRanks[idx])}</span></td>
            <td class="py-2.5 sm:py-3 px-1.5 sm:px-2">
              <div class="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                ${renderTeamBadge(s.name, 'w-7 h-7 sm:w-10 sm:h-10', 'text-[10px] sm:text-xs')}
                <span class="font-extrabold text-slate-900 text-[11px] sm:text-sm leading-tight">${isFavTeam(l.id, s.name) ? '<span aria-label="הקבוצה שלי">⭐ </span>' : ''}${esc(s.name)}</span>
              </div>
            </td>
            <td class="py-2.5 sm:py-3 px-1 sm:px-2 text-center tabular-nums text-slate-700">${esc(s.gp)}</td>
            <td class="py-2.5 sm:py-3 px-1 sm:px-2 text-center tabular-nums font-bold text-emerald-700">${esc(s.w)}</td>
            <td class="py-2.5 sm:py-3 px-1 sm:px-2 text-center tabular-nums font-bold text-rose-700">${esc(s.l)}</td>
            <td class="py-2.5 sm:py-3 px-1 sm:px-2 text-center font-black tabular-nums text-[#0038b8] text-xs sm:text-sm">${esc(s.pts)}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center tabular-nums text-slate-600">${esc(s.winPct.toFixed(0))}%</td>
            <td class="hidden md:table-cell py-3 px-2 text-center tabular-nums ${esc(s.tech > 0 ? 'font-bold text-amber-700' : 'text-slate-400')}">${esc(s.tech)}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center tabular-nums text-slate-700">${esc(s.hasPF ? s.pf : '—')}</td>
            <td class="hidden sm:table-cell py-3 px-2 text-center tabular-nums text-slate-700">${esc(s.hasPF ? s.pa : '—')}</td>
            <td class="py-3 px-2 text-center tabular-nums font-black ${esc(s.diff >= 0 ? 'text-emerald-700' : 'text-rose-700')}"><span dir="ltr" class="inline-block">${esc(s.diff > 0 ? '+' + s.diff : s.diff)}</span></td>
            <td class="hidden lg:table-cell py-3 px-2 text-center tabular-nums text-slate-600">${esc(s.hasPF ? s.ppg.toFixed(1) : '—')}</td>
            <td class="hidden lg:table-cell py-3 px-2 text-center tabular-nums text-slate-600">${esc(s.hasPF ? s.papg.toFixed(1) : '—')}</td>
            <td class="hidden xl:table-cell py-3 px-2 text-center">
              <div class="inline-flex items-center gap-1">${s.form.map(w => `<span class="w-4 h-4 rounded-full text-[9px] font-black inline-flex items-center justify-center ${esc(w ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white')}">${esc(w ? 'נ' : 'ה')}</span>`).join('')}</div>
            </td>
          </tr>
        `;
        return rowHtml + (playoffSplit && idx === playoffSplit - 1 ? PLAYOFF_DIVIDER_HTML : '');
      }).join('');
      tbody.querySelectorAll('[data-row-team]').forEach(tr => tr.addEventListener('click', () => openTeamProfile(tr.dataset.rowTeam, state.leagueId)));
    }

    // ===================== VIEW C: EQUIPOS =====================
    function renderEquipos() {
      const leaguesToShow = [state.leagueId];
      const q = state.teamSearch.trim();
      const cards = [];
      leaguesToShow.forEach(lid => {
        const lg = LEAGUES[lid];
        const sorted = officialOrder(lg.standings);
        sorted.forEach((t, idx) => {
          if (q && !t.name.toLowerCase().includes(q.toLowerCase())) return;
          const col = getTeamColor(t.name);
          const diff = getTeamDiff(t);
          const form = getTeamForm(lg, t.name);
          cards.push(`
            <button data-card-team="${esc(t.name)}" data-card-league="${esc(lid)}" class="dyn-card bg-white/95 backdrop-blur-[2px] rounded-2xl border border-slate-200/90 hover:border-[#0038b8] p-4 max-sm:p-3 shadow-sm text-right max-sm:text-center flex max-sm:flex-col items-center gap-3.5 max-sm:gap-2 min-w-0">
              ${renderTeamBadge(t.name, 'w-16 h-16 max-sm:w-14 max-sm:h-14 sm:w-20 sm:h-20', 'text-lg')}
              <div class="min-w-0 max-sm:w-full flex-1">
                <div class="text-[11px] font-extrabold text-[#0038b8] max-sm:truncate">${esc(lg.name)} · <span class="max-sm:hidden">מקום #${esc(idx + 1)}</span><span class="sm:hidden">#${esc(idx + 1)}</span></div>
                <div class="font-black text-sm text-slate-900 truncate mt-0.5">${esc(t.name)}</div>
                <div class="text-xs text-slate-500 mt-1 flex items-center justify-between max-sm:justify-center max-sm:flex-wrap gap-x-2 gap-y-1 tabular-nums">
                  <span><strong class="text-slate-800">${esc(t.w)}-${esc(t.l)}</strong> · ${esc(t.pts)} נק׳ · <span dir="ltr" class="${esc(diff >= 0 ? 'text-emerald-700' : 'text-rose-700')} font-bold">${esc(diff > 0 ? '+' + diff : diff)}</span></span>
                  <span class="inline-flex gap-0.5">${form.slice(-3).map(w => `<span class="w-2 h-2 rounded-full ${esc(w ? 'bg-emerald-500' : 'bg-rose-500')}"></span>`).join('')}</span>
                </div>
              </div>
              <span class="text-slate-400 font-black max-sm:hidden">‹</span>
            </button>
          `);
        });
      });
      const c = document.getElementById('teamsGridContainer');
      c.innerHTML = cards.length ? cards.join('') : `<div class="col-span-full bg-white/95 backdrop-blur-[2px] rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">לא נמצאו קבוצות תואמות.</div>`;
      c.querySelectorAll('[data-card-team]').forEach(b => b.addEventListener('click', () => openTeamProfile(b.dataset.cardTeam, b.dataset.cardLeague)));
    }

    // ===================== AI SCORESHEET DECODER, ROSTERS & PLAYER STATS =====================
    const SCORESHEET_STORAGE_KEY = 'wb_decoded_scoresheets_v1';
    const ROSTERS_STORAGE_KEY = 'wb_team_rosters_v1';

    const SEEDED_ROSTERS = {
  "15751::אילן ספיבק רמת גן": [
    {
      "name": "איברהים בהו",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "חכים קשוע",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "מקס פקרמן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מרין אטיאס",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נתן בוז'נה",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "עילי ירחי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "עשהאל שבו",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "ראדי דאגמין",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "רן ברבי",
      "classification": "3.0",
      "approved": false
    }
  ],
  "15751::ארז ספיבק ר״ג": [
    {
      "name": "אביגיל בריסק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אור דרעי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ארי חיים רפאל פולנדר",
      "classification": "",
      "approved": true
    },
    {
      "name": "חמזה קאסם",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "טל דגן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "טל רם",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יהושע אליזרוב",
      "classification": "2.0",
      "approved": false
    },
    {
      "name": "ישי טוכפלד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מיכל מרק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מתן ברון",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "שובל בן דוד",
      "classification": "2.0",
      "approved": true
    }
  ],
  "15751::אריות חיפה": [
    {
      "name": "אברהם קדוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אהרון יהודה אימרגרין",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אור אדטו",
      "classification": "2.5",
      "approved": false
    },
    {
      "name": "אליהו בן עטר",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "אלכס אודסקי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דוד אבוזגלו",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "דניאל אלפסי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יבגני אברמוב",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "ערן לויטה",
      "classification": "3.0",
      "approved": false
    },
    {
      "name": "שי צור",
      "classification": "1.0",
      "approved": true
    }
  ],
  "15751::בית הלוחם תל-אביב": [
    {
      "name": "איתי ארנליב",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "אלון גריידינגר",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "אלרואי בן שלוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דוד בן נון",
      "classification": "",
      "approved": true
    },
    {
      "name": "דניאל הרשקו",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דרור טוויטו",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "זיו אליהו",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "ירדן הרשקו",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "ליאור איבניצקי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "משה טבשי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "ניר מלמוד",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "פלג זלצמן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רועי פיין",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "תומר ששון",
      "classification": "2.0",
      "approved": false
    }
  ],
  "15751::חוסן ב״ש": [
    {
      "name": "אימאן אבו עדיה",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אפרת עבדי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דוד הכהן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "יהודה טרגנסקי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יקיר מויאל",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מאיר עזריה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נועם בן אור",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "רזי דוידוב",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "רחמים עזריה",
      "classification": "1.0",
      "approved": true
    }
  ],
  "15751::חזי ראשל״צ": [
    {
      "name": "אורי ברכה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתן פפרבאום",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אלון יצחק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלרם קלימי",
      "classification": "1.5",
      "approved": true
    },
    {
      "name": "ארזי אלמוג",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "גיא פפרבאום",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "גל ישראלי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דור בן שיטרית",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "הלן בודיאנסקי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מנשה לוי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "מעיין זיקרי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מעין כהן",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "נסים נגר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שחר לוין",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15751::כרישי חדרה": [
    {
      "name": "אבי בן שמחון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אבי קורדובה",
      "classification": "2.5",
      "approved": false
    },
    {
      "name": "איתי אלימלך",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "גנאדי גכטמן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "דותן מישר",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "יוסף סוארי",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "יניר עוז",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "מורג עוז",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מישל לב",
      "classification": "2.0",
      "approved": false
    },
    {
      "name": "עידו מימון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שי חיים",
      "classification": "2.0",
      "approved": true
    }
  ],
  "15751::מג׳ד אל כרום": [
    {
      "name": "אחמד חג'אזי",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "אנס דיאב",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "הלאל מסרי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "וליד בסול",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "יאסמין עכריה",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "יוסוף מנאע",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "לירן הנדל",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "מהראן חמדאן",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "מוחמד רפאעי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מחמוד חמדן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "סאלח שאהין",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "שניר כוחן",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15751::צה״ל תל אביב": [
    {
      "name": "אבי לרמן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "אוהד כהן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "איתי אדלר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלישע מדן",
      "classification": "3.0",
      "approved": false
    },
    {
      "name": "אלעד טולדנו",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "יוסף קרסנטי",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "מוטי הררי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מורן סמואל",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "נדב מנחם",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "עוז בואניש",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "עמית שחר",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "רועי רוזנברג",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "רותם פיליפס",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "שוהם ורנר",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "שחר הלפרין",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "שחר שילוני",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15752::(עתודה) אלון ספיבק ר״ג": [
    {
      "name": "איתמר תפילין",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "חמזה קאסם",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "טל דגן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "יהב קשת",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ישי טוכפלד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ליאור איבניצקי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מוחמד גבאלי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מתן ברון",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "נתן בוז'נה",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "עילי ירחי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רן ברבי",
      "classification": "3.0",
      "approved": false
    }
  ],
  "15752::אילן חיפה": [
    {
      "name": "אבישי אלמקייס",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אוהד משה",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "אורי מורג",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אלי בן סימון",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אלמוג אטיה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "טל מורג",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מוחמד מחאג'נה",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "נדב ווהל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "פבל זסלבסקי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "רווה בן סימון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שחר מורג",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15752::ביה״ל תל אביב א": [
    {
      "name": "אדם שימקייביץ",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אופק פטריק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתי אדלר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלון גריידינגר",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "אלון המר",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אלרואי בן שלוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ברק ברזילי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "דוד קורן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "דניאל הרשקו",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דניאל קורדוני",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "חן אלקבץ",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יאיר רוהקר",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יובל ספקטור",
      "classification": "",
      "approved": true
    },
    {
      "name": "יוסף קרסנטי",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "כנרת וואלך",
      "classification": "1.5",
      "approved": false
    },
    {
      "name": "כפיר ניימרק",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "מוני צדקיהו",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "מתן פרידמן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "נדב מנחם",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "שמוליק רם",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "תומר בניסטי",
      "classification": "1.0",
      "approved": false
    }
  ],
  "15752::בית הלוחם חיפה": [
    {
      "name": "אברהם קדוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אילן מיצביץ",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "אימן עלי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אסי הייב",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "בני עידן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "דניאל אלפסי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יניב אבו חמוד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מורג עוז",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מורן מלכי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "משה אוזלבו",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "ריזיק סאלח",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "תומר אבוזגלו",
      "classification": "4.5",
      "approved": false
    }
  ],
  "15752::בית הלוחם ירושלים": [
    {
      "name": "אביעד אנטמן",
      "classification": "2.0",
      "approved": false
    },
    {
      "name": "אברהם קדוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אהרון גולדברג",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "אושרי אבוקסיס",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אייל שרטוב",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אלון בנטולילה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אליאב סיטסמר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלרועי קאפח",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אראל ביטון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אריה כץ",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "בנימין זאב שטיינברג",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "ג'יימס יאיר ברודר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חגי ויצמן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "חנניה בן שמעון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יהונתן עומר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "לוי טל יצחק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מרדכי גבאי",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "מרדכי כהן",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "ניצן קרביץ",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נתנאל איזיק",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "עוז בואניש",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רון פורמן",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "רון שני",
      "classification": "1.5",
      "approved": true
    },
    {
      "name": "שמעון חמיאש",
      "classification": "2.0",
      "approved": true
    }
  ],
  "15752::כאבול": [
    {
      "name": "אבראהים עיאשי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "ארתור קורס",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "בלאל עביד",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "ג'יהאד מיעארי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "גיל גרוס",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "גנאדי גכטמן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מוחמד אבו ריא",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מחמוד ג'ודי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "מחמוד רואד",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "ערן לויטה",
      "classification": "3.5",
      "approved": false
    }
  ],
  "15752::עדי נגב - נחלת ערן": [
    {
      "name": "איתי מלול",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "בני טרקאי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ברק חצור",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "ואליד אבו נאדי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יעל מימון",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "ליעד אלעד אוריאל",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "נועם בן חמו",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "עומר אבו סולב",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "עמרם עמי כהן",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "פסהה אוגצ'או",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "שגיא שדה",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15752::ערבה ספיבק ר״ג": [
    {
      "name": "אבי ויינברג",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "אביגיל בריסק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אבירן אוחנה",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "בלעום הילאל",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "ברוך מסאמי",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "גל ארואסטי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חגית גל",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "יעקב אשקר",
      "classification": "3.0",
      "approved": false
    },
    {
      "name": "יצחק גוטליב",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מאיר בן אבו",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מרין אטיאס",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נאורה אבן זהב",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "נור יאסין",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "נתנאל גולן",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "עידו שקורי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "ערן תמיר",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "רובי אגוז",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "רחל סעיד",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "תום ארקין",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15752::צה״ל ת״א -א": [
    {
      "name": "אלישע עזרא",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "גלעד כהן",
      "classification": "",
      "approved": true
    },
    {
      "name": "דודו זלוף",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חגי גרינפלד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חגי קריטי",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "יובל רמון",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יובל שטוסר",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "ירדן הרשקו",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "עמית טובישביץ",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "צביקה גזיאל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ציון יעקב",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "רז ליבני",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "רז קפלן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רמי תייר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שמוליק כרמלי",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15752::צעירים לאומית א": [
    {
      "name": "אבי רובין",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "אוהד כהן",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "אופק אסרף",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלישע מדן",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "אלעד טולדנו",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "אלקנה לוי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "הלל לנסקי",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "יואב אנגל",
      "classification": "",
      "approved": true
    },
    {
      "name": "יואב ענבר",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "יצחק שוורץ",
      "classification": "1.5",
      "approved": true
    },
    {
      "name": "ליאור איבניצקי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מורן סמואל",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "מנדי לנדאו",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "נוב קופרשטיין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ניר מלמוד",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "סער חי עמיקם",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "עוז בואניש",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רויטל שמש",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "רותם ענבר",
      "classification": "2.0",
      "approved": false
    },
    {
      "name": "שוהם ורנר",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "שחר אקשטיין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שחר שילוני",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15753::ב.הלוחם ים -שומר החומות": [
    {
      "name": "אהרון - רוני גוזלן",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "אהרון גולדברג",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "אלחנן הכהן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אלי צומי",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "בנימין זאב שטיינברג",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "דרור אילון",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "הלל אביגדור לוין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "טוהר גוזלן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יהודה דודו",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יעקב טובול",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "יצחק עובדיה",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "לוי טל יצחק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "מוטי גבאי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מושיק אזן",
      "classification": "3.0",
      "approved": false
    },
    {
      "name": "משה רווח",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "מתן ישי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "רז יקיר נוסבוים",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שחר יצחק קארה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שמעון כהן",
      "classification": "4.0",
      "approved": false
    }
  ],
  "15753::בית הלוחם באר שבע": [
    {
      "name": "איתי אברבנאל",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "אלון פטשניק",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "אלעד גודקר",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "בני שימלשוולי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "בני שימלשוולי",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "ויאל ליפובצקי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יגאל דמרי",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "יעקב סבח",
      "classification": "2.5",
      "approved": false
    },
    {
      "name": "יצחק טדגי",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "משה סעדה",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "נתן אזולאי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "סילברמן אריאל",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "עומר פרגון",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "עמוס לילו",
      "classification": "2.0",
      "approved": true
    }
  ],
  "15753::בית הלוחם ירושלים": [
    {
      "name": "אברהם קדוש",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלון בנטולילה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אראל ביטון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אריה כץ",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "בועז קשי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "בן לוי",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "בנימין זאב שטיינברג",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "ג'יימס יאיר ברודר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דביר פשקו",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חנניה בן שמעון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יובל צדוק",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "יובל שולץ",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יוסף זקן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יוסף חיים ישראל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "רועי בן טולילה",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "שחר דניאל בנטולילה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שמעון ביטון",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שמעון חמיאש",
      "classification": "2.0",
      "approved": true
    }
  ],
  "15753::הגולן- ביה״ל חיפה": [
    {
      "name": "אבישי עראקי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אביתר איצקוביץ",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אברהם יהושוע",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אוריה לוי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתי מאור",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתן זלצר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יהושוע חי גלבוע",
      "classification": "",
      "approved": true
    },
    {
      "name": "יוסף אפל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ינון כהן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "נדב שטיינר",
      "classification": "",
      "approved": true
    },
    {
      "name": "עמנואל צבי רוזן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "צור חיים אלקין וקס",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רועי דוד זוהר",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "רחמים חיאט",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שוקי אפל",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "שי דמתי",
      "classification": "4.5",
      "approved": true
    }
  ],
  "15753::חוסן באר שבע": [
    {
      "name": "אילון עוז",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אפרת אליאני רוסק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אריאל חיים",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "דוד הכהן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "הדס רוסק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ישראל ינקוביץ",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "כרמל עוז",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "ליאור קלימקין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מישל בוחניק",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "נועם בן חמו",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "נועם רוסק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "רזי דוידוב",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "רחמים אמנו",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "רחמים עזריה",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "שנל קלימקין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שקד עוז",
      "classification": "4.5",
      "approved": false
    }
  ],
  "15753::כרמיאל": [
    {
      "name": "איברהים טריף",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איוב אבו מדין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתי פדידה",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אסי הייב",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "ואסים גאנם",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יניב אבו חמוד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "כרמי עביד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "לואי מרעי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מקבל שופאניה",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "משה בר חן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "נזיה קבלאן",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "סאהר אבו עביד",
      "classification": "4.0",
      "approved": false
    },
    {
      "name": "עביד ווהבה",
      "classification": "1.5",
      "approved": false
    },
    {
      "name": "ריזיק סאלח",
      "classification": "4.5",
      "approved": false
    }
  ],
  "15753::נשים ביה״ל אשדוד": [
    {
      "name": "אביגיל בריסק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אביגיל שיראל נבט",
      "classification": "",
      "approved": false
    },
    {
      "name": "אור דרעי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אסתר בצלאל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "הלן בודיאנסקי",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מורן מלכי",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "מטי ויס",
      "classification": "",
      "approved": true
    },
    {
      "name": "מיכל מרק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מרין אטיאס",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שיר סולימני",
      "classification": "4.0",
      "approved": true
    }
  ],
  "15753::עדי נגב - נחלת ערן": [
    {
      "name": "איוב ארבעיה",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אסף מנצור",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "גדי סלוביק",
      "classification": "1.0",
      "approved": true
    },
    {
      "name": "גל טלמור",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דויד קלבייב",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דניאל קון",
      "classification": "3.5",
      "approved": false
    },
    {
      "name": "ואליד אבו נאדי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ויאל ליפובצקי",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "יגל יעקב ויצמן",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "יובל מאיר שטרית",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "ירמי רבנשטיין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נווה בן אבוט",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נועם ניסים שיליאן",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "עומר אבו סולב",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ראפת מבארק",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "שני בן רומנו",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "תמיר אסטרייך",
      "classification": "4.5",
      "approved": false
    }
  ],
  "15753::צעירים ב ביה״ל ת״א": [
    {
      "name": "אבי רובין",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "אדם שימקייביץ",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אופק אסרף",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלון המר",
      "classification": "4.0",
      "approved": true
    },
    {
      "name": "אלקנה לוי",
      "classification": "",
      "approved": false
    },
    {
      "name": "ברוך טויטו",
      "classification": "3.5",
      "approved": true
    },
    {
      "name": "גלעד כהן",
      "classification": "",
      "approved": true
    },
    {
      "name": "דוד בן נון",
      "classification": "",
      "approved": true
    },
    {
      "name": "הלל לנסקי",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "חגי גרינפלד",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "יואב אנגל",
      "classification": "",
      "approved": true
    },
    {
      "name": "יובל ספקטור",
      "classification": "",
      "approved": true
    },
    {
      "name": "יצחק שוורץ",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "לירן סימנדייב",
      "classification": "",
      "approved": true
    },
    {
      "name": "נוב קופרשטיין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "עידו אברהם וייס",
      "classification": "",
      "approved": true
    },
    {
      "name": "עמית טובישביץ",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "ערן גרומי",
      "classification": "",
      "approved": true
    },
    {
      "name": "רויטל שמש",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "שחר אקשטיין",
      "classification": "",
      "approved": true
    }
  ],
  "15753::שלום ראשל״צ": [
    {
      "name": "אדיר שמש",
      "classification": "1.5",
      "approved": true
    },
    {
      "name": "אורי ברכה",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "איתן פפרבאום",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "אלון יצחק",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "אלרם קלימי",
      "classification": "1.5",
      "approved": true
    },
    {
      "name": "אסתר אדרי",
      "classification": "2.0",
      "approved": true
    },
    {
      "name": "ארזי אלמוג",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "גבי ימיני",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "גדליה מילנר",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "גיא פפרבאום",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "דניאלה עדן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "חיים ארי רפאל פולנדר",
      "classification": "1.0",
      "approved": false
    },
    {
      "name": "יוסי אסלן",
      "classification": "3.0",
      "approved": false
    },
    {
      "name": "יעקב בן שטרית",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "ליליה צארב",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מוטי נגר",
      "classification": "3.0",
      "approved": true
    },
    {
      "name": "מימון אדרי",
      "classification": "2.5",
      "approved": true
    },
    {
      "name": "מעיין זיקרי",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מרדכי מריע",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "מרום עיני",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "משה סימו",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נועם כהן",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "נתי סייג",
      "classification": "4.5",
      "approved": false
    },
    {
      "name": "קריגמן דניאל",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "שחר לוין",
      "classification": "4.5",
      "approved": true
    },
    {
      "name": "תומר מוריץ",
      "classification": "4.5",
      "approved": false
    }
  ]
};
    let LIVE_TEAM_ROSTERS = {};
    let CENTRAL_SCORESHEETS = {};
    let CENTRAL_ROSTERS = {};
    let CENTRAL_STORE_CONFIGURED = null;

    let CENTRAL_VIDEOS = {};
    let _didSyncLocalToCentral = false;
    function syncLocalToCentralIfAdmin() {
      if (!state.isAdmin || CENTRAL_STORE_CONFIGURED !== true || _didSyncLocalToCentral) return;
      _didSyncLocalToCentral = true;
      setTimeout(() => cleanupLegacyDecodedRosters(), 0);
      try {
        const localSheets = JSON.parse(localStorage.getItem(SCORESHEET_STORAGE_KEY) || '{}');
        Object.entries(localSheets).forEach(([k, v]) => {
          if (v && !CENTRAL_SCORESHEETS[k]) {
            CENTRAL_SCORESHEETS[k] = v;
            pushCentralPortalItem('scoresheet', k, v);
          }
        });
      } catch {}
      try {
        const localRosters = JSON.parse(localStorage.getItem(ROSTERS_STORAGE_KEY) || '{}');
        Object.entries(localRosters).forEach(([k, v]) => {
          if (Array.isArray(v) && v.length && !CENTRAL_ROSTERS[k] && !isLegacyDecodedRosterKey(k)) {
            CENTRAL_ROSTERS[k] = v;
            pushCentralPortalItem('roster', k, v);
          }
        });
      } catch {}
      try {
        const localVids = JSON.parse(localStorage.getItem('wheelchair_portal_videos_v1') || '{}');
        Object.entries(localVids).forEach(([k, v]) => {
          if (v && !CENTRAL_VIDEOS[k]) {
            CENTRAL_VIDEOS[k] = v;
            pushCentralPortalItem('video', k, v);
          }
        });
      } catch {}
    }


    function pushCentralPortalItem(kind, key, value) {
      if (!state.isAdmin || !key) return;
      fetch('/api/portal-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, key, value })
      })
        .then(r => r.ok ? r.json() : null)
        .then(res => {
          if (res && typeof res.configured === 'boolean') {
            CENTRAL_STORE_CONFIGURED = res.configured;
            updateAdminUiBadge();
          }
        })
        .catch(() => {});
    }

    function loadSavedScoresheets() {
      let local = {};
      try { local = JSON.parse(localStorage.getItem(SCORESHEET_STORAGE_KEY) || '{}'); } catch {}
      return { ...local, ...CENTRAL_SCORESHEETS };
    }
    function saveDecodedScoresheet(matchKey, data) {
      if (data) CENTRAL_SCORESHEETS[matchKey] = data;
      else delete CENTRAL_SCORESHEETS[matchKey];
      try {
        const local = JSON.parse(localStorage.getItem(SCORESHEET_STORAGE_KEY) || '{}');
        if (data) local[matchKey] = data;
        else delete local[matchKey];
        localStorage.setItem(SCORESHEET_STORAGE_KEY, JSON.stringify(local));
      } catch {}
      pushCentralPortalItem('scoresheet', matchKey, data || null);
    }

    function loadSavedRosters() {
      let local = {};
      try { local = JSON.parse(localStorage.getItem(ROSTERS_STORAGE_KEY) || '{}'); } catch {}
      return { ...local, ...CENTRAL_ROSTERS };
    }
    function saveTeamRoster(teamName, players) {
      if (!teamName || !Array.isArray(players)) return;
      const existing = loadSavedRosters()[teamName] || [];
      const merged = mergeRosterLists(existing, players);
      CENTRAL_ROSTERS[teamName] = merged;
      try {
        const local = JSON.parse(localStorage.getItem(ROSTERS_STORAGE_KEY) || '{}');
        local[teamName] = merged;
        localStorage.setItem(ROSTERS_STORAGE_KEY, JSON.stringify(local));
      } catch {}
      pushCentralPortalItem('roster', teamName, merged);
    }
    function normPlayerName(s) {
      return String(s || '').replace(/["״׳']/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    }
    // מספר גופיה כמספר, או null כשאין ("0" ו-"00" הם מספרים תקינים)
    function jerseyNum(v) {
      const n = parseInt(String(v ?? '').replace(/\D/g, ''), 10);
      return Number.isFinite(n) ? n : null;
    }
    // רשימות סגל: לפי מספר גופיה מהנמוך לגבוה. שחקנים בלי מספר אחרי המסומנים, לפי נקודות ואז שם
    function compareByJersey(a, b) {
      const x = jerseyNum(a.number), y = jerseyNum(b.number);
      const byName = String(a.name || '').localeCompare(String(b.name || ''), 'he');
      if (x !== null && y !== null) return x - y || byName;
      if (x !== null) return -1;
      if (y !== null) return 1;
      return (Number(b.totalPts) || 0) - (Number(a.totalPts) || 0) || byName;
    }
    function mergeRosterLists(...lists) {
      const map = new Map();
      lists.flat().forEach(p => {
        if (!p || !p.name) return;
        const key = normPlayerName(p.name);
        if (!key) return;
        const prev = map.get(key) || {};
        map.set(key, {
          name: p.name.trim(),
          number: p.number || prev.number || '',
          classification: p.classification || prev.classification || '',
          approved: p.approved !== undefined ? p.approved : prev.approved
        });
      });
      return Array.from(map.values());
    }
    function getTeamRoster(teamName, leagueId) {
      if (!teamName) return [];
      const saved = loadSavedRosters();
      const lid = leagueId || state.leagueId;
      const scopedKey = `${lid}::${teamName}`;
      const edited = getRosterOverride(teamName, lid);
      if (edited) return mergeRosterLists(edited);
      return mergeRosterLists(
        SEEDED_ROSTERS[scopedKey] || SEEDED_ROSTERS[teamName] || [],
        LIVE_TEAM_ROSTERS[scopedKey] || LIVE_TEAM_ROSTERS[teamName] || [],
        saved[scopedKey] || []   // סגל שיובא מ-JSON מאומת. סגלים ישנים בשם קבוצה בלבד (משמות מפענוח) לא נכללים
      );
    }

    // סגל לפענוח הטופס: הסגל ההתחלתי והסגל מאתר הליגה בלבד. שמות ששמורים מפענוחים קודמים לא נכנסים אליו:
    // שם שנקרא לא נכון ונשמר הופך ל"שם מוכר", מתאים בדיוק לפענוח הבא ודוחף החוצה את השם הנכון.
    function getOfficialRoster(teamName, leagueId) {
      if (!teamName) return [];
      const lid = leagueId || state.leagueId;
      const scopedKey = `${lid}::${teamName}`;
      const edited = getRosterOverride(teamName, lid);
      if (edited) return mergeRosterLists(edited);
      return mergeRosterLists(
        SEEDED_ROSTERS[scopedKey] || SEEDED_ROSTERS[teamName] || [],
        LIVE_TEAM_ROSTERS[scopedKey] || LIVE_TEAM_ROSTERS[teamName] || []
      );
    }

    // ===== עריכת סגל רשמי (מנהל) =====
    // סגל שנערך נשמר במאגר המרכזי בשם official::<ליגה>::<קבוצה> ומחליף לגמרי את הסגל ההתחלתי, הסגל מאתר הליגה והשמות שנשמרו מפענוחים.
    // כך שחקן שהוסר לא חוזר בסנכרון הבא, והפענוח משווה רק לסגל הזה. "חזרה לסגל המקורי" מוחק רק את השמירה הזאת ולא נוגע בשאר הנתונים השמורים.
    const ROSTER_OVERRIDE_PREFIX = 'official::';
    const MAX_EDITED_ROSTER = 80;
    function rosterOverrideKey(teamName, leagueId) {
      return `${ROSTER_OVERRIDE_PREFIX}${leagueId || state.leagueId}::${teamName}`;
    }
    function getRosterOverride(teamName, leagueId) {
      if (!teamName) return null;
      const key = rosterOverrideKey(teamName, leagueId);
      let v = CENTRAL_ROSTERS[key];
      // בלי מאגר מרכזי מוגדר, העריכה נשמרת בדפדפן בלבד
      if (!Array.isArray(v) && CENTRAL_STORE_CONFIGURED !== true) {
        try { v = JSON.parse(localStorage.getItem(ROSTERS_STORAGE_KEY) || '{}')[key]; } catch { v = null; }
      }
      return Array.isArray(v) ? v : null;
    }
    // סיווג בטופס: מספר בין 0.5 ל-5, נשמר בפורמט אחד אחרי הנקודה ("2.0"). ריק מותר.
    function normalizeRosterClass(v) {
      const raw = String(v ?? '').trim().replace(',', '.');
      if (!raw) return { ok: true, value: '' };
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0.5 || n > 5) return { ok: false };
      return { ok: true, value: n.toFixed(1) };
    }
    // בדיקת הסגל שהוזן: שמות לא ריקים וללא כפילות, מספר חולצה וסיווג תקינים. מחזיר { players } או { error }
    function validateRosterRows(rows) {
      const players = [];
      const seen = new Set();
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i] || {};
        const name = String(r.name || '').replace(/\s+/g, ' ').trim();
        const number = String(r.number || '').trim();
        const clsRaw = String(r.classification || '').trim();
        if (!name && !number && !clsRaw) continue; // שורה ריקה לגמרי: מתעלמים
        if (!name) return { error: `בשורה ${i + 1} חסר שם שחקן` };
        if (number && !/^\d{1,3}$/.test(number)) return { error: `מספר חולצה לא תקין בשורה ${i + 1} (${number})` };
        const cls = normalizeRosterClass(clsRaw);
        if (!cls.ok) return { error: `סיווג לא תקין בשורה ${i + 1} (${clsRaw}). מספר בין 0.5 ל-5` };
        const key = normPlayerName(name);
        if (seen.has(key)) return { error: `השם "${name}" מופיע יותר מפעם אחת` };
        seen.add(key);
        players.push({ name, number, classification: cls.value, approved: r.approved !== undefined ? r.approved : true });
      }
      if (players.length > MAX_EDITED_ROSTER) return { error: `אפשר עד ${MAX_EDITED_ROSTER} שחקנים בסגל` };
      return { players };
    }
    // שמירה לשרת עם תשובה למשתמש: אחרת כישלון (התחברות שפגה, רשת) היה נשאר בלי הודעה והעריכה הייתה נעלמת ברענון
    async function postRosterItem(key, value) {
      try {
        const r = await fetch('/api/portal-data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'roster', key, value })
        });
        if (r.status === 401) return { ok: false, error: 'ההתחברות כמנהל פגה. התחבר שוב ונסה לשמור.' };
        const res = await r.json().catch(() => null);
        if (res && res.configured === false) { CENTRAL_STORE_CONFIGURED = false; return { ok: true, localOnly: true }; }
        if (!r.ok || !res || !res.ok) return { ok: false, error: (res && res.error) || 'השמירה לשרת נכשלה' };
        CENTRAL_STORE_CONFIGURED = true;
        return { ok: true };
      } catch {
        return { ok: false, error: 'שגיאת רשת בשמירה. נסה שוב.' };
      }
    }
    function setLocalRosterItem(key, value) {
      try {
        const local = JSON.parse(localStorage.getItem(ROSTERS_STORAGE_KEY) || '{}');
        if (value) local[key] = value; else delete local[key];
        localStorage.setItem(ROSTERS_STORAGE_KEY, JSON.stringify(local));
      } catch {}
    }
    let rosterEdit = null; // { team, leagueId, rows: [{ name, number, classification, approved }], hadOverride }
    function openRosterEditor(teamName, leagueId) {
      if (!requireSheetAdmin()) return;
      const lid = leagueId || state.leagueId;
      const hadOverride = Boolean(getRosterOverride(teamName, lid));
      // נקודת ההתחלה היא הסגל הרשמי הנוכחי (ההתחלתי + האתר, או הסגל שנערך), בלי שמות שנשמרו מפענוחים
      const rows = getOfficialRoster(teamName, lid)
        .map(p => ({ name: p.name || '', number: p.number || '', classification: p.classification || '', approved: p.approved }))
        .sort(compareByJersey);
      rosterEdit = { team: teamName, leagueId: lid, rows, hadOverride };
      document.getElementById('rosterModalTeamLabel').textContent = `${teamName}${hadOverride ? ' · סגל שנערך' : ''}`;
      document.getElementById('rosterResetBtn').classList.toggle('hidden', !hadOverride);
      document.getElementById('rosterModalErr').classList.add('hidden');
      renderRosterEditorRows();
      document.getElementById('rosterEditModal').classList.remove('hidden');
    }
    function renderRosterEditorRows(focusIdx) {
      if (!rosterEdit) return;
      const box = document.getElementById('rosterModalRows');
      box.innerHTML = rosterEdit.rows.length
        ? rosterEdit.rows.map((r, i) => `
          <div class="grid grid-cols-[3.5rem_1fr_4.5rem_2rem] gap-2 items-center">
            <input data-roster-i="${i}" data-roster-f="number" value="${esc(r.number)}" inputmode="numeric" maxlength="3" aria-label="מספר חולצה" class="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 text-center tabular-nums" dir="ltr" />
            <input data-roster-i="${i}" data-roster-f="name" value="${esc(r.name)}" aria-label="שם שחקן" class="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900" />
            <input data-roster-i="${i}" data-roster-f="classification" value="${esc(r.classification)}" inputmode="decimal" maxlength="4" aria-label="סיווג" class="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 text-center tabular-nums" dir="ltr" />
            <button data-roster-del="${i}" class="w-8 h-8 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-sm" title="הסר שחקן" aria-label="הסר שחקן">✕</button>
          </div>`).join('')
        : '<div class="text-xs text-slate-500 text-center py-6">אין שחקנים בסגל. אפשר להוסיף עם "+ שחקן".</div>';
      if (focusIdx !== undefined) box.querySelector(`[data-roster-i="${focusIdx}"][data-roster-f="name"]`)?.focus();
    }
    function showRosterErr(msg) {
      const el = document.getElementById('rosterModalErr');
      el.textContent = msg;
      el.classList.remove('hidden');
    }
    function closeRosterEditor() {
      document.getElementById('rosterEditModal').classList.add('hidden');
      rosterEdit = null;
    }
    async function saveRosterEditor() {
      if (!rosterEdit || !requireSheetAdmin()) return;
      const v = validateRosterRows(rosterEdit.rows);
      if (v.error) { showRosterErr(v.error); return; }
      const key = rosterOverrideKey(rosterEdit.team, rosterEdit.leagueId);
      const btn = document.getElementById('saveRosterBtn');
      btn.disabled = true; btn.textContent = 'שומר...';
      const res = await postRosterItem(key, v.players);
      btn.disabled = false; btn.textContent = 'שמור סגל';
      if (!res.ok) { showRosterErr(res.error); return; }
      CENTRAL_ROSTERS[key] = v.players;
      if (res.localOnly) setLocalRosterItem(key, v.players);
      updateAdminUiBadge();
      closeRosterEditor();
      renderAll();
    }
    async function resetRosterEditor() {
      if (!rosterEdit || !rosterEdit.hadOverride || !requireSheetAdmin()) return;
      if (!window.confirm('לחזור לסגל המקורי של הקבוצה (ההתחלתי והסגל מאתר הליגה)? העריכות הידניות בסגל הזה יימחקו.')) return;
      const key = rosterOverrideKey(rosterEdit.team, rosterEdit.leagueId);
      const res = await postRosterItem(key, null);
      if (!res.ok) { showRosterErr(res.error); return; }
      delete CENTRAL_ROSTERS[key];
      setLocalRosterItem(key, null);
      updateAdminUiBadge();
      closeRosterEditor();
      renderAll();
    }

    // ===== ניקוי סגלים שנשמרו מפענוחים (מנהל, חד-פעמי) =====
    // עד עכשיו כל פענוח שעבר את הבדיקות שמר את השחקנים שנקראו בטופס לסגל השמור של הקבוצה, במפתח בשם הקבוצה בלבד, כולל שמות שנקראו לא נכון.
    // השמירה הזאת בוטלה והסגלים האלה כבר לא מוצגים. כשמנהל פותח את האתר הם נמחקים מהמאגר המרכזי.
    // נשארים: סגלים שיובאו מ-JSON מאומת (<ליגה>::<קבוצה>) וסגלים רשמיים שנערכו (official::<ליגה>::<קבוצה>).
    function isLegacyDecodedRosterKey(k) { return typeof k === 'string' && k !== '' && !k.includes('::'); }
    let _legacyRosterCleanupRunning = false;
    async function cleanupLegacyDecodedRosters() {
      if (!state.isAdmin || CENTRAL_STORE_CONFIGURED !== true || _legacyRosterCleanupRunning) return;
      const keys = Object.keys(CENTRAL_ROSTERS).filter(isLegacyDecodedRosterKey);
      if (!keys.length) return;
      _legacyRosterCleanupRunning = true;
      const removed = [];
      try {
        for (const k of keys) {
          const res = await postRosterItem(k, null);
          if (!res.ok || res.localOnly) break;   // למשל התחברות שפגה: ננסה שוב בפעם הבאה
          delete CENTRAL_ROSTERS[k];
          setLocalRosterItem(k, null);
          removed.push(k);
        }
      } finally { _legacyRosterCleanupRunning = false; }
      if (removed.length) {
        renderAll();
        alert('נוקו ' + removed.length + ' סגלים ישנים שנשמרו מפענוחים (' + removed.join(', ') + '). הסגלים הרשמיים והמיובאים לא נגעו.');
      }
    }

    function aggregateLeaguePlayerStats(league) {
      const allSheets = loadSavedScoresheets();
      const playerMap = new Map();
      let decodedGamesCount = 0;

      const addTeamPlayers = (teamName, players, matchDate) => {
        if (!Array.isArray(players)) return;
        players.forEach(p => {
          const cleanName = (p.name || '').trim();
          if (!cleanName) return;
          const key = `${teamName}::${normPlayerName(cleanName)}`;
          if (!playerMap.has(key)) {
            playerMap.set(key, {
              name: cleanName,
              team: teamName,
              number: p.number || '',
              classification: p.classification || '',
              gp: 0,
              totalPts: 0,
              highPts: 0,
              totalFouls: 0,
              fg2: 0,
              fg3: 0,
              ftM: 0,
              ftA: 0,
              hasShooting: false,
              lastDate: matchDate || ''
            });
          }
          const rec = playerMap.get(key);
          const pts = Number(p.points) || 0;
          const fls = Number(p.fouls) || 0;
          rec.gp += 1;
          rec.totalPts += pts;
          if (pts > rec.highPts) rec.highPts = pts;
          rec.totalFouls += fls;
          if (p.number && !rec.number) rec.number = p.number;
          if (p.classification && !rec.classification) rec.classification = p.classification;
          if (p.fg2Made != null || p.fg3Made != null || p.ftMade != null) rec.hasShooting = true;
          rec.fg2 += Number(p.fg2Made) || 0;
          rec.fg3 += Number(p.fg3Made) || 0;
          rec.ftM += Number(p.ftMade) || 0;
          rec.ftA += Number(p.ftAttempted) || 0;
        });
      };

      (league.results || []).forEach(g => {
        const mKey = `${g.home}|${g.away}|${g.date}`;
        const sheet = allSheets[mKey];
        if (!sheet) return;
        decodedGamesCount += 1;
        addTeamPlayers(g.home, sheet.homeTeam?.players, g.date);
        addTeamPlayers(g.away, sheet.awayTeam?.players, g.date);
      });

      const list = Array.from(playerMap.values()).map(r => ({
        ...r,
        ppg: r.gp ? r.totalPts / r.gp : 0,
        fpg: r.gp ? r.totalFouls / r.gp : 0
      }));
      return { players: list, decodedGamesCount };
    }

    function renderLeaguePlayersLeaderboard(l) {
      const wrap = document.getElementById('leaguePlayersStatsWrap');
      if (!wrap) return;
      const { players, decodedGamesCount } = aggregateLeaguePlayerStats(l);

      if (!players.length) {
        const latestGame = [...(l.results || [])].sort((a, b) => parseDateKey(b.date).localeCompare(parseDateKey(a.date)))[0];
        wrap.innerHTML = `
          <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-sm space-y-3">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-[#0038b8] text-2xl inline-flex items-center justify-center mx-auto">📊</div>
            <h3 class="font-black text-base text-slate-900">סטטיסטיקת שחקנים ומובילים — ${esc(l.name)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
              עדיין לא פוענחו טפסי משחק בליגה זו. ברגע שתעלה טופס משחק (תמונה או PDF) בלשונית <b>📄 טופס AI וקלעים</b> של משחק כלשהו, כל הקלעים, הממוצעים, השיאים וההשוואות יופיעו כאן אוטומטית.
            </p>
            ${latestGame ? `
              <button id="jumpToFirstDecodeBtn" class="bg-[#0038b8] hover:bg-blue-800 text-white font-black text-xs px-4 py-2.5 rounded-full shadow-sm transition">
                📄 העלה טופס למשחק: ${esc(latestGame.home)} נגד ${esc(latestGame.away)}
              </button>
            ` : ''}
          </div>
        `;
        const jBtn = document.getElementById('jumpToFirstDecodeBtn');
        if (jBtn && latestGame) {
          jBtn.addEventListener('click', () => openMatchCenter(latestGame.id, l.id, 'estadisticas'));
        }
        return;
      }

      const byPpg = [...players].sort((a, b) => b.ppg - a.ppg || b.totalPts - a.totalPts);
      const byHigh = [...players].sort((a, b) => b.highPts - a.highPts || b.ppg - a.ppg);
      const byTotal = [...players].sort((a, b) => b.totalPts - a.totalPts || b.ppg - a.ppg);
      const leaderPpg = byPpg[0];
      const leaderHigh = byHigh[0];
      const leaderTotal = byTotal[0];

      const teamsInStats = Array.from(new Set(players.map(p => p.team))).sort();
      const q = (state.playerSearch || '').trim().toLowerCase();
      let filtered = players.filter(p => {
        if (state.playerFilterTeam !== 'ALL' && p.team !== state.playerFilterTeam) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.team.toLowerCase().includes(q)) return false;
        return true;
      });

      const mult = state.playerSortDir === 'desc' ? -1 : 1;
      filtered.sort((a, b) => {
        const va = a[state.playerSortCol] ?? 0;
        const vb = b[state.playerSortCol] ?? 0;
        if (va !== vb) return (va > vb ? 1 : -1) * mult;
        return b.ppg - a.ppg || b.totalPts - a.totalPts;
      });

      wrap.innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="bg-white/95 border border-amber-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold text-amber-700">🔥 מלך הסלים (ממוצע)</div>
              <div class="font-black text-sm text-slate-900 truncate mt-0.5">${esc(leaderPpg.name)}</div>
              <div class="text-[11px] text-slate-500 truncate">${esc(leaderPpg.team)}</div>
            </div>
            <div class="text-left shrink-0">
              <div class="text-2xl font-black text-[#0038b8] tabular-nums">${esc(leaderPpg.ppg.toFixed(1))}</div>
              <div class="text-[10px] text-slate-500">נק׳ למשחק</div>
            </div>
          </div>
          <div class="bg-white/95 border border-blue-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold text-[#0038b8]">💥 שיא משחק בודד</div>
              <div class="font-black text-sm text-slate-900 truncate mt-0.5">${esc(leaderHigh.name)}</div>
              <div class="text-[11px] text-slate-500 truncate">${esc(leaderHigh.team)}</div>
            </div>
            <div class="text-left shrink-0">
              <div class="text-2xl font-black text-[#0038b8] tabular-nums">${esc(leaderHigh.highPts)}</div>
              <div class="text-[10px] text-slate-500">נקודות</div>
            </div>
          </div>
          <div class="bg-white/95 border border-emerald-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[11px] font-extrabold text-emerald-700">🎯 סך נקודות מצטבר</div>
              <div class="font-black text-sm text-slate-900 truncate mt-0.5">${esc(leaderTotal.name)}</div>
              <div class="text-[11px] text-slate-500 truncate">${esc(leaderTotal.team)} (${esc(leaderTotal.gp)} מש׳)</div>
            </div>
            <div class="text-left shrink-0">
              <div class="text-2xl font-black text-emerald-700 tabular-nums">${esc(leaderTotal.totalPts)}</div>
              <div class="text-[10px] text-slate-500">סה״כ נק׳</div>
            </div>
          </div>
        </div>

        <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
          <div class="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-slate-50 to-white">
            <div>
              <h2 class="font-black text-base text-slate-900">סטטיסטיקת שחקנים — ${esc(l.name)}</h2>
              <p class="text-[11px] text-slate-500">מחושב מתוך ${esc(decodedGamesCount)} טפסי משחק מפוענחים · לחץ על כותרת עמודה למיון</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <input id="playerStatsSearch" type="text" value="${esc(state.playerSearch || '')}" placeholder="חיפוש שחקן..." class="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 w-36 sm:w-44" />
              <select id="playerStatsTeamSelect" class="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800">
                <option value="ALL">כל הקבוצות</option>
                ${teamsInStats.map(tm => `<option value="${esc(tm)}" ${esc(state.playerFilterTeam === tm ? 'selected' : '')}>${esc(tm)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs sm:text-sm text-right border-collapse">
              <thead>
                <tr class="bg-slate-50 border-b border-slate-200 text-[10px] sm:text-[11px] font-extrabold text-slate-600 select-none">
                  <th class="py-2.5 px-2 text-center">#</th>
                  <th class="py-2.5 px-2">שחקן</th>
                  <th class="py-2.5 px-2">קבוצה</th>
                  <th data-psort="gp" class="psort-th cursor-pointer hover:text-[#0038b8] py-2.5 px-2 text-center">מש׳</th>
                  <th data-psort="totalPts" class="psort-th cursor-pointer hover:text-[#0038b8] py-2.5 px-2 text-center">נק׳</th>
                  <th data-psort="ppg" class="psort-th cursor-pointer hover:text-[#0038b8] py-2.5 px-2 text-center">ממוצע</th>
                  <th data-psort="highPts" class="psort-th cursor-pointer hover:text-[#0038b8] py-2.5 px-2 text-center">שיא</th>
                  <th class="hidden md:table-cell py-2.5 px-2 text-center">2 / 3 / עונ׳</th>
                  <th data-psort="totalFouls" class="psort-th cursor-pointer hover:text-[#0038b8] py-2.5 px-2 text-center">עב׳</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${filtered.map((p, idx) => {
                  const col = getTeamColor(p.team);
                  const shootTxt = p.hasShooting ? `${p.fg2}×2 · ${p.fg3}×3 · ${p.ftM}${p.ftA ? '/' + p.ftA : ''} FT` : '—';
                  return `
                    <tr class="hover:bg-blue-50/50 transition" style="border-right: 4px solid ${esc(col)};">
                      <td class="py-2.5 px-2 text-center font-black tabular-nums text-slate-500">${esc(idx + 1)}</td>
                      <td class="py-2.5 px-2">
                        <div class="font-extrabold text-slate-900 flex items-center gap-1.5">
                          ${p.number ? `<span class="text-[10px] font-black text-slate-400 tabular-nums">#${esc(p.number)}</span>` : ''}
                          <span>${esc(p.name)}</span>
                          ${p.classification ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold tabular-nums">${esc(p.classification)}</span>` : ''}
                        </div>
                      </td>
                      <td class="py-2.5 px-2">
                        <button data-p-team="${esc(p.team)}" class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#0038b8]">
                          ${renderTeamBadge(p.team, 'w-5 h-5', 'text-[8px]')}
                          <span class="truncate max-w-[120px] sm:max-w-none">${esc(p.team)}</span>
                        </button>
                      </td>
                      <td class="py-2.5 px-2 text-center tabular-nums text-slate-700">${esc(p.gp)}</td>
                      <td class="py-2.5 px-2 text-center tabular-nums font-bold text-slate-900">${esc(p.totalPts)}</td>
                      <td class="py-2.5 px-2 text-center tabular-nums font-black text-[#0038b8]">${esc(p.ppg.toFixed(1))}</td>
                      <td class="py-2.5 px-2 text-center tabular-nums font-bold text-emerald-700">${esc(p.highPts)}</td>
                      <td class="hidden md:table-cell py-2.5 px-2 text-center tabular-nums text-[11px] text-slate-600" dir="ltr">${esc(shootTxt)}</td>
                      <td class="py-2.5 px-2 text-center tabular-nums text-slate-600">${esc(p.totalFouls)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      const sInput = document.getElementById('playerStatsSearch');
      if (sInput) sInput.addEventListener('input', e => { state.playerSearch = e.target.value; renderLeaguePlayersLeaderboard(l); });
      const tSel = document.getElementById('playerStatsTeamSelect');
      if (tSel) tSel.addEventListener('change', e => { state.playerFilterTeam = e.target.value; renderLeaguePlayersLeaderboard(l); });
      wrap.querySelectorAll('.psort-th').forEach(th => th.addEventListener('click', () => {
        const col = th.dataset.psort;
        if (state.playerSortCol === col) state.playerSortDir = state.playerSortDir === 'desc' ? 'asc' : 'desc';
        else { state.playerSortCol = col; state.playerSortDir = 'desc'; }
        renderLeaguePlayersLeaderboard(l);
      }));
      wrap.querySelectorAll('[data-p-team]').forEach(b => b.addEventListener('click', () => openTeamProfile(b.dataset.pTeam, l.id)));
    }

    function isSheetAdminUnlocked() {
      return Boolean(state.isAdmin);
    }
    function requireSheetAdmin() {
      if (state.isAdmin) return true;
      alert('נדרשת התחברות מנהל (מהקישור בתחתית העמוד).');
      return false;
    }
    function updateAdminUiBadge() {
      document.getElementById('footerSourcesBtn')?.classList.toggle('hidden', !state.isAdmin);
      const btn = document.getElementById('footerAdminBtn');
      if (btn) {
        const storeNote = (state.isAdmin && CENTRAL_STORE_CONFIGURED === false) ? ' (מקומי בלבד · חבר Upstash Redis)' : '';
        btn.textContent = state.isAdmin ? `🔓 מצב מנהל פעיל${storeNote} · התנתק` : '🔐 כניסת מנהל';
        btn.className = state.isAdmin
          ? 'text-[11px] font-bold text-emerald-700 hover:text-rose-600 transition cursor-pointer'
          : 'text-[11px] font-bold text-slate-400 hover:text-[#0038b8] transition cursor-pointer';
      }
      const codeRow = document.getElementById('videoAdminCodeRow');
      if (codeRow) codeRow.classList.toggle('hidden', Boolean(state.isAdmin));
      const liveSyncBtn = document.getElementById('refreshLiveSyncBtn');
      if (liveSyncBtn) liveSyncBtn.classList.toggle('hidden', !state.isAdmin);
    }

    let pendingScoresheetFile = null; // { dataUrl, mimeType, fileName }
    let editingPlayerRowKey = null;   // "home|idx" or "away|idx"

    function renderTeamBoxTable(teamObj, fallbackName, expectedScore, sideKey) {
      const rawPlayers = Array.isArray(teamObj?.players) ? teamObj.players : [];
      const players = rawPlayers.map((p, origIdx) => ({ ...p, _origIdx: origIdx }));
      players.sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0));
      const topPts = players.length ? (Number(players[0].points) || 0) : 0;
      const sumPts = players.reduce((acc, p) => acc + (Number(p.points) || 0), 0);
      const hasClass = players.some(p => p.classification);
      const hasShooting = players.some(p => p.fg2Made != null || p.fg3Made != null || p.ftMade != null);
      const teamTitle = teamObj?.name || fallbackName;
      const col = getTeamColor(fallbackName);
      const rosterOpts = getTeamRoster(fallbackName, state.activeMatchLeagueId || state.leagueId).sort(compareByJersey);
      const dlId = `roster-dl-${sideKey}`;

      return `
        <div class="bg-white/95 border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <datalist id="${esc(dlId)}">
            ${rosterOpts.map(r => `<option value="${esc(r.name)}">${esc(r.number ? '#' + r.number + ' ' : '')}${esc(r.name)}</option>`).join('')}
          </datalist>
          <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50" style="border-right: 4px solid ${esc(col)};">
            <div class="flex items-center gap-2 min-w-0">
              ${renderTeamBadge(fallbackName, 'w-8 h-8', 'text-[10px]')}
              <div class="min-w-0">
                <div class="font-black text-xs sm:text-sm text-slate-900 truncate">${esc(teamTitle)}</div>
                ${teamObj?.coach ? `<div class="text-[10px] text-slate-500">מאמן: ${esc(teamObj.coach)}</div>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-2.5 shrink-0">
              ${state.isAdmin ? `<button data-add-player="${esc(sideKey)}" class="text-[10px] font-extrabold text-[#0038b8] bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-full transition">+ שחקן</button>` : ''}
              <div class="text-left">
                <div class="text-sm font-black text-[#0038b8] tabular-nums">${esc(teamObj?.totalScore ?? expectedScore)} נק׳</div>
                <div class="text-[10px] font-bold ${esc(sumPts === (teamObj?.totalScore ?? expectedScore) ? 'text-emerald-600' : 'text-amber-600')}">סכום שחקנים: ${esc(sumPts)}</div>
              </div>
            </div>
          </div>
          ${players.length ? `
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-right border-collapse">
                <thead>
                  <tr class="bg-slate-50/70 border-b border-slate-200 text-[10px] font-extrabold text-slate-500">
                    <th class="py-2 px-1.5 text-center w-9">#</th>
                    <th class="py-2 px-2">שחקן</th>
                    ${hasClass ? '<th class="py-2 px-1 text-center">סיווג</th>' : ''}
                    <th class="py-2 px-1.5 text-center">נק׳</th>
                    <th class="py-2 px-1 text-center">עב׳</th>
                    ${hasShooting ? '<th class="py-2 px-2 text-center hidden sm:table-cell">2 / 3 / עונ׳</th>' : ''}
                    <th class="py-2 px-1.5 text-center w-10"></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${players.map(p => {
                    const rowKey = `${sideKey}|${p._origIdx}`;
                    if (editingPlayerRowKey === rowKey) {
                      return `
                        <tr class="bg-blue-50/70">
                          <td class="py-1.5 px-1"><input id="ep-num" type="text" value="${esc(p.number || '')}" class="w-9 text-center bg-white border border-blue-300 rounded px-1 py-1 text-xs font-bold" /></td>
                          <td class="py-1.5 px-1"><input id="ep-name" list="${esc(dlId)}" type="text" value="${esc(p.name || '')}" class="w-full min-w-[110px] bg-white border border-blue-300 rounded px-1.5 py-1 text-xs font-bold" /></td>
                          ${hasClass ? `<td class="py-1.5 px-1"><input id="ep-cls" type="text" value="${esc(p.classification || '')}" class="w-10 text-center bg-white border border-blue-300 rounded px-1 py-1 text-xs" /></td>` : ''}
                          <td class="py-1.5 px-1"><input id="ep-pts" type="number" value="${esc(Number(p.points) || 0)}" class="w-12 text-center bg-white border border-blue-300 rounded px-1 py-1 text-xs font-black" /></td>
                          <td class="py-1.5 px-1"><input id="ep-fls" type="number" value="${esc(p.fouls ?? '')}" class="w-10 text-center bg-white border border-blue-300 rounded px-1 py-1 text-xs" /></td>
                          ${hasShooting ? `<td class="py-1.5 px-1 hidden sm:table-cell text-center whitespace-nowrap">
                            <input id="ep-fg2" type="number" placeholder="2" value="${esc(p.fg2Made ?? '')}" class="w-8 text-center bg-white border border-blue-300 rounded px-0.5 py-0.5 text-[10px]" title="סלי 2" />
                            <input id="ep-fg3" type="number" placeholder="3" value="${esc(p.fg3Made ?? '')}" class="w-8 text-center bg-white border border-blue-300 rounded px-0.5 py-0.5 text-[10px]" title="שלשות" />
                            <input id="ep-ft" type="number" placeholder="FT" value="${esc(p.ftMade ?? '')}" class="w-8 text-center bg-white border border-blue-300 rounded px-0.5 py-0.5 text-[10px]" title="עונשין" />
                          </td>` : ''}
                          <td class="py-1.5 px-1 text-center whitespace-nowrap">
                            <button data-save-player="${esc(rowKey)}" class="text-emerald-700 font-black px-1 hover:bg-emerald-100 rounded" title="שמור">✓</button>
                            <button data-cancel-player="1" class="text-slate-500 font-black px-1 hover:bg-slate-200 rounded" title="ביטול">✕</button>
                          </td>
                        </tr>
                      `;
                    }
                    const pts = Number(p.points) || 0;
                    const isTop = topPts > 0 && pts === topPts;
                    const shotStr = [
                      p.fg2Made != null ? `${p.fg2Made}×2` : '',
                      p.fg3Made != null ? `${p.fg3Made}×3` : '',
                      p.ftMade != null ? `${p.ftMade}${p.ftAttempted != null ? '/' + p.ftAttempted : ''} FT` : ''
                    ].filter(Boolean).join(' · ');
                    return `
                      <tr class="${esc(isTop ? 'bg-amber-50/50' : 'hover:bg-slate-50/60')}">
                        <td class="py-2 px-1.5 text-center font-black tabular-nums text-slate-500">${esc(p.number || '—')}</td>
                        <td class="py-2 px-2 font-bold text-slate-900">
                          ${isTop ? '<span title="מלך הסלים">🔥 </span>' : ''}${esc(p.name || 'שחקן')}${p.starter ? ' <span class="text-[9px] text-blue-600 font-black">★</span>' : ''}
                        </td>
                        ${hasClass ? `<td class="py-2 px-1 text-center tabular-nums text-slate-500">${esc(p.classification || '—')}</td>` : ''}
                        <td class="py-2 px-1.5 text-center font-black tabular-nums text-[#0038b8]">${esc(pts)}</td>
                        <td class="py-2 px-1 text-center tabular-nums ${esc((Number(p.fouls) || 0) >= 5 ? 'text-rose-600 font-black' : 'text-slate-600')}">${esc(p.fouls ?? '—')}</td>
                        ${hasShooting ? `<td class="py-2 px-2 text-center tabular-nums text-[10px] text-slate-600 hidden sm:table-cell" dir="ltr">${esc(shotStr || '—')}</td>` : ''}
                        <td class="py-2 px-1.5 text-center">
                          ${state.isAdmin ? `<button data-edit-player="${esc(rowKey)}" class="text-slate-400 hover:text-[#0038b8] text-[11px]" title="ערוך שם או נתוני שחקן">✏️</button>` : ''}
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="p-4 text-xs text-slate-500 text-center">לא זוהו שורות שחקנים לקבוצה זו בטופס.</div>'}
        </div>
      `;
    }

    function buildWhatsAppSummaryFromSheet(g, sheet) {
      const topList = (teamObj, label) => {
        const pls = [...(teamObj?.players || [])].sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0)).filter(p => (Number(p.points) || 0) > 0);
        if (!pls.length) return '';
        const lines = pls.slice(0, 6).map(p => `• ${p.name}${p.number ? ` (#${p.number})` : ''}: ${p.points} נק׳`);
        return `*${label}:*\n${lines.join('\n')}`;
      };
      const qH = sheet?.quarterScores?.home || g.qHome;
      const qA = sheet?.quarterScores?.away || g.qAway;
      const qLine = (Array.isArray(qH) && Array.isArray(qA))
        ? `רבעים: ${qH.map((v, i) => `${v}:${qA[i]}`).join(' | ')}\n`
        : '';
      return [
        `🏀 *${g.home} ${g.homeScore} – ${g.awayScore} ${g.away}*`,
        `${g.date}${g.venue ? ` · ${g.venue}` : ''}`,
        qLine.trim(),
        topList(sheet.homeTeam, g.home),
        topList(sheet.awayTeam, g.away)
      ].filter(Boolean).join('\n\n');
    }

    async function buildScoresheetImageParts(dataUrl, mimeType) {
      if (!mimeType || !mimeType.startsWith('image/')) return null;
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const w = img.naturalWidth || img.width;
            const h = img.naturalHeight || img.height;
            if (!w || !h) { resolve(null); return; }
            // החיתוכים מכוילים לטופס של האיגוד הישראלי לספורט נכים (אחוזים מהתמונה, עם שוליים).
            // טבלאות הקבוצות כוללות את עמודות העבירות. הרישום השוטף נחתך לארבע קבוצות עמודות (1-40, 41-80, 81-120, 121-160),
            // כל זוג קבוצות לשני חצאים (שורות 1-20 ו-21-40), כי כתב יד קטן של מספרי חולצה נקרא טוב יותר בהגדלה.
            // role קובע לאיזו קריאה בשרת כל תמונה נשלחת: הטבלאות (full/teamA/teamB/final) או הרישום השוטף (log*).
            const regions = [
              { role: 'full', label: 'FULL SCORESHEET (קבוצה א למעלה משמאל, קבוצה ב למטה משמאל, רישום שוטף מימין):', x: 0, y: 0, w: 1, h: 1, maxW: 1600 },
              { role: 'teamA', label: 'HOME TEAM BLOCK, קבוצה א (מארחת): table with fouls boxes, jersey numbers, names, classification, and the coach below:', x: 0.05, y: 0.10, w: 0.45, h: 0.375, maxW: 1400, maxScale: 2 },
              { role: 'teamB', label: 'AWAY TEAM BLOCK, קבוצה ב (אורחת): table with fouls boxes, jersey numbers, names, classification, and the coach below:', x: 0.05, y: 0.455, w: 0.45, h: 0.365, maxW: 1400, maxScale: 2 },
              { role: 'namesA', label: 'HOME TEAM PLAYER LIST, enlarged: classification, player name and jersey number of each row:', x: 0.07, y: 0.255, w: 0.32, h: 0.175, maxW: 1400, maxScale: 3.5 },
              { role: 'namesB', label: 'AWAY TEAM PLAYER LIST, enlarged: classification, player name and jersey number of each row:', x: 0.07, y: 0.572, w: 0.32, h: 0.195, maxW: 1400, maxScale: 3.5 },
              { role: 'foulsA', label: 'HOME TEAM FOULS COLUMNS, enlarged: jersey numbers at the left, the five fouls columns (עבירות 1-5) at the right:', x: 0.325, y: 0.255, w: 0.15, h: 0.175, maxW: 1400, maxScale: 3.5 },
              { role: 'foulsB', label: 'AWAY TEAM FOULS COLUMNS, enlarged: jersey numbers at the left, the five fouls columns (עבירות 1-5) at the right:', x: 0.325, y: 0.572, w: 0.15, h: 0.195, maxW: 1400, maxScale: 3.5 },
              { role: 'final', label: 'FINAL SCORE (תוצאה סופית) AND QUARTER RESULTS (תוצאות):', x: 0.05, y: 0.75, w: 0.91, h: 0.155, maxW: 1800, maxScale: 2 },
              { role: 'log12t', x: 0.455, y: 0.185, w: 0.265, h: 0.32, maxW: 1100, maxScale: 2.5 },
              { role: 'log12b', x: 0.455, y: 0.485, w: 0.265, h: 0.31, maxW: 1100, maxScale: 2.5 },
              { role: 'log34t', x: 0.70, y: 0.185, w: 0.255, h: 0.32, maxW: 1100, maxScale: 2.5 },
              { role: 'log34b', x: 0.70, y: 0.485, w: 0.255, h: 0.31, maxW: 1100, maxScale: 2.5 }
            ];
            // כמות דיו כחול באזור (כתב יד בעט כחולה על טופס מודפס בשחור), כדי לדלג על קבוצות עמודות ריקות (בדרך כלל 81-160)
            const blueInk = (r) => {
              const sx = w * r.x, sy = h * r.y, sw = w * r.w, sh = h * r.h;
              const sc = Math.min(1, 600 / sw);
              const c = document.createElement('canvas');
              c.width = Math.max(1, Math.round(sw * sc));
              c.height = Math.max(1, Math.round(sh * sc));
              const cx = c.getContext('2d', { willReadFrequently: true });
              cx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
              const d = cx.getImageData(0, 0, c.width, c.height).data;
              let n = 0;
              for (let i = 0; i < d.length; i += 4) {
                const R = d[i], G = d[i + 1], B = d[i + 2];
                if (B - R > 35 && B - G > 15 && B > 70) n++;
              }
              return n;
            };
            let activeRegions = regions;
            try {
              const inkLeft = blueInk({ x: 0.455, y: 0.185, w: 0.265, h: 0.61 });
              const inkRight = blueInk({ x: 0.70, y: 0.185, w: 0.255, h: 0.61 });
              // רק כשברור שהכתב כחול (יש דיו בקבוצות 1-80) והקבוצות 81-160 ריקות. אחרת שולחים הכול.
              if (inkLeft >= 150 && inkRight < 25) activeRegions = regions.filter(r => r.role !== 'log34t' && r.role !== 'log34b');
            } catch {}
            const crop = (r, quality) => {
              const sx = w * r.x, sy = h * r.y, sw = w * r.w, sh = h * r.h;
              const c = document.createElement('canvas');
              const scale = Math.min(r.maxScale || 1, r.maxW / sw);
              c.width = Math.max(1, Math.round(sw * scale));
              c.height = Math.max(1, Math.round(sh * scale));
              c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
              return c.toDataURL('image/jpeg', quality).split(',')[1];
            };
            const encode = (q) => activeRegions.map(r => ({ role: r.role, ...(r.label ? { label: r.label } : {}), mimeType: 'image/jpeg', data: crop(r, q) }));
            const size = ps => ps.reduce((n, p) => n + p.data.length, 0);
            let parts = encode(0.9);
            // גוף בקשה מוגבל ל-4.5MB בוורסל: מורידים איכות דחיסה בהדרגה ולא רזולוציה
            for (const q of [0.82, 0.74, 0.66]) {
              if (size(parts) <= 3200000) break;
              parts = encode(q);
            }
            resolve(parts);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      });
    }

    function renderMatchScoresheetPanel(g, l) {
      const container = document.getElementById('matchSubEstadisticas');
      if (!container) return;
      const mKey = `${g.home}|${g.away}|${g.date}`;
      const saved = loadSavedScoresheets()[mKey] || null;
      const homeRoster = getOfficialRoster(g.home, l.id);
      const awayRoster = getOfficialRoster(g.away, l.id);

      if (saved?.quarterScores?.home && saved?.quarterScores?.away && !g.qHome) {
        g.qHome = saved.quarterScores.home;
        g.qAway = saved.quarterScores.away;
      }

      const rosterHintNote = (homeRoster.length || awayRoster.length)
        ? `סגל מוכר לפענוח מדויק: ${g.home} (${homeRoster.length} שחקנים) · ${g.away} (${awayRoster.length} שחקנים)`
        : 'מחלץ אוטומטית קלעים, נקודות, עבירות, תוצאות רבעים, סיווג, מאמנים ושופטים';

      let uploadCardHtml = `
        <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-slate-900 font-black text-sm">
              <span class="w-7 h-7 rounded-lg bg-[#0038b8]/10 text-[#0038b8] inline-flex items-center justify-center">✨</span>
              <span>פענוח טופס משחק באמצעות AI</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button id="importSheetJsonTopBtn" class="text-[11px] font-extrabold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-full transition">📥 ייבא JSON מאומת</button>
              <span class="text-[11px] font-bold text-slate-500 hidden sm:inline">תמונות (JPG/PNG) / PDF · Ctrl+V</span>
            </div>
          </div>

          <label id="scoresheetDropZone" class="block border-2 border-dashed border-slate-300 hover:border-[#0038b8] bg-slate-50/70 hover:bg-blue-50/40 rounded-2xl p-4 text-center cursor-pointer transition">
            <input id="scoresheetFileInput" type="file" accept="image/*,application/pdf" class="hidden" />
            <div class="space-y-1">
              <div class="text-xs sm:text-sm font-extrabold text-slate-800">
                ${esc(pendingScoresheetFile ? `📄 קובץ מוכן לפענוח: ${pendingScoresheetFile.fileName}` : 'לחץ לבחירת טופס משחק, גרור קובץ לכאן או הדבק צילום מסך')}
              </div>
              <div class="text-[11px] text-slate-500">${esc(rosterHintNote)}</div>
            </div>
          </label>

          <div id="scoresheetPreviewWrap" class="${esc(pendingScoresheetFile ? '' : 'hidden')} flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div class="flex items-center gap-3 min-w-0">
              ${pendingScoresheetFile && pendingScoresheetFile.mimeType.startsWith('image/')
                ? `<img src="${esc(safeImageDataUrl(pendingScoresheetFile.dataUrl))}" alt="טופס משחק" class="w-16 h-16 object-cover rounded-lg border border-slate-200 shrink-0" />`
                : '<span class="w-12 h-12 rounded-lg bg-rose-100 text-rose-700 font-black text-xs inline-flex items-center justify-center shrink-0">PDF</span>'}
              <div class="min-w-0">
                <div class="text-xs font-black text-slate-900 truncate">${esc(pendingScoresheetFile?.fileName || '')}</div>
                <div class="text-[11px] text-slate-500">${esc(g.home)} נגד ${esc(g.away)}</div>
              </div>
            </div>
            <button id="runAiDecodeBtn" class="bg-[#0038b8] hover:bg-blue-800 text-white font-black text-xs px-4 py-2 rounded-full shadow-sm transition inline-flex items-center gap-1.5 shrink-0">
              <span>פענח טופס עם AI ✨</span>
            </button>
          </div>

          <div id="scoresheetStatusMsg" class="hidden text-xs font-bold rounded-xl px-3.5 py-2.5"></div>
        </div>
      `;

      let decodedHtml = '';
      if (saved) {
        const refs = Array.isArray(saved.referees) && saved.referees.length ? saved.referees.join(', ') : null;
        const hSum = (saved.homeTeam?.players || []).reduce((s, x) => s + (Number(x.points) || 0), 0);
        const aSum = (saved.awayTeam?.players || []).reduce((s, x) => s + (Number(x.points) || 0), 0);
        const hOk = hSum === g.homeScore;
        const aOk = aSum === g.awayScore;
        // הערות הפענוח, אזהרת הנקודות והמודל שפענח מיועדים למנהל בלבד. גולש רגיל רואה רק את אימות הנקודות התקין
        const validationBanner = (hOk && aOk)
          ? `<div class="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">✓ אימות מתמטי מלא: סכום נקודות השחקנים תואם לתוצאת המשחק (${esc(g.homeScore)}–${esc(g.awayScore)})</div>`
          : !state.isAdmin ? '' : `<div class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">⚠ נדרש תיקון נקודות: ${esc(!hOk ? `${g.home} (${hSum}/${g.homeScore}) ` : '')}${esc(!aOk ? `${g.away} (${aSum}/${g.awayScore})` : '')} · לחץ ✏️ בכל שורה לתיקון מהיר</div>`;
        decodedHtml = `
          <div class="bg-white/95 border border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">✓ פוענח ע״י AI${esc(state.isAdmin && saved.modelUsed ? ` (${saved.modelUsed})` : '')}</span>
                ${saved.mvp ? `<span class="text-xs font-black text-amber-700">⭐ מצטיין: ${esc(saved.mvp)}</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button id="copySheetWaBtn" class="text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-full transition">📋 העתק לוואטסאפ</button>
                <button id="exportSheetJsonBtn" class="text-[11px] font-extrabold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-full transition">⬇ JSON</button>
                ${state.isAdmin ? `<button id="importSheetJsonBtn" class="text-[11px] font-extrabold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-full transition">📥 ייבא JSON</button>
                <button id="clearSavedSheetBtn" class="text-[11px] font-bold text-rose-600 hover:underline px-2 py-1">נקה טופס</button>` : ''}
              </div>
            </div>

            ${saved.summaryHe ? `<p class="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3">${esc(saved.summaryHe)}</p>` : ''}
            <div class="flex flex-wrap gap-3 text-[11px] text-slate-600 font-semibold">
              ${refs ? `<span>🏁 שופטים: <b class="text-slate-900">${esc(refs)}</b></span>` : ''}
              ${saved.venue ? `<span>📍 אולם: <b class="text-slate-900">${esc(saved.venue)}</b></span>` : ''}
              ${state.isAdmin ? `<span class="text-[#0038b8]">💡 ניתן ללחוץ על ✏️ בכל שורה לתיקון מהיר ולשמירה בסגל הקבוצה</span>` : ''}
            </div>
            ${validationBanner}
            ${state.isAdmin && saved.confidenceNote ? `<div class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">⚠ הערת פענוח: ${esc(saved.confidenceNote)}</div>` : ''}
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            ${renderTeamBoxTable(saved.homeTeam, g.home, g.homeScore, 'home')}
            ${renderTeamBoxTable(saved.awayTeam, g.away, g.awayScore, 'away')}
          </div>
        `;
      }

      if (!state.isAdmin) {
        uploadCardHtml = '';
        if (!saved) {
          decodedHtml = '<div class="bg-white/95 border border-slate-200 rounded-2xl p-6 text-center text-xs font-bold text-slate-500">טרם פוענח טופס שחקנים למשחק זה.</div>';
        }
      }
      container.innerHTML = uploadCardHtml + decodedHtml;

      const handleFileObj = (file) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          pendingScoresheetFile = {
            dataUrl: String(reader.result || ''),
            mimeType: file.type || 'image/jpeg',
            fileName: file.name || 'scoresheet.png'
          };
          renderMatchScoresheetPanel(g, l);
        };
        reader.readAsDataURL(file);
      };

      const fileInput = document.getElementById('scoresheetFileInput');
      if (fileInput) fileInput.addEventListener('change', (e) => handleFileObj(e.target.files?.[0]));

      const dropZone = document.getElementById('scoresheetDropZone');
      if (dropZone) {
        dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('border-[#0038b8]', 'bg-blue-50/50'); });
        dropZone.addEventListener('dragleave', () => { dropZone.classList.remove('border-[#0038b8]', 'bg-blue-50/50'); });
        dropZone.addEventListener('drop', (e) => {
          e.preventDefault();
          dropZone.classList.remove('border-[#0038b8]', 'bg-blue-50/50');
          handleFileObj(e.dataTransfer?.files?.[0]);
        });
      }

      const runBtn = document.getElementById('runAiDecodeBtn');
      const statusEl = document.getElementById('scoresheetStatusMsg');
      if (runBtn && pendingScoresheetFile) {
        runBtn.addEventListener('click', async () => {
          runBtn.disabled = true;
          runBtn.innerHTML = '<span>מפענח נתונים... ⏳</span>';
          statusEl.className = 'text-xs font-bold rounded-xl px-3.5 py-2.5 bg-blue-50 text-[#0038b8] border border-blue-200';
          statusEl.textContent = 'סורק את טופס המשחק, מצליב מול סגלי הקבוצות ומאמת נקודות...';
          statusEl.classList.remove('hidden');

          try {
            const imageParts = await buildScoresheetImageParts(pendingScoresheetFile.dataUrl, pendingScoresheetFile.mimeType);
            const reqPayload = JSON.stringify({
              ...(imageParts ? { imageParts } : { fileDataUrl: pendingScoresheetFile.dataUrl, mimeType: pendingScoresheetFile.mimeType }),
              fileName: pendingScoresheetFile.fileName,
              matchContext: {
                home: g.home,
                away: g.away,
                date: g.date,
                homeScore: g.homeScore,
                awayScore: g.awayScore,
                leagueName: l.name,
                homeRoster,
                awayRoster
              }
            });
            let resp = await fetch('/api/decode-scoresheet', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: reqPayload
            });
            let rawBody = await resp.text();
            let json = null;
            try { json = JSON.parse(rawBody); } catch {}
            if ((!resp.ok || !json || !json.ok) && (resp.status === 502 || resp.status === 503 || (rawBody && rawBody.includes('503')))) {
              statusEl.textContent = 'עומס זמני בשרתי AI — מבצע ניסיון נוסף אוטומטית...';
              await new Promise(r => setTimeout(r, 2000));
              resp = await fetch('/api/decode-scoresheet', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: reqPayload
              });
              rawBody = await resp.text();
              json = null;
              try { json = JSON.parse(rawBody); } catch {}
            }
            if (!resp.ok || !json || !json.ok) {
              const fallbackErr = resp.status === 504
                ? 'הפענוח לקח יותר מדי זמן (Timeout). נסה שוב או העלה תמונה ברזולוציה בינונית.'
                : (rawBody ? rawBody.slice(0, 140) : 'הפענוח נכשל');
              throw new Error((json && json.error) || fallbackErr);
            }
            const review = json.review || { level: 'ok', reasons: [] };
            const commitDecoded = (trusted) => {
              saveDecodedScoresheet(mKey, json.data);
              // שמות מהפענוח לא נשמרים לסגל: שם שנקרא לא נכון היה נכנס לסגל וחוזר בכל פענוח הבא. הסגל הוא הסגל הרשמי בלבד.
              if (json.data?.quarterScores?.home && json.data?.quarterScores?.away && !g.qHome) {
                g.qHome = json.data.quarterScores.home;
                g.qAway = json.data.quarterScores.away;
              }
              pendingScoresheetFile = null;
              editingPlayerRowKey = null;
              renderMatchCenter();
            };
            if (review.level === 'reject') {
              // פענוח שנראה מומצא או שייך למשחק אחר לא נשמר אוטומטית (שמירה מפרסמת אותו לכל המבקרים)
              runBtn.disabled = false;
              runBtn.innerHTML = '<span>פענח טופס עם AI ✨</span>';
              statusEl.className = 'text-xs font-bold rounded-xl px-3.5 py-2.5 bg-rose-50 text-rose-700 border border-rose-200';
              statusEl.textContent = '';
              const head = document.createElement('div');
              head.textContent = 'הפענוח לא נשמר כי הוא נראה לא אמין:';
              const ul = document.createElement('ul');
              ul.className = 'list-disc pr-5 mt-1 space-y-0.5 font-semibold';
              (review.reasons || []).forEach(r => { const li = document.createElement('li'); li.textContent = r; ul.appendChild(li); });
              const tip = document.createElement('div');
              tip.className = 'mt-1.5 font-semibold text-rose-600';
              tip.textContent = 'כדאי לצלם את הטופס ישר מלמעלה, בתאורה אחידה ובלי צל, או להעלות סריקה. אפשר גם להזין ידנית עם "ייבא JSON".';
              const forceBtn = document.createElement('button');
              forceBtn.type = 'button';
              forceBtn.className = 'mt-2 text-[11px] font-extrabold bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 px-3 py-1.5 rounded-full';
              forceBtn.textContent = 'שמור בכל זאת ואתקן ידנית';
              forceBtn.addEventListener('click', () => commitDecoded(false));
              statusEl.append(head, ul, tip, forceBtn);
              return;
            }
            commitDecoded(review.level === 'ok');
          } catch (err) {
            runBtn.disabled = false;
            runBtn.innerHTML = '<span>פענח טופס עם AI ✨</span>';
            statusEl.className = 'text-xs font-bold rounded-xl px-3.5 py-2.5 bg-rose-50 text-rose-700 border border-rose-200';
            statusEl.textContent = err.message || 'אירעה שגיאה בפענוח הטופס';
          }
        });
      }

      const impTopBtn = document.getElementById('importSheetJsonTopBtn');
      if (impTopBtn) {
        impTopBtn.addEventListener('click', () => {
          if (!requireSheetAdmin()) return;
          const raw = window.prompt('הדבק כאן JSON מאומת של טופס המשחק:');
          if (!raw) return;
          try {
            const obj = JSON.parse(raw);
            saveDecodedScoresheet(mKey, obj);
            if (obj.homeTeam?.players) saveTeamRoster(`${l.id}::${g.home}`, obj.homeTeam.players);
            if (obj.awayTeam?.players) saveTeamRoster(`${l.id}::${g.away}`, obj.awayTeam.players);
            renderMatchCenter();
          } catch {
            alert('ה-JSON שהודבק אינו תקין.');
          }
        });
      }

      if (saved) {
        container.querySelectorAll('[data-edit-player]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (!requireSheetAdmin()) return;
            editingPlayerRowKey = btn.dataset.editPlayer;
            renderMatchScoresheetPanel(g, l);
          });
        });
        container.querySelectorAll('[data-cancel-player]').forEach(btn => {
          btn.addEventListener('click', () => {
            editingPlayerRowKey = null;
            renderMatchScoresheetPanel(g, l);
          });
        });
        container.querySelectorAll('[data-save-player]').forEach(btn => {
          btn.addEventListener('click', () => {
            const [side, idxStr] = btn.dataset.savePlayer.split('|');
            const idx = parseInt(idxStr, 10);
            const teamObj = side === 'home' ? saved.homeTeam : saved.awayTeam;
            const teamName = side === 'home' ? g.home : g.away;
            if (teamObj && Array.isArray(teamObj.players) && teamObj.players[idx]) {
              const p = teamObj.players[idx];
              const nName = document.getElementById('ep-name')?.value?.trim();
              const nNum = document.getElementById('ep-num')?.value?.trim();
              const nCls = document.getElementById('ep-cls')?.value?.trim();
              const nPts = parseInt(document.getElementById('ep-pts')?.value || '0', 10);
              const nFls = document.getElementById('ep-fls')?.value;
              const nFg2 = document.getElementById('ep-fg2')?.value;
              const nFg3 = document.getElementById('ep-fg3')?.value;
              const nFt = document.getElementById('ep-ft')?.value;
              if (nName) p.name = nName;
              p.number = nNum || null;
              if (nCls !== undefined) p.classification = nCls || null;
              p.points = Number.isNaN(nPts) ? 0 : nPts;
              p.fouls = nFls === '' ? null : parseInt(nFls, 10);
              if (nFg2 !== undefined) p.fg2Made = nFg2 === '' ? null : parseInt(nFg2, 10);
              if (nFg3 !== undefined) p.fg3Made = nFg3 === '' ? null : parseInt(nFg3, 10);
              if (nFt !== undefined) p.ftMade = nFt === '' ? null : parseInt(nFt, 10);
              saveDecodedScoresheet(mKey, saved);
            }
            editingPlayerRowKey = null;
            renderMatchScoresheetPanel(g, l);
          });
        });
        container.querySelectorAll('[data-add-player]').forEach(btn => {
          btn.addEventListener('click', () => {
            if (!requireSheetAdmin()) return;
            const side = btn.dataset.addPlayer;
            const teamObj = side === 'home' ? saved.homeTeam : saved.awayTeam;
            if (teamObj) {
              if (!Array.isArray(teamObj.players)) teamObj.players = [];
              const newIdx = teamObj.players.length;
              teamObj.players.push({ number: '', name: 'שחקן חדש', points: 0, fouls: 0 });
              saveDecodedScoresheet(mKey, saved);
              editingPlayerRowKey = `${side}|${newIdx}`;
              renderMatchScoresheetPanel(g, l);
            }
          });
        });

        const adminBtn = document.getElementById('toggleSheetAdminBtn');
        if (adminBtn) {
          adminBtn.addEventListener('click', () => {
            if (isSheetAdminUnlocked()) {
              try { sessionStorage.removeItem('wb_sheet_admin_unlocked'); } catch {}
              editingPlayerRowKey = null;
            } else {
              requireSheetAdmin();
            }
            renderMatchScoresheetPanel(g, l);
          });
        }
        const impBtn = document.getElementById('importSheetJsonBtn');
        if (impBtn) {
          impBtn.addEventListener('click', () => {
            if (!requireSheetAdmin()) return;
            const raw = window.prompt('הדבק כאן JSON מאומת של טופס המשחק:');
            if (!raw) return;
            try {
              const obj = JSON.parse(raw);
              saveDecodedScoresheet(mKey, obj);
              if (obj.homeTeam?.players) saveTeamRoster(`${l.id}::${g.home}`, obj.homeTeam.players);
              if (obj.awayTeam?.players) saveTeamRoster(`${l.id}::${g.away}`, obj.awayTeam.players);
              renderMatchCenter();
            } catch {
              alert('ה-JSON שהודבק אינו תקין.');
            }
          });
        }
        const waBtn = document.getElementById('copySheetWaBtn');
        if (waBtn) {
          waBtn.addEventListener('click', () => {
            const txt = buildWhatsAppSummaryFromSheet(g, saved);
            navigator.clipboard?.writeText(txt);
            waBtn.textContent = '✓ הועתק!';
            setTimeout(() => { waBtn.textContent = '📋 העתק לוואטסאפ'; }, 1800);
          });
        }
        const jsonBtn = document.getElementById('exportSheetJsonBtn');
        if (jsonBtn) {
          jsonBtn.addEventListener('click', () => {
            // ייצוא של גולש רגיל בלי הערות הפענוח וניסיונות הפענוח (שמיועדים למנהל)
            const exported = state.isAdmin ? saved : (({ confidenceNote, decodeAttempts, ...rest }) => rest)(saved);
            const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `scoresheet-${g.id || 'match'}.json`;
            a.click();
          });
        }
        const clrBtn = document.getElementById('clearSavedSheetBtn');
        if (clrBtn) {
          clrBtn.addEventListener('click', () => {
            if (!requireSheetAdmin()) return;
            saveDecodedScoresheet(mKey, null);
            editingPlayerRowKey = null;
            renderMatchScoresheetPanel(g, l);
          });
        }
      }
    }

    document.addEventListener('paste', (e) => {
      if (state.detailView !== 'match' || state.matchSubTab !== 'estadisticas' || !/^1575/.test(String(state.activeMatchLeagueId || state.leagueId))) return;
      const item = Array.from(e.clipboardData?.items || []).find(it => it.type.startsWith('image/'));
      if (!item) return;
      const file = item.getAsFile();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingScoresheetFile = { dataUrl: String(reader.result || ''), mimeType: file.type || 'image/png', fileName: 'pasted-scoresheet.png' };
        renderMatchCenter();
      };
      reader.readAsDataURL(file);
    });

    // ===================== DETAIL VIEW 1: MATCH CENTER =====================
    function openMatchCenter(matchId, leagueId, initialSubTab) {
      state.activeMatchId = matchId;
      state.activeMatchLeagueId = leagueId || state.leagueId;
      state.leagueId = state.activeMatchLeagueId;
      state.detailView = 'match';
      state.matchSubTab = initialSubTab || 'resumen';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderMatchCenter() {
      const l = getLeague(state.activeMatchLeagueId);
      const g = l.results.find(r => r.id === state.activeMatchId) || l.results[0];
      if (!g) return;
      const hc = getTeamColor(g.home), ac = getTeamColor(g.away);
      const winner = g.homeScore >= g.awayScore ? g.home : g.away;
      const margin = Math.abs(g.homeScore - g.awayScore);
      const hasQ = Array.isArray(g.qHome) && Array.isArray(g.qAway);
      const qLabels = hasQ ? g.qHome.map((_, i) => i < 4 ? `Q${i + 1}` : 'Q5') : ['Q1', 'Q2', 'Q3', 'Q4'];

      document.getElementById('matchHeroCard').innerHTML = `
        <div class="rounded-2xl overflow-hidden shadow-lg border border-slate-200 bg-white">
          <div class="p-5 sm:p-6 text-white court-pattern" style="background: linear-gradient(115deg, ${esc(hc)} 0%, #0a142f 52%, ${esc(ac)} 100%);">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-white/85 mb-4">
              <span class="font-extrabold">${esc(l.name)} · ${esc(g.source)}</span>
              <span class="tabular-nums">${esc([g.date, g.time, g.venue].filter(Boolean).join(' · '))}</span>
            </div>
            <div class="grid grid-cols-3 items-center gap-2 text-center">
              <button data-mc-team="${esc(g.home)}" class="group">
                <div class="mx-auto mb-1.5 flex justify-center group-hover:scale-105 transition">${renderTeamBadge(g.home, 'w-20 h-20 sm:w-24 sm:h-24', 'text-xl')}</div>
                <div class="font-black text-sm sm:text-base leading-tight group-hover:underline">${esc(g.home)}</div>
              </button>
              <div>
                <div class="text-3xl sm:text-5xl font-black tabular-nums tracking-tight">${esc(g.homeScore)} : ${esc(g.awayScore)}</div>
                <div class="inline-block mt-2 text-[11px] font-extrabold bg-white/15 border border-white/25 px-3 py-0.5 rounded-full">${esc(isTechnicalResult(g) ? `ניצחון טכני ל${winner}` : `${winner} מנצחת ב-${margin}`)}</div>
                <div class="mt-2"><button type="button" id="mcShareBtn" class="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-white text-[#0a142f] hover:bg-blue-50 px-3 py-1 rounded-full shadow-sm transition">📤 שתף תוצאה</button></div>
              </div>
              <button data-mc-team="${esc(g.away)}" class="group">
                <div class="mx-auto mb-1.5 flex justify-center group-hover:scale-105 transition">${renderTeamBadge(g.away, 'w-20 h-20 sm:w-24 sm:h-24', 'text-xl')}</div>
                <div class="font-black text-sm sm:text-base leading-tight group-hover:underline">${esc(g.away)}</div>
              </button>
            </div>
          </div>

          <div class="p-4 bg-white overflow-x-auto">
            <table class="w-full text-xs sm:text-sm text-center border-collapse tabular-nums">
              <thead>
                <tr class="border-b border-slate-200 text-slate-500 font-extrabold">
                  <th class="py-1.5 px-2 text-right">${esc(/^1575/.test(String(l.id)) ? 'רבעים (Loglig)' : 'רבעים')}</th>
                  ${qLabels.map(q => `<th class="py-1.5 px-2">${esc(q)}</th>`).join('')}
                  <th class="py-1.5 px-2 text-slate-900">סופי</th>
                </tr>
              </thead>
              <tbody>
                <tr class="border-b border-slate-100">
                  <td class="py-2 px-2 text-right font-bold text-slate-900">${esc(g.home)}</td>
                  ${hasQ ? g.qHome.map((v, i) => `<td class="py-2 px-2 ${esc(v > g.qAway[i] ? 'font-black text-[#0038b8]' : 'text-slate-600')}">${esc(v)}</td>`).join('') : `<td colspan="4" class="py-2 text-slate-400">${esc(/^1575/.test(String(l.id)) ? 'אין פירוט רבעים ב-Loglig' : 'אין פירוט רבעים זמין')}</td>`}
                  <td class="py-2 px-2 font-black text-slate-950">${esc(g.homeScore)}</td>
                </tr>
                <tr>
                  <td class="py-2 px-2 text-right font-bold text-slate-900">${esc(g.away)}</td>
                  ${hasQ ? g.qAway.map((v, i) => `<td class="py-2 px-2 ${esc(v > g.qHome[i] ? 'font-black text-[#0038b8]' : 'text-slate-600')}">${esc(v)}</td>`).join('') : '<td colspan="4" class="py-2 text-slate-400">—</td>'}
                  <td class="py-2 px-2 font-black text-slate-950">${esc(g.awayScore)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
      document.querySelectorAll('[data-mc-team]').forEach(b => b.addEventListener('click', () => openTeamProfile(b.dataset.mcTeam, l.id)));
      document.getElementById('mcShareBtn')?.addEventListener('click', () => shareMatchResult(g, l));

      const isILMatch = /^1575/.test(String(l.id));
      const hasVideo = !!getMatchVideoUrl(g);
      const hasSheet = !!loadSavedScoresheets()[`${g.home}|${g.away}|${g.date}`];
      // מציגים רק לשוניות שיש בהן תוכן: שידור (כשיש קישור, או למנהל),
      // סטטיסטיקת שחקנים (כשפוענח טופס, או למנהל שמעלה אותו). עם לשונית אחת אין סרגל לשוניות בכלל.
      const subTabs = [];
      if (hasVideo || state.isAdmin) subTabs.push('video');
      if (isILMatch && (hasSheet || state.isAdmin)) subTabs.push('estadisticas');
      if (!subTabs.includes(state.matchSubTab)) state.matchSubTab = subTabs[0] || 'resumen';
      const activeSub = subTabs.includes(state.matchSubTab) ? state.matchSubTab : null;
      document.getElementById('matchSubTabsBar').classList.toggle('hidden', subTabs.length < 2);
      document.querySelectorAll('.match-sub-btn').forEach(b => {
        const act = b.dataset.matchSub === activeSub;
        b.classList.toggle('hidden', !subTabs.includes(b.dataset.matchSub));
        b.classList.toggle('scored-tab-active', act);
        b.classList.toggle('text-slate-600', !act);
      });
      document.getElementById('matchSubVideo').classList.toggle('hidden', activeSub !== 'video');
      const estPanelEl = document.getElementById('matchSubEstadisticas');
      estPanelEl.classList.toggle('hidden', activeSub !== 'estadisticas');
      estPanelEl.style.display = activeSub === 'estadisticas' ? '' : 'none';
      if (isILMatch) renderMatchScoresheetPanel(g, l);
      else estPanelEl.innerHTML = '';

      const vBox = document.getElementById('matchSubVideo');
      const vUrl = getMatchVideoUrl(g);
      const ytId = extractYouTubeId(vUrl);
      if (vUrl) {
        vBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-sm text-slate-900 flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-rose-600 text-white text-xs inline-flex items-center justify-center">▶</span>
              <span>צפייה במשחק: ${esc(g.home)} — ${esc(g.away)}</span>
            </div>
            <div class="flex items-center gap-2">
              <a href="${esc(safeUrl(vUrl))}" target="_blank" rel="noopener noreferrer" class="bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-full shadow-sm transition">פתח במקור השידור ↗</a>
              ${state.isAdmin ? `<button id="mcEditVideoBtn" class="text-xs font-bold text-slate-500 hover:text-[#0038b8] underline">ערוך קישור</button>` : ''}
            </div>
          </div>
          ${ytId
            ? `<div class="aspect-video w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200 shadow-inner">
                 <iframe class="w-full h-full" src="https://www.youtube-nocookie.com/embed/${esc(ytId)}" title="${esc(g.home)} vs ${esc(g.away)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
               </div>`
            : `<div class="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2.5">
                 <div class="text-sm font-bold text-slate-800">${esc(videoHostName(vUrl) ? `השידור זמין ב${videoHostName(vUrl)}` : 'קישור צפייה ישיר זמין בפלטפורמה חיצונית')}</div>
                 <a href="${esc(safeUrl(vUrl))}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 bg-[#0038b8] text-white font-extrabold text-xs px-4 py-2 rounded-full">${esc(videoHostName(vUrl) ? `צפייה ב${videoHostName(vUrl)} ↗` : 'מעבר לצפייה במשחק ↗')}</a>
               </div>`
          }
        `;
        document.getElementById('mcEditVideoBtn')?.addEventListener('click', () => openVideoModal(g.id, `${g.home} — ${g.away} (${g.date})`, vUrl));
      } else {
        vBox.innerHTML = `
          <div class="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-3">
            <div class="text-sm font-bold text-slate-700">טרם שויך קישור שידור או צפייה חוזרת למשחק זה.</div>
            ${state.isAdmin ? `<button id="mcAddVideoBtn" class="bg-[#0038b8] hover:bg-blue-700 text-white font-extrabold text-xs px-4 py-2 rounded-full shadow transition">+ הוסף קישור שידור למשחק</button>` : ''}
          </div>
        `;
        document.getElementById('mcAddVideoBtn')?.addEventListener('click', () => openVideoModal(g.id, `${g.home} — ${g.away} (${g.date})`, ''));
      }
    }

    // שיתוף תוצאה: בטלפון חלון השיתוף של המכשיר, ובמחשב (או כשאין) וואטסאפ. הקישור פותח את מרכז המשחק.
    function matchShareText(g, l) {
      const url = `${location.origin}/#/${l.country || 'IL'}/${l.id}/match/${encodeURIComponent(g.id)}`;
      const text = `🏀 ${g.home} ${g.homeScore} : ${g.awayScore} ${g.away}\n${l.name} · ${g.date}`;
      return { url, text };
    }
    async function shareMatchResult(g, l) {
      const { url, text } = matchShareText(g, l);
      if (navigator.share) {
        try { await navigator.share({ title: 'תוצאת משחק', text, url }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      window.open('https://wa.me/?text=' + encodeURIComponent(`${text}\n${url}`), '_blank', 'noopener');
    }

    // ===================== DETAIL VIEW 2: TEAM PROFILE =====================
    function openTeamProfile(teamName, leagueId) {
      state.activeTeamName = teamName;
      state.activeTeamLeagueId = leagueId || state.leagueId;
      state.leagueId = state.activeTeamLeagueId;
      state.country = LEAGUES[state.leagueId].country || 'IL';
      state.detailView = 'team';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function renderTeamProfile() {
      const l = getLeague(state.activeTeamLeagueId);
      const t = l.standings.find(s => s.name === state.activeTeamName) || l.standings[0];
      if (!t) return;
      const col = getTeamColor(t.name);
      const hasPF = typeof t.pf === 'number' && typeof t.pa === 'number';
      const sorted = officialOrder(l.standings);
      const rank = sorted.findIndex(x => x.name === t.name) + 1;
      const diff = getTeamDiff(t);
      const ppg = (hasPF && t.gp) ? (t.pf / t.gp) : null;
      const papg = (hasPF && t.gp) ? (t.pa / t.gp) : null;
      const ppgRank = hasPF ? [...l.standings].sort((a, b) => (b.pf / (b.gp || 1)) - (a.pf / (a.gp || 1))).findIndex(x => x.name === t.name) + 1 : null;
      const defRank = hasPF ? [...l.standings].sort((a, b) => (a.pa / (a.gp || 1)) - (b.pa / (b.gp || 1))).findIndex(x => x.name === t.name) + 1 : null;

      const teamResults = l.results.filter(r => r.home === t.name || r.away === t.name).sort((a, b) => parseDateKey(a.date).localeCompare(parseDateKey(b.date)));
      const teamUpcoming = l.upcoming.filter(u => u.home === t.name || u.away === t.name);
      const formDots = teamResults.slice(-5).map(r => {
        const win = (r.home === t.name && r.homeScore > r.awayScore) || (r.away === t.name && r.awayScore > r.homeScore);
        return `<span class="w-6 h-6 rounded-full text-[11px] font-black inline-flex items-center justify-center ${esc(win ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white')}">${esc(win ? 'נ' : 'ה')}</span>`;
      }).join('');

      const heroStats = [
        hasPF ? { label: 'ממוצע קליעה', val: ppg.toFixed(1), sub: `#${ppgRank} בליגה` } : null,
        hasPF ? { label: 'ממוצע ספיגה', val: papg.toFixed(1), sub: `#${defRank} בהגנה` } : null,
        { label: 'אחוז ניצחונות', val: `${t.gp ? Math.round((t.w / t.gp) * 100) : 0}%`, sub: `${t.gp} משחקים` }
      ].filter(Boolean);

      document.getElementById('teamHeroCard').innerHTML = `
        <div class="rounded-2xl overflow-hidden shadow-lg text-white p-5 sm:p-6 court-pattern" style="background: linear-gradient(115deg, ${esc(col)} 0%, #0a142f 85%);">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-4">
              ${renderTeamBadge(t.name, 'w-20 h-20 sm:w-24 sm:h-24', 'text-2xl')}
              <div>
                <div class="text-xs font-bold text-white/80">${esc(l.name)} · מקום #${esc(rank)} מתוך ${esc(l.standings.length)}</div>
                <h2 class="text-2xl sm:text-3xl font-black tracking-tight mt-0.5">${esc(t.name)}</h2>
                <button type="button" id="favTeamBtn" aria-pressed="${isFavTeam(l.id, t.name)}" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full border transition ${isFavTeam(l.id, t.name) ? 'bg-amber-300 text-slate-950 border-amber-300' : 'bg-white/10 text-white border-white/30 hover:bg-white/20'}">${isFavTeam(l.id, t.name) ? '⭐ הקבוצה שלי' : '☆ סמן כקבוצה שלי'}</button>
                <div class="flex items-center gap-2 mt-2">
                  <span class="text-xs font-bold text-white/80">רצף אחרון:</span>
                  <div class="flex items-center gap-1">${formDots || '<span class="text-xs text-white/60">—</span>'}</div>
                </div>
              </div>
            </div>
            <div class="flex items-center gap-4 bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-center">
              <div><div class="text-[11px] text-white/75">מאזן</div><div class="text-2xl font-black tabular-nums">${esc(t.w)}-${esc(t.l)}</div></div>
              <div class="w-px h-8 bg-white/20"></div>
              <div><div class="text-[11px] text-white/75">נק׳</div><div class="text-2xl font-black tabular-nums">${esc(t.pts)}</div></div>
              <div class="w-px h-8 bg-white/20"></div>
              <div><div class="text-[11px] text-white/75">הפרש</div><div class="text-2xl font-black tabular-nums"><span dir="ltr">${esc(diff > 0 ? '+' + diff : diff)}</span></div></div>
            </div>
          </div>
          <div class="mt-4 pt-4 border-t border-white/20 flex items-start justify-around gap-3 text-center">
            ${heroStats.map(x => `<div><div class="text-[11px] text-white/75">${esc(x.label)}</div><div class="text-xl font-black tabular-nums">${esc(x.val)}</div><div class="text-[10px] font-bold text-white/70">${esc(x.sub)}</div></div>`).join('')}
          </div>
        </div>
      `;

      const cup = CUP_DATA[l.id];
      const cupBanner = document.getElementById('teamCupBanner');
      if (cup && cupBanner) {
        const pre = cup.prelims.find(p => p.teamA === t.name || p.teamB === t.name);
        const qtr = cup.quarters.find(q => q.teamA === t.name || q.teamB === t.name);
        const fx = pre || qtr;
        if (fx) {
          const opp = fx.teamA === t.name ? fx.teamB : fx.teamA;
          const stageLbl = pre ? 'מוקדמות גביע המדינה' : `רבע גמר גביע המדינה (משחק ${qtr.num})`;
          cupBanner.innerHTML = `
            <div class="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div class="flex items-center gap-3">
                <span class="text-2xl">🏆</span>
                <div class="text-xs">
                  <div class="font-black text-amber-900">${esc(stageLbl)}</div>
                  <div class="font-bold text-slate-900 text-sm mt-0.5">מול ${esc(opp)}</div>
                  <div class="text-amber-800 font-semibold tabular-nums mt-0.5">${esc(fx.dates.join(' · '))}</div>
                </div>
              </div>
              <button id="teamOpenCopaBtn" class="bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs px-3.5 py-2 rounded-full transition">לעץ הגביע המלא ‹</button>
            </div>
          `;
          document.getElementById('teamOpenCopaBtn').addEventListener('click', () => {
            state.detailView = null;
            state.mobileHome = false;
            state.mainTab = 'copa';
            renderAll();
          });
        } else {
          cupBanner.innerHTML = '';
        }
      }

      const rosterCard = document.getElementById('teamRosterStatsCard');
      if (rosterCard && !/^1575/.test(String(l.id))) {
        rosterCard.innerHTML = '';
      } else if (rosterCard) {
        const { players: allLeaguePlayers } = aggregateLeaguePlayerStats(l);
        const teamPlayed = allLeaguePlayers.filter(p => p.team === t.name);
        const playedMap = new Map(teamPlayed.map(p => [normPlayerName(p.name), p]));
        const knownRoster = getTeamRoster(t.name, l.id);
        knownRoster.forEach(r => {
          const k = normPlayerName(r.name);
          if (!playedMap.has(k)) {
            playedMap.set(k, {
              name: r.name, team: t.name, number: r.number || '', classification: r.classification || '',
              gp: 0, totalPts: 0, ppg: 0, highPts: 0, totalFouls: 0
            });
          }
        });
        const mergedRoster = Array.from(playedMap.values()).sort(compareByJersey);
        // עמודות שכולן ריקות לא מוצגות: בלי נתוני משחק מפוענחים נשארים רק שם (וסיווג/מספר אם קיימים)
        const hasStats = mergedRoster.some(p => p.gp > 0);
        const hasNums = mergedRoster.some(p => p.number);
        const hasCls = mergedRoster.some(p => p.classification);
        const rosterEditBtn = state.isAdmin
          ? `<button data-edit-roster class="text-[11px] font-extrabold text-[#0038b8] bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-full transition">✏️ ערוך סגל רשמי</button>`
          : '';
        const rosterEdited = state.isAdmin && Boolean(getRosterOverride(t.name, l.id));
        rosterCard.innerHTML = (mergedRoster.length || state.isAdmin) ? `
          <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
              <h3 class="font-black text-sm text-slate-900">${hasStats ? 'סגל וסטטיסטיקת שחקנים' : 'סגל'} (${esc(mergedRoster.length)})${rosterEdited ? ' <span class="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full align-middle">נערך</span>' : ''}</h3>
              <div class="flex items-center gap-2 flex-wrap justify-end">
                ${rosterEditBtn}
                <span class="text-[11px] font-bold text-slate-500">${hasStats ? 'מתעדכן אוטומטית מפענוח טפסי משחק' : 'הסטטיסטיקה תופיע אחרי פענוח טפסי משחק'}</span>
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-right border-collapse">
                <thead>
                  <tr class="bg-slate-50/70 border-b border-slate-200 text-[10px] font-extrabold text-slate-500">
                    ${hasNums ? '<th class="py-2 px-2 text-center w-9">#</th>' : ''}
                    <th class="py-2 px-2">שחקן</th>
                    ${hasCls ? '<th class="py-2 px-2 text-center">סיווג</th>' : ''}
                    ${hasStats ? `<th class="py-2 px-2 text-center">מש׳</th>
                    <th class="py-2 px-2 text-center">נק׳</th>
                    <th class="py-2 px-2 text-center">ממוצע</th>
                    <th class="py-2 px-2 text-center">שיא</th>
                    <th class="py-2 px-2 text-center">עב׳</th>` : ''}
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${mergedRoster.length ? '' : '<tr><td class="py-6 px-2 text-center text-slate-500">אין שחקנים בסגל.</td></tr>'}
                  ${mergedRoster.map(p => `
                    <tr class="hover:bg-slate-50/60">
                      ${hasNums ? `<td class="py-2 px-2 text-center font-black tabular-nums text-slate-500">${esc(p.number || '—')}</td>` : ''}
                      <td class="py-2 px-2 font-bold text-slate-900">${esc(p.name)}</td>
                      ${hasCls ? `<td class="py-2 px-2 text-center tabular-nums text-slate-500">${esc(p.classification || '—')}</td>` : ''}
                      ${hasStats ? `<td class="py-2 px-2 text-center tabular-nums text-slate-700">${esc(p.gp || '—')}</td>
                      <td class="py-2 px-2 text-center tabular-nums font-bold text-slate-900">${esc(p.gp ? p.totalPts : '—')}</td>
                      <td class="py-2 px-2 text-center tabular-nums font-black text-[#0038b8]">${esc(p.gp ? p.ppg.toFixed(1) : '—')}</td>
                      <td class="py-2 px-2 text-center tabular-nums text-emerald-700 font-bold">${esc(p.gp ? p.highPts : '—')}</td>
                      <td class="py-2 px-2 text-center tabular-nums text-slate-600">${esc(p.gp ? p.totalFouls : '—')}</td>` : ''}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : '';
        rosterCard.querySelector('[data-edit-roster]')?.addEventListener('click', () => openRosterEditor(t.name, l.id));
      }
      document.getElementById('teamMatchesSplit').innerHTML = `
        <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2.5">
          <h3 class="font-black text-sm text-slate-900">תוצאות (${esc(teamResults.length)})</h3>
          ${[...teamResults].reverse().map(r => {
            const isH = r.home === t.name, us = isH ? r.homeScore : r.awayScore, op = isH ? r.awayScore : r.homeScore, opp = isH ? r.away : r.home, win = us > op;
            return `<button data-tm-match="${esc(r.id)}" class="w-full text-right p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 flex items-center justify-between gap-2 transition">
              <div><div class="text-[11px] text-slate-500 tabular-nums">${esc(r.date)} · ${esc(isH ? 'בית' : 'חוץ')}</div><div class="font-bold text-sm text-slate-900">מול ${esc(opp)}</div></div>
              <div class="flex items-center gap-2 shrink-0">${getMatchVideoUrl(r) ? '<span class="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">▶</span>' : ''}<span class="tabular-nums font-black text-sm ${esc(win ? 'text-emerald-700' : 'text-rose-700')}">${esc(us)}-${esc(op)}</span><span class="text-xs font-extrabold text-[#0038b8]">‹</span></div>
            </button>`;
          }).join('')}
        </div>
        <div class="bg-white/95 backdrop-blur-[2px] border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2.5">
          <h3 class="font-black text-sm text-slate-900">משחקים קרובים (${esc(teamUpcoming.length)})</h3>
          ${teamUpcoming.map(u => {
            const isH = u.home === t.name, opp = isH ? u.away : u.home;
            return `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
              <div><div class="font-bold text-sm text-slate-900">מול ${esc(opp)}</div><div class="text-slate-500 mt-0.5">${esc(u.venue)}</div></div>
              <div class="text-left shrink-0"><div class="font-black text-[#0038b8] tabular-nums">${esc(u.date)}</div><div class="text-slate-500 tabular-nums">${esc([gameTimeLabel({ ...u, ended: false }), isH ? 'בית' : 'חוץ'].filter(Boolean).join(' · '))}</div>${(() => { const ps = pendingGameStatus(u); return ps ? `<div class="mt-1"><span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${esc(ps.cls)}">${esc(ps.label)}</span></div>` : ''; })()}</div>
            </div>`;
          }).join('')}
        </div>
      `;
      document.querySelectorAll('[data-tm-match]').forEach(b => b.addEventListener('click', () => openMatchCenter(b.dataset.tmMatch, l.id)));
      document.getElementById('favTeamBtn')?.addEventListener('click', () => {
        setFavTeam(isFavTeam(l.id, t.name) ? null : { league: String(l.id), name: t.name });
        renderTeamProfile();
      });
    }

    // ===================== TODAY'S GAMES =====================
    // "היום" נקבע לפי שעון ישראל; תאריך המשחק הוא תאריך המשחק במקום המשחק (dd/mm/yyyy).
    const TODAY_MAX_ROWS = 10;       // עד כאן מוצג הכל
    const TODAY_COLLAPSED_ROWS = 8;  // מעל זה מקופלים ל-8 עם כפתור "הצג הכל"
    // טורקיה לא כאן: השרת כבר ממיר את השעות שלה לשעון ישראל (turkeyTimeToIsrael ב-lib/syncSources.ts).
    const LEAGUE_TZ = { ES: 'Europe/Madrid', IT: 'Europe/Rome', DE: 'Europe/Berlin' };
    function dayNum(dt) {
      const p = String(dt || '').split('/').map(Number);
      return (p.length === 3 && p.every(Number.isFinite)) ? p[2] * 10000 + p[1] * 100 + p[0] : NaN;
    }
    function israelTodayStr() {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(new Date());
      const g = t => (parts.find(x => x.type === t) || {}).value;
      return `${g('day')}/${g('month')}/${g('year')}`;
    }
    // שעת משחק מקומית (dd/mm/yyyy + HH:MM באזור tz) -> "HH:MM" בשעון ישראל, או '' אם אי אפשר לחשב.
    function localToIsraelTime(dateStr, timeStr, tz) {
      try {
        const d = String(dateStr).split('/').map(Number);
        const t = String(timeStr || '').match(/^(\d{1,2}):(\d{2})$/);
        if (!tz || d.length !== 3 || !t) return '';
        const wall = Date.UTC(d[2], d[1] - 1, d[0], Number(t[1]), Number(t[2]));
        const offsetAt = (ms) => {
          const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms));
          const v = k => Number(f.find(x => x.type === k).value);
          return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute')) - ms;
        };
        let utc = wall - offsetAt(wall);
        utc = wall - offsetAt(utc);
        return new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' }).format(new Date(utc));
      } catch (e) { return ''; }
    }
    // משחקי היום של הליגה שנבחרה בלבד. ההחלטה של לירן (עדכון #37, ושוב בדצמבר 2026): הבלוק מתאים למה שמסתכלים עליו.
    // המשחקים של ישראלים באירופה מוצגים בבלוק "ישראלים באירופה" (renderAbroad). לא להחזיר כאן את כל הליגות.
    function getTodayGames() {
      const todayN = dayNum(israelTodayStr());
      const lg = LEAGUES[state.leagueId];
      if (!lg) return [];
      const rows = [];
      const played = new Set();
      (lg.results || []).forEach(r => {
        if (dayNum(r.date) !== todayN) return;
        rows.push({ ...r, ended: true });
        played.add(`${r.home}|${r.away}`);
      });
      (lg.upcoming || []).forEach((u, idx) => {
        if (dayNum(u.date) !== todayN || played.has(`${u.home}|${u.away}`)) return;
        rows.push({ ...u, id: `u_${lg.id}_${idx}`, ended: false });
      });
      if (!rows.length) return [];
      rows.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
      return [{ lg, rows }];
    }
    function todayRowHtml(lg, m) {
      const rawUrl = getMatchVideoUrl(m);
      const url = rawUrl ? safeUrl(rawUrl) : '';
      const tz = LEAGUE_TZ[lg.country];
      const il = tz ? localToIsraelTime(m.date, m.time, tz) : '';
      const hWin = m.ended && Number(m.homeScore) > Number(m.awayScore);
      const aWin = m.ended && Number(m.awayScore) > Number(m.homeScore);
      const teams = `
        <span class="flex-1 min-w-0 text-center leading-tight ${hWin ? 'text-slate-900 font-black' : 'text-slate-700 font-bold'}">${esc(m.home)}</span>
        ${m.ended
          ? `<span class="shrink-0 inline-flex items-center gap-1 tabular-nums font-black text-base text-[#0a142f] bg-slate-100 rounded-lg px-2 py-0.5" dir="rtl"><span>${esc(m.homeScore)}</span><span class="text-slate-400">:</span><span>${esc(m.awayScore)}</span></span>`
          : `<span class="shrink-0 text-slate-400 font-bold px-1">–</span>`}
        <span class="flex-1 min-w-0 text-center leading-tight ${aWin ? 'text-slate-900 font-black' : 'text-slate-700 font-bold'}">${esc(m.away)}</span>`;
      const center = m.ended
        ? `<button type="button" data-today-match="${esc(m.id)}" data-today-league="${esc(lg.id)}" class="flex-1 min-w-[12rem] flex items-center gap-2 text-sm rounded-lg hover:bg-slate-50 transition py-1" title="למרכז המשחק">${teams}</button>`
        : `<div class="flex-1 min-w-[12rem] flex items-center gap-2 text-sm py-1">${teams}</div>`;
      let action = '';
      if (url) {
        action = m.ended
          ? `<button type="button" data-today-watch="${esc(m.id)}" data-today-league="${esc(lg.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition" title="צפייה חוזרת במשחק"><span>▶</span><span>${esc(videoHostName(getMatchVideoUrl(m)) ? `צפייה ב${videoHostName(getMatchVideoUrl(m))}` : 'צפייה')}</span></button>`
          : `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="קישור ישיר לשידור" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition"><span class="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span><span>קישור לשידור</span></a>`;
      } else if (possibleBroadcast(m)) {
        action = possibleBroadcastChip(m, false);
      } else if (m.ended) {
        action = `<span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#0a142f] text-white">נגמר</span>`;
      }
      return `
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2 border-t border-slate-100 first:border-t-0">
          <div class="w-[4.75rem] shrink-0 text-center leading-tight whitespace-nowrap">
            <div class="font-black tabular-nums text-sm text-[#0038b8]">${esc(m.time || '—')}</div>
            ${il ? `<div class="text-[10px] font-bold text-slate-400 tabular-nums" title="שעה בישראל">${esc(il)} בישראל</div>` : ''}
          </div>
          ${center}
          ${action ? `<div class="shrink-0 mr-auto">${action}</div>` : ''}
        </div>`;
    }
    function renderTodayGames() {
      const el = document.getElementById('todaySection');
      if (!el) return;
      const groups = (state.detailView || (isMobile() && !state.mobileHome)) ? [] : getTodayGames();
      const total = groups.reduce((n, g) => n + g.rows.length, 0);
      if (!total) { el.classList.add('hidden'); el.innerHTML = ''; return; }

      const groupHtml = ({ lg, rows, players }, shown) => {
        const cc = lg.country || 'IL';   // ליגות ישראל אינן מסומנות במדינה
        const local = !!LEAGUE_TZ[cc];   // השעות של הליגה הן בשעון מקומי
        return `
          <div>
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 px-3.5 py-1.5 bg-slate-50 border-y border-slate-100 text-[11px]">
              <span class="inline-flex items-center">${flagSvg(cc)}</span>
              <span class="font-extrabold text-slate-800">${esc(lg.name)}</span>
              ${local ? `<span class="font-bold text-slate-400">· שעון מקומי</span>` : ''}
              ${players && players.length ? `<span class="font-bold text-[#0038b8]">· ${esc(players.join(', '))}</span>` : ''}
            </div>
            ${shown.map(m => todayRowHtml(lg, m)).join('')}
          </div>`;
      };

      const collapsible = total > TODAY_MAX_ROWS;
      let budget = (collapsible && !state.todayExpanded) ? TODAY_COLLAPSED_ROWS : Infinity;
      const body = groups.map(g => {
        if (budget <= 0) return '';
        const shown = g.rows.slice(0, budget);
        budget -= shown.length;
        return groupHtml(g, shown);
      }).join('');

      const todayStr = israelTodayStr();
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="rounded-2xl overflow-hidden border border-slate-200/90 shadow-md bg-white/95 anim-in">
          <div class="flex items-center gap-2.5 px-4 py-3 text-white" style="background: linear-gradient(115deg, #0a142f 0%, #0038b8 100%);">
            <span class="relative flex h-2.5 w-2.5"><span class="absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75 animate-ping"></span><span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span></span>
            <h2 class="font-black text-base sm:text-lg leading-none">משחקי היום</h2>
            <span class="inline-flex items-center" title="${esc((COUNTRIES[state.country] || {}).name || '')}">${flagSvg(state.country)}</span>
            <span class="text-[11px] sm:text-xs font-bold text-white/70">${esc(formatHebrewDate(todayStr))}</span>
            <span class="mr-auto px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-black tabular-nums">${esc(total)} ${total === 1 ? 'משחק' : 'משחקים'}</span>
          </div>
          ${body}
          ${collapsible ? `<button type="button" data-today-toggle class="w-full py-2 text-xs font-extrabold text-[#0038b8] hover:bg-blue-50 border-t border-slate-100 transition">${state.todayExpanded ? 'הצג פחות' : `הצג את כל ${esc(total)} המשחקים`}</button>` : ''}
        </div>`;
    }
    document.getElementById('todaySection').addEventListener('click', e => {
      const t = e.target.closest('[data-today-match],[data-today-watch],[data-today-toggle]');
      if (!t) return;
      if (t.hasAttribute('data-today-toggle')) { state.todayExpanded = !state.todayExpanded; renderTodayGames(); return; }
      const lid = t.dataset.todayLeague;
      if (t.hasAttribute('data-today-watch')) openMatchCenter(t.dataset.todayWatch, lid, 'video');
      else openMatchCenter(t.dataset.todayMatch, lid);
    });

    // ===================== הקבוצה שלי =====================
    // קבוצה אהובה אחת, נשמרת בדפדפן. בדף הבית: מקום בטבלה, המשחק הבא והתוצאה האחרונה; בטבלה: שורה מודגשת.
    const FAV_TEAM_KEY = 'wbp_fav_team_v1';
    function getFavTeam() {
      try {
        const v = JSON.parse(localStorage.getItem(FAV_TEAM_KEY) || 'null');
        return v && typeof v.name === 'string' && LEAGUES[v.league] ? v : null;
      } catch (e) { return null; }
    }
    function setFavTeam(v) {
      try { if (v) localStorage.setItem(FAV_TEAM_KEY, JSON.stringify(v)); else localStorage.removeItem(FAV_TEAM_KEY); } catch (e) {}
      // התראות פעילות עוברות לקבוצה החדשה; בלי קבוצה – מבוטלות
      if (pushState() === 'on') { if (v) updatePushTeam(v); else disablePush(); }
    }

    // ===================== התראות לנייד =====================
    // תוצאה חדשה של הקבוצה שלי נשלחת מהשרת (lib/push.ts). באייפון זה עובד רק כשהאפליקציה מותקנת במסך הבית.
    const PUSH_FLAG_KEY = 'wbp_push_v1';
    function pushSupported() {
      return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    }
    function pushState() {
      if (isIOS() && !isStandalone()) return 'ios-install';
      if (!pushSupported()) return 'unsupported';
      if (Notification.permission === 'denied') return 'denied';
      let on = false;
      try { on = !!localStorage.getItem(PUSH_FLAG_KEY); } catch (e) {}
      return on && Notification.permission === 'granted' ? 'on' : 'off';
    }
    let pushBusy = false;
    function pushControlHtml() {
      const st = pushState();
      if (st === 'unsupported') return '';
      const cls = 'mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1.5 rounded-full border transition';
      if (st === 'ios-install') return `<button type="button" data-push="install" class="${cls} bg-slate-50 border-slate-200 text-slate-700">🔔 להתראות על תוצאות: התקינו את האפליקציה במסך הבית</button>`;
      if (st === 'denied') return `<div class="mt-1.5 text-[11px] font-bold text-slate-500">🔕 ההתראות חסומות בהגדרות הדפדפן</div>`;
      if (pushBusy) return `<div class="mt-1.5 text-[11px] font-bold text-slate-500">רגע…</div>`;
      return st === 'on'
        ? `<button type="button" data-push="off" class="${cls} bg-emerald-50 border-emerald-200 text-emerald-800">🔔 התראות על תוצאות פעילות · ביטול</button>`
        : `<button type="button" data-push="on" class="${cls} bg-[#0038b8] border-[#0038b8] text-white">🔔 קבלו התראה על כל תוצאה</button>`;
    }
    function urlB64ToUint8Array(b64) {
      const pad = '='.repeat((4 - (b64.length % 4)) % 4);
      const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
      return Uint8Array.from(raw, c => c.charCodeAt(0));
    }
    async function postPushSubscription(sub, team, welcome) {
      const r = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), team, welcome }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || 'ההרשמה נכשלה');
    }
    async function enablePush() {
      const fav = getFavTeam();
      if (!fav || pushBusy) return;
      pushBusy = true; renderMyTeamOnly();
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return;
        const reg = await navigator.serviceWorker.ready;
        const kr = await fetch('/api/push');
        const k = await kr.json().catch(() => ({}));
        if (!kr.ok || !k.publicKey) throw new Error(k.error || 'התראות לא זמינות כרגע');
        let sub = await reg.pushManager.getSubscription();
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8Array(k.publicKey) });
        await postPushSubscription(sub, fav, true);
        try { localStorage.setItem(PUSH_FLAG_KEY, JSON.stringify({ team: fav, at: Date.now() })); } catch (e) {}
      } catch (e) {
        alert(e && e.message ? e.message : 'לא הצלחנו להפעיל התראות');
      } finally {
        pushBusy = false; renderMyTeamOnly();
      }
    }
    async function updatePushTeam(team) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) await postPushSubscription(sub, team, false);
      } catch (e) {}
    }
    async function disablePush() {
      try { localStorage.removeItem(PUSH_FLAG_KEY); } catch (e) {}
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch('/api/push', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
          await sub.unsubscribe().catch(() => {});
        }
      } catch (e) {}
      renderMyTeamOnly();
    }
    function renderMyTeamOnly() {
      const mobHome = isMobile() && state.mobileHome && !state.detailView;
      renderMyTeam(mobHome);
    }
    function isFavTeam(league, name) {
      const f = getFavTeam();
      return !!f && f.league === String(league) && f.name === name;
    }
    function myTeamHtml(fav) {
      const lg = LEAGUES[fav.league];
      const order = officialOrder(lg.standings);
      const idx = order.findIndex(t => t.name === fav.name);
      if (idx < 0) return '';
      const t = order[idx];
      const { last, next } = teamLastAndNext(lg, fav.name);
      const tz = LEAGUE_TZ[lg.country];
      let nextHtml = '<span class="text-slate-400">אין משחק קרוב בלוח</span>';
      if (next) {
        const home = next.home === fav.name, opp = home ? next.away : next.home;
        const il = tz && next.time ? localToIsraelTime(next.date, next.time, tz) : '';
        const url = getMatchVideoUrl(next) ? safeUrl(getMatchVideoUrl(next)) : '';
        nextHtml = `<span class="font-bold text-slate-800">${esc(formatHebrewDate(next.date).replace('יום ', ''))}${next.time ? ` · ${esc(il || next.time)}${il ? ' בישראל' : ''}` : ''}</span>
          <span class="text-slate-500">· מול ${esc(opp)} (${home ? 'בית' : 'חוץ'})</span>
          ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">▶ שידור</a>` : possibleBroadcastChip(next, true)}`;
      }
      let lastHtml = '';
      if (last) {
        const home = last.home === fav.name, opp = home ? last.away : last.home;
        const my = home ? last.homeScore : last.awayScore, their = home ? last.awayScore : last.homeScore;
        lastHtml = `<button type="button" data-fav-match="${esc(last.id)}" class="hover:underline"><span class="font-black ${my > their ? 'text-emerald-700' : 'text-rose-700'}">${my > their ? 'ניצחון' : 'הפסד'} <span dir="ltr" class="tabular-nums">${esc(my)}–${esc(their)}</span></span> <span class="text-slate-500">מול ${esc(opp)}</span></button>`;
      }
      return `
        <div class="rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-sm bg-white/95">
          <button type="button" data-fav-open class="w-full text-right flex items-center gap-3 px-3.5 py-3 hover:bg-amber-50/60 transition">
            ${renderTeamBadge(fav.name, 'w-12 h-12', 'text-xs')}
            <span class="min-w-0 flex-1">
              <span class="block text-[11px] font-extrabold text-amber-700">⭐ הקבוצה שלי · ${esc(lg.name)}</span>
              <span class="block font-black text-slate-950 truncate">${esc(fav.name)}</span>
            </span>
            <span class="text-center shrink-0"><span class="block text-[10px] font-bold text-slate-500">מקום</span><span class="block text-xl font-black text-[#0038b8] tabular-nums">${esc(idx + 1)}</span></span>
            <span class="text-center shrink-0"><span class="block text-[10px] font-bold text-slate-500">מאזן</span><span class="block text-base font-black text-slate-900 tabular-nums" dir="ltr">${esc(t.w)}-${esc(t.l)}</span></span>
          </button>
          <div class="px-3.5 pb-3 space-y-1 text-[12px] leading-snug">
            <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"><span class="text-[11px] font-extrabold text-[#0038b8]">הבא:</span>${nextHtml}</div>
            ${lastHtml ? `<div class="flex flex-wrap items-center gap-x-1.5"><span class="text-[11px] font-extrabold text-slate-500">אחרון:</span>${lastHtml}</div>` : ''}
            ${pushControlHtml()}
          </div>
        </div>`;
    }
    function renderMyTeam(mobHome) {
      const el = document.getElementById('myTeamSection');
      if (!el) return;
      const fav = getFavTeam();
      const show = fav && !state.detailView && (isMobile() ? mobHome : state.mainTab === 'clasificacion');
      const html = show ? myTeamHtml(fav) : '';
      el.classList.toggle('hidden', !html);
      el.innerHTML = html;
    }
    document.getElementById('myTeamSection').addEventListener('click', e => {
      const fav = getFavTeam();
      if (!fav || e.target.closest('a')) return;
      const p = e.target.closest('[data-push]');
      if (p) {
        if (p.dataset.push === 'on') enablePush();
        else if (p.dataset.push === 'off') disablePush();
        else if (p.dataset.push === 'install') startInstall();
        return;
      }
      const m = e.target.closest('[data-fav-match]');
      if (m) { openMatchCenter(m.dataset.favMatch, fav.league); return; }
      if (e.target.closest('[data-fav-open]')) openTeamProfile(fav.name, fav.league);
    });

    // ===================== ישראלים באירופה =====================
    // בעמוד של ישראל: לכל קבוצה באירופה עם שחקן ישראלי – המשחק הבא (עם שעה בישראל ושידור) והתוצאה האחרונה.
    function teamLastAndNext(lg, team) {
      const todayN = dayNum(israelTodayStr());
      const mine = g => g.home === team || g.away === team;
      const last = (lg.results || []).filter(mine).sort((a, b) => dayNum(b.date) - dayNum(a.date))[0] || null;
      const next = (lg.upcoming || []).filter(u => mine(u) && dayNum(u.date) >= todayN)
        .sort((a, b) => dayNum(a.date) - dayNum(b.date) || (a.time || '').localeCompare(b.time || ''))[0] || null;
      return { last, next };
    }
    function abroadRowsHtml() {
      const rows = [];
      Object.values(COUNTRIES).filter(c => c.code !== 'IL').forEach(c => c.leagues.forEach(id => {
        const lg = LEAGUES[id];
        if (!lg || !lg.israeliPlayers || !lg.israeliPlayers.length) return;
        const byTeam = new Map();
        lg.israeliPlayers.forEach(p => byTeam.set(p.team, [...(byTeam.get(p.team) || []), p.name]));
        byTeam.forEach((players, team) => {
          const { last, next } = teamLastAndNext(lg, team);
          const tz = LEAGUE_TZ[c.code];
          let nextHtml = '<span class="text-slate-400">אין משחק קרוב בלוח</span>';
          if (next) {
            const home = next.home === team, opp = home ? next.away : next.home;
            const il = tz && next.time ? localToIsraelTime(next.date, next.time, tz) : '';
            const url = next.videoUrl ? safeUrl(next.videoUrl) : '';
            const isToday = dayNum(next.date) === dayNum(israelTodayStr());
            nextHtml = `<span class="font-bold ${isToday ? 'text-rose-700' : 'text-slate-800'}">${esc(isToday ? 'היום' : formatHebrewDate(next.date).replace('יום ', ''))}${il ? ` · ${esc(il)} בישראל` : ''}</span>
              <span class="text-slate-500">· מול ${esc(opp)} (${home ? 'בית' : 'חוץ'})</span>
              ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white">▶ שידור</a>` : ''}`;
          }
          let lastHtml = '';
          if (last) {
            const home = last.home === team, opp = home ? last.away : last.home;
            const my = home ? last.homeScore : last.awayScore, their = home ? last.awayScore : last.homeScore;
            const win = my > their;
            lastHtml = `<span class="font-black ${win ? 'text-emerald-700' : 'text-rose-700'}">${win ? 'ניצחון' : 'הפסד'} <span dir="ltr" class="tabular-nums">${esc(my)}–${esc(their)}</span></span> <span class="text-slate-500">מול ${esc(opp)}</span>`;
          }
          rows.push(`
            <button type="button" data-abroad-team="${esc(team)}" data-abroad-league="${esc(id)}" class="w-full text-right flex items-start gap-3 px-3.5 py-2.5 border-t border-slate-100 first:border-t-0 hover:bg-slate-50 transition">
              ${renderTeamBadge(team, 'w-10 h-10', 'text-[10px]')}
              <span class="min-w-0 flex-1 space-y-0.5 text-[12px] leading-snug">
                <span class="flex flex-wrap items-center gap-x-1.5"><span class="inline-flex items-center">${flagSvg(c.code)}</span><span class="font-black text-slate-900">${esc(players.join(', '))}</span><span class="text-slate-500 truncate">· ${esc(team)}</span></span>
                <span class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"><span class="text-[11px] font-extrabold text-[#0038b8]">הבא:</span>${nextHtml}</span>
                ${lastHtml ? `<span class="flex flex-wrap items-center gap-x-1.5"><span class="text-[11px] font-extrabold text-slate-500">אחרון:</span>${lastHtml}</span>` : ''}
              </span>
            </button>`);
        });
      }));
      return rows.join('');
    }
    // הבלוק מוצג בשישי, שבת וראשון (שעון ישראל), וגם בכל יום שבו לשחקן ישראלי יש משחק היום או היה לו משחק אתמול
    // (משחק באמצע השבוע, או תוצאה שמתפרסמת באיחור).
    function abroadRelevantToday() {
      const todayStr = israelTodayStr();
      const p = String(todayStr).split('/').map(Number);
      const dow = new Date(Date.UTC(p[2], p[1] - 1, p[0])).getUTCDay();   // 0 = ראשון, 5 = שישי, 6 = שבת
      if (dow === 0 || dow === 5 || dow === 6) return true;
      const todayN = dayNum(todayStr);
      return Object.values(COUNTRIES).filter(c => c.code !== 'IL').some(c => c.leagues.some(id => {
        const lg = LEAGUES[id];
        if (!lg || !lg.israeliPlayers || !lg.israeliPlayers.length) return false;
        const teams = new Set(lg.israeliPlayers.map(x => x.team));
        const near = g => (teams.has(g.home) || teams.has(g.away)) && (todayN - dayNum(g.date) === 0 || todayN - dayNum(g.date) === 1);
        return (lg.results || []).some(near) || (lg.upcoming || []).some(near);
      }));
    }
    const ABROAD_OPEN_KEY = 'wbp_abroad_open_v1';
    function abroadOpen() {
      try { return localStorage.getItem(ABROAD_OPEN_KEY) !== '0'; } catch (e) { return true; }
    }
    function renderAbroad(mobHome) {
      const el = document.getElementById('abroadSection');
      if (!el) return;
      const show = state.country === 'IL' && !state.detailView
        && (isMobile() ? mobHome : (state.mainTab === 'clasificacion' || state.mainTab === 'calendario'))
        && abroadRelevantToday();
      const rows = show ? abroadRowsHtml() : '';
      if (!rows) { el.classList.add('hidden'); el.innerHTML = ''; return; }
      const open = abroadOpen();
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="rounded-2xl overflow-hidden border border-slate-200/90 shadow-sm bg-white/95">
          <button type="button" data-abroad-toggle aria-expanded="${open}" class="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 ${open ? 'border-b border-slate-200' : ''} bg-gradient-to-l from-slate-50 to-white hover:bg-slate-50 transition text-right">
            <h2 class="font-black text-sm text-slate-900">🇮🇱 ישראלים באירופה</h2>
            <span class="flex items-center gap-2 text-[11px] font-bold text-slate-400"><span>${open ? 'המשחק הבא והתוצאה האחרונה' : 'לחץ לפתיחה'}</span><span class="text-[#0038b8]">${open ? '▾' : '◂'}</span></span>
          </button>
          ${open ? rows : ''}
        </div>`;
    }
    document.getElementById('abroadSection').addEventListener('click', e => {
      if (e.target.closest('a')) return;
      if (e.target.closest('[data-abroad-toggle]')) {
        try { localStorage.setItem(ABROAD_OPEN_KEY, abroadOpen() ? '0' : '1'); } catch (e2) {}
        renderAbroad(isMobile() && state.mobileHome && !state.detailView);
        return;
      }
      const b = e.target.closest('[data-abroad-team]');
      if (b) openTeamProfile(b.dataset.abroadTeam, b.dataset.abroadLeague);
    });

    // ===================== MASTER RENDER & EVENTS =====================
    function renderAll() {
      renderTodayGames();
      renderHeaderAndLeagueCards();
      const mobHome = isMobile() && state.mobileHome && !state.detailView;
      document.getElementById('compHeaderSection').classList.toggle('hidden', !!state.detailView || (isMobile() && (!mobHome || COUNTRIES[state.country].leagues.length > 1)));
      ['calendario', 'clasificacion', 'copa', 'equipos', 'match', 'team'].forEach(v => document.getElementById('view-' + v).classList.add('hidden'));
      document.getElementById('roundRail').classList.add('hidden');   // מוצג מחדש רק ב-renderCalendario
      if (state.detailView || mobHome || state.mainTab !== 'calendario') calendarJumpKey = null;
      renderMyTeam(mobHome);
      renderAbroad(mobHome);

      if (state.detailView === 'match') { document.getElementById('view-match').classList.remove('hidden'); renderMatchCenter(); }
      else if (state.detailView === 'team') { document.getElementById('view-team').classList.remove('hidden'); renderTeamProfile(); }
      else if (mobHome) { document.getElementById('view-clasificacion').classList.remove('hidden'); renderClasificacion(); }   // מסך הבית בטלפון: משחקי היום + טבלת הליגה
      else {
        document.getElementById('view-' + state.mainTab).classList.remove('hidden');
        if (state.mainTab === 'calendario') { renderCalendario(); autoJumpCalendar(); }
        if (state.mainTab === 'clasificacion') renderClasificacion();
        if (state.mainTab === 'equipos') renderEquipos();
        if (state.mainTab === 'copa') renderCopa();
      }
      renderMobileChrome();
      syncHistory();
      renderFreshness();
    }

    // ===================== HISTORY / BACK BUTTON (כפתור "חזרה" + קישורים ישירים) =====================
    // כל מסך (לשונית, מרכז משחק, עמוד קבוצה) מקבל כתובת (#/IL/15751/match/...) ורשומה בהיסטוריה,
    // כך ש"חזרה" בטלפון או בדפדפן חוזרת למסך הקודם במקום לצאת מהאתר, וגם חלונות מלמטה וחיפוש נסגרים ב"חזרה".
    const NAV_TABS = ['calendario', 'clasificacion', 'equipos', 'copa'];
    const nav = { inited: false, started: false, restoring: false, overlayEntry: false, pendingBack: false, afterPop: [], key: '', idx: 0, lastY: 0 };
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.addEventListener('scroll', () => { nav.lastY = window.scrollY; }, { passive: true });

    function navSnapshot() {
      const n = { c: state.country, l: state.leagueId, t: state.mainTab, h: (isMobile() && state.mobileHome) ? 1 : 0, d: state.detailView || null };
      if (n.d === 'match') { n.m = state.activeMatchId; n.ml = state.activeMatchLeagueId; n.ms = state.matchSubTab; }
      if (n.d === 'team') { n.tn = state.activeTeamName; n.tl = state.activeTeamLeagueId; }
      return n;
    }
    function navLevel(n) { return n.d ? 2 : (n.h ? 0 : 1); }
    function navKey(n) {
      if (n.d === 'match') return 'match|' + n.ml + '|' + n.m;
      if (n.d === 'team') return 'team|' + n.tl + '|' + n.tn;
      return n.h ? 'home' : 'tab|' + n.t;
    }
    function navUrl(n) {
      const seg = n.d === 'match' ? 'match/' + encodeURIComponent(n.m)
        : n.d === 'team' ? 'team/' + encodeURIComponent(n.tn)
        : (n.h ? 'home' : n.t);
      return '#/' + n.c + '/' + n.l + '/' + seg;
    }
    function navFromHash(hash) {
      const m = /^#\/([A-Z]{2})\/([^/]+)\/(.+)$/.exec(hash || '');
      if (!m) return null;
      const n = { c: m[1], l: m[2], t: 'clasificacion', h: 0, d: null };
      try {
        const seg = m[3];
        if (seg.startsWith('match/')) { n.d = 'match'; n.m = decodeURIComponent(seg.slice(6)); n.ml = n.l; }
        else if (seg.startsWith('team/')) { n.d = 'team'; n.tn = decodeURIComponent(seg.slice(5)); n.tl = n.l; }
        else if (seg === 'home') n.h = 1;
        else n.t = seg;
      } catch (e) { return null; }
      return n;
    }
    // מחיל מצב ניווט על ה-state (עם בדיקת תקינות). מחזיר false אם הכתובת לא מתאימה לנתונים.
    function applyNav(n) {
      if (!n || !LEAGUES[n.l]) return false;
      const country = LEAGUES[n.l].country || n.c;
      if (!COUNTRIES[country]) return false;
      if (n.l !== state.leagueId) {
        state.selectedRound = 'ALL'; state.filterTeam = ''; state.filterVenue = '';
      }
      state.country = country;
      state.leagueId = n.l;
      state.mainTab = (NAV_TABS.includes(n.t) && (n.t !== 'copa' || COUNTRIES[country].hasCup)) ? n.t : 'clasificacion';
      state.mobileHome = !!n.h;
      state.detailView = null;
      if (n.d === 'match') {
        const ml = LEAGUES[n.ml] ? n.ml : n.l;
        if ((LEAGUES[ml].results || []).some(r => r.id === n.m)) {
          state.detailView = 'match'; state.activeMatchId = n.m; state.activeMatchLeagueId = ml; state.leagueId = ml;
          state.matchSubTab = n.ms || 'resumen';
        }
      } else if (n.d === 'team') {
        const tl = LEAGUES[n.tl] ? n.tl : n.l;
        if ((LEAGUES[tl].standings || []).some(t => t.name === n.tn)) {
          state.detailView = 'team'; state.activeTeamName = n.tn; state.activeTeamLeagueId = tl; state.leagueId = tl;
        }
      }
      return true;
    }
    function navInit() {
      nav.inited = true;
      const st = history.state;
      const n = (st && st.nav) || navFromHash(location.hash);
      applyNav(n);
      // קישור משותף למשחק או לקבוצה שעדיין לא בנתונים המובנים: מנסים שוב אחרי טעינת הנתונים החיים
      if (n && n.d && !state.detailView) nav.pendingDeep = { n, key: navKey(navSnapshot()) };
    }
    function applyPendingDeepLink() {
      const p = nav.pendingDeep;
      if (!p) return false;
      nav.pendingDeep = null;
      if (navKey(navSnapshot()) !== p.key) return false;   // הגולש כבר עבר למסך אחר
      if (!applyNav(p.n) || !state.detailView) return false;
      renderAll();
      window.scrollTo(0, 0);
      return true;
    }
    function syncHistory() {
      if (!nav.inited || nav.restoring || nav.overlayEntry || nav.pendingBack) return;
      const n = navSnapshot(), k = navKey(n), url = navUrl(n);
      if (!nav.started) {
        nav.started = true; nav.key = k;
        const st = history.state;
        if (st && st.nav) { nav.idx = st.i || 0; history.replaceState({ nav: n, i: nav.idx, y: st.y || 0 }, '', url); return; }   // רענון: המחסנית נשמרת
        if (n.d) {   // קישור ישיר למשחק/קבוצה: מניחים מתחתיו את הרשימה, כדי ש"חזרה" תעבוד
          const base = { c: n.c, l: n.l, t: n.d === 'match' ? 'calendario' : 'equipos', h: 0, d: null };
          history.replaceState({ nav: base, i: 0, y: 0 }, '', navUrl(base));
          nav.idx = 1;
          history.pushState({ nav: n, i: 1, y: 0 }, '', url);
          return;
        }
        nav.idx = 0;
        history.replaceState({ nav: n, i: 0, y: 0 }, '', url);
        return;
      }
      const cur = history.state && history.state.nav;
      const curY = (history.state && history.state.y) || 0;
      if (k === nav.key) { history.replaceState({ nav: n, i: nav.idx, y: curY }, '', url); return; }
      nav.key = k;
      if (cur && navLevel(n) === 1 && navLevel(cur) === 1) {   // מעבר בין לשוניות: מחליף רשומה, לא מוסיף
        history.replaceState({ nav: n, i: nav.idx, y: 0 }, '', url);
        return;
      }
      if (cur) history.replaceState({ nav: cur, i: nav.idx, y: nav.lastY }, '');   // שומר את מיקום הגלילה של המסך שעוזבים
      nav.idx += 1;
      history.pushState({ nav: n, i: nav.idx, y: 0 }, '', url);
    }
    function navOverlayVisible() { return sheetIsOpen || !msEl.root.classList.contains('hidden'); }
    function navOverlayOpened() {
      if (!nav.started) return;
      if (nav.pendingBack) { nav.afterPop.push(() => { if (navOverlayVisible()) navOverlayOpened(); }); return; }
      if (nav.overlayEntry) return;
      history.pushState({ nav: navSnapshot(), i: nav.idx, y: nav.lastY, ov: 1 }, '', location.href);
      nav.overlayEntry = true;
    }
    function navOverlayClosed() {
      if (!nav.overlayEntry || navOverlayVisible()) return;
      nav.overlayEntry = false;
      nav.pendingBack = true;
      history.back();
      setTimeout(() => { if (nav.pendingBack) { nav.pendingBack = false; nav.afterPop.splice(0).forEach(f => f()); syncHistory(); } }, 800);
    }
    // כפתור "חזרה" שבדף: חוזר צעד אחד בהיסטוריה (כמו כפתור החזרה של הטלפון); בלי היסטוריה – סוגר את המסך
    function navBack() {
      if (history.state && history.state.i > 0 && !nav.overlayEntry) { history.back(); return; }
      state.detailView = null;
      renderAll();
    }
    window.addEventListener('popstate', e => {
      if (nav.pendingBack) {   // זו החזרה שאנחנו ביקשנו לסגירת חלון: מיישרים את ההיסטוריה עם המצב הנוכחי
        nav.pendingBack = false;
        const q = nav.afterPop.splice(0);
        syncHistory();
        q.forEach(f => f());
        return;
      }
      if (nav.overlayEntry) {   // המשתמש לחץ "חזרה" כשחלון פתוח: רק סוגרים אותו
        nav.overlayEntry = false;
        closeSheet();
        closeSearchOverlay();
        return;
      }
      const st = e.state;
      const n = (st && st.nav) || navFromHash(location.hash);
      if (!n) return;
      nav.restoring = true;
      const ok = applyNav(n);
      if (ok) renderAll();
      nav.restoring = false;
      if (!ok) return;
      const snap = navSnapshot();
      nav.key = navKey(snap);
      nav.idx = (st && st.i) || 0;
      const y = (st && st.y) || 0;
      history.replaceState({ nav: snap, i: nav.idx, y }, '', navUrl(snap));
      requestAnimationFrame(() => window.scrollTo(0, y));
    });

    // ===================== MOBILE APP SHELL (טלפון: ניווט תחתון, סרגל עליון דק, חלונות מלמטה) =====================
    const mqMobile = window.matchMedia('(max-width: 639px)');
    function isMobile() { return mqMobile.matches; }

    const MI = {   // אייקונים בקווים, 24x24
      home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9v12h13V9"/><path d="M10 21v-6h4v6"/>',
      calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
      table: '<path d="M5 21V11M12 21V4M19 21v-7"/>',
      users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.2c2.7.2 4.5 2 4.5 5"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      chevron: '<path d="m6 9 6 6 6-6"/>',
      trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
      link: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
      check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
      install: '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
      filter: '<path d="M3 6h10.5M18.5 6H21M3 12h4.5M12.5 12H21M3 18h12.5M20.5 18H21"/><circle cx="16" cy="6" r="2.5"/><circle cx="10" cy="12" r="2.5"/><circle cx="18" cy="18" r="2.5"/>'
    };
    function mIcon(name, cls) {
      return `<svg viewBox="0 0 24 24" class="mi ${cls || ''}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MI[name]}</svg>`;
    }
    function flagSvg(code) {
      const el = document.querySelector(`.country-btn[data-country="${code}"] svg`);
      return el ? el.outerHTML : '';
    }
    const THEME_COLOR = { IL: '#0038b8', ES: '#aa151b', IT: '#008c45', DE: '#18181b', TR: '#c8102e' };

    // ---- פעולות משותפות ----
    function pickLeague(id) {
      state.leagueId = id;
      state.detailView = null;
      state.selectedRound = 'ALL';
      state.filterTeam = '';
      state.filterVenue = '';
      renderAll();
      if (isMobile()) window.scrollTo({ top: 0 });
    }
    function findTeamHits(q) {
      const hits = [];
      const needle = String(q || '').trim().toLowerCase();
      if (!needle) return hits;
      ['15751', '15752', '15753', 'ES_SL', 'IT_SA', 'DE_RBBL1', 'TR_SL'].forEach(lid => {
        LEAGUES[lid].standings.forEach(t => { if (t.name.toLowerCase().includes(needle)) hits.push({ name: t.name, lid, lName: LEAGUES[lid].name }); });
      });
      return hits;
    }

    // ---- ניווט תחתון ----
    const MNAV = [
      { id: 'home', label: 'בית', icon: 'home' },
      { id: 'calendario', label: 'לוח', icon: 'calendar' },
      { id: 'clasificacion', label: 'טבלה', icon: 'table' },
      { id: 'copa', label: 'גביע', icon: 'trophy' },   // רק במדינה עם גביע (ישראל)
      { id: 'equipos', label: 'קבוצות', icon: 'users' }
    ];
    function mobileActiveNav() {
      if (state.detailView) return null;
      if (state.mobileHome) return 'home';
      return MNAV.some(i => i.id === state.mainTab) ? state.mainTab : null;
    }
    function goMobileTab(id) {
      const same = mobileActiveNav() === id;
      state.detailView = null;
      if (id === 'home') state.mobileHome = true;
      else { state.mobileHome = false; state.mainTab = id; }
      renderAll();
      window.scrollTo({ top: 0, behavior: same ? 'smooth' : 'auto' });
    }

    // ---- חלון מלמטה ----
    const sheetEl = {
      root: document.getElementById('mobileSheetRoot'),
      backdrop: document.getElementById('mobileSheetBackdrop'),
      panel: document.getElementById('mobileSheetPanel'),
      title: document.getElementById('mobileSheetTitle'),
      body: document.getElementById('mobileSheetBody')
    };
    let sheetIsOpen = false;
    function openSheet(title, html) {
      sheetEl.title.textContent = title;
      sheetEl.body.innerHTML = html;
      sheetEl.root.classList.remove('hidden');
      document.documentElement.style.overflow = 'hidden';
      sheetIsOpen = true;
      navOverlayOpened();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        sheetEl.backdrop.classList.remove('opacity-0');
        sheetEl.panel.classList.remove('translate-y-full');
      }));
    }
    function closeSheet() {
      if (!sheetIsOpen) return;
      sheetIsOpen = false;
      sheetEl.backdrop.classList.add('opacity-0');
      sheetEl.panel.classList.add('translate-y-full');
      document.documentElement.style.overflow = '';
      setTimeout(() => { if (!sheetIsOpen) sheetEl.root.classList.add('hidden'); }, 240);
      navOverlayClosed();
    }
    function openCountrySheet() {
      const rows = Object.values(COUNTRIES).map(c => {
        const act = c.code === state.country;
        const leagues = c.leagues.map(id => LEAGUES[id] && LEAGUES[id].name).filter(Boolean).join(' · ');
        return `
          <button type="button" data-sheet-country="${esc(c.code)}" class="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-right min-h-[58px] ${act ? 'theme-soft-bg' : 'active:bg-slate-100'}">
            <span class="sheet-flag shrink-0">${flagSvg(c.code)}</span>
            <span class="flex-1 min-w-0">
              <span class="block font-black text-[15px] text-slate-900">${esc(c.name)}</span>
              <span class="block text-xs text-slate-500 truncate">${esc(leagues)}</span>
            </span>
            ${act ? mIcon('check', 'theme-text') : ''}
          </button>`;
      }).join('');
      openSheet('בחירת מדינה', `<div class="space-y-1">${rows}</div>`);
    }
    function openFilterSheet() {
      const l = getLeague();
      const all = getAllMatchesForLeague(l);
      const teams = l.standings.map(t => t.name);
      const venues = [...new Set(all.map(m => m.venue).filter(Boolean))].sort();
      const selCls = 'w-full bg-slate-50 border border-slate-200 rounded-xl px-3 min-h-[48px] text-sm font-bold text-slate-900';
      const rowCls = 'flex items-center justify-between gap-3 min-h-[52px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm font-extrabold';
      openSheet('סינון משחקים', `
        <div class="space-y-3 pt-1">
          <label class="block"><span class="block text-xs font-extrabold text-slate-500 mb-1.5">קבוצה</span>
            <select id="sheetFilterTeam" class="${selCls}">
              <option value="">כל הקבוצות (${esc(teams.length)})</option>
              ${teams.map(t => `<option value="${esc(t)}" ${state.filterTeam === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select></label>
          <label class="block"><span class="block text-xs font-extrabold text-slate-500 mb-1.5">אולם</span>
            <select id="sheetFilterVenue" class="${selCls}">
              <option value="">כל האולמות (${esc(venues.length)})</option>
              ${venues.map(v => `<option value="${esc(v)}" ${state.filterVenue === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select></label>
          <label class="${rowCls} text-slate-800"><span>כולל משחקים שהסתיימו</span><input id="sheetFilterPast" type="checkbox" ${state.showPast ? 'checked' : ''} class="accent-[#0038b8] w-6 h-6" /></label>
          <label class="${rowCls} text-rose-700"><span>▶ עם שידור בלבד</span><input id="sheetFilterVideo" type="checkbox" ${state.videoOnly ? 'checked' : ''} class="accent-rose-600 w-6 h-6" /></label>
          <div class="flex gap-2 pt-1">
            <button type="button" data-filter-reset class="flex-1 min-h-[50px] rounded-xl bg-slate-100 active:bg-slate-200 text-sm font-extrabold text-slate-700">איפוס</button>
            <button type="button" id="sheetFilterDone" data-filter-done class="flex-[2] min-h-[50px] rounded-xl theme-bg text-white text-sm font-black"></button>
          </div>
        </div>`);
      renderMobileFilterRow(lastCalendarCount);
    }
    // ---- התקנה על מסך הבית (PWA) ----
    // פס קבוע מעל הניווט התחתון + חלון קופץ אחרי כמה שניות, רק בטלפון ורק למי שעוד לא התקין.
    // אנדרואיד/כרום: beforeinstallprompt נשמר ומופעל בלחיצה. אייפון: אין אירוע כזה, מציגים הוראות (שיתוף ← הוסף למסך הבית).
    const INSTALL_KEY = 'wbp_install_v1';
    const INSTALL_BAR_SNOOZE_DAYS = 3;       // אחרי ✕ או ביטול – הפס חוזר כעבור 3 ימים
    const INSTALL_POPUP_SNOOZE_DAYS = 14;    // החלון הקופץ מופיע לכל היותר פעם בשבועיים
    const INSTALL_POPUP_DELAY_MS = 7000;
    const installUi = { popupShown: false, barClosed: false, popupTimer: null, tries: 0 };
    let deferredInstall = null;
    function readInstallState() {
      try { const v = JSON.parse(localStorage.getItem(INSTALL_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
    }
    function writeInstallState(patch) {
      try { localStorage.setItem(INSTALL_KEY, JSON.stringify(Object.assign(readInstallState(), patch))); } catch (e) {}
    }
    function installSnoozed(kind) {
      const s = readInstallState();
      return s.done === true || Number(s[kind]) > Date.now();
    }
    function snoozeInstall(kind, days) { writeInstallState({ [kind]: Date.now() + days * 864e5 }); }
    function isStandalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
    function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
    // דפדפנים מובנים באפליקציות (פייסבוק, אינסטגרם, וואטסאפ...) לא יכולים להוסיף למסך הבית
    function isInAppBrowser() { return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|WhatsApp|GSA\//i.test(navigator.userAgent); }
    function canOfferInstall() { return !isStandalone() && (!!deferredInstall || (isIOS() && !isInAppBrowser())); }
    function installBarWanted() { return isMobile() && !installUi.barClosed && canOfferInstall() && !installSnoozed('bar'); }
    function positionInstallBar() {
      const bar = document.getElementById('installBar');
      const nav = document.getElementById('mobileNav');
      if (bar) bar.style.bottom = ((nav ? nav.offsetHeight : 56) + 8) + 'px';
    }
    function refreshInstallUi() {
      const bar = document.getElementById('installBar');
      if (!bar) return;
      const show = installBarWanted();
      if (show) positionInstallBar();
      bar.classList.toggle('hidden', !show);
      document.documentElement.classList.toggle('install-bar-on', show);
      // קישור קבוע בתחתית העמוד: דרך להתקין גם אחרי שסגרו את הפס
      const fb = document.getElementById('footerInstallBtn');
      if (fb) fb.classList.toggle('hidden', !(isMobile() && canOfferInstall()));
    }
    function installStepsHtml() {
      const step = (n, t) => `<li class="flex items-start gap-3"><span class="shrink-0 w-7 h-7 rounded-full theme-bg text-white text-sm font-black inline-flex items-center justify-center">${n}</span><span class="pt-0.5">${t}</span></li>`;
      return `
        <div class="px-2 pt-1 pb-2 space-y-3.5 text-[15px] font-bold text-slate-800">
          <p class="text-sm font-semibold text-slate-500">באייפון ההתקנה נעשית דרך ספארי:</p>
          <ol class="space-y-3.5">
            ${step(1, 'לוחצים על כפתור השיתוף בתחתית המסך (ריבוע עם חץ למעלה)')}
            ${step(2, 'גוללים ובוחרים <b>״הוסף למסך הבית״</b>')}
            ${step(3, 'לוחצים <b>״הוסף״</b> – והאתר נפתח כמו אפליקציה')}
          </ol>
        </div>`;
    }
    function startInstall() {
      if (deferredInstall) {
        const ev = deferredInstall;
        deferredInstall = null;
        try { ev.prompt(); } catch (e) {}
        Promise.resolve(ev.userChoice).then(r => {
          if (r && r.outcome === 'accepted') writeInstallState({ done: true });
          else snoozeInstall('bar', INSTALL_BAR_SNOOZE_DAYS);
        }).catch(() => {}).then(refreshInstallUi);
        refreshInstallUi();
        return;
      }
      snoozeInstall('bar', 7);   // ראו את ההוראות – לא צריך להמשיך להציק
      refreshInstallUi();
      openSheet('התקנה על מסך הבית', installStepsHtml());
    }
    function showInstallPopup() {
      installUi.popupShown = true;
      snoozeInstall('popup', INSTALL_POPUP_SNOOZE_DAYS);
      openSheet('התקנת האפליקציה', `
        <div data-install-popup class="px-2 pb-2 text-center">
          <img src="/icons/icon-192.png?v=3" alt="" width="80" height="80" class="w-20 h-20 rounded-[22px] mx-auto shadow-lg ring-1 ring-slate-200" />
          <p class="mt-3 font-black text-lg text-slate-900">כדורסל בכיסאות על מסך הבית</p>
          <ul class="mt-3 space-y-1.5 text-sm font-bold text-slate-600 text-right inline-block">
            <li>✓ פתיחה בלחיצה אחת, כמו אפליקציה</li>
            <li>✓ מסך מלא, בלי סרגל דפדפן</li>
            <li>✓ נטען מהר יותר, גם ברשת איטית</li>
          </ul>
          <button type="button" data-install-go class="mt-4 w-full min-h-[52px] rounded-2xl theme-bg text-white font-black text-base active:opacity-90">התקנה</button>
          <button type="button" data-install-later class="w-full min-h-[48px] mt-1 text-slate-500 font-extrabold text-sm">לא עכשיו</button>
        </div>`);
    }
    function tryInstallPopup() {
      installUi.popupTimer = null;
      if (installUi.popupShown || !isMobile() || !canOfferInstall() || installSnoozed('popup')) return;
      const ae = document.activeElement;
      const busy = sheetIsOpen || !msEl.root.classList.contains('hidden') ||
        (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) || document.visibilityState !== 'visible';
      if (busy) {   // המשתמש באמצע משהו: מנסים שוב בעוד רגע (עד 3 פעמים)
        if (++installUi.tries <= 3) installUi.popupTimer = setTimeout(tryInstallPopup, 15000);
        return;
      }
      showInstallPopup();
    }
    function queueInstallPopup() {
      if (installUi.popupTimer || installUi.popupShown) return;
      installUi.popupTimer = setTimeout(tryInstallPopup, Math.max(1500, INSTALL_POPUP_DELAY_MS - performance.now()));
    }
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredInstall = e;
      if (readInstallState().done) writeInstallState({ done: false });   // האירוע מגיע רק כשהאפליקציה לא מותקנת
      refreshInstallUi();
      queueInstallPopup();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstall = null;
      writeInstallState({ done: true });
      if (sheetIsOpen && sheetEl.body.querySelector('[data-install-popup]')) closeSheet();
      refreshInstallUi();
    });
    document.getElementById('installBarGo').addEventListener('click', startInstall);
    document.getElementById('footerInstallBtn').addEventListener('click', startInstall);
    document.getElementById('installBarOpen').addEventListener('click', startInstall);
    document.getElementById('installBarClose').addEventListener('click', () => {
      installUi.barClosed = true;
      snoozeInstall('bar', INSTALL_BAR_SNOOZE_DAYS);
      refreshInstallUi();
    });
    window.addEventListener('resize', () => { if (!document.getElementById('installBar').classList.contains('hidden')) positionInstallBar(); });
    sheetEl.body.addEventListener('change', e => {
      const id = e.target.id;
      if (id === 'sheetFilterTeam') state.filterTeam = e.target.value;
      else if (id === 'sheetFilterVenue') state.filterVenue = e.target.value;
      else if (id === 'sheetFilterPast') state.showPast = e.target.checked;
      else if (id === 'sheetFilterVideo') state.videoOnly = e.target.checked;
      else return;
      renderCalendario();
    });
    sheetEl.body.addEventListener('click', e => {
      if (e.target.closest('[data-filter-done]')) { closeSheet(); return; }
      if (e.target.closest('[data-filter-reset]')) {
        state.filterTeam = ''; state.filterVenue = ''; state.showPast = true; state.videoOnly = false;
        renderCalendario();
        document.getElementById('sheetFilterTeam').value = '';
        document.getElementById('sheetFilterVenue').value = '';
        document.getElementById('sheetFilterPast').checked = true;
        document.getElementById('sheetFilterVideo').checked = false;
        return;
      }
      const c = e.target.closest('[data-sheet-country]');
      if (c) { closeSheet(); selectCountry(c.dataset.sheetCountry); return; }
      if (e.target.closest('[data-install-later]')) { closeSheet(); return; }
      if (e.target.closest('[data-install-go]')) {
        if (deferredInstall) { closeSheet(); startInstall(); return; }
        // אייפון: מחליפים את החלון להוראות, בלי לסגור ולפתוח מחדש
        snoozeInstall('bar', 7);
        refreshInstallUi();
        sheetEl.title.textContent = 'התקנה על מסך הבית';
        sheetEl.body.innerHTML = installStepsHtml();
        return;
      }
      if (e.target.closest('a')) closeSheet();
    });
    sheetEl.backdrop.addEventListener('click', closeSheet);
    document.getElementById('mobileSheetClose').addEventListener('click', closeSheet);

    // ---- חיפוש מסך מלא ----
    const msEl = { root: document.getElementById('mobileSearch'), input: document.getElementById('mobileSearchInput'), results: document.getElementById('mobileSearchResults') };
    function renderMobileSearchResults() {
      const q = msEl.input.value.trim();
      // בלי טקסט: מציגים את קבוצות המדינה הנבחרת, כדי שהחיפוש ישמש גם לדפדוף
      const hits = q
        ? findTeamHits(q).slice(0, 20)
        : COUNTRIES[state.country].leagues.flatMap(lid => LEAGUES[lid].standings.map(t => ({ name: t.name, lid, lName: LEAGUES[lid].name })));
      if (!hits.length) { msEl.results.innerHTML = `<div class="p-6 text-center text-sm text-slate-500 font-bold">לא נמצאה קבוצה</div>`; return; }
      msEl.results.innerHTML = hits.map(h => `
        <button type="button" data-ms-team="${esc(h.name)}" data-ms-lid="${esc(h.lid)}" class="w-full flex items-center justify-between gap-3 px-3 min-h-[56px] rounded-2xl text-right active:bg-slate-100">
          <span class="font-extrabold text-[15px] text-slate-900">${esc(h.name)}</span>
          <span class="text-[11px] font-bold text-[#0038b8] shrink-0">${esc(h.lName)}</span>
        </button>`).join('');
    }
    function openSearchOverlay() {
      document.getElementById('mobileSearchIcon').innerHTML = mIcon('search', 'w-5 h-5');
      msEl.input.value = '';
      renderMobileSearchResults();
      msEl.root.classList.remove('hidden');
      document.documentElement.style.overflow = 'hidden';
      setTimeout(() => msEl.input.focus(), 30);
      navOverlayOpened();
    }
    function closeSearchOverlay() {
      msEl.root.classList.add('hidden');
      msEl.input.blur();
      if (!sheetIsOpen) document.documentElement.style.overflow = '';
      navOverlayClosed();
    }
    msEl.input.addEventListener('input', renderMobileSearchResults);
    msEl.results.addEventListener('click', e => {
      const b = e.target.closest('[data-ms-team]');
      if (!b) return;
      closeSearchOverlay();
      openTeamProfile(b.dataset.msTeam, b.dataset.msLid);
    });
    document.getElementById('mobileSearchClose').addEventListener('click', closeSearchOverlay);
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!msEl.root.classList.contains('hidden')) closeSearchOverlay();
      else closeSheet();
    });

    // ---- עדכון מצב הממשק הנייד בכל רינדור ----
    function renderMobileChrome() {
      const mob = isMobile();

      const act = mobileActiveNav();
      document.querySelectorAll('#mobileNavInner .mnav-btn').forEach(b => {
        const on = b.dataset.mnav === act;
        b.classList.toggle('is-active', on);
        b.classList.toggle('text-slate-500', !on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });

      const c = COUNTRIES[state.country];
      const navInner = document.getElementById('mobileNavInner');
      navInner.classList.toggle('grid-cols-5', !!c.hasCup);
      navInner.classList.toggle('grid-cols-4', !c.hasCup);
      const cupNavBtn = navInner.querySelector('[data-mnav="copa"]');
      if (cupNavBtn) cupNavBtn.classList.toggle('hidden', !c.hasCup);
      document.getElementById('mobileCountryBtn').innerHTML = `${flagSvg(c.code)}<span>${esc(c.name)}</span>${mIcon('chevron', 'w-4 h-4 opacity-80')}`;
      document.getElementById('mobileSearchBtn').innerHTML = mIcon('search', 'w-5 h-5');

      const chips = document.getElementById('mobileLeagueChips');
      const showChips = mob && !state.detailView && c.leagues.length > 1;
      chips.classList.toggle('hidden', !showChips);
      chips.innerHTML = showChips ? `
        <div class="flex gap-2 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 pb-1">
          ${c.leagues.map(id => `<button type="button" data-mchip="${esc(id)}" class="shrink-0 min-h-[42px] px-4 rounded-full text-[13px] font-extrabold border-2 transition ${id === state.leagueId ? 'scored-pill-active' : 'bg-white/95 text-slate-700 border-slate-200 active:bg-slate-100'}">${esc(LEAGUES[id].name)}</button>`).join('')}
        </div>` : '';

      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', THEME_COLOR[state.country] || '#0038b8');
    }

    function initMobileShell() {
      document.getElementById('mobileNavInner').innerHTML = MNAV.map(i => `
        <button type="button" data-mnav="${i.id}" aria-label="${esc(i.label)}" class="mnav-btn flex flex-col items-center justify-center gap-0.5 h-14 text-[11px] font-extrabold text-slate-500">
          ${mIcon(i.icon)}<span>${esc(i.label)}</span>
        </button>`).join('');
      document.getElementById('mobileNavInner').addEventListener('click', e => {
        const b = e.target.closest('[data-mnav]');
        if (b) goMobileTab(b.dataset.mnav);
      });
      document.getElementById('mobileCountryBtn').addEventListener('click', openCountrySheet);
      document.getElementById('mobileSearchBtn').addEventListener('click', openSearchOverlay);
      document.getElementById('mobileLeagueChips').addEventListener('click', e => {
        const b = e.target.closest('[data-mchip]');
        if (b) pickLeague(b.dataset.mchip);
      });

      // סרגל עליון: מסתתר בגלילה למטה וחוזר בגלילה למעלה
      const hdr = document.querySelector('header');
      let lastY = 0, ticking = false;
      window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const y = Math.max(0, window.scrollY);
          const d = y - lastY;
          if (!isMobile() || y < 60 || d < -8) hdr.classList.remove('header-hidden');
          else if (d > 8) hdr.classList.add('header-hidden');
          lastY = y;
          ticking = false;
        });
      }, { passive: true });

      mqMobile.addEventListener('change', () => { closeSheet(); closeSearchOverlay(); renderAll(); refreshInstallUi(); });
    }
    initMobileShell();
    refreshInstallUi();
    queueInstallPopup();

    // Global Quick Search
    const gSearch = document.getElementById('globalQuickSearch');
    const gDrop = document.getElementById('globalSearchDropdown');
    if (gSearch) {
      gSearch.addEventListener('input', e => {
        const q = e.target.value.trim();
        if (!q) { gDrop.classList.add('hidden'); return; }
        const hits = findTeamHits(q);
        if (!hits.length) { gDrop.innerHTML = `<div class="p-3 text-xs text-slate-500">לא נמצאה קבוצה</div>`; gDrop.classList.remove('hidden'); return; }
        gDrop.innerHTML = hits.slice(0, 6).map(h => `
          <button data-gs-team="${esc(h.name)}" data-gs-lid="${esc(h.lid)}" class="w-full text-right px-3.5 py-2.5 hover:bg-blue-50 flex items-center justify-between text-xs border-b border-slate-100 last:border-0">
            <span class="font-bold text-slate-900">${esc(h.name)}</span>
            <span class="text-[10px] font-bold text-[#0038b8]">${esc(h.lName)}</span>
          </button>
        `).join('');
        gDrop.classList.remove('hidden');
        gDrop.querySelectorAll('[data-gs-team]').forEach(b => b.addEventListener('click', () => {
          gSearch.value = ''; gDrop.classList.add('hidden');
          openTeamProfile(b.dataset.gsTeam, b.dataset.gsLid);
        }));
      });
      document.addEventListener('click', e => { if (!gSearch.contains(e.target) && !gDrop.contains(e.target)) gDrop.classList.add('hidden'); });
    }

    document.querySelectorAll('.main-tab-btn').forEach(b => b.addEventListener('click', () => { state.detailView = null; state.mobileHome = false; state.mainTab = b.dataset.mainTab; renderAll(); if (window.scrollY > 140) window.scrollTo({ top: 0, behavior: 'smooth' }); }));
    document.getElementById('brandResetBtn').addEventListener('click', () => { state.detailView = null; state.mobileHome = true; state.mainTab = 'clasificacion'; renderAll(); if (isMobile()) window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.getElementById('mobileFilterBtn').addEventListener('click', openFilterSheet);
    document.getElementById('mobileVideoChip').addEventListener('click', () => { state.videoOnly = !state.videoOnly; renderCalendario(); });
    document.getElementById('filterTeamSelect').addEventListener('change', e => { state.filterTeam = e.target.value; renderCalendario(); });
    document.getElementById('filterVenueSelect').addEventListener('change', e => { state.filterVenue = e.target.value; renderCalendario(); });
    document.getElementById('togglePastGames').addEventListener('change', e => { state.showPast = e.target.checked; renderCalendario(); });
    document.getElementById('toggleVideoOnly').addEventListener('change', e => { state.videoOnly = e.target.checked; renderCalendario(); });
    document.getElementById('closeRosterModalBtn').addEventListener('click', closeRosterEditor);
    document.getElementById('cancelRosterModalBtn').addEventListener('click', closeRosterEditor);
    document.getElementById('saveRosterBtn').addEventListener('click', saveRosterEditor);
    document.getElementById('rosterResetBtn').addEventListener('click', resetRosterEditor);
    document.getElementById('rosterAddRowBtn').addEventListener('click', () => {
      if (!rosterEdit) return;
      rosterEdit.rows.push({ name: '', number: '', classification: '', approved: true });
      renderRosterEditorRows(rosterEdit.rows.length - 1);
    });
    document.getElementById('rosterModalRows').addEventListener('input', e => {
      const el = e.target.closest('[data-roster-i]');
      if (!el || !rosterEdit) return;
      const row = rosterEdit.rows[Number(el.dataset.rosterI)];
      if (row) row[el.dataset.rosterF] = el.value;
    });
    document.getElementById('rosterModalRows').addEventListener('click', e => {
      const del = e.target.closest('[data-roster-del]');
      if (!del || !rosterEdit) return;
      rosterEdit.rows.splice(Number(del.dataset.rosterDel), 1);
      renderRosterEditorRows();
    });
    document.getElementById('closeVideoModalBtn').addEventListener('click', () => document.getElementById('videoLinkModal').classList.add('hidden'));
    document.getElementById('cancelVideoModalBtn').addEventListener('click', () => document.getElementById('videoLinkModal').classList.add('hidden'));
    document.getElementById('saveVideoLinkBtn').addEventListener('click', async () => {
      const url = document.getElementById('videoUrlInput').value.trim();
      const code = document.getElementById('videoAdminCodeInput').value.trim();
      const err = document.getElementById('videoModalErr');
      if (!state.isAdmin) {
        try {
          const authRes = await fetch('/api/admin-auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
          });
          if (!authRes.ok) {
            err.textContent = await adminAuthError(authRes);
            err.classList.remove('hidden');
            return;
          }
          state.isAdmin = true;
          updateAdminUiBadge();
        } catch {
          err.textContent = 'לא ניתן לאמת קוד ניהול כרגע';
          err.classList.remove('hidden');
          return;
        }
      }
      const normUrl = url ? safeUrl(url) : '';
      if (url && !/^https:\/\//i.test(normUrl)) { err.textContent = 'יש להזין כתובת תקינה המתחילה ב-https://'; err.classList.remove('hidden'); return; }
      if (url) state.customVideos[state.editingVideoMatchKey] = normUrl;
      else delete state.customVideos[state.editingVideoMatchKey];
      try { localStorage.setItem('wheelchair_portal_videos_v1', JSON.stringify(state.customVideos)); } catch (e) {}
      pushCentralPortalItem('video', state.editingVideoMatchKey, normUrl || null);
      document.getElementById('videoLinkModal').classList.add('hidden');
      renderAll();

    });
    document.getElementById('standingsModeTableBtn')?.addEventListener('click', () => { state.standingsMode = 'table'; renderClasificacion(); });
    document.getElementById('standingsModePlayersBtn')?.addEventListener('click', () => { state.standingsMode = 'players'; renderClasificacion(); });
    document.querySelectorAll('.sort-th').forEach(th => th.addEventListener('click', () => {
      const col = th.dataset.sort;
      if (state.sortCol === col) state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      else { state.sortCol = col; state.sortDir = 'desc'; }
      renderClasificacion();
    }));
    document.getElementById('teamGridSearch').addEventListener('input', e => { state.teamSearch = e.target.value; renderEquipos(); });
    document.getElementById('backFromMatchBtn').addEventListener('click', navBack);
    document.getElementById('backFromTeamBtn').addEventListener('click', navBack);
    document.querySelectorAll('.match-sub-btn').forEach(b => b.addEventListener('click', () => { state.matchSubTab = b.dataset.matchSub; renderMatchCenter(); syncHistory(); }));

    function selectCountry(code) {
      state.country = code;
      state.leagueId = COUNTRIES[code].defaultLeague;
      state.detailView = null;
      if (!COUNTRIES[code].hasCup && state.mainTab === 'copa') state.mainTab = 'clasificacion';
      state.selectedRound = 'ALL';
      state.filterTeam = '';
      state.filterVenue = '';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    document.getElementById('countryZoneBar').addEventListener('click', (e) => {
      const btn = e.target.closest('.country-btn');
      if (!btn) return;
      selectCountry(btn.dataset.country);
    });

    document.getElementById('copaMobileTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.copa-stage-btn');
      if (!btn) return;
      state.copaMobileStage = btn.dataset.copaStage;
      renderCopa();
    });

    window.addEventListener('DOMContentLoaded', () => {
      if (window.lucide) lucide.createIcons();
      navInit();
      renderAll();
    });
  

      let lastHydrateAt = Date.now();
      const STALE_RECHECK_AFTER_MS = 15 * 60 * 1000;
      const STALE_RECHECK_DELAY_MS = 20 * 1000;
      let staleRecheckDone = false;
      function hydrateFromApi(fresh = false) {
        lastHydrateAt = Date.now();
        const btn = document.getElementById('refreshLiveSyncBtn');
        if (btn && fresh) { btn.disabled = true; btn.textContent = 'מרענן... ⏳'; }
        // רענון "טרי" מול המקורות זמין למנהל בלבד; לגולש הכפתור טוען מחדש את הנתון המאוחסן.
        return fetch(fresh && state.isAdmin ? '/api/leagues?fresh=1&t=' + Date.now() : '/api/leagues')
        .then(r => r.ok ? r.json() : null)
        .then(payload => {
          if (!payload) {
            if (fresh) alert('סנכרון חי מול לוגליג זמין באתר המפורסם ב-Vercel (לא בתצוגת קובץ מקומי).');
            return;
          }
          if (payload.leagues) {
            Object.entries(payload.leagues).forEach(([id, liveLg]) => {
              if (!LEAGUES[id]) return;
              if (Array.isArray(liveLg.standings) && liveLg.standings.length) {
                const prevByName = new Map((LEAGUES[id].standings || []).map(s => [s.name, s]));
                LEAGUES[id].standings = liveLg.standings.map(s => {
                  const prev = prevByName.get(s.name);
                  if (prev && s.gp > 0 && (s.pf === 0 && s.pa === 0) && prev.pf > 0) {
                    return { ...s, pf: prev.pf, pa: prev.pa };
                  }
                  return s;
                });
              }
              if (Array.isArray(liveLg.results) && liveLg.results.length) {
                const prevByKey = new Map();
                (LEAGUES[id].results || []).forEach(g => {
                  prevByKey.set(`${g.home}|${g.away}|${g.date}`, g);
                });
                const seenLiveKeys = new Set();
                const validLiveRes = liveLg.results.filter(g => g.home && g.away && g.away !== 'למשחק' && g.home !== 'למשחק');
                const mergedResults = validLiveRes.map(g => {
                  const k = `${g.home}|${g.away}|${g.date}`;
                  seenLiveKeys.add(k);
                  const prev = prevByKey.get(k);
                  return {
                    ...g,
                    qHome: g.qHome || (prev && prev.qHome) || null,
                    qAway: g.qAway || (prev && prev.qAway) || null,
                    videoUrl: g.videoUrl || (prev && prev.videoUrl) || undefined
                  };
                });
                prevByKey.forEach((prev, k) => {
                  if (!seenLiveKeys.has(k) && prev.source && prev.source.includes('מאומת')) {
                    mergedResults.unshift(prev);
                  }
                });
                LEAGUES[id].results = mergedResults;
              }
              if (Array.isArray(liveLg.upcoming) && liveLg.upcoming.length) {
                const validUp = liveLg.upcoming.filter(u => u.home && u.away && u.away !== 'למשחק' && u.home !== 'למשחק' && !/^(ליגת העל|ליגה לאומית א|לאומית ב)$/.test(u.away));
                if (validUp.length) {
                  const playedKeys = new Set((LEAGUES[id].results || []).map(r => `${r.home}|${r.away}|${r.date}`));
                  LEAGUES[id].upcoming = validUp.filter(u => !playedKeys.has(`${u.home}|${u.away}|${u.date}`));
                }
              }
              if (liveLg.lastSync) LEAGUES[id].lastSync = liveLg.lastSync;
              LEAGUES[id].live = true;
              LEAGUES[id].updatedAt = liveLg.updatedAt || payload.syncedAt || null;
              LEAGUES[id].stale = !!liveLg.stale;
              LEAGUES[id].manualResults = liveLg.manualResults || 0;
            });
          }
          if (payload.teamRosters && typeof payload.teamRosters === 'object') {
            Object.entries(payload.teamRosters).forEach(([teamName, players]) => {
              if (Array.isArray(players) && players.length) {
                LIVE_TEAM_ROSTERS[teamName] = mergeRosterLists(LIVE_TEAM_ROSTERS[teamName] || [], players);
              }
            });
          }
          if (payload.teamLogos && typeof payload.teamLogos === 'object') {
            Object.entries(payload.teamLogos).forEach(([teamName, logoUrl]) => {
              if (!logoUrl) return;
              const existingKey = Object.keys(TEAM_LOGOS).find(k => k.trim().toLowerCase() === teamName.trim().toLowerCase());
              if (!existingKey) {
                TEAM_LOGOS[teamName] = logoUrl;
              } else if (!/^1575/.test(state.leagueId) && !TEAM_LOGOS[existingKey]) {
                TEAM_LOGOS[existingKey] = logoUrl;
              }
            });
          }
          if (payload.videosByMatchKey && typeof payload.videosByMatchKey === 'object') {
            Object.values(LEAGUES).forEach(lg => {
              (lg.results || []).forEach(g => {
                const k = `${g.home}|${g.away}|${g.date}`;
                if (!g.videoUrl && payload.videosByMatchKey[k]) g.videoUrl = payload.videosByMatchKey[k];
              });
            });
          }
          if (Array.isArray(payload.discoveredFeed) && payload.discoveredFeed.length) {
            const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/[-_./,:|()]/g, ' ').replace(/\s+/g, ' ').trim();
            const ALIASES = {
              'bsr amiab albacete': ['albacete'], 'cd ilunion': ['ilunion'], 'amivel reyes gutierrez': ['amivel'],
              'bbk bilbao bsr': ['bilbao', 'bidaideak'], 'fundacion aliados': ['aliados', 'valladolid'],
              'econy gran canaria': ['econy'], 'menarini joventut': ['joventut'], 'mideba extremadura': ['mideba'],
              'rsb thuringia bulls': ['thuringia', 'bulls'], 'rsv lahn dill': ['lahn dill', 'lahndill'],
              'spinto munsterland': ['munsterland'], 'hannover united': ['hannover'],
              'doneck dolphins trier': ['trier', 'dolphins'], 'rb zwickau e v': ['zwickau'],
              'rhine river rhinos': ['rhinos', 'wiesbaden'], 'rbc koln 99ers': ['koln', 'koeln', '99ers'],
              'rbb munchen iguanas': ['munchen', 'munich', 'iguanas'], 'asinara waves e ambiente': ['asinara'],
              'unipol briantea 84 ets': ['briantea', 'cantu'], 'dinamo lab arl banco di sardegna': ['dinamo', 'sassari'],
              's stefano kos group': ['stefano', 's stefano'], 'crich pdm treviso': ['treviso', 'trevso', 'pdm'],
              'deco amicacci abruzzo': ['amicacci', 'giulianova'], 'padova millennium basket': ['padova', 'millennium'],
              'menarini volpi rosse': ['volpi rosse', 'volpi', 'menarini', 'firenze', 'vr firenze'], 'vumbaca mobility solutions rc': ['vumbaca', 'reggio', 'calabria'],
              'special bergamo sport montello': ['bergamo', 'montello', 'sbs'],
              'galatasaray': ['galatasaray'], 'fenerbahce': ['fenerbahce'], 'besiktas': ['besiktas'], 'amedspor': ['amed'],
              'pamukkale': ['pamukkale'], 'kktc vakiflar': ['kktc', 'vakiflar'], 'bagcilar': ['bagcilar'], 'iskenderun': ['iskenderun'],
              'sanliurfa': ['urfa'], 'gazisehir gaziantep': ['gazisehir', 'gaziantep'], 'ordu': ['ordu'], 'izmir bsb': ['izmir'],
              'karabuk demir kartal': ['karabuk'], 'tsk rehabilitasyon': ['tsk', 't s k']
            };
            const hasTeam = (team, nt) => {
              const a = ALIASES[norm(team)];
              return a ? a.some(x => nt.includes(x)) : false;
            };
            // שורת FIPIC של משחק שטרם שוחק מסומנת "- : -" (ובדרך כלל DIRETTA TV); זה קישור למשחק קרוב ולא שידור חוזר.
            const isPendingRow = t => /(^|\s)-\s:\s-(\s|$)/.test(String(t || ''));
            // משחקים שנגמרו: אין כאן התאמה לפי שמות קבוצות בלבד. שתי קבוצות נפגשות פעמיים בעונה, ובפיד יש גם עונה קודמת,
            // גביע וקליפים, ולכן ההתאמה נעשית רק בשרת (תאריך, סדר בית-חוץ, סרטון אחד למשחק) וחוזרת ב-videosByMatchKey.

            // משחקים קרובים בליגות אירופה: מחברים קישור שידור מהפיד גם כשהמשחק מגיע מהנתונים המובנים בדף.
            // הכללים זהים לשרת: שתי קבוצות נפגשות פעמיים בעונה, ולכן לא מדביקים שידור חוזר של המפגש הקודם.
            const DAY_MS = 86400000;
            const nowD = new Date();
            const todayUtc = Date.UTC(nowD.getUTCFullYear(), nowD.getUTCMonth(), nowD.getUTCDate());
            const dayOf = d => {
              const m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(String(d || ''));
              return m ? Date.UTC(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
            };
            const dateRel = (title, gameDate) => {
              const g = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(String(gameDate || ''));
              if (!g) return 'none';
              const gy = g[3].length === 2 ? 2000 + Number(g[3]) : Number(g[3]);
              let seen = false;
              const re = /(?<!\d)(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?(?!\d)/g;
              let m;
              while ((m = re.exec(String(title || ''))) !== null) {
                const d = Number(m[1]), mo = Number(m[2]);
                if (d < 1 || d > 31 || mo < 1 || mo > 12) continue;
                seen = true;
                // תאריך עם שנה אחרת (21.11.2025 מול משחק ב-2026) הוא של עונה אחרת
                const ty = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : gy;
                if (d === Number(g[1]) && mo === Number(g[2]) && ty === gy) return 'match';
              }
              return seen ? 'other' : 'none';
            };
            // קליפים, תקצירים וגביע אינם שידור של משחק הליגה (אותה רשימה כמו בשרת)
            const isFullMatchTitle = t => !['highlight', 'gala', 'trailer', '90 sekunden', 'pk:', 'pressekonferenz', 'interview', 'anthem', 'presentation',
              'playoftheday', 'play of the day', 'recap', 'pokal', 'coppa', 'ampute', 'ampüte', 'futbol'].some(r => String(t || '').toLowerCase().replace(/galatasaray/g, ' ').includes(r));
            // המיקום של הקבוצה בכותרת: בכותרת "בית נגד חוץ" הפוכה מהמשחק מדובר במפגש השני של אותן קבוצות
            const teamIdx = (team, nt) => {
              const a = ALIASES[norm(team)];
              if (!a) return -1;
              const idx = a.map(x => nt.indexOf(x)).filter(i => i >= 0);
              return idx.length ? Math.min(...idx) : -1;
            };
            const isReplayTitle = t => /RIVEDI/i.test(String(t || '')) || /(^|\s)\d{1,3}\s:\s\d{1,3}(\s|$)/.test(String(t || ''));
            const takenUrls = new Set();
            Object.values(LEAGUES).forEach(lg => (lg.results || []).forEach(g => { if (g.videoUrl) takenUrls.add(g.videoUrl); }));
            ['ES_SL', 'IT_SA', 'DE_RBBL1', 'TR_SL'].forEach(id => {
              const lg = LEAGUES[id];
              if (!lg) return;
              const pairKey = (a, b) => [norm(a), norm(b)].sort().join('|');
              const played = new Set((lg.results || []).map(r => pairKey(r.home, r.away)));
              const pairCount = new Map();
              [...(lg.results || []), ...(lg.upcoming || [])].forEach(r => pairCount.set(pairKey(r.home, r.away), (pairCount.get(pairKey(r.home, r.away)) || 0) + 1));
              (lg.upcoming || []).forEach(g => {
                if (g.videoUrl) { takenUrls.add(g.videoUrl); return; }
                const gd = dayOf(g.date);
                if (gd === null) return;
                const ahead = (gd - todayUtc) / DAY_MS;
                let best = null;
                for (const v of payload.discoveredFeed) {
                  if (!v || !v.url || takenUrls.has(v.url) || isReplayTitle(v.title)) continue;
                  const nt = norm(v.title);
                  if (!hasTeam(g.home, nt) || !hasTeam(g.away, nt)) continue;
                  if (!isFullMatchTitle(v.title)) continue;
                  if ((pairCount.get(pairKey(g.home, g.away)) || 1) > 1) {
                    const ih = teamIdx(g.home, nt), ia = teamIdx(g.away, nt);
                    if (ih >= 0 && ia >= 0 && ih > ia) continue;
                  }
                  const rel = dateRel(v.title, g.date);
                  if (rel === 'other') continue;
                  let score = 0;
                  if (isPendingRow(v.title)) {
                    // שורת FIPIC של משחק שעוד לא שוחק: הקבוצות, ובדרך כלל גם שעת המשחק, מופיעות בה
                    if (ahead < -1 || ahead > 3) continue;
                    const tm = /(^|\s)(\d{1,2}:\d{2})(\s|$)/.exec(String(v.title));
                    if (tm && g.time && tm[2].padStart(5, '0') !== String(g.time).padStart(5, '0')) continue;
                    score = 2000;
                  } else if (rel === 'match') {
                    if (ahead > 30 || ahead < -2) continue;
                    score = 1000;
                  } else {
                    if (ahead < -2 || ahead > 3) continue;
                    if (v.publishedAt) {
                      const pub = Date.parse(v.publishedAt);
                      if (Number.isNaN(pub) || pub < gd - 7 * DAY_MS || pub > gd + DAY_MS) continue;
                      score = pub / DAY_MS;
                    } else if (played.has(pairKey(g.home, g.away))) {
                      continue;
                    }
                  }
                  if (v.durationSec < 1800) score -= 1000000;   // קטע קצר רק אם אין שידור אחר (כמו בשרת)
                  if (!best || score > best.score) best = { url: v.url, score };
                }
                if (best) { g.videoUrl = best.url; takenUrls.add(best.url); }
              });
            });
          }
          if (payload.videos) {
            state.customVideos = { ...payload.videos, ...state.customVideos };
          }
          renderAll();
          if (!applyPendingDeepLink()) rejumpCalendarIfRecent();
        })
        .catch(() => {})
        .then(() => {
          // ה-CDN הגיש עותק ישן (אחרי תקופה בלי כניסות) ומרענן אותו ברקע: בקשה אחת נוספת בעוד כמה שניות
          if (fresh || staleRecheckDone) return;
          const ages = Object.values(LEAGUES).filter(l => l.live && l.updatedAt && !l.stale && l.country).map(l => Date.now() - Date.parse(l.updatedAt));
          if (ages.length && Math.max(...ages) > STALE_RECHECK_AFTER_MS) {
            staleRecheckDone = true;
            setTimeout(() => hydrateFromApi(false), STALE_RECHECK_DELAY_MS);
          }
        })
        .finally(() => {
          if (!hydrateSettled) { hydrateSettled = true; renderFreshness(); }
          const btn = document.getElementById('refreshLiveSyncBtn');
          if (btn) { btn.disabled = false; btn.textContent = '🔄 רענן נתונים'; }
        });
      }
      hydrateFromApi(false);
      document.getElementById('refreshLiveSyncBtn')?.addEventListener('click', () => hydrateFromApi(true));

      // ---- מצב מקורות (מנהל) ----
      function sourcesTableHtml(h) {
        if (!h || !Array.isArray(h.leagues)) return '<p class="text-slate-500">לא ניתן לטעון את מצב המקורות.</p>';
        const rows = h.leagues.map(l => {
          const badge = !l.lastOkAt
            ? '<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-extrabold text-[11px]">אין נתונים עדיין</span>'
            : l.ok && !l.failingNow
              ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">תקין</span>'
              : l.ok
                ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[11px]">נכשל עכשיו, מוצג עותק אחרון</span>'
                : '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[11px]">לא מתעדכן</span>';
          const counts = l.counts ? `${l.counts.standings} קבוצות · ${l.counts.results} תוצאות · ${l.counts.upcoming} קרובים` : '';
          const fail = l.lastFailAt ? `<div class="text-[11px] text-rose-700 mt-0.5">כשל אחרון ${esc(dateTimeHe(l.lastFailAt))}: ${esc(l.lastFailReason || '')}</div>` : '';
          return `<div class="py-2.5 border-b border-slate-100 last:border-b-0">
            <div class="flex items-center justify-between gap-2"><span class="font-black text-slate-900">${esc(l.name)}</span>${badge}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">${l.lastOkAt ? `נמשך בהצלחה ${esc(relativeTimeHe(l.lastOkAt))}` : ''}${l.changedAt ? ` · השתנה לאחרונה ${esc(dateTimeHe(l.changedAt))}` : ''}</div>
            ${counts ? `<div class="text-[11px] text-slate-500 tabular-nums">${esc(counts)}</div>` : ''}
            ${fail}
          </div>`;
        }).join('');
        const head = h.configured === false
          ? '<p class="text-[12px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 mb-2">השמירה המרכזית (Upstash Redis) לא מחוברת, ולכן אין עותק אחרון ואין היסטוריה.</p>'
          : `<p class="text-[12px] text-slate-500 mb-2">עונה ${esc(h.season || '')} · מקור שלא נמשך בהצלחה ${esc(h.maxAgeHours || 30)} שעות מסומן "לא מתעדכן", והבדיקה היומית שולחת עליו מייל.</p>`;
        return head + rows;
      }
      async function openSourcesModal() {
        const modal = document.getElementById('sourcesModal');
        const body = document.getElementById('sourcesModalBody');
        body.innerHTML = '<p class="text-slate-500">טוען…</p>';
        modal.classList.remove('hidden');
        try {
          const r = await fetch('/api/health', { cache: 'no-store' });
          body.innerHTML = sourcesTableHtml(r.ok ? await r.json() : null);
        } catch (e) {
          body.innerHTML = sourcesTableHtml(null);
        }
      }
      document.getElementById('footerSourcesBtn')?.addEventListener('click', openSourcesModal);
      document.getElementById('sourcesModal')?.addEventListener('click', e => {
        if (e.target.id === 'sourcesModal' || e.target.closest('[data-close-sources]')) document.getElementById('sourcesModal').classList.add('hidden');
      });

      // חזרה לאפליקציה אחרי זמן (מסך הבית / החלפת אפליקציה): מרעננים את הנתונים
      const RESUME_REFRESH_MS = 60 * 1000;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastHydrateAt > RESUME_REFRESH_MS) hydrateFromApi(false);
      });
      window.addEventListener('pageshow', e => {
        if (e.persisted && Date.now() - lastHydrateAt > RESUME_REFRESH_MS) hydrateFromApi(false);
      });

      // רענון בגרירה מלמעלה (טלפון): גוררים מהראש ומשחררים
      (function initPullToRefresh() {
        const ind = document.getElementById('ptrIndicator');
        if (!ind) return;
        const THRESHOLD = 72;
        let startY = 0, startX = 0, dy = 0, tracking = false, busy = false;
        const label = ind.querySelector('[data-ptr-label]');
        const setPull = (px, text) => {
          ind.style.opacity = px > 6 ? '1' : '0';
          ind.style.transform = `translateY(${Math.min(px, 110) * 0.55}px)`;
          if (text) label.textContent = text;
        };
        const reset = () => { ind.style.transition = 'transform .2s ease, opacity .2s ease'; setPull(0); dy = 0; tracking = false; };
        document.addEventListener('touchstart', e => {
          tracking = false;
          if (busy || !isMobile() || e.touches.length !== 1 || window.scrollY > 0 || sheetIsOpen || !msEl.root.classList.contains('hidden')) return;
          if (e.target.closest && e.target.closest('.overflow-x-auto, .overflow-y-auto, #mobileSheetRoot, #mobileSearch, select, input, textarea')) return;
          startY = e.touches[0].clientY; startX = e.touches[0].clientX; dy = 0; tracking = true;
          ind.style.transition = 'none';
        }, { passive: true });
        document.addEventListener('touchmove', e => {
          if (!tracking) return;
          const t = e.touches[0];
          dy = t.clientY - startY;
          if (window.scrollY > 0 || dy <= 0 || Math.abs(t.clientX - startX) > dy) { if (dy <= 0 || window.scrollY > 0) reset(); return; }
          setPull(dy, dy >= THRESHOLD ? 'שחררו לרענון' : 'משכו לרענון');
        }, { passive: true });
        const end = () => {
          if (!tracking) return;
          if (dy >= THRESHOLD) {
            busy = true;
            ind.style.transition = 'transform .2s ease';
            setPull(THRESHOLD, 'מרענן…');
            Promise.resolve(hydrateFromApi(false)).finally(() => {
              label.textContent = 'עודכן ✓';
              setTimeout(() => { busy = false; reset(); }, 600);
            });
          } else reset();
          tracking = false;
        };
        document.addEventListener('touchend', end, { passive: true });
        document.addEventListener('touchcancel', reset, { passive: true });
      })();

      // service worker: פתיחה מהירה וגם בלי חיבור (רק ב-https או ב-localhost)
      if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
        window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
      }

      // Check server-side admin session & wire footer login/logout button
      // Hydrate central scoresheets, videos & rosters for all visitors
      fetch('/api/portal-data')
        .then(r => r.ok ? r.json() : null)
        .then(pd => {
          if (!pd) return;
          if (typeof pd.configured === 'boolean') CENTRAL_STORE_CONFIGURED = pd.configured;
          if (pd.scoresheets && typeof pd.scoresheets === 'object') {
            CENTRAL_SCORESHEETS = pd.scoresheets;
          }
          if (pd.rosters && typeof pd.rosters === 'object') {
            CENTRAL_ROSTERS = pd.rosters;
          }
          if (pd.cup && typeof pd.cup === 'object') CUP_RESULTS = pd.cup;
          if (pd.videos && typeof pd.videos === 'object') {
            CENTRAL_VIDEOS = pd.videos;
            state.customVideos = { ...state.customVideos, ...pd.videos };
          }
          syncLocalToCentralIfAdmin();
          updateAdminUiBadge();
          renderAll();
          if (state.activeMatchId) openMatchCenter(state.activeMatchId, state.activeMatchLeagueId);
        })
        .catch(() => {});

      fetch('/api/admin-auth')
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d && typeof d.isAdmin === 'boolean') {
            state.isAdmin = d.isAdmin;
            updateAdminUiBadge();
            syncLocalToCentralIfAdmin();
            renderAll();
          }
        })
        .catch(() => {});

      document.getElementById('footerAdminBtn')?.addEventListener('click', async () => {
        if (state.isAdmin) {
          await fetch('/api/admin-auth', { method: 'DELETE' }).catch(() => {});
          state.isAdmin = false;
          updateAdminUiBadge();
          renderAll();
          if (state.activeMatchId) openMatchCenter(state.activeMatchId, state.activeMatchLeagueId);
          return;
        }
        const code = window.prompt('הזן קוד ניהול:');
        if (!code) return;
        try {
          const res = await fetch('/api/admin-auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code.trim() })
          });
          if (!res.ok) { alert(await adminAuthError(res)); return; }
          state.isAdmin = true;
          updateAdminUiBadge();
          renderAll();
          if (state.activeMatchId) openMatchCenter(state.activeMatchId, state.activeMatchLeagueId);
          cleanupLegacyDecodedRosters();
        } catch {
          alert('אימות מנהל זמין רק באתר המפורסם ב-Vercel.');
        }
      });
