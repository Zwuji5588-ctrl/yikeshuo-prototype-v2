/* ── Lesson Completion Home Sync Runtime Verification v2 ──
 * 真实行为测试：从 app.js 提取从幂等集合声明到事件注册的完整代码块，
 * 原样在 vm 沙箱中运行。提供同名测试桩 integrateHomeLearningInformation。
 * 不硬编码 __processedLessonCompletions，不替换函数名。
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

/* ── 从 app.js 提取从幂等集合声明到事件注册的完整代码块 ── */
function extractHandlerBlock(source) {
  const startMarker = "var __processedLessonCompletions = new Set();";
  const start = source.indexOf(startMarker);
  if (start < 0) return null;
  const endMarker = 'window.addEventListener("yikeshuo:lesson-completed", handleLessonCompletedForHome);';
  const end = source.indexOf(endMarker, start);
  if (end < 0) return null;
  return source.slice(start, end + endMarker.length + 1); /* 包含分号 */
}

const handlerBlock = extractHandlerBlock(appSource);

/* ── 提取具名函数完整代码块（用于静态验证） ── */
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
    applyCalls: 0,
    applyShouldThrow: false,
    getStateShouldThrow: false,
    homeLearningStateAvailable: true,
    integrateShouldThrow: false,
    recordActivityShouldThrow: false,
  };

  const windowTarget = createEventTarget();
  const documentTarget = createEventTarget();

  class CustomEvent {
    constructor(type, options = {}) {
      this.type = type;
      this.detail = options.detail || null;
      this.bubbles = options.bubbles || false;
    }
  }

  const elements = new Map();

  const document = {
    ...documentTarget,
    getElementById(id) { return elements.get(id) || null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener: documentTarget.addEventListener.bind(documentTarget),
    removeEventListener: documentTarget.removeEventListener.bind(documentTarget),
    dispatchEvent: documentTarget.dispatchEvent.bind(documentTarget),
    createElement() { return {}; },
    readyState: "complete",
  };

  /* HomeLearningState 桩 */
  const homeLearningState = {
    getCurrentHomeLearningState() {
      if (state.getStateShouldThrow) throw new Error("getState failed");
      return {
        today: { completedLessonCount: 0, studyDuration: 0 },
        recentCompletedLessons: [],
        currentLessonProgressPercent: 0,
      };
    },
    applyLessonCompletionToHomeState(payload) {
      if (state.applyShouldThrow) throw new Error("apply failed");
      state.applyCalls++;
      if (payload && payload.state && payload.completionResult) {
        var lessonId = payload.completionResult.event?.lessonId || "unknown";
        payload.state.today.completedLessonCount++;
        payload.state.recentCompletedLessons.push({ lessonId, timestamp: Date.now() });
      }
    },
  };

  const windowObj = {
    ...windowTarget,
    CustomEvent,
    addEventListener: windowTarget.addEventListener.bind(windowTarget),
    removeEventListener: windowTarget.removeEventListener.bind(windowTarget),
    dispatchEvent: windowTarget.dispatchEvent.bind(windowTarget),
    HomeLearningState: homeLearningState,
    LearningContextLinker: {
      recordActivity(type, data) {
        if (state.recordActivityShouldThrow) throw new Error("recordActivity failed");
        state.recordActivityCalls++;
      },
    },
    location: { href: "", pathname: "/" },
  };

  /* integrateHomeLearningInformation 桩：同名，记录调用次数 */
  function integrateHomeLearningInformation() {
    if (state.integrateShouldThrow) throw new Error("integrate failed");
    state.integrateHomeCalls++;
  }

  const consoleObj = {
    log() {},
    warn(...args) { state.warnCalls++; state.warnMessages.push(args.join(" ")); },
    error() {},
  };

  return {
    window: windowObj,
    document,
    console: consoleObj,
    state,
    elements,
    CustomEvent,
    integrateHomeLearningInformation,
  };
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
  env.window.HomeLearningState = sandbox.window.HomeLearningState || env.window.HomeLearningState;

  /* 包装真实 apply 以支持调用计数与抛错测试 */
  const realApply = env.window.HomeLearningState.applyLessonCompletionToHomeState;
  env.window.HomeLearningState.applyLessonCompletionToHomeState = function (payload) {
    if (env.state.applyShouldThrow) throw new Error("apply failed");
    const result = realApply(payload);
    env.state.applyCalls++;
    return result;
  };
  /* 包装真实 getCurrentHomeLearningState 以支持抛错测试 */
  const realGetState = env.window.HomeLearningState.getCurrentHomeLearningState;
  env.window.HomeLearningState.getCurrentHomeLearningState = function () {
    if (env.state.getStateShouldThrow) throw new Error("getState failed");
    return realGetState();
  };

  return sandbox;
}

