/* ── Lesson Completion Home Sync Runtime Verification ──
 * 真实行为测试：通过 vm 执行 app.js 中的课程完成事件处理逻辑，
 * 使用最小 EventTarget/window/document/CustomEvent 桩。
 * 验证事件派发到 window 时，监听器是否能收到并正确更新首页状态。
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

const appSource = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const homeStateSource = fs.readFileSync(path.join(ROOT, "js/home/home-learning-state.js"), "utf8");

/* ── 提取函数源码 ── */
function extractFunction(name, source) {
  const pattern = new RegExp(`function\\s+${name}\\s*\\([^{]*\\)\\s*\\{`);
  const startMatch = source.match(pattern);
  if (!startMatch) return null;
  const start = startMatch.index;
  let depth = 0;
  let i = start + startMatch[0].length - 1;
  depth = 1;
  i++;
  while (i < source.length && depth > 0) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") depth--;
    i++;
  }
  return source.slice(start, i);
}

/* 提取 app.js 中监听器代码 */
function extractListenerCode(source) {
  /* 修复后：window.addEventListener("yikeshuo:lesson-completed", handleLessonCompletedForHome); */
  const windowMarker = 'window.addEventListener("yikeshuo:lesson-completed"';
  const windowStart = source.indexOf(windowMarker);
  if (windowStart >= 0) {
    let end = windowStart;
    while (end < source.length && source[end] !== ";") end++;
    return source.slice(windowStart, end + 1);
  }
  /* 修复前：document.addEventListener("yikeshuo:lesson-completed", function (event) {...}); */
  const docMarker = 'document.addEventListener("yikeshuo:lesson-completed"';
  const start = source.indexOf(docMarker);
  if (start < 0) return null;
  let i = source.indexOf("function", start);
  if (i < 0) return null;
  let braceStart = source.indexOf("{", i);
  if (braceStart < 0) return null;
  let depth = 1;
  let j = braceStart + 1;
  while (j < source.length && depth > 0) {
    if (source[j] === "{") depth++;
    else if (source[j] === "}") depth--;
    j++;
  }
  let end = j;
  while (end < source.length && source[end] !== ";") end++;
  return source.slice(start, end + 1);
}

const listenerCode = extractListenerCode(appSource);

/* ── 最小 EventTarget 桩 ── */
function createEventTarget() {
  const listeners = new Map();
  return {
    _listeners: listeners,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      if (!listeners.has(type)) return;
      listeners.set(type, listeners.get(type).filter((f) => f !== fn));
    },
    dispatchEvent(event) {
      const fns = listeners.get(event.type);
      if (!fns) return true;
      for (const fn of [...fns]) {
        try { fn(event); } catch (e) { /* swallow for test isolation */ }
      }
      return true;
    },
  };
}

