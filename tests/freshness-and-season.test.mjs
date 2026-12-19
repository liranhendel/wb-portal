import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
const i = src.indexOf("// ===================== עדכניות הנתונים"), j = src.indexOf("setInterval(renderFreshness", i);
assert.ok(i > 0 && j > i);
const els = { standingsFreshness: { innerHTML: "" }, calendarFreshness: { innerHTML: "" } };
let league = null;
const ctx = vm.createContext({ esc: v => String(v), getLeague: () => league, document: { getElementById: id => els[id] }, Date, Number, Math });
vm.runInContext(src.slice(i, j) + "\nthis.__f = { relativeTimeHe, leagueFreshnessHtml, renderFreshness, settle: () => { hydrateSettled = true; } };", ctx);
const F = ctx.__f;
const now = Date.parse("2026-12-10T18:30:00Z");
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };
t("relative time in Hebrew", () => {
  assert.equal(F.relativeTimeHe("2026-12-10T18:29:40Z", now), "עכשיו");
  assert.equal(F.relativeTimeHe("2026-12-10T18:22:00Z", now), "לפני 8 דק׳");
  assert.equal(F.relativeTimeHe("2026-12-10T17:20:00Z", now), "לפני שעה");
  assert.equal(F.relativeTimeHe("2026-12-10T13:30:00Z", now), "לפני 5 שעות");
  assert.match(F.relativeTimeHe("2026-12-07T10:00:00Z", now), /^ב-7\.12$/);
  assert.equal(F.relativeTimeHe("bad", now), "");
});
t("nothing is shown before the first load attempt finishes (no flash of a warning)", () => {
  assert.equal(F.leagueFreshnessHtml({ live: false, lastSync: "03/12/2026" }, now), "");
});
t("live league: 'updated N minutes ago'", () => {
  F.settle();
  assert.equal(F.leagueFreshnessHtml({ live: true, country: "DE", updatedAt: "2026-12-10T18:22:00Z" }, now), '<span class="text-slate-500">עודכן לפני 8 דק׳</span>');
  assert.equal(F.leagueFreshnessHtml({ live: true, updatedAt: "2026-12-10T18:22:00Z" }, now), '<span class="text-slate-500">עודכן לפני 8 דק׳ · מתעדכן פעם ביום, בלילה</span>', "Israeli leagues say they update once a day");
});
t("stale league from the server: warning with the time of the last good copy", () => {
  const h = F.leagueFreshnessHtml({ live: true, stale: true, updatedAt: "2026-12-10T06:00:00Z" }, now);
  assert.match(h, /המקור לא זמין כרגע\. מוצגים הנתונים האחרונים מ-/);
  assert.match(h, /10\.12/);
});
t("league not returned by the server: warning with the built-in data date", () => {
  assert.match(F.leagueFreshnessHtml({ live: false, lastSync: "03/12/2026" }, now), /אין חיבור למקור כרגע\. מוצגים נתונים שמורים מ-03\/12\/2026/);
});
t("renderFreshness fills both the standings and the calendar lines", () => {
  league = { live: true, updatedAt: new Date().toISOString() };
  F.renderFreshness();
  assert.match(els.standingsFreshness.innerHTML, /עודכן עכשיו/);
  assert.equal(els.calendarFreshness.innerHTML, els.standingsFreshness.innerHTML);
});
t("source: one SEASON constant; no hardcoded 1795 or 2026/27 left in code", () => {
  const code = src.replace(/\/\/.*$/gm, "");
  assert.equal((code.match(/1795/g) || []).length, 1);
  assert.equal((code.match(/2026\/27/g) || []).length, 1);
  assert.ok(!html.includes("seasonId=1795"));
});
t("source: hydrate marks live/updatedAt/stale and settles; admin sees the sources button", () => {
  assert.ok(src.includes("LEAGUES[id].live = true;") && src.includes("LEAGUES[id].stale = !!liveLg.stale;"));
  assert.ok(src.includes("if (!hydrateSettled) { hydrateSettled = true; renderFreshness(); }"));
  assert.ok(src.includes("document.getElementById('footerSourcesBtn')?.classList.toggle('hidden', !state.isAdmin);"));
  assert.ok(html.includes('id="sourcesModal"') && html.includes('id="standingsFreshness"') && html.includes('id="calendarFreshness"'));
});
console.log(n + " passed");
