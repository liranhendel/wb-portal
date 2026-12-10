// טוען מודול TS מהמאגר אחרי טרנספילציה, עם מודולים מדומים במקום הייבוא של @/lib
const ts = require("typescript");
const fs = require("fs");
const path = require("path");
module.exports = function load(rel, mocks) {
  const file = path.join(__dirname, "..", "..", rel);
  const out = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const m = { exports: {} };
  const req = (name) => { if (name in mocks) return mocks[name]; return require(name); };
  new Function("require", "module", "exports", out)(req, m, m.exports);
  return m.exports;
};
