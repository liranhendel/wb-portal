// מטביע בדף גרסה לפי תוכן הקבצים (?v=<hash>), כדי שדפדפן ו-service worker יטענו קובץ חדש רק כשהוא באמת השתנה.
// רץ בבנייה אחרי build:css ולפני next build. אם קובץ חסר הבנייה נכשלת, וכך לא עולה גרסה בלי עיצוב.
import { createHash } from "node:crypto";
import fs from "node:fs";

const PAGE = "public/portal.html";
const ASSETS = { __TW_CSS_V__: "public/css/tw.css", __PORTAL_JS_V__: "public/js/portal.js" };

let html = fs.readFileSync(PAGE, "utf8");
for (const [token, file] of Object.entries(ASSETS)) {
  const data = fs.readFileSync(file);
  if (file.endsWith(".css") && data.length < 5000) throw new Error(`${file} קטן מדי (${data.length} בתים): בניית Tailwind נכשלה`);
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 10);
  if (!html.includes(token)) throw new Error(`הסימן ${token} חסר ב-${PAGE}`);
  html = html.replaceAll(token, hash);
  console.log(`${file}: ${data.length} bytes, v=${hash}`);
}
fs.writeFileSync(PAGE, html);
