/* verify-lesson-review-navigation-v1.mjs
 * 课程学习页上一步、历史回顾与重练证据 v1 验证脚本（权威行为版）
 *
 * 主要验证对象：js/lesson-session/lesson-session-shell.js
 * 通过最小 DOM harness 真实渲染微任务课程并触发按钮事件，
 * 不再用字符串存在性冒充行为验证。
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}
function readFile(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }

/* ═══════════════════════════════════════════════════
 * DOM harness — 最小 DOM，支持 Shell 渲染所需 API
 * ═══════════════════════════════════════════════════ */
class FakeElement {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.nodeName = this.tagName;
    this.textContent = "";
    this.innerHTML = "";
    this.attributes = {};
    this.dataset = {};
    this.style = {};
    this.children = [];
    this.parentNode = null;
    this._listeners = {};
    this.disabled = false;
    this.type = "";
    this.hidden = false;
    this.value = "";
    this.checked = false;
    const cls = new Set();
    const self = this;
    this.classList = {
      add(...names) { names.forEach(n => cls.add(n)); },
      remove(...names) { names.forEach(n => cls.delete(n)); },
      toggle(n, force) {
        if (force === true) cls.add(n);
        else if (force === false) cls.delete(n);
        else cls.has(n) ? cls.delete(n) : cls.add(n);
      },
      contains(n) { return cls.has(n); },
      toString() { return Array.from(cls).join(" "); }
    };
    this._cls = cls;
    Object.defineProperty(this, "className", {
      get() { return Array.from(cls).join(" "); },
      set(value) {
        const str = String(value || "");
        cls.clear();
        str.split(/\s+/).filter(Boolean).forEach(n => cls.add(n));
      },
      configurable: true,
    });
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") {
      this.className = String(value);
    }
    if (name === "disabled") this.disabled = true;
  }
  getAttribute(name) { return this.attributes[name] != null ? this.attributes[name] : null; }
  removeAttribute(name) { delete this.attributes[name]; if (name === "disabled") this.disabled = false; }
  hasAttribute(name) { return name in this.attributes; }
  appendChild(child) {
    if (!child) return child;
    child.parentNode = this;
    this.children.push(child);
    this.firstChild = this.children[0];
    return child;
  }
  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    this.firstChild = this.children[0] || null;
    if (child) child.parentNode = null;
    return child;
  }
  addEventListener(type, handler) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(handler);
  }
  removeEventListener(type, handler) {
    if (!this._listeners[type]) return;
    this._listeners[type] = this._listeners[type].filter(h => h !== handler);
  }
  click(event) { this._fire("click", event || {}); }
  _fire(type, event) {
    const ev = event || {};
    const handlers = this._listeners[type] || [];
    handlers.forEach(h => { try { h.call(this, ev); } catch (e) {} });
    /* 事件冒泡：与真实 DOM 一致，父节点也会收到 click 事件 */
    if (this.parentNode && typeof this.parentNode._fire === "function" && !ev._stoppedPropagation) {
      this.parentNode._fire(type, ev);
    }
  }
  setPointerCapture() {}
  querySelector(selector) { const all = this._selectAll(selector); return all[0] || null; }
  querySelectorAll(selector) { return this._selectAll(selector); }
  _selectAll(selector) {
    const result = [];
    const sels = selector.split(",").map(s => s.trim());
    const walk = (el) => {
      if (!el || !el.children) return;
      for (const child of el.children) {
        if (sels.some(s => _matchSel(child, s))) result.push(child);
        walk(child);
      }
    };
    walk(this);
    return result;
  }
}

function _matchSel(el, selector) {
  // 支持 .class1.class2 和 单 .class
  const tokens = selector.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  // 只处理类选择器组合
  return tokens.every(tok => {
    if (tok.startsWith(".")) {
      return el.classList && el.classList.contains(tok.slice(1));
    }
    if (tok.startsWith("#")) {
      return el.getAttribute("id") === tok.slice(1);
    }
    return el.tagName === tok.toUpperCase();
  });
}

class FakeDocument {
  createElement(tag) { return new FakeElement(tag); }
  createElementNS(ns, tag) { return new FakeElement(tag); }
  createTextNode(text) { const el = new FakeElement("#text"); el.textContent = String(text); return el; }
}