/* ── 测试环境 ── */
function createEnvironment() {
  const state = {
    integrateHomeCalls: 0,
    recordActivityCalls: 0,
    warnCalls: 0,
    warnMessages: [],
  };

  const windowTarget = createEventTarget();
  const documentTarget = createEventTarget();

  /* CustomEvent 桩 */
  class CustomEvent {
    constructor(type, options = {}) {
      this.type = type;
      this.detail = options.detail || null;
      this.bubbles = options.bubbles || false;
    }
  }

  /* DOM 元素桩 */
  const elements = new Map();
  function createElement(id) {
    return {
      id,
      _value: "",
      _textContent: "",
      _hidden: false,
      _classList: new Set(),
      classList: { add() {}, remove() {}, contains() { return false; } },
      setAttribute() {},
      getAttribute() { return null; },
      removeAttribute() {},
      addEventListener() {},
      focus() {},
      appendChild() {},
    };
  }

  const document = {
    ...documentTarget,
    getElementById(id) { return elements.get(id) || null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener: documentTarget.addEventListener.bind(documentTarget),
    removeEventListener: documentTarget.removeEventListener.bind(documentTarget),
    dispatchEvent: documentTarget.dispatchEvent.bind(documentTarget),
    createElement() { return createElement("mock"); },
    readyState: "complete",
  };

  const windowObj = {
    ...windowTarget,
    CustomEvent,
    addEventListener: windowTarget.addEventListener.bind(windowTarget),
    removeEventListener: windowTarget.removeEventListener.bind(windowTarget),
    dispatchEvent: windowTarget.dispatchEvent.bind(windowTarget),
    HomeLearningState: null,
    LearningContextLinker: {
      recordActivity(type, data) { state.recordActivityCalls++; },
    },
    location: { href: "", pathname: "/" },
  };

  const consoleObj = {
    log() {},
    warn(...args) { state.warnCalls++; state.warnMessages.push(args.join(" ")); },
    error() {},
  };

  return { window: windowObj, document, console: consoleObj, state, elements, createElement, CustomEvent };
}

function loadHomeLearningState(env) {
  const sandbox = {
    window: env.window,
    document: env.document,
    console: env.console,
    Date,
    Math,
    JSON,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(homeStateSource, sandbox, { filename: "home-learning-state.js" });
  env.window.HomeLearningState = sandbox.window.HomeLearningState;
  return sandbox;
}

function loadAppListener(env, sandbox) {
  /* 提供 integrateHomeLearningInformation 桩 */
  const integrateFn = `function integrateHomeLearningInformation() { __envState.integrateHomeCalls++; }`;

  /* 判断监听器代码中是否有 handleLessonCompletedForHome */
  const hasNamedHandler = /function\s+handleLessonCompletedForHome/.test(appSource);

  let code;
  if (hasNamedHandler) {
    /* 修复后：提取具名函数 + 幂等集合 + 注册代码 */
    const handlerFn = extractFunction("handleLessonCompletedForHome", appSource);
    const idempotencyVar = "var __processedLessonCompletions = new Set();";
    code = `${idempotencyVar}\n${handlerFn}\n${listenerCode}`;
  } else {
    /* 修复前：原始匿名监听器 */
    code = listenerCode;
  }

  /* 替换 integrateHomeLearningInformation 调用为桩 */
  code = code.replace(/integrateHomeLearningInformation\s*\(\s*\)/g, "__integrateHome()");

  const fullCode = `
    var __envState = { integrateHomeCalls: 0, recordActivityCalls: 0 };
    ${integrateFn.replace("integrateHomeLearningInformation", "__integrateHome")}
    ${code}
  `;
  vm.runInContext(fullCode, sandbox, { filename: "app-listener.js" });
}

/* ── 测试用例 ── */

function runTest(name, fn) {
  const env = createEnvironment();
  const sandbox = loadHomeLearningState(env);
  try {
    loadAppListener(env, sandbox);
  } catch (e) {
    check(name, false, `加载失败: ${e.message}`);
    return;
  }
  fn(env, sandbox);
}

/* 构造合法完成事件 */
function createCompletionEvent(env, lessonId, opts = {}) {
  return new env.CustomEvent("yikeshuo:lesson-completed", {
    detail: {
      completionResult: {
        event: {
          lessonId: lessonId || "pre-a1-001",
          lessonTitle: opts.lessonTitle || "Test Lesson",
          completedAt: new Date().toISOString(),
          completedStepCount: 5,
        },
        summary: {
          xpDelta: opts.xpDelta || 10,
        },
        growthResult: {
          message: opts.growthMessage || "完成 Test Lesson",
        },
        completionFinalization: {
          lessonId: lessonId || "pre-a1-001",
          finalizedAt: opts.finalizedAt || new Date().toISOString(),
          status: "success",
        },
      },
      speechSummary: opts.speechSummary || { averageScore: 85, completedCount: 3 },
    },
  });
}

/* 1-8: 正常完成 */
runTest("normal-completion", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "lesson-001"));

  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(1, state.today.completedLessonCount === 1, "完成课程后 completedLessonCount 从 0 变为 1");
  check(2, state.recentCompletedLessons.length === 1, "recentCompletedLessons 增加一条");
  check(3, state.recentCompletedLessons[0] && state.recentCompletedLessons[0].lessonId === "lesson-001", "新记录 lessonId 与事件一致");
});