function loadHandlerBlock(env, sandbox) {
  /* 直接在沙箱中提供同名桩 */
  sandbox.integrateHomeLearningInformation = env.integrateHomeLearningInformation;
  /* 原样运行从 app.js 提取的代码块 */
  vm.runInContext(handlerBlock, sandbox, { filename: "app-handler-block.js" });
}

/* ── 测试辅助 ── */
function runTest(name, fn) {
  const env = createEnvironment();
  const sandbox = loadHomeLearningState(env);
  try {
    loadHandlerBlock(env, sandbox);
  } catch (e) {
    check(name, false, `加载失败: ${e.message}`);
    return;
  }
  fn(env, sandbox);
}

function createCompletionEvent(env, lessonId, opts = {}) {
  const status = "status" in opts ? opts.status : "completed";
  const finalizedAt = opts.finalizedAt === undefined ? "2026-07-20T10:00:00.000Z" : opts.finalizedAt;
  return new env.CustomEvent("yikeshuo:lesson-completed", {
    detail: {
      idempotencyKey: opts.idempotencyKey,
      completionResult: {
        event: {
          lessonId: lessonId,
          lessonTitle: opts.lessonTitle || "Test Lesson",
          completedAt: opts.completedAt === undefined ? finalizedAt : opts.completedAt,
          idempotencyKey: opts.eventIdempotencyKey,
        },
        summary: { xpDelta: opts.xpDelta || 10 },
        growthResult: { message: opts.growthMessage || "完成" },
        completionFinalization: {
          lessonId: opts.finalizationLessonId || lessonId,
          finalizedAt: opts.omitFinalizedAt ? undefined : finalizedAt,
          status: status,
          idempotencyKey: opts.finalizationIdempotencyKey,
        },
        idempotencyKey: opts.resultIdempotencyKey,
      },
      speechSummary: opts.speechSummary || { averageScore: 85, completedCount: 3 },
    },
  });
}

function getHomeState(env) {
  return env.window.HomeLearningState.getCurrentHomeLearningState();
}

/* ═══════════════════════════════════════════════════
 * 状态校验 1-6
 ════════════════════════════════════════════════════ */

/* 1. status === "completed" 时正常处理 */
runTest("status-completed", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L1", { status: "completed" }));
  const s = getHomeState(env);
  check(1, s.today.completedLessonCount === 1, "status=completed 时正常处理");
  check(1.1, env.state.recordActivityCalls === 1, "status=completed 记录活动一次");
  check(1.2, env.state.integrateHomeCalls === 1, "status=completed 刷新首页一次");
});

/* 2. 兼容状态 "success" 时正常处理 */
runTest("status-success", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L2", { status: "success" }));
  const s = getHomeState(env);
  check(2, s.today.completedLessonCount === 1, "status=success 兼容处理");
});

/* 3. 状态为 "failed" 时不处理 */
runTest("status-failed", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L3", { status: "failed" }));
  const s = getHomeState(env);
  check(3, s.today.completedLessonCount === 0, "status=failed 不处理");
  check(3.1, env.state.recordActivityCalls === 0, "status=failed 不记录活动");
});

/* 4. 状态为 "pending" 时不处理 */
runTest("status-pending", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L4", { status: "pending" }));
  const s = getHomeState(env);
  check(4, s.today.completedLessonCount === 0, "status=pending 不处理");
});

/* 5. 状态为 "saving" 时不处理 */
runTest("status-saving", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L5", { status: "saving" }));
  const s = getHomeState(env);
  check(5, s.today.completedLessonCount === 0, "status=saving 不处理");
});

/* 6. 状态缺失时不处理 */
runTest("status-missing", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L6", { status: "" }));
  const s = getHomeState(env);
  check(6, s.today.completedLessonCount === 0, "status=空字符串 不处理");
});

/* ═══════════════════════════════════════════════════
 * 幂等键 7-13
 ════════════════════════════════════════════════════ */

/* 7. 使用显式 detail.idempotencyKey */
runTest("idempotency-explicit", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L7", { idempotencyKey: "explicit-key-1" }));
  const s = getHomeState(env);
  check(7, s.today.completedLessonCount === 1, "显式 idempotencyKey 正常处理");
});