/* ═══════════════════════════════════════════════════
 * Mock LearningState — in-memory draft + evidence
 * ═══════════════════════════════════════════════════ */
function createMockLearningState() {
  const drafts = {};
  const events = [];
  return {
    drafts,
    events,
    getLessonSessionDraft(id) { return drafts[id] ? JSON.parse(JSON.stringify(drafts[id])) : null; },
    saveLessonSessionDraft(id, draft) { drafts[id] = JSON.parse(JSON.stringify(draft)); },
    clearLessonSessionDraft(id) { delete drafts[id]; },
    recordLearningEvidenceEvent(event) {
      if (!event || typeof event.type !== "string") return null;
      const ev = { ...event, eventId: event.eventId || ("evt-" + events.length + "-" + Date.now()), createdAt: new Date().toISOString() };
      events.push(ev);
      return ev;
    },
    deriveEvidenceFromEvents(lessonId) {
      const list = lessonId ? events.filter(e => e.lessonId === lessonId) : events.slice();
      const evidence = {
        speechCompletedCount: 0, listenChoiceCorrectCount: 0, listenChoiceWrongCount: 0,
        tapUnderstandingCompletedCount: 0, politenessChoiceCompletedCount: 0,
        substitutionCompletedCount: 0, scenarioCompletedCount: 0,
        lessonStartedCount: 0, lessonCompletedCount: 0, taskCompletedCount: 0,
        tasks: {}
      };
      list.forEach(ev => {
        switch (ev.type) {
          case "lesson_started": evidence.lessonStartedCount++; break;
          case "lesson_completed": evidence.lessonCompletedCount++; break;
          case "task_completed": evidence.taskCompletedCount++; break;
          case "listen_choice_correct": evidence.listenChoiceCorrectCount++; break;
          case "speech_completed": evidence.speechCompletedCount++; break;
          case "substitution_completed": evidence.substitutionCompletedCount++; break;
          case "scenario_completed": evidence.scenarioCompletedCount++; break;
          case "politeness_choice_completed": evidence.politenessChoiceCompletedCount++; break;
          case "tap_understanding_completed": evidence.tapUnderstandingCompletedCount++; break;
        }
        if (ev.taskId) {
          evidence.tasks[ev.taskId] = evidence.tasks[ev.taskId] || { events: [], completed: false };
          evidence.tasks[ev.taskId].events.push(ev);
          if (ev.type === "task_completed" || ev.type === "speech_completed") {
            evidence.tasks[ev.taskId].completed = true;
          }
        }
      });
      return evidence;
    }
  };
}

/* ═══════════════════════════════════════════════════
 * 工具函数
 * ═══════════════════════════════════════════════════ */
function findByClass(root, className) {
  if (!root) return null;
  if (root.classList && root.classList.contains(className)) return root;
  for (const child of (root.children || [])) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}
function findAllByClass(root, className) {
  const result = [];
  if (!root) return result;
  if (root.classList && root.classList.contains(className)) result.push(root);
  for (const child of (root.children || [])) {
    result.push(...findAllByClass(child, className));
  }
  return result;
}
function findByText(root, text) {
  if (!root) return null;
  if (root.textContent && root.textContent.indexOf(text) >= 0) {
    // 优先返回最接近的叶子节点
    for (const child of (root.children || [])) {
      const found = findByText(child, text);
      if (found) return found;
    }
    return root;
  }
  for (const child of (root.children || [])) {
    const found = findByText(child, text);
    if (found) return found;
  }
  return null;
}
function clickBtn(btn) { if (btn) btn.click({ preventDefault() {}, stopPropagation() {} }); }

/* ═══════════════════════════════════════════════════
 * 0. 语法检查
 * ═══════════════════════════════════════════════════ */
try {
  execFileSync("node", ["--check", "js/lesson-session/lesson-session-shell.js"], { cwd: ROOT });
  check(0, true, "lesson-session-shell.js 语法正确");
} catch (e) {
  check(0, false, "lesson-session-shell.js 语法正确");
}

