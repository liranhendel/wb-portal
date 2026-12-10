import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, "");
const src = fs.readFileSync(`${ROOT}/public/js/portal.js`, "utf8");
const i = src.indexOf("const MNAV = ["), j = src.indexOf("// ---- חלון מלמטה ----", i);
assert.ok(i > 0 && j > i);
const code = src.slice(i, j);
function mk(state) {
  let renders = 0, scrolls = [];
  const ctx = vm.createContext({ state, renderAll: () => { renders++; }, window: { scrollTo: o => scrolls.push(o) }, console });
  vm.runInContext(code + "\nthis.__a = { MNAV, mobileActiveNav, goMobileTab };", ctx);
  return { a: ctx.__a, state, get renders() { return renders; }, scrolls };
}
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok  " + name); };
t("bottom nav is home, calendar, table, cup, teams (no 'more')", () => {
  const h = mk({});
  assert.deepEqual(Array.from(h.a.MNAV, i => i.id), ["home", "calendario", "clasificacion", "copa", "equipos"]);
  assert.equal(h.a.MNAV[3].label, "גביע");
  assert.equal(h.a.MNAV[3].icon, "trophy");
  assert.ok(!h.a.MNAV.some(i => i.id === "more" || i.label === "עוד"));
});
t("tapping the cup opens the cup view: tab copa, not home, detail cleared, re-render, scroll to top", () => {
  const h = mk({ mobileHome: true, mainTab: "clasificacion", detailView: { x: 1 } });
  h.a.goMobileTab("copa");
  assert.equal(h.state.mainTab, "copa");
  assert.equal(h.state.mobileHome, false);
  assert.equal(h.state.detailView, null);
  assert.equal(h.renders, 1);
  assert.deepEqual(Array.from(h.scrolls, s => s.top), [0]);
});
t("the cup tab is highlighted while it is open, and nothing is highlighted inside a detail view", () => {
  assert.equal(mk({ mainTab: "copa", mobileHome: false, detailView: null }).a.mobileActiveNav(), "copa");
  assert.equal(mk({ mainTab: "copa", mobileHome: true, detailView: null }).a.mobileActiveNav(), "home");
  assert.equal(mk({ mainTab: "copa", mobileHome: false, detailView: { x: 1 } }).a.mobileActiveNav(), null);
});
t("the other tabs are unchanged", () => {
  for (const id of ["calendario", "clasificacion", "equipos"]) {
    assert.equal(mk({ mainTab: id, mobileHome: false, detailView: null }).a.mobileActiveNav(), id);
    const h = mk({ mobileHome: true, mainTab: "clasificacion", detailView: null });
    h.a.goMobileTab(id);
    assert.equal(h.state.mainTab, id); assert.equal(h.state.mobileHome, false);
  }
  const h = mk({ mobileHome: false, mainTab: "copa", detailView: null });
  h.a.goMobileTab("home");
  assert.equal(h.state.mobileHome, true);
});
t("tapping the active tab again scrolls smoothly instead of jumping", () => {
  const h = mk({ mobileHome: false, mainTab: "copa", detailView: null });
  h.a.goMobileTab("copa");
  assert.equal(h.scrolls[0].behavior, "smooth");
});
t("source: the More sheet and its handler are gone", () => {
  assert.ok(!src.includes("openMoreSheet") && !src.includes("handleMore") && !src.includes("data-more"));
});
console.log(n + " passed");