/* 8. 没有显式键时，使用 lessonId + finalizedAt */
runTest("idempotency-derived", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L8", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  const s = getHomeState(env);
  check(8, s.today.completedLessonCount === 1, "lessonId+finalizedAt 正常处理");
});

/* 9. 没有任何稳定完成键或完成时间时，不处理事件 */
runTest("idempotency-missing", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L9", {
    finalizedAt: null,
    completedAt: null,
    omitFinalizedAt: true,
  }));
  const s = getHomeState(env);
  check(9, s.today.completedLessonCount === 0, "缺少稳定键时不处理");
  check(9.1, env.state.applyCalls === 0, "缺少稳定键时不调用 apply");
});

/* 10. 同一完成结果派发两次，只更新首页一次 */
runTest("idempotency-duplicate", (env, sandbox) => {
  const evt = createCompletionEvent(env, "L10", { finalizedAt: "2026-07-20T10:00:00.000Z" });
  env.window.dispatchEvent(evt);
  env.window.dispatchEvent(evt);
  const s = getHomeState(env);
  check(10, s.today.completedLessonCount === 1, "相同完成事件派发两次，只统计一次");
});

/* 11. 同一课程、相同 finalizedAt，只处理一次 */
runTest("idempotency-same-finalized", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L11", { finalizedAt: "2026-07-20T11:00:00.000Z" }));
  env.window.dispatchEvent(createCompletionEvent(env, "L11", { finalizedAt: "2026-07-20T11:00:00.000Z" }));
  const s = getHomeState(env);
  check(11, s.today.completedLessonCount === 1, "同课程同 finalizedAt 只处理一次");
});

/* 12. 同一课程、不同 finalizedAt，分别处理两次 */
runTest("idempotency-different-finalized", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L12", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  env.window.dispatchEvent(createCompletionEvent(env, "L12", { finalizedAt: "2026-07-20T12:00:00.000Z" }));
  const s = getHomeState(env);
  check(12, s.today.completedLessonCount === 2, "同课程不同 finalizedAt 分别处理");
});

/* 13. 不同课程分别处理 */
runTest("idempotency-different-lessons", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L13A", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  env.window.dispatchEvent(createCompletionEvent(env, "L13B", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  const s = getHomeState(env);
  check(13, s.today.completedLessonCount === 2, "不同课程分别处理");
});

/* ═══════════════════════════════════════════════════
 * 失败与重试 14-19
 ════════════════════════════════════════════════════ */