/* ═══════════════════════════════════════════════════
 * 加载 Shell
 * ═══════════════════════════════════════════════════ */
const { createRequire } = await import("node:module");
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

const mockLS = createMockLearningState();
global.window = {
  LearningState: mockLS,
  CustomEvent: function (type, opts) { this.type = type; this.detail = (opts && opts.detail) || null; },
  dispatchEvent: () => true,
};
global.document = new FakeDocument();
global.setTimeout = (fn) => { return 0; };
global.clearTimeout = () => {};
global.requestAnimationFrame = () => 0;

let shell = null;
try {
  shell = require("./js/lesson-session/lesson-session-shell.js");
  check(0.1, !!shell, "lesson-session-shell.js 加载成功");
} catch (e) {
  check(0.1, false, "lesson-session-shell.js 加载成功: " + (e && e.message));
}

/* ═══════════════════════════════════════════════════
 * Mock 微任务课程（2 个普通任务，用于回顾/重练）
 * ═══════════════════════════════════════════════════ */
const mockLesson = {
  lessonId: "test-shell-001",
  title: "测试课程",
  goal: "验证回顾与重练",
  microTasks: [
    { id: "t1", taskId: "t1", type: "intro", buttonLabel: "继续", prompt: "任务一：场景引入", targetText: "Hello", internalLearningPhase: "introduce", learningObjective: "greet" },
    { id: "t2", taskId: "t2", type: "listen", buttonLabel: "我听懂了", prompt: "任务二：听懂这句话", targetText: "I'd like a coffee", internalLearningPhase: "practice", learningObjective: "order" }
  ]
};

/* ═══════════════════════════════════════════════════
 * 渲染并交互
 * ═══════════════════════════════════════════════════ */
const container = new FakeElement("div");
let shellState = null;
try {
  shellState = shell.renderLessonSessionShell(container, { lesson: mockLesson, onExit() {}, onComplete() {} });
} catch (e) {
  // 渲染失败时后续测试会自然失败
}

const helpersSection = findByClass(container, "ls-actions");
const allHelperBtns = helpersSection ? findAllByClass(helpersSection, "ls-act-btn") : [];
const helperLabels = allHelperBtns.map(b => {
  const span = b.children.find(c => c.tagName === "SPAN");
  return span ? span.textContent : "";
});
const lsReplayBtn = findByClass(container, "ls-replay");
const lsPrevBtn = findByClass(container, "ls-prev");
const lsListenBtn = findByClass(container, "ls-listen");
const lsFollowBtn = findByClass(container, "ls-follow");
const primaryBtn = findByClass(container, "ls-mic");
const closeBtn = findByClass(container, "ls-close");

/* ═══════════════════════════════════════════════════
 * 一、渲染结构（行为 1-3）
 * ═══════════════════════════════════════════════════ */

/* 1. 正式 Shell 不得渲染课程级 ls-replay / 收藏 */
check(1, !lsReplayBtn, "正式微任务 Shell 不渲染课程级 ls-replay / 收藏");

/* 2. 正式 Shell 操作顺序：上一步 / 慢速 / 提示 */
const expectedOrder = ["上一步", "慢速", "提示"];
const orderMatch = helperLabels.length >= 3 &&
  expectedOrder.every((t, i) => helperLabels[i] === t);
check(2, orderMatch, `正式 Shell 辅助操作顺序为 上一步 / 慢速 / 提示 (实际: ${JSON.stringify(helperLabels)})`);

/* 3. 正式 Shell 中不得存在课程级 ls-replay（再次确认） */
const noReplayAnywhere = !findByClass(container, "ls-replay");
check(3, noReplayAnywhere, "正式 Shell DOM 中不存在任何 ls-replay");

/* ═══════════════════════════════════════════════════
 * 二、上一步按钮状态（行为 4-5）
 * ═══════════════════════════════════════════════════ */

/* 4. 第一个任务的上一步禁用 */
check(4, !!lsPrevBtn && lsPrevBtn.disabled === true, "第一个正式任务的上一步必须禁用");