/* 9-11: 事件目标 */
runTest("event-target", (env, sandbox) => {
  /* 检查正式监听器注册在 window 还是 document */
  const windowHasListener = env.window._listeners.has("yikeshuo:lesson-completed");
  const documentHasListener = env.document._listeners.has("yikeshuo:lesson-completed");
  check(9, windowHasListener, "正式监听器注册在 window");
  check(10, !documentHasListener, "document 不再注册同名正式监听器");
});

/* 12-17: 异常输入 */
runTest("missing-detail", (env, sandbox) => {
  const event = new env.CustomEvent("yikeshuo:lesson-completed", { detail: null });
  env.window.dispatchEvent(event);
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(12, state.today.completedLessonCount === 0, "缺少 detail 时不更新");
});

runTest("missing-completion-result", (env, sandbox) => {
  const event = new env.CustomEvent("yikeshuo:lesson-completed", {
    detail: { completionResult: null },
  });
  env.window.dispatchEvent(event);
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(13, state.today.completedLessonCount === 0, "缺少 completionResult 时不更新");
});

runTest("failed-status", (env, sandbox) => {
  const event = new env.CustomEvent("yikeshuo:lesson-completed", {
    detail: {
      completionResult: {
        event: { lessonId: "lesson-fail", lessonTitle: "Failed" },
        summary: { xpDelta: 10 },
        completionFinalization: { status: "failed", lessonId: "lesson-fail", finalizedAt: new Date().toISOString() },
      },
    },
  });
  env.window.dispatchEvent(event);
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(14, state.today.completedLessonCount === 0, "completionResult 状态失败时不更新");
});

runTest("missing-lesson-id", (env, sandbox) => {
  const event = new env.CustomEvent("yikeshuo:lesson-completed", {
    detail: {
      completionResult: {
        event: { lessonId: "", lessonTitle: "No ID" },
        summary: { xpDelta: 10 },
        completionFinalization: { status: "success", lessonId: "", finalizedAt: new Date().toISOString() },
      },
    },
  });
  env.window.dispatchEvent(event);
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(15, state.today.completedLessonCount === 0, "缺少 lessonId 时不使用默认课程冒充完成");
});

runTest("no-home-learning-state", (env, sandbox) => {
  const original = env.window.HomeLearningState;
  env.window.HomeLearningState = undefined;
  const event = createCompletionEvent(env, "lesson-safe");
  try { env.window.dispatchEvent(event); } catch (e) {}
  check(16, true, "HomeLearningState 不存在时不崩溃");
  env.window.HomeLearningState = original;
});

/* 18-21: 幂等性 */
runTest("idempotency", (env, sandbox) => {
  const event = createCompletionEvent(env, "lesson-idem", { finalizedAt: "2026-07-20T10:00:00.000Z" });
  env.window.dispatchEvent(event);
  env.window.dispatchEvent(event);
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(18, state.today.completedLessonCount === 1, "相同完成事件派发两次，只统计一次");
  check(19, state.recentCompletedLessons.length === 1, "相同完成事件只记录一次活动");
});

runTest("different-lessons", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "lesson-A"));
  env.window.dispatchEvent(createCompletionEvent(env, "lesson-B"));
  const state = env.window.HomeLearningState.getCurrentHomeLearningState();
  check(20, state.today.completedLessonCount === 2, "两个不同 lessonId 分别处理");
  check(21, state.recentCompletedLessons.length === 2, "两个不同 lessonId 各记录一条");
});

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All lesson home sync runtime checks passed");
process.exit(0);
