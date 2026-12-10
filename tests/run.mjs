// מריץ את כל הבדיקות (קבצי *.test.mjs / *.test.cjs בתיקייה הזו), כל אחת בתהליך נפרד, ומסכם.
// שימוש: npm test   (או node tests/run.mjs)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter(f => /\.test\.(mjs|cjs)$/.test(f)).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8" });
  const ok = r.status === 0;
  const last = (r.stdout || "").trim().split("\n").pop();
  console.log(`${ok ? "✔" : "✘"} ${f}${ok ? ` (${last})` : ""}`);
  if (!ok) {
    failed++;
    process.stdout.write(r.stdout || "");
    process.stderr.write(r.stderr || "");
  }
}
console.log(`\n${files.length - failed}/${files.length} קבצי בדיקה עברו`);
process.exit(failed ? 1 : 0);