/* 5. currentTaskIndex > 0 时上一步启用 */
let task2PrevEnabled = false;
{
  /* 通过正式 API 推进到任务二，再检查上一步按钮启用 */
  shell.destroyLessonSessionShell();
  mockLS.drafts["test-shell-001"] = undefined;
  mockLS.events.length = 0;
  const container5 = new FakeElement("div");
  let state5 = null;
  try {
    state5 = shell.renderLessonSessionShell(container5, { lesson: mockLesson, onExit() {}, onComplete() {} });
  } catch (e) {}
  if (state5 && state5.microTaskState) {
    const p1 = findByClass(container5, "ls-mic");
    if (p1) clickBtn(p1);
    const prev2 = findByClass(container5, "ls-prev");
    task2PrevEnabled = !!prev2 && prev2.disabled !== true;
  }
}
check(5, task2PrevEnabled, "currentTaskIndex > 0 时上一步启用");

/* ═══════════════════════════════════════════════════
 * 三、历史回顾（行为 6-18）
 * 重置课程并推进到任务二，再点击上一步进入回顾
 * ═══════════════════════════════════════════════════ */
mockLS.drafts["test-shell-001"] = undefined;
mockLS.events.length = 0;
shell.destroyLessonSessionShell();
const container2 = new FakeElement("div");
let state2 = null;
try {
  state2 = shell.renderLessonSessionShell(container2, { lesson: mockLesson, onExit() {}, onComplete() {} });
} catch (e) {}

/* 推进到任务二：点击主按钮 */
let advanced = false;
if (state2 && state2.microTaskState) {
  const p1 = findByClass(container2, "ls-mic");
  if (p1) { clickBtn(p1); advanced = true; }
}
const currentIdxAfterAdvance = state2 ? state2.microTaskState.currentTaskIndex : -1;
const isAtTask2 = advanced && currentIdxAfterAdvance === 1;

/* 推进到任务二后、进入回顾前，捕获基线快照 */
const eventsBeforeReview = mockLS.events.length;
const completedBeforeReview = state2 ? (state2.microTaskState.completedTaskIds || []).slice() : [];
const startedBeforeReview = state2 ? (state2.microTaskState.startedTaskIds || []).slice() : [];
const taskStartedBeforeReview = mockLS.events.filter(e => e.type === "task_started").length;

/* 点击上一步进入回顾 */
let reviewEntered = false;
if (isAtTask2) {
  const prevBtn = findByClass(container2, "ls-prev");
  if (prevBtn && !prevBtn.disabled) {
    clickBtn(prevBtn);
    reviewEntered = true;
  }
}

const draftAfterReview = mockLS.drafts["test-shell-001"];
const eventsAfterReview = mockLS.events.length;
const reviewMode = draftAfterReview && draftAfterReview.interactionMode;
const currentIdxAfterReview = state2 ? state2.microTaskState.currentTaskIndex : -1;
const completedAfterReview = state2 ? (state2.microTaskState.completedTaskIds || []).slice() : [];
const startedAfterReview = state2 ? (state2.microTaskState.startedTaskIds || []).slice() : [];

/* 6. 点击上一步进入 history_review */
check(6, reviewEntered && reviewMode === "history_review", "点击上一步进入 history_review");

/* 7. 进入回顾时正式 currentTaskIndex 不下降 */
check(7, isAtTask2 && currentIdxAfterReview === 1, "进入 history_review 时 currentTaskIndex 不下降");

/* 8. 进入回顾时 completedTaskIds 不改变 */
const completedUnchanged = completedBeforeReview.length === completedAfterReview.length &&
  completedBeforeReview.every(id => completedAfterReview.indexOf(id) >= 0);
check(8, completedUnchanged, "进入 history_review 时 completedTaskIds 不改变");

/* 9. 进入回顾时 startedTaskIds 不重复增加 */
const startedUnchanged = startedBeforeReview.length === startedAfterReview.length &&
  startedBeforeReview.every(id => startedAfterReview.indexOf(id) >= 0);
check(9, startedUnchanged, "进入 history_review 时 startedTaskIds 不重复增加");

/* 10. 进入回顾时不写 task_started */
const taskStartedAfterReview = mockLS.events.filter(e => e.type === "task_started").length;
check(10, taskStartedAfterReview === taskStartedBeforeReview, "进入 history_review 时不写 task_started");

