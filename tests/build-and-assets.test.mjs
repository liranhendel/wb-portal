import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const root = ROOT;
const html = fs.readFileSync(`${root}/public/portal.html`, "utf8");
const js = fs.readFileSync(`${root}/public/js/portal.js`, "utf8");
let n = 0; const t = (name, f) => { f(); n++; console.log("ok  " + name); };
t("no Tailwind CDN; compiled CSS linked after the page's own <style> (same cascade order as before)", () => {
  assert.ok(!html.includes("cdn.tailwindcss.com"));
  const style = html.indexOf("</style>"), link = html.indexOf('href="/css/tw.css?v=__TW_CSS_V__"');
  assert.ok(style > 0 && link > style && link < html.indexOf("</head>"));
});
t("page logic lives in /js/portal.js (no inline script), loaded at the end of body", () => {
  assert.ok(!/<script>\s*\n/.test(html));
  const at = html.indexOf('<script src="/js/portal.js?v=__PORTAL_JS_V__"></script>');
  assert.ok(at > html.indexOf("</footer>") && at < html.indexOf("</body>"));
  execFileSync("node", ["--check", `${root}/public/js/portal.js`]);
});
t("stamp-assets replaces both tokens with content hashes, and fails when the CSS is missing or tiny", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stamp-"));
  fs.mkdirSync(`${tmp}/public/css`, { recursive: true }); fs.mkdirSync(`${tmp}/public/js`, { recursive: true });
  fs.writeFileSync(`${tmp}/public/portal.html`, html);
  fs.writeFileSync(`${tmp}/public/js/portal.js`, js);
  assert.throws(() => execFileSync("node", [`${root}/scripts/stamp-assets.mjs`], { cwd: tmp, stdio: "pipe" }));
  fs.writeFileSync(`${tmp}/public/css/tw.css`, "x".repeat(100));
  assert.throws(() => execFileSync("node", [`${root}/scripts/stamp-assets.mjs`], { cwd: tmp, stdio: "pipe" }));
  fs.writeFileSync(`${tmp}/public/css/tw.css`, ".a{color:red}".repeat(1000));
  execFileSync("node", [`${root}/scripts/stamp-assets.mjs`], { cwd: tmp, stdio: "pipe" });
  const out = fs.readFileSync(`${tmp}/public/portal.html`, "utf8");
  assert.match(out, /\/css\/tw\.css\?v=[0-9a-f]{10}"/); assert.match(out, /\/js\/portal\.js\?v=[0-9a-f]{10}"/);
  assert.ok(!out.includes("__TW_CSS_V__") && !out.includes("__PORTAL_JS_V__"));
});
t("build runs Tailwind 3.4.17 over the page and the script before next build", () => {
  const pkg = JSON.parse(fs.readFileSync(`${root}/package.json`, "utf8"));
  assert.equal(pkg.devDependencies.tailwindcss, "3.4.17");
  assert.equal(pkg.scripts.build, "npm run build:css && node scripts/stamp-assets.mjs && next build");
  const cfg = fs.readFileSync(`${root}/tailwind.config.js`, "utf8");
  assert.ok(cfg.includes('"./public/portal.html"') && cfg.includes('"./public/js/portal.js"'));
  assert.ok(fs.readFileSync(`${root}/.gitignore`, "utf8").includes("public/css/tw.css"));
});
t("backgrounds are WebP; only the premier league one loads up front", () => {
  for (const f of ["bg-premier", "bg-leumit-a", "bg-leumit-b"]) assert.ok(fs.statSync(`${root}/public/backgrounds/${f}.webp`).size < 80 * 1024);
  assert.ok(html.includes('<img id="bg-15751" src="/backgrounds/bg-premier.webp"'));
  assert.ok(html.includes('<img id="bg-15752" data-src="/backgrounds/bg-leumit-a.webp"') && html.includes('<img id="bg-15753" data-src="/backgrounds/bg-leumit-b.webp"'));
  assert.ok(!/backgrounds\/[^"']+\.jpg/.test(html + js));
});
t("background of a league is loaded only when that league becomes active", () => {
  const i = js.indexOf("['15751', '15752', '15753'].forEach(id => {"), j = js.indexOf("});", i) + 3;
  const els = { "bg-15751": { dataset: {}, style: {}, getAttribute: () => "/x" }, "bg-15752": { dataset: { src: "/b.webp" }, style: {}, getAttribute() { return this.src || null; } }, "bg-15753": { dataset: { src: "/c.webp" }, style: {}, getAttribute() { return this.src || null; } } };
  const ctx = vm.createContext({ document: { getElementById: id => els[id] }, state: { country: "IL", leagueId: "15752" } });
  vm.runInContext(js.slice(i, j), ctx);
  assert.equal(els["bg-15752"].src, "/b.webp"); assert.equal(els["bg-15752"].style.opacity, "0.94");
  assert.equal(els["bg-15753"].src, undefined); assert.equal(els["bg-15751"].style.opacity, "0");
});
t("Loglig logos go through /_next/image; other hosts and odd ports are left alone; falls back to the original on error", () => {
  const i = js.indexOf("function optimizedLogoSrc(url)"), j = js.indexOf("function renderTeamBadge", i);
  const ctx = vm.createContext({ URL, encodeURIComponent });
  vm.runInContext(js.slice(i, j) + "\nthis.f = optimizedLogoSrc;", ctx);
  assert.equal(ctx.f("https://loglig.com/assets/teams/logo_1.png"), "/_next/image?url=https%3A%2F%2Floglig.com%2Fassets%2Fteams%2Flogo_1.png&w=128&q=80");
  assert.equal(ctx.f("https://www.loglig.com/assets/teams/a.jpg").startsWith("/_next/image?url="), true);
  assert.equal(ctx.f("https://loglig.com:2053/x.png"), "https://loglig.com:2053/x.png");
  assert.equal(ctx.f("https://www.federipic.it/a.png"), "https://www.federipic.it/a.png");
  assert.equal(ctx.f("not a url"), "not a url");
  assert.ok(js.includes(`data-orig="\${esc(safeUrl(url))}"`) && js.includes("if(this.dataset.orig&&this.src!==this.dataset.orig){this.src=this.dataset.orig}"));
  const cfg = fs.readFileSync(`${root}/next.config.ts`, "utf8");
  assert.ok(cfg.includes("minimumCacheTTL: 60 * 60 * 24 * 30") && cfg.includes('hostname: "loglig.com"'));
});
t("versioned CSS/JS are cached for a year; SW caches them and logos; SW version bumped", () => {
  const cfg = fs.readFileSync(`${root}/next.config.ts`, "utf8");
  assert.ok(cfg.includes('source: "/css/:file*"') && cfg.includes('source: "/js/:file*"') && cfg.includes("max-age=31536000, immutable"));
  const sw = fs.readFileSync(`${root}/public/sw.js`, "utf8");
  assert.ok(/const VERSION = 'v([6-9]|[1-9][0-9])';/.test(sw) && sw.includes("url.pathname.startsWith('/css/')") && sw.includes("url.pathname === '/_next/image'"));
});
t("API: CDN serves the last copy for up to a day while refreshing; feed trimmed to 14 days; client rechecks once", () => {
  assert.ok(fs.readFileSync(`${root}/app/api/leagues/route.ts`, "utf8").includes('"public, s-maxage=300, stale-while-revalidate=86400"'));
  const lp = fs.readFileSync(`${root}/lib/leaguesPayload.ts`, "utf8");
  assert.ok(lp.includes("FEED_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000") && lp.includes(".slice(0, 300)"));
  assert.ok(js.includes("staleRecheckDone = true;") && js.includes("setTimeout(() => hydrateFromApi(false), STALE_RECHECK_DELAY_MS);"));
});
console.log(n + " passed");
