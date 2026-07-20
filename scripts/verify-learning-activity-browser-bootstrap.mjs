/* ── verify-learning-activity-browser-bootstrap.mjs ──
 * 浏览器 bootstrap 自动检查（不能代替真实浏览器验收）：
 * 1. index.html 中存在 Ledger script
 * 2. Ledger 在 store.js 之后
 * 3. Ledger 在 runtime-progress-summary.js 之前
 * 4. Ledger 在 app.js 之前
 * 5. Ledger 文件可被 Node 读取
 * 6. Ledger 文件不是 HTML 内容
 * 7. 在最小 window/document/STORE/CustomEvent/setInterval 沙盒中执行后 window.LearningActivityLedger 存在
 * 8. API 至少包含：startActivity / stopActivity / markInteraction / getSummary / getCurrentSession
 * 9. 脚本执行过程中没有未捕获异常
 */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

let total = 0;
let passed = 0;
const failed = [];

function check(num, ok, desc) {
  total++;
  if (ok) {
    passed++;
    console.log(`  PASS  ${num}: ${desc}`);
  } else {
    failed.push(`  FAIL  ${num}: ${desc}`);
    console.log(`  FAIL  ${num}: ${desc}`);
  }
}

function read(rel) {
  return readFileSync(join(root, rel), "utf-8");
}

console.log("=== verify-learning-activity-browser-bootstrap.mjs ===\n");

/* ── 1. index.html 中存在 Ledger script ── */
const indexHtml = read("index.html");
const ledgerScriptRe = /<script\s+src=["'][^"']*learning-activity-ledger\.js[^"']*["']/;
check(1, ledgerScriptRe.test(indexHtml), "index.html 中存在 learning-activity-ledger.js script 标签");

/* ── 提取所有 script src 行号，用于顺序检查 ── */
const scriptLines = [];
const lines = indexHtml.split(/\r?\n/);
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/<script\s+src=["']([^"']+)["']/);
  if (m) {
    scriptLines.push({ line: i + 1, src: m[1] });
  }
}

function findScriptLine(keyword) {
  for (const entry of scriptLines) {
    if (entry.src.includes(keyword)) return entry.line;
  }
  return -1;
}

const storeLine = findScriptLine("store.js");
const ledgerLine = findScriptLine("learning-activity-ledger.js");
const summaryLine = findScriptLine("runtime-progress-summary.js");
const appLine = findScriptLine("app.js");

/* ── 2. Ledger 在 store.js 之后 ── */
check(2,
  storeLine > 0 && ledgerLine > 0 && ledgerLine > storeLine,
  `Ledger 在 store.js 之后 (store:${storeLine}, ledger:${ledgerLine})`);

/* ── 3. Ledger 在 runtime-progress-summary.js 之前 ── */
check(3,
  ledgerLine > 0 && summaryLine > 0 && ledgerLine < summaryLine,
  `Ledger 在 runtime-progress-summary.js 之前 (ledger:${ledgerLine}, summary:${summaryLine})`);

/* ── 4. Ledger 在 app.js 之前 ── */
check(4,
  ledgerLine > 0 && appLine > 0 && ledgerLine < appLine,
  `Ledger 在 app.js 之前 (ledger:${ledgerLine}, app:${appLine})`);

/* ── 5. Ledger 文件可被 Node 读取 ── */
const ledgerPath = "js/system/learning-activity-ledger.js";
check(5, existsSync(join(root, ledgerPath)), "Ledger 文件可被 Node 读取");

/* ── 6. Ledger 文件不是 HTML 内容 ── */
const ledgerSource = read(ledgerPath);
const isHtml = /^\s*<!doctype html|^\s*<html|^\s*<head|^\s*<body/i.test(ledgerSource.trim().slice(0, 200));
check(6, !isHtml && ledgerSource.includes("LearningActivityLedger"), "Ledger 文件不是 HTML 内容");

/* ── 7. 在最小沙盒中执行后 window.LearningActivityLedger 存在 ──
 * 8. API 至少包含所需方法
 * 9. 脚本执行过程中没有未捕获异常 */
let sandboxOk = false;
let apiOk = false;
let noException = false;
let ledgerApi = null;

try {
  const store = {
    KEYS: { ACTIVITY_LEDGER: "yks_learning_activity_ledger_v1" },
    _data: {},
    getJSON(key, fallback) {
      if (key in this._data) return JSON.parse(this._data[key]);
      return fallback;
    },
    setJSON(key, value) {
      this._data[key] = JSON.stringify(value);
      return true;
    },
    remove(key) {
      delete this._data[key];
    }
  };

  const listeners = {};
  const fakeDocument = {
    hidden: false,
    visibilityState: "visible",
    addEventListener(type, handler) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(handler);
    },
    removeEventListener() {},
    hasFocus: () => true
  };

  const fakeWindow = {
    STORE: store,
    document: fakeDocument,
    CustomEvent: function (type, opts) {
      return { type, detail: (opts && opts.detail) || {} };
    },
    dispatchEvent() {},
    addEventListener(type, handler) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(handler);
    },
    removeEventListener() {}
  };

  const sandbox = {
    window: fakeWindow,
    document: fakeDocument,
    console,
    setTimeout,
    clearTimeout,
    setInterval: function () { return 0; },
    clearInterval: function () {},
    Date,
    CustomEvent: fakeWindow.CustomEvent
  };
  sandbox.global = sandbox;

  vm.createContext(sandbox);
  vm.runInContext(ledgerSource, sandbox);

  noException = true;
  const ledger = sandbox.window && sandbox.window.LearningActivityLedger;
  sandboxOk = typeof ledger === "object" && ledger !== null;

  if (sandboxOk) {
    ledgerApi = ledger;
    const requiredApis = ["startActivity", "stopActivity", "markInteraction", "getSummary", "getCurrentSession"];
    apiOk = requiredApis.every(function (name) {
      return typeof ledger[name] === "function";
    });
  }
} catch (e) {
  noException = false;
  console.log("  [debug] sandbox exception:", e && e.message);
}

check(7, sandboxOk, "在最小沙盒中执行后 window.LearningActivityLedger 存在");
check(8, apiOk, "API 至少包含 startActivity/stopActivity/markInteraction/getSummary/getCurrentSession");
check(9, noException, "脚本执行过程中没有未捕获异常");

/* ── 汇总 ── */
console.log("");
console.log(`Total: ${total}  |  Passed: ${passed}  |  Failed: ${failed.length}`);
if (failed.length > 0) {
  console.log("");
  failed.forEach(function (line) { console.log(line); });
  process.exit(1);
}
console.log("All browser bootstrap checks passed");
process.exit(0);