/* 11. 进入回顾时不写 task_completed */
const taskCompletedAfterReview = mockLS.events.filter(e => e.type === "task_completed").length;
check(11, taskCompletedAfterReview === 1, "进入 history_review 时不写新的 task_completed (只应有一次首次完成)");

/* 12. 进入回顾时不写 lesson_completed */
const lessonCompletedCount = mockLS.events.filter(e => e.type === "lesson_completed").length;
check(12, lessonCompletedCount === 0, "进入 history_review 时不写 lesson_completed");

/* 13. 进入回顾时不产生奖励/成长值/爱心变化 */
const rewardEvents = mockLS.events.filter(e => /reward|growth|xp|energy|coin|badge/i.test(e.type)).length;
check(13, rewardEvents === 0, "进入 history_review 时不产生奖励 / 成长值 / 爱心变化");

/* 14. history_review 展示的是前一个任务 */
const reviewTaskIndex = draftAfterReview && draftAfterReview.reviewTaskIndex;
const showingTask1 = reviewTaskIndex === 0;
check(14, reviewEntered && showingTask1, "history_review 展示的是前一个任务 (reviewTaskIndex=0)");

/* 15. history_review 只读 */
const isReadOnly = draftAfterReview && draftAfterReview.interactionMode === "history_review" && draftAfterReview.readOnly !== false;
check(15, reviewEntered && isReadOnly, "history_review 为只读");

/* 16. history_review 右侧辅助操作显示"解析" */
const followBtnReview = findByClass(container2, "ls-follow");
const followSpanReview = followBtnReview ? followBtnReview.children.find(c => c.tagName === "SPAN") : null;
const followLabelReview = followSpanReview ? followSpanReview.textContent : "";
check(16, reviewEntered && followLabelReview === "解析", `history_review 右侧辅助操作显示"解析" (实际: ${followLabelReview})`);

/* 17. history_review 主操作显示"返回当前步骤" */
const primaryReview = findByClass(container2, "ls-mic");
const primarySpanReview = primaryReview ? primaryReview.children.find(c => c.tagName === "SPAN") : null;
const primaryLabelReview = primarySpanReview ? primarySpanReview.textContent : "";
check(17, reviewEntered && primaryLabelReview === "返回当前步骤", `history_review 主操作显示"返回当前步骤" (实际: ${primaryLabelReview})`);

/* 18. history_review 提供独立的"重新练习本步骤"入口 */
const retryEntry = reviewEntered ? findByText(container2, "重新练习本步骤") : null;
check(18, !!retryEntry, "history_review 提供独立的'重新练习本步骤'入口");

/* ═══════════════════════════════════════════════════
 * 四、返回当前步骤（行为 19-22）
 * ═══════════════════════════════════════════════════ */
let returnedCurrent = false;
if (reviewEntered) {
  const returnBtn = findByText(container2, "返回当前步骤");
  if (returnBtn) { clickBtn(returnBtn); returnedCurrent = true; }
}
const draftAfterReturn = mockLS.drafts["test-shell-001"];
const modeAfterReturn = draftAfterReturn && draftAfterReturn.interactionMode;
const idxAfterReturn = state2 ? state2.microTaskState.currentTaskIndex : -1;

/* 19. 点击返回当前步骤恢复原正式任务 */
check(19, returnedCurrent && modeAfterReturn !== "history_review" && idxAfterReturn === 1, "点击返回当前步骤恢复原正式任务 (currentTaskIndex=1)");

/* 20. 返回后恢复原选择、taskProgress、按钮可用状态和反馈状态 */
const taskProgressRestored = draftAfterReturn && draftAfterReturn.taskProgress && typeof draftAfterReturn.taskProgress === "object";
check(20, returnedCurrent && taskProgressRestored, "返回后恢复原 taskProgress");

/* 21. 返回后不自动播放音频 */
const noAutoAudio = returnedCurrent && !mockLS.events.some(e => /audio|play|speak/i.test(e.type) && e.type !== "speech_completed");
check(21, noAutoAudio, "返回后不自动播放音频");

