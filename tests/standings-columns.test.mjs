import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const html = fs.readFileSync(`${ROOT}/public/portal.html`, "utf8");
const thead = html.slice(html.indexOf('<tbody id="standingsTbody"') > 0 ? html.lastIndexOf("<thead>", html.indexOf('id="standingsTbody"')) : 0, html.indexOf('id="standingsTbody"'));
const ths = [...thead.matchAll(/<th([^>]*)>([^<]*)<\/th>/g)].map(m => ({ sort: (m[1].match(/data-sort="(\w+)"/) || [])[1] || null, label: m[2].trim() }));
const jsSrc = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const rowStart = jsSrc.indexOf("tbody.innerHTML = enriched.map");
const row = jsSrc.slice(rowStart, jsSrc.indexOf("}).join('');", rowStart));
const tds = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => m[1]);
console.log(ths.map(t => t.label).join(" | "));
// header order
assert.deepEqual(ths.map(t => t.sort), [null, null, "gp", "w", "l", "pts", "winPct", "tech", "pf", "pa", "diff", "ppg", "papg", null]);
assert.deepEqual(ths.slice(2, 6).map(t => t.label), ["מש׳", "נצ׳", "הפ׳", "נק׳"]);
// same number of cells, and each cell shows the value its header names
assert.equal(tds.length, ths.length);
const marker = [/displayRanks\[idx\]/, /renderTeamBadge/, /s\.gp\b/, /esc\(s\.w\)/, /esc\(s\.l\)/, /esc\(s\.pts\)/, /s\.winPct/, /s\.tech\b/, /s\.pf\b/, /s\.pa\b/, /s\.diff/, /s\.ppg/, /s\.papg/, /s\.form/];
marker.forEach((re, i) => assert.match(tds[i], re, `cell ${i} (${ths[i].label})`));
// visibility classes stay paired between header and cell (mobile keeps the 4 + diff)
const vis = s => (s.match(/\b(hidden|sm:table-cell|md:table-cell|lg:table-cell|xl:table-cell)\b/g) || []).join(",");
const thTags = [...thead.matchAll(/<th(\s[^>]*)?>/g)].map(m => vis(m[1] || ""));
const tdTags = [...row.matchAll(/<td([^>]*)>/g)].map(m => vis(m[1]));
assert.deepEqual(tdTags, thTags);
const mobileCols = ths.filter((t, i) => !/hidden/.test(thTags[i])).map(t => t.label);
assert.deepEqual(mobileCols, ["#", "קבוצה", "מש׳", "נצ׳", "הפ׳", "נק׳", "הפרש"]);
console.log("mobile:", mobileCols.join(" | "));
console.log("ok columns");