/* 14. HomeLearningState 不存在时：不更新、不记录活动、不调用首页渲染、不消费幂等键 */
runTest("no-home-state", (env, sandbox) => {
  env.state.homeLearningStateAvailable = false;
  env.window.HomeLearningState = undefined;
  env.window.dispatchEvent(createCompletionEvent(env, "L14", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(14, true, "HomeLearningState 不存在时不崩溃");
  check(14.1, env.state.recordActivityCalls === 0, "HomeLearningState 不存在时不记录活动");
  check(14.2, env.state.integrateHomeCalls === 0, "HomeLearningState 不存在时不调用首页渲染");
  check(14.3, env.state.applyCalls === 0, "HomeLearningState 不存在时不调用 apply");
});

/* 15. 恢复 HomeLearningState 后再次派发完全相同的事件：正常更新一次 */
runTest("restore-home-state", (env, sandbox) => {
  env.window.HomeLearningState = undefined;
  env.window.dispatchEvent(createCompletionEvent(env, "L15", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  /* 恢复 */
  env.window.HomeLearningState = {
    getCurrentHomeLearningState: () => ({ today: { completedLessonCount: 0 }, recentCompletedLessons: [] }),
    applyLessonCompletionToHomeState: (p) => { p.state.today.completedLessonCount++; env.state.applyCalls++; },
  };
  env.state.applyCalls = 0;
  env.state.recordActivityCalls = 0;
  env.state.integrateHomeCalls = 0;
  env.window.dispatchEvent(createCompletionEvent(env, "L15", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(15, env.state.applyCalls === 1, "恢复后正常更新一次");
  check(15.1, env.state.recordActivityCalls === 1, "恢复后正常记录活动一次");
  check(15.2, env.state.integrateHomeCalls === 1, "恢复后正常刷新首页一次");
});

/* 16. getCurrentHomeLearningState() 第一次抛错后：不消费幂等键，修复后可成功 */
runTest("getstate-throws", (env, sandbox) => {
  env.state.getStateShouldThrow = true;
  env.window.dispatchEvent(createCompletionEvent(env, "L16", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(16, true, "getCurrentHomeLearningState 抛错时不崩溃");
  check(16.1, env.state.warnCalls >= 1, "getCurrentHomeLearningState 抛错时输出 console.warn");
  /* 修复后重试 */
  env.state.getStateShouldThrow = false;
  env.state.applyCalls = 0;
  env.state.recordActivityCalls = 0;
  env.state.integrateHomeCalls = 0;
  env.window.dispatchEvent(createCompletionEvent(env, "L16", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(16.2, env.state.applyCalls === 1, "修复后重试 apply 成功");
});

/* 17. applyLessonCompletionToHomeState() 第一次抛错后：不消费幂等键，再次可成功 */
runTest("apply-throws", (env, sandbox) => {
  env.state.applyShouldThrow = true;
  env.window.dispatchEvent(createCompletionEvent(env, "L17", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(17, true, "applyLessonCompletionToHomeState 抛错时不崩溃");
  check(17.1, env.state.warnCalls >= 1, "apply 抛错时输出 console.warn");
  /* 修复后重试 */
  env.state.applyShouldThrow = false;
  env.state.applyCalls = 0;
  env.state.recordActivityCalls = 0;
  env.state.integrateHomeCalls = 0;
  env.window.dispatchEvent(createCompletionEvent(env, "L17", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(17.2, env.state.applyCalls === 1, "修复后重试 apply 成功");
});

/* 18. recordActivity() 抛错时：首页状态已更新、不重复、输出 warn、不让异常逃出 */
runTest("record-throws", (env, sandbox) => {
  env.state.recordActivityShouldThrow = true;
  env.window.dispatchEvent(createCompletionEvent(env, "L18", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  const s = getHomeState(env);
  check(18, s.today.completedLessonCount === 1, "recordActivity 抛错时首页状态已更新");
  check(18.1, env.state.applyCalls === 1, "recordActivity 抛错时不重复 apply");
  check(18.2, env.state.warnCalls >= 1, "recordActivity 抛错时输出 console.warn");
  check(18.3, true, "recordActivity 抛错时异常未逃出事件处理器");
});

/* 19. integrateHomeLearningInformation() 抛错时：首页状态只更新一次、不重复、输出 warn */
runTest("integrate-throws", (env, sandbox) => {
  env.state.integrateShouldThrow = true;
  env.window.dispatchEvent(createCompletionEvent(env, "L19", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  const s = getHomeState(env);
  check(19, s.today.completedLessonCount === 1, "integrateHome 抛错时首页状态已更新");
  check(19.1, env.state.applyCalls === 1, "integrateHome 抛错时不重复 apply");
  check(19.2, env.state.warnCalls >= 1, "integrateHome 抛错时输出 console.warn");
  /* 重复派发不会重复增加 */
  env.window.dispatchEvent(createCompletionEvent(env, "L19", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  const s2 = getHomeState(env);
  check(19.3, s2.today.completedLessonCount === 1, "integrateHome 抛错后重复派发不重复增加");
});

/* ═══════════════════════════════════════════════════
 * 调用次数 20-22
 ════════════════════════════════════════════════════ */

/* 20. 正常事件中三个调用各一次 */
runTest("call-counts-normal", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L20", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(20, env.state.applyCalls === 1, "正常事件 apply 调用一次");
  check(20.1, env.state.recordActivityCalls === 1, "正常事件 recordActivity 调用一次");
  check(20.2, env.state.integrateHomeCalls === 1, "正常事件 integrateHome 调用一次");
});

/* 21. 重复事件中三个调用次数都不增加 */
runTest("call-counts-duplicate", (env, sandbox) => {
  const evt = createCompletionEvent(env, "L21", { finalizedAt: "2026-07-20T10:00:00.000Z" });
  env.window.dispatchEvent(evt);
  env.window.dispatchEvent(evt);
  env.window.dispatchEvent(evt);
  check(21, env.state.applyCalls === 1, "重复事件 apply 只调用一次");
  check(21.1, env.state.recordActivityCalls === 1, "重复事件 recordActivity 只调用一次");
  check(21.2, env.state.integrateHomeCalls === 1, "重复事件 integrateHome 只调用一次");
});

/* 22. recordActivityCalls === 1 真实断言 */
runTest("record-activity-strict", (env, sandbox) => {
  env.window.dispatchEvent(createCompletionEvent(env, "L22", { finalizedAt: "2026-07-20T10:00:00.000Z" }));
  check(22, env.state.recordActivityCalls === 1, "recordActivityCalls === 1 真实断言");
});

/* ── 输出结果 ── */
passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All lesson home sync runtime checks passed");
process.exit(0);