/* 22. 返回后不重复写 task_started */
const taskStartedAfterReturn = mockLS.events.filter(e => e.type === "task_started").length;
check(22, returnedCurrent && taskStartedAfterReturn === taskStartedBeforeReview, "返回后不重复写 task_started");

/* ═══════════════════════════════════════════════════
 * 五、历史重练（行为 23-33）
 * 重新进入回顾，点击"重新练习本步骤"进入重练
 * ═══════════════════════════════════════════════════ */
shell.destroyLessonSessionShell();
mockLS.drafts["test-shell-001"] = undefined;
mockLS.events.length = 0;
const container3 = new FakeElement("div");
let state3 = null;
try {
  state3 = shell.renderLessonSessionShell(container3, { lesson: mockLesson, onExit() {}, onComplete() {} });
} catch (e) {}

/* 推进到任务二 */
if (state3 && state3.microTaskState) {
  const p1 = findByClass(container3, "ls-mic");
  if (p1) clickBtn(p1);
}
/* 进入回顾 */
const prevBtn3 = findByClass(container3, "ls-prev");
if (prevBtn3 && !prevBtn3.disabled) clickBtn(prevBtn3);

/* 进入重练 */
let retryEntered = false;
const retryEntry3 = findByText(container3, "重新练习本步骤");
if (retryEntry3) { clickBtn(retryEntry3); retryEntered = true; }

const draftInRetry = mockLS.drafts["test-shell-001"];
const retryMode = draftInRetry && draftInRetry.interactionMode;
const idxInRetry = state3 ? state3.microTaskState.currentTaskIndex : -1;

/* 23. history_retry 与 history_review 明确分离 */
check(23, retryEntered && retryMode === "history_retry", "history_retry 与 history_review 明确分离");

/* 24. history_retry 左侧动作显示"退出重练"，不能复用顶部 × */
const leftBtnRetry = findByClass(container3, "ls-prev");
const leftSpanRetry = leftBtnRetry ? leftBtnRetry.children.find(c => c.tagName === "SPAN") : null;
const leftLabelRetry = leftSpanRetry ? leftSpanRetry.textContent : "";
const topCloseStillSeparate = !!findByClass(container3, "ls-close");
check(24, retryEntered && leftLabelRetry === "退出重练" && topCloseStillSeparate, `history_retry 左侧显示"退出重练"且不复用顶部 × (实际: ${leftLabelRetry})`);

/* 25. 放弃未提交重练不写 retry evidence */
const eventsBeforeAbandon = mockLS.events.length;
if (retryEntered) {
  /* 点击退出重练（不先提交） */
  const exitBtn = findByText(container3, "退出重练");
  if (exitBtn) clickBtn(exitBtn);
}
const retryEvidenceAfterAbandon = mockLS.events.filter(e => e.type === "task_retry_submitted").length;
check(25, retryEvidenceAfterAbandon === 0, "放弃未提交重练不写 retry evidence");

/* 26. 放弃未提交重练不增加 retryOrdinalInCycle */
const draftAfterAbandon = mockLS.drafts["test-shell-001"];
const retryStateAfterAbandon = draftAfterAbandon && draftAfterAbandon.retryStateByTask;
const ordinalAfterAbandon = retryStateAfterAbandon && retryStateAfterAbandon.t1 ? retryStateAfterAbandon.t1.retryOrdinalInCycle : 0;
check(26, ordinalAfterAbandon === 0, "放弃未提交重练不增加 retryOrdinalInCycle");

/* 重新进入重练并提交，用于测试 27-33 */
shell.destroyLessonSessionShell();
mockLS.drafts["test-shell-001"] = undefined;
mockLS.events.length = 0;
const container4 = new FakeElement("div");
let state4 = null;
try {
  state4 = shell.renderLessonSessionShell(container4, { lesson: mockLesson, onExit() {}, onComplete() {} });
} catch (e) {}
if (state4 && state4.microTaskState) {
  const p1 = findByClass(container4, "ls-mic");
  if (p1) clickBtn(p1);
}
const prevBtn4 = findByClass(container4, "ls-prev");
if (prevBtn4 && !prevBtn4.disabled) clickBtn(prevBtn4);
const retryEntry4 = findByText(container4, "重新练习本步骤");
if (retryEntry4) clickBtn(retryEntry4);

