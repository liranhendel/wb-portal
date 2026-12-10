import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const i = src.indexOf("const INSTALL_KEY"), j = src.indexOf("sheetEl.body.addEventListener('change'", i);
assert.ok(i > 0 && j > i);
const code = src.slice(i, j);

function mk({ ua = "Mozilla/5.0 (Linux; Android 14) Chrome/120", mobile = true, standalone = false, platform = "Linux armv8l", touch = 5, store = {}, visible = "visible" } = {}) {
  const listeners = {};
  const els = {};
  const el = id => (els[id] ??= { id, cls: new Set(["hidden"]), style: {}, listeners: {}, offsetHeight: 57,
    classList: { toggle(c, on) { on ? els[id].cls.add(c) : els[id].cls.delete(c); }, contains: c => els[id].cls.has(c), add: c => els[id].cls.add(c), remove: c => els[id].cls.delete(c) },
    addEventListener(t, f) { els[id].listeners[t] = f; }, querySelector: () => null });
  const timers = [];
  const rootCls = new Set();
  const sheet = { opens: [], closes: 0 };
  const ctx = vm.createContext({
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    matchMedia: q => ({ matches: q.includes("standalone") ? standalone : false }),
    navigator: { userAgent: ua, platform, maxTouchPoints: touch, standalone: undefined },
    window: { addEventListener: (t, f) => { (listeners[t] ??= []).push(f); } },
    document: { getElementById: el, documentElement: { classList: { toggle(c, on) { on ? rootCls.add(c) : rootCls.delete(c); } } }, activeElement: null, visibilityState: visible },
    performance: { now: () => 100 },
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    isMobile: () => mobile,
    sheetIsOpen: false,
    msEl: { root: { classList: { contains: () => true } } },
    sheetEl: { body: { querySelector: () => null } },
    openSheet: (t, h) => { sheet.opens.push({ t, h }); ctx.sheetIsOpen = true; },
    closeSheet: () => { sheet.closes++; ctx.sheetIsOpen = false; },
    console, Date, JSON, Promise, Number, Object, RegExp,
  });
  vm.runInContext(code + "\nthis.__a = { installUi, get deferred() { return deferredInstall; }, set deferred(v) { deferredInstall = v; }, canOfferInstall, installBarWanted, refreshInstallUi, startInstall, tryInstallPopup, queueInstallPopup, showInstallPopup, installSnoozed, readInstallState, isInAppBrowser, isIOS };", ctx);
  const fire = (t, ev) => (listeners[t] || []).forEach(f => f(ev));
  return { ctx, a: ctx.__a, els, el, timers, rootCls, sheet, store, fire };
}
const fakeEvent = (outcome = "accepted") => { const e = { prevented: false, prompted: 0, preventDefault() { e.prevented = true; }, prompt() { e.prompted++; }, userChoice: Promise.resolve({ outcome }) }; return e; };
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };

