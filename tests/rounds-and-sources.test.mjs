import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const ts = fs.readFileSync(`${ROOT}/lib/syncSources.ts`, "utf8");
const fn = (name) => { const i = ts.indexOf(`function ${name}(`); const j = ts.indexOf("\n}\n", i); return ts.slice(i, j + 2); };
const js = [fn("dmyToDay"), fn("roundsByGameDays")].join("\n")
  .replace(/\(dmy: string\): number/, "(dmy)").replace(/\(dates: string\[\]\): Map<number, number>/, "(dates)")
  .replace(/new Map<number, number>\(\)/, "new Map()").replace(/export /g, "");
const { dmyToDay, roundsByGameDays } = new Function(js + "\nreturn { dmyToDay, roundsByGameDays };")();
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };
t("Italy 2026/27 dates give one round per weekend, the postponed 07/11 game stays in round 3", () => {
  const dates = ["24/10/2026", "31/10/2026", "07/11/2026", "21/11/2026", "28/11/2026", "05/12/2026", "07/11/2026", "12/12/2026", "13/12/2026", "19/12/2026"];
  const r = roundsByGameDays(dates);
  const rd = d => r.get(dmyToDay(d));
  assert.deepEqual(["24/10/2026", "31/10/2026", "07/11/2026", "21/11/2026", "28/11/2026", "05/12/2026", "12/12/2026", "13/12/2026", "19/12/2026"].map(rd), [1, 2, 3, 4, 5, 6, 7, 7, 8]);
});
t("Saturday and Sunday of the same weekend share a round; across a year boundary works", () => {
  const r = roundsByGameDays(["27/12/2026", "28/12/2026", "09/01/2027", "10/01/2027"]);
  assert.deepEqual(["27/12/2026", "28/12/2026", "09/01/2027", "10/01/2027"].map(d => r.get(dmyToDay(d))), [1, 1, 2, 2]);
});
t("ignores bad dates", () => { assert.equal(roundsByGameDays(["", "x", "1/2/2026"]).size, 1); });
t("source: Loglig tech column is read by header, Spain has no fake 18:00, Italy rounds use game days", () => {
  assert.ok(ts.includes('iTech = col("טכני")'), "tech column read by its header in the TeamSports table");
  assert.ok(!/time: "18:00",\n\s*home,\n\s*away,/.test(ts));
  assert.ok(ts.includes("roundsByGameDays([...results, ...upcoming]"));
  assert.ok(!ts.includes("Math.ceil(results.length / 5)"));
});
console.log(n + " passed");