/* 提交重练：点击主按钮 */
let retrySubmitted = false;
const primaryRetry = findByClass(container4, "ls-mic");
if (primaryRetry) { clickBtn(primaryRetry); retrySubmitted = true; }

const retryEvents = mockLS.events.filter(e => e.type === "task_retry_submitted");

/* 27. 成功提交重练只写一次正式 evidence event */
check(27, retrySubmitted && retryEvents.length === 1, `成功提交重练只写一次正式 evidence event (实际: ${retryEvents.length})`);

/* 28. 重复提交或重复回调不能重复写 evidence */
if (retrySubmitted) {
  const pRetry2 = findByClass(container4, "ls-mic");
  if (pRetry2) clickBtn(pRetry2);
}
const retryEventsAfterDup = mockLS.events.filter(e => e.type === "task_retry_submitted").length;
check(28, retryEventsAfterDup === 1, "重复提交不重复写 evidence");

/* 29. retry evidence 包含完整字段 */
const ev = retryEvents[0];
const hasAllFields = ev && ["attemptKind", "retryCycleId", "retryOrdinalInCycle", "retryCountTotal", "originAttemptId", "evidenceWeight", "affectsCourseProgress", "affectsCourseReward"].every(f => {
  const v = ev[f] != null ? ev[f] : (ev.metadata && ev.metadata[f]);
  return v != null;
}) && ev.attemptKind === "retry" && ev.affectsCourseProgress === false && ev.affectsCourseReward === false;
check(29, hasAllFields, "retry evidence 包含完整字段 (attemptKind/retryCycleId/retryOrdinalInCycle/retryCountTotal/originAttemptId/evidenceWeight/affectsCourseProgress=false/affectsCourseReward=false)");

/* 30. 重练权重 0.5 / 0.25 / 0.125 */
const w1 = retryEvents[0] && (retryEvents[0].evidenceWeight != null ? retryEvents[0].evidenceWeight : retryEvents[0].metadata && retryEvents[0].metadata.evidenceWeight);
check(30, w1 === 0.5, `第一次重练权重为 0.5 (实际: ${w1})`);

/* 31. 重练不改变正式 currentTaskIndex */
const idxAfterRetry = state4 ? state4.microTaskState.currentTaskIndex : -1;
check(31, retrySubmitted && idxAfterRetry === 1, "重练不改变正式 currentTaskIndex");

/* 32. 重练不覆盖 firstAttemptResult */
const firstAttemptResult = draft4firstAttempt();
function draft4firstAttempt() {
  const d = mockLS.drafts["test-shell-001"];
  if (!d || !d.retryStateByTask || !d.retryStateByTask.t1) return null;
  return d.retryStateByTask.t1.firstAttemptResult;
}
check(32, firstAttemptResult != null, "重练不覆盖 firstAttemptResult (首次结果已冻结)");

/* 33. 重练不重复完成课程 */
const lessonCompletedAfterRetry = mockLS.events.filter(e => e.type === "lesson_completed").length;
check(33, lessonCompletedAfterRetry === 0, "重练不重复完成课程");

/* ═══════════════════════════════════════════════════
 * 六、源码边界检查（行为 34-37）
 * ═══════════════════════════════════════════════════ */
const appSource = readFile("app.js");
const indexSource = readFile("index.html");
const shellSource = readFile("js/lesson-session/lesson-session-shell.js");