await t("android, no event yet: nothing is offered", () => {
  const h = mk(); h.el("installBar");
  h.a.refreshInstallUi();
  assert.equal(h.a.canOfferInstall(), false);
  assert.ok(h.el("installBar").cls.has("hidden"));
});
await t("android: beforeinstallprompt shows the bar, queues the popup, and prevents the mini-infobar", () => {
  const h = mk(); h.el("installBar"); const ev = fakeEvent();
  h.fire("beforeinstallprompt", ev);
  assert.ok(ev.prevented);
  assert.ok(!h.el("installBar").cls.has("hidden"));
  assert.ok(h.rootCls.has("install-bar-on"));
  assert.equal(h.el("installBar").style.bottom, "65px", "nav height + 8");
  assert.equal(h.timers.length, 1);
  assert.ok(h.timers[0].ms >= 1500 && h.timers[0].ms <= 7000);
});
await t("bar button prompts the saved event once; accepted marks it done and hides the bar", async () => {
  const h = mk(); h.el("installBar"); const ev = fakeEvent("accepted");
  h.fire("beforeinstallprompt", ev);
  h.a.startInstall();
  assert.equal(ev.prompted, 1);
  assert.equal(h.a.deferred, null);
  await new Promise(r => setImmediate(r));
  assert.equal(JSON.parse(h.store.wbp_install_v1).done, true);
  assert.ok(h.el("installBar").cls.has("hidden"));
  assert.equal(h.rootCls.has("install-bar-on"), false);
});
await t("dismissing the native prompt snoozes the bar ~3 days, not forever", async () => {
  const h = mk(); h.el("installBar"); const ev = fakeEvent("dismissed");
  h.fire("beforeinstallprompt", ev);
  h.a.startInstall();
  await new Promise(r => setImmediate(r));
  const s = JSON.parse(h.store.wbp_install_v1);
  assert.equal(s.done, undefined);
  const days = (s.bar - Date.now()) / 864e5;
  assert.ok(days > 2.9 && days <= 3.001, String(days));
  // the browser fires the event again later: still snoozed, no bar
  h.fire("beforeinstallprompt", fakeEvent());
  assert.ok(h.el("installBar").cls.has("hidden"));
});
await t("close (✕) on the bar: hidden now, snoozed 3 days, comes back after the snooze", () => {
  const h = mk(); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  h.el("installBarClose").listeners.click();
  assert.ok(h.el("installBar").cls.has("hidden"));
  assert.ok(h.a.installSnoozed("bar"));
  const s = JSON.parse(h.store.wbp_install_v1); s.bar = Date.now() - 1; h.store.wbp_install_v1 = JSON.stringify(s);
  assert.equal(h.a.installSnoozed("bar"), false);
});
await t("already installed (standalone): no bar, no popup", () => {
  const h = mk({ standalone: true }); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  assert.equal(h.a.canOfferInstall(), false);
  assert.ok(h.el("installBar").cls.has("hidden"));
  h.a.tryInstallPopup();
  assert.equal(h.sheet.opens.length, 0);
});
await t("desktop width: no bar, no popup", () => {
  const h = mk({ mobile: false }); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  assert.ok(h.el("installBar").cls.has("hidden"));
  h.a.tryInstallPopup();
  assert.equal(h.sheet.opens.length, 0);
});
await t("appinstalled: done flag set, bar hidden, event dropped", () => {
  const h = mk(); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  h.fire("appinstalled");
  assert.equal(h.a.deferred, null);
  assert.equal(JSON.parse(h.store.wbp_install_v1).done, true);
  assert.ok(h.el("installBar").cls.has("hidden"));
});
await t("uninstalled later: a new beforeinstallprompt clears the done flag", () => {
  const h = mk({ store: { wbp_install_v1: JSON.stringify({ done: true }) } }); h.el("installBar");
  assert.equal(h.a.installSnoozed("bar"), true);
  h.fire("beforeinstallprompt", fakeEvent());
  assert.equal(JSON.parse(h.store.wbp_install_v1).done, false);
  assert.ok(!h.el("installBar").cls.has("hidden"));
});
await t("popup: shows once, snoozes 14 days, never twice in the same page load", () => {
  const h = mk(); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  h.a.tryInstallPopup();
  assert.equal(h.sheet.opens.length, 1);
  assert.equal(h.sheet.opens[0].t, "התקנת האפליקציה");
  assert.ok(h.sheet.opens[0].h.includes("data-install-go") && h.sheet.opens[0].h.includes("data-install-later"));
  const days = (JSON.parse(h.store.wbp_install_v1).popup - Date.now()) / 864e5;
  assert.ok(days > 13.9 && days <= 14.001);
  h.a.tryInstallPopup(); h.a.queueInstallPopup();
  assert.equal(h.sheet.opens.length, 1);
});
await t("popup respects a previous snooze (shown 3 days ago)", () => {
  const h = mk({ store: { wbp_install_v1: JSON.stringify({ popup: Date.now() + 11 * 864e5 }) } }); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  h.a.tryInstallPopup();
  assert.equal(h.sheet.opens.length, 0);
  assert.ok(!h.el("installBar").cls.has("hidden"), "the bar is independent of the popup snooze");
});
await t("popup waits when a sheet is open or the user is typing, retries up to 3 times", () => {
  const h = mk(); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  h.ctx.sheetIsOpen = true;
  const before = h.timers.length;
  h.a.tryInstallPopup();
  assert.equal(h.sheet.opens.length, 0);
  assert.equal(h.timers.length, before + 1);
  assert.equal(h.timers.at(-1).ms, 15000);
  h.a.tryInstallPopup(); h.a.tryInstallPopup();
  const afterThree = h.timers.length;
  h.a.tryInstallPopup();
  assert.equal(h.timers.length, afterThree, "gives up after 3 retries");
  const h2 = mk(); h2.el("installBar"); h2.fire("beforeinstallprompt", fakeEvent());
  h2.ctx.document.activeElement = { tagName: "INPUT" };
  h2.a.tryInstallPopup();
  assert.equal(h2.sheet.opens.length, 0);
});
await t("iOS Safari: offered without an event; bar shows; bar button opens the instructions and snoozes 7 days", () => {
  const h = mk({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1", platform: "iPhone" }); h.el("installBar");
  h.a.refreshInstallUi();
  assert.ok(!h.el("installBar").cls.has("hidden"));
  h.a.startInstall();
  assert.equal(h.sheet.opens.length, 1);
  assert.ok(h.sheet.opens[0].h.includes("הוסף למסך הבית"));
  assert.ok(h.el("installBar").cls.has("hidden"));
  const days = (JSON.parse(h.store.wbp_install_v1).bar - Date.now()) / 864e5;
  assert.ok(days > 6.9 && days <= 7.001);
});
await t("iOS in-app browsers (Facebook, Instagram, WhatsApp) are not offered", () => {
  for (const ua of ["Mozilla/5.0 (iPhone) AppleWebKit [FBAN/FBIOS;FBAV/400]", "Mozilla/5.0 (iPhone) Instagram 300", "Mozilla/5.0 (iPhone) WhatsApp/2.23"]) {
    const h = mk({ ua, platform: "iPhone" }); h.el("installBar");
    h.a.refreshInstallUi();
    assert.equal(h.a.canOfferInstall(), false, ua);
    assert.ok(h.el("installBar").cls.has("hidden"));
  }
});
await t("iPad desktop-class Safari (MacIntel + touch) counts as iOS, desktop Mac does not", () => {
  assert.equal(mk({ ua: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", touch: 5 }).a.isIOS(), true);
  assert.equal(mk({ ua: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", touch: 0 }).a.isIOS(), false);
});
await t("corrupted or unavailable localStorage does not break anything", () => {
  const h = mk({ store: { wbp_install_v1: "{not json" } }); h.el("installBar");
  h.fire("beforeinstallprompt", fakeEvent());
  assert.ok(!h.el("installBar").cls.has("hidden"));
  const h2 = mk(); h2.el("installBar");
  h2.ctx.localStorage = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  h2.fire("beforeinstallprompt", fakeEvent());
  h2.el("installBarClose").listeners.click();
  assert.ok(h2.el("installBar").cls.has("hidden"), "closes for this page load even when it cannot be remembered");
});
console.log(n + " passed");