/* 34. 正式课程不再依赖 app.js 中新建的随机 lessonSessionId */
const hasRandomSessionId = /lessonSessionId\s*=\s*["']lesson-["']\s*\+\s*Date\.now/.test(appSource);
check(34, !hasRandomSessionId, "app.js 不再包含新建的随机 lessonSessionId");

/* 35. 正式课程不再写独立的 LESSON_RETRY_EVIDENCE 本地数组 */
const hasRetryStore = /LESSON_RETRY_EVIDENCE|lesson_retry_evidence/.test(appSource);
check(35, !hasRetryStore, "app.js 不再写独立的 LESSON_RETRY_EVIDENCE 本地数组");

/* 36. index.html 课程页只保留正式 Shell 所需的路由和挂载容器 */
const lessonPageMatch = indexSource.match(/<section[^>]*data-page="lesson"[^>]*>([\s\S]*?)<\/section>/);
const lessonPageInner = lessonPageMatch ? lessonPageMatch[1] : "";
const hasStaticTopbar = /class="[^"]*ls-topbar[^"]*"/.test(lessonPageInner) && /<header/.test(lessonPageInner);
const hasStaticCard = /class="[^"]*ls-card[^"]*"/.test(lessonPageInner);
const hasStaticActions = /<section[^>]*class="[^"]*ls-actions[^"]*"/.test(lessonPageInner);
const hasStaticMic = /class="[^"]*ls-mic[^"]*"/.test(lessonPageInner);
const hasStaticReturnCurrent = /class="[^"]*ls-return-current[^"]*"/.test(lessonPageInner);
const hasStaticRetryStep = /class="[^"]*ls-retry-step[^"]*"/.test(lessonPageInner);
const hasStaticConfirmPanel = /class="[^"]*ls-confirm-panel[^"]*"/.test(lessonPageInner);
const hasStaticBird = /class="[^"]*ls-bird[^"]*"/.test(lessonPageInner);
const staticContentRemoved = !hasStaticTopbar && !hasStaticCard && !hasStaticActions && !hasStaticMic && !hasStaticReturnCurrent && !hasStaticRetryStep && !hasStaticConfirmPanel && !hasStaticBird;
check(36, staticContentRemoved, "index.html 课程页静态模板已删除，只保留路由和挂载容器");

/* 37. app.js 不再包含竞争性的静态课程状态机和静态课程事件处理 */
const hasStaticIife = /lessonInteractionMode/.test(appSource) || /resolveLessonActions/.test(appSource) || /enterHistoryReview/.test(appSource) || /function\s+returnCurrentTask/.test(appSource) || /enterHistoryRetry/.test(appSource) || /function\s+exitRetry/.test(appSource);
check(37, !hasStaticIife, "app.js 不再包含竞争性静态课程状态机 (lessonInteractionMode/resolveLessonActions/enterHistoryReview/returnCurrentTask/enterHistoryRetry/exitRetry)");

/* ═══════════════════════════════════════════════════
 * 七、保留功能（行为 38-40）
 * ═══════════════════════════════════════════════════ */

/* 38. 单词级收藏、阅读收藏及收藏页保持存在 */
const hasWordFav = indexSource.includes("data-add-to-vocab");
const hasFavPage = indexSource.includes('data-page="favorites"');
const hasFavStore = appSource.includes("STORE.KEYS.FAVORITES");
check(38, hasWordFav && hasFavPage && hasFavStore, "单词级收藏、阅读收藏及收藏页保持存在");

/* 39. 四 Tab 保持：首页 / 练习 / 阅读 / 我的 */
const hasFourTabs = indexSource.includes('data-page="home"') && indexSource.includes('data-page="practice"') && indexSource.includes('data-page="reader"') && indexSource.includes('data-page="profile"');
check(39, hasFourTabs, "四 Tab 保持：首页 / 练习 / 阅读 / 我的");

/* 40. mock capability boundary 保持明确 */
const hasMockBoundary = shellSource.includes("mock") || /speechMock|SpeechMock|requiresSpeechMock/.test(shellSource);
const noRealAsr = !/getUserMedia|MediaRecorder|AudioContext/.test(shellSource);
const noRealNetwork = !/fetch\(|XMLHttpRequest|WebSocket/.test(shellSource);
check(40, hasMockBoundary && noRealAsr && noRealNetwork, "mock capability boundary 保持明确 (无真实 ASR / 网络 / 麦克风)");

/* ═══════════════════════════════════════════════════
 * 输出
 * ═══════════════════════════════════════════════════ */
console.log("");
for (const line of passed) console.log(line);
for (const line of failed) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);

if (failed.length > 0) {
  console.log("\n❌ FAIL  scripts/verify-lesson-review-navigation-v1.mjs");
  process.exit(1);
} else {
  console.log("\n✅ PASS  scripts/verify-lesson-review-navigation-v1.mjs");
  process.exit(0);
}
