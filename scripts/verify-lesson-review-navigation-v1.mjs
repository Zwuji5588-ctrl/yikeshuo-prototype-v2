/* verify-lesson-review-navigation-v1.mjs
 * 课程学习页双向普通课程导航 v1 验证脚本
 *
 * 主要验证对象：js/lesson-session/lesson-session-shell.js
 * 通过最小 DOM harness 真实渲染微任务课程并触发按钮事件。
 * 验证上一步为普通双向学习导航（非只读回顾、非重练模式）。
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
  const tokens = selector.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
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

function getHelperLabels(container) {
  const helpersSection = findByClass(container, "ls-actions");
  const allHelperBtns = helpersSection ? findAllByClass(helpersSection, "ls-act-btn") : [];
  return allHelperBtns.map(b => {
    const span = b.children.find(c => c.tagName === "SPAN");
    return span ? span.textContent : "";
  });
}
function getPrimaryBtn(container) { return findByClass(container, "ls-mic"); }
function getPrevBtn(container) { return findByClass(container, "ls-prev"); }
function getProgressFill(container) { return findByClass(container, "ls-progress-fill"); }
function clickPrimary(container) { clickBtn(getPrimaryBtn(container)); }
function clickPrev(container) {
  const btn = getPrevBtn(container);
  if (btn && !btn.disabled) clickBtn(btn);
}
function clickOption(container, value) {
  const options = findAllByClass(container, "lesson-session__micro-option");
  for (const opt of options) {
    const text = (opt.textContent || "").replace(/^[A-Z]\.\s*/, "").trim();
    if (text === value) { clickBtn(opt); return true; }
  }
  return false;
}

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
  RuntimeProgressSummary: { getAbilityGrowth: () => ({ score: 286, maxScore: 1000 }) },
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
 * Mock 微任务课程（3 个任务：intro / politeness_choice / substitution）
 * ═══════════════════════════════════════════════════ */
const mockLesson = {
  lessonId: "test-shell-001",
  title: "测试课程",
  goal: "验证双向导航",
  microTasks: [
    { id: "t1", taskId: "t1", type: "intro", buttonLabel: "继续", prompt: "任务一：场景引入", targetText: "Hello", internalLearningPhase: "introduce", learningObjective: "greet" },
    { id: "t2", taskId: "t2", type: "politeness_choice", buttonLabel: "继续", prompt: "任务二：选择礼貌表达", targetText: "Could you help me", internalLearningPhase: "practice", learningObjective: "polite", options: ["Could you help me", "Help me", "You help me"], correctAnswer: "Could you help me", successMessage: "很好" },
    { id: "t3", taskId: "t3", type: "substitution", buttonLabel: "继续", prompt: "任务三：替换练习", targetText: "I'd like a coffee", internalLearningPhase: "apply", learningObjective: "order", options: ["I'd like a tea", "I'd like a water"] }
  ]
};

function resetAndRender() {
  mockLS.drafts["test-shell-001"] = undefined;
  mockLS.events.length = 0;
  shell.destroyLessonSessionShell();
  const c = new FakeElement("div");
  let s = null;
  try {
    s = shell.renderLessonSessionShell(c, { lesson: mockLesson, onExit() {}, onComplete() {} });
  } catch (e) {}
  return { container: c, state: s };
}

/* ═══════════════════════════════════════════════════
 * 一、初始渲染：操作顺序 + 第一任务上一步禁用（检查 1-2）
 * ═══════════════════════════════════════════════════ */
const scene1 = resetAndRender();

/* 1. 正式 Shell 操作顺序为：上一步 / 慢速 / 提示 */
const helperLabels1 = getHelperLabels(scene1.container);
const orderMatch = helperLabels1.length >= 3 &&
  helperLabels1[0] === "上一步" && helperLabels1[1] === "慢速" && helperLabels1[2] === "提示";
check(1, orderMatch, `正式 Shell 操作顺序为 上一步 / 慢速 / 提示 (实际: ${JSON.stringify(helperLabels1)})`);

/* 2. 第一任务上一步禁用 */
const prevBtn1 = getPrevBtn(scene1.container);
check(2, !!prevBtn1 && prevBtn1.disabled === true, "第一个任务的上一步必须禁用");

/* ═══════════════════════════════════════════════════
 * 二、推进到 t3 并测试双向导航（检查 3-16）
 * ═══════════════════════════════════════════════════ */
const scene3 = resetAndRender();
// t1 → t2
clickPrimary(scene3.container);
const atT2AfterFirstAdvance = scene3.state && scene3.state.microTaskState.currentTaskIndex === 1;

/* 3. 后续任务上一步启用 */
const prevBtnAtT2 = getPrevBtn(scene3.container);
check(3, atT2AfterFirstAdvance && !!prevBtnAtT2 && prevBtnAtT2.disabled !== true,
  "后续任务上一步启用 (currentTaskIndex=1)");

// t2: 选择正确选项 → 主按钮启用 → 推进
clickOption(scene3.container, "Could you help me");
clickPrimary(scene3.container);
const atT3AfterAdvance = scene3.state && scene3.state.microTaskState.currentTaskIndex === 2;

// t3: 选择一个选项（保存 selectedOptionByTask[t3] 和 taskProgress[t3]）
clickOption(scene3.container, "I'd like a tea");
const selectedOptionT3 = scene3.state && scene3.state.microTaskState.selectedOptionByTask.t3;
const taskProgressT3 = scene3.state && scene3.state.microTaskState.taskProgress.t3;

// 记录基线（在 t3 未完成时）
const highestBeforeBack = scene3.state ? scene3.state.microTaskState.highestReachedTaskIndex : -1;
const taskStartedBeforeBack = mockLS.events.filter(e => e.type === "task_started").length;
const taskCompletedBeforeBack = mockLS.events.filter(e => e.type === "task_completed").length;

/* 点击上一步：t3 → t2 */
clickPrev(scene3.container);
const currentIdxAfterBack = scene3.state ? scene3.state.microTaskState.currentTaskIndex : -1;
const highestAfterBack = scene3.state ? scene3.state.microTaskState.highestReachedTaskIndex : -1;

/* 4. 点击上一步使 currentTaskIndex 减 1 */
check(4, atT3AfterAdvance && currentIdxAfterBack === 1,
  `点击上一步使 currentTaskIndex 减 1 (从 2 → 1, 实际: ${currentIdxAfterBack})`);

/* 5. 上一步不改变 highestReachedTaskIndex */
check(5, highestBeforeBack === 2 && highestAfterBack === 2,
  `上一步不改变 highestReachedTaskIndex (前后均为 2, 实际: before=${highestBeforeBack}, after=${highestAfterBack})`);

/* 6. highestReachedTaskIndex 仍作为独立课程进度事实，顶部横条改读阶段能力 */
const progressFillAfterBack = getProgressFill(scene3.container);
const progressWidthAfterBack = progressFillAfterBack ? progressFillAfterBack.style.width : "";
const reviewViewModel = shell.getMicroTaskViewModel(mockLesson, scene3.state.microTaskState);
const progressSourcesStaySeparate = reviewViewModel.courseProgressPercent === 67 && progressWidthAfterBack === "29%";
check(6, progressSourcesStaySeparate,
  `课程最高进度保持 67%，顶部阶段能力条为 29% (实际: course=${reviewViewModel.courseProgressPercent}%, top=${progressWidthAfterBack})`);

/* 9. 返回后的任务不会因旧 ready 状态自动完成（主按钮应禁用） */
const primaryAtT2Revisit = getPrimaryBtn(scene3.container);
check(9, !!primaryAtT2Revisit && primaryAtT2Revisit.disabled === true,
  "返回后的任务不会因旧 ready 状态自动完成 (主按钮应禁用)");

/* 7. 返回后的任务可正常选择 */
const optionClicked = clickOption(scene3.container, "Could you help me");
check(7, optionClicked, "返回后的任务可正常选择");

/* 8. 返回后的任务可正常完成（选择正确选项后主按钮启用） */
const primaryAfterOption = getPrimaryBtn(scene3.container);
check(8, !!primaryAfterOption && primaryAfterOption.disabled !== true,
  "返回后的任务可正常完成 (选择正确选项后主按钮启用)");

/* 点击主按钮：重新完成 t2 → 推进到 t3 */
clickPrimary(scene3.container);
const currentIdxAfterRecomplete = scene3.state ? scene3.state.microTaskState.currentTaskIndex : -1;
const highestAfterRecomplete = scene3.state ? scene3.state.microTaskState.highestReachedTaskIndex : -1;

/* 10. 返回后的任务完成后 currentTaskIndex 加 1 */
check(10, currentIdxAfterRecomplete === 2,
  `返回后的任务完成后 currentTaskIndex 加 1 (期望 2, 实际: ${currentIdxAfterRecomplete})`);

/* 11. 返回后的任务完成后 highestReachedTaskIndex 不变 */
check(11, highestAfterRecomplete === 2,
  `返回后的任务完成后 highestReachedTaskIndex 不变 (期望 2, 实际: ${highestAfterRecomplete})`);

/* 14. 返回到原最远任务后恢复原 taskProgress */
const taskProgressT3AfterReturn = scene3.state && scene3.state.microTaskState.taskProgress.t3;
const taskProgressRestored = !!taskProgressT3AfterReturn && !!taskProgressT3 &&
  JSON.stringify(taskProgressT3AfterReturn) === JSON.stringify(taskProgressT3);
check(14, taskProgressRestored,
  "返回到原最远任务后恢复原 taskProgress");

/* 15. 返回到原最远任务后恢复原 selectedOptionByTask */
const selectedOptionT3AfterReturn = scene3.state && scene3.state.microTaskState.selectedOptionByTask.t3;
check(15, selectedOptionT3AfterReturn === selectedOptionT3,
  `返回到原最远任务后恢复原 selectedOptionByTask (期望 ${selectedOptionT3}, 实际: ${selectedOptionT3AfterReturn})`);

/* 16. 返回后不重复写 task_started */
const taskStartedAfterBack = mockLS.events.filter(e => e.type === "task_started").length;
check(16, taskStartedAfterBack === taskStartedBeforeBack,
  `返回后不重复写 task_started (前后均为 ${taskStartedBeforeBack}, 实际: ${taskStartedAfterBack})`);

/* ═══════════════════════════════════════════════════
 * 三、连续后退与连续前进（检查 12-13）
 * 从 t3 连续上一步到 t1，再连续重新完成到 t3
 * ═══════════════════════════════════════════════════ */
clickPrev(scene3.container); // t3 → t2
clickPrev(scene3.container); // t2 → t1
const currentIdxAfterConsecutiveBack = scene3.state ? scene3.state.microTaskState.currentTaskIndex : -1;

/* 12. 连续两次上一步可以连续后退 */
check(12, currentIdxAfterConsecutiveBack === 0,
  `连续两次上一步可以连续后退 (期望 0, 实际: ${currentIdxAfterConsecutiveBack})`);

// t1 (revisit): 主按钮始终启用 → 重新完成 → t2
clickPrimary(scene3.container);
const atT2AfterRecomplete1 = scene3.state && scene3.state.microTaskState.currentTaskIndex === 1;
// t2 (revisit): 选择正确选项 → 主按钮启用 → 重新完成 → t3
clickOption(scene3.container, "Could you help me");
clickPrimary(scene3.container);
const atT3AfterRecomplete2 = scene3.state && scene3.state.microTaskState.currentTaskIndex === 2;

/* 13. 连续重新完成后可以逐步前进 */
check(13, atT2AfterRecomplete1 && atT3AfterRecomplete2,
  `连续重新完成后可以逐步前进 (t1→t2: ${atT2AfterRecomplete1}, t2→t3: ${atT3AfterRecomplete2})`);

/* ═══════════════════════════════════════════════════
 * 四、首次完成不可变 + reassessment evidence（检查 17-25）
 * ═══════════════════════════════════════════════════ */
const taskCompletedEvents = mockLS.events.filter(e => e.type === "task_completed");
const reassessmentEvents = mockLS.events.filter(e => e.type === "task_reassessment_completed");
const lessonCompletedEvents = mockLS.events.filter(e => e.type === "lesson_completed");
const rewardEvents = mockLS.events.filter(e => /reward|growth|xp|energy|coin|badge|heart/i.test(e.type));

/* 17. 首次完成只写一次 task_completed（t1 和 t2 各一次，共 2 次） */
check(17, taskCompletedEvents.length === 2 && taskCompletedEvents.filter(e => e.taskId === "t1").length === 1,
  `首次完成只写一次 task_completed (期望 t1=1, 总数=2, 实际总数: ${taskCompletedEvents.length})`);

/* 18. 再次完成不写第二次 task_completed（t1 仍只 1 次 task_completed） */
const t1TaskCompletedCount = taskCompletedEvents.filter(e => e.taskId === "t1").length;
check(18, t1TaskCompletedCount === 1,
  `再次完成不写第二次 task_completed (t1 仍为 1 次, 实际: ${t1TaskCompletedCount})`);

/* 19. 再次完成不写 lesson_completed */
check(19, lessonCompletedEvents.length === 0,
  `再次完成不写 lesson_completed (期望 0, 实际: ${lessonCompletedEvents.length})`);

/* 20. 再次完成不重复奖励 */
check(20, rewardEvents.length === 0,
  `再次完成不重复奖励 (期望 0, 实际: ${rewardEvents.length})`);

/* 21. 再次完成不改变爱心结算（无 energy/heart 事件） */
const heartEnergyEvents = mockLS.events.filter(e => /energy|heart|爱心/i.test(e.type));
check(21, heartEnergyEvents.length === 0,
  `再次完成不改变爱心结算 (期望 0, 实际: ${heartEnergyEvents.length})`);

/* 22. 再次完成通过正式 pipeline 写 reassessment evidence */
check(22, reassessmentEvents.length >= 2,
  `再次完成通过正式 pipeline 写 reassessment evidence (期望 >=2, 实际: ${reassessmentEvents.length})`);

/* 23. reassessment 标记 affectsCourseProgress=false */
const allReassessmentNoProgress = reassessmentEvents.length > 0 &&
  reassessmentEvents.every(e => e.affectsCourseProgress === false);
check(23, allReassessmentNoProgress,
  "reassessment 标记 affectsCourseProgress=false");

/* 24. reassessment 标记 affectsCourseReward=false */
const allReassessmentNoReward = reassessmentEvents.length > 0 &&
  reassessmentEvents.every(e => e.affectsCourseReward === false);
check(24, allReassessmentNoReward,
  "reassessment 标记 affectsCourseReward=false");

/* 25. 重复提交不重复写 reassessment（同一 revisit 内只写一次） */
// 当前在 t3（刚刚重新完成 t2 后推进到 t3）
// 再返回 t2 并连续点击主按钮两次：第一次推进，第二次在 t3 上（disabled 或不同 task）
const reassessmentBeforeDup = mockLS.events.filter(e => e.type === "task_reassessment_completed").length;
clickPrev(scene3.container); // t3 → t2
clickOption(scene3.container, "Could you help me"); // 启用主按钮
clickPrimary(scene3.container); // 重新完成 t2 → 推进到 t3（写一次 reassessment）
const reassessmentAfterFirstClick = mockLS.events.filter(e => e.type === "task_reassessment_completed").length;
// 在 t3 上再点一次主按钮（如已 ready 则会推进/完成；如未 ready 则无效）
clickPrimary(scene3.container);
const reassessmentAfterSecondClick = mockLS.events.filter(e => e.type === "task_reassessment_completed").length;
const noDuplicateReassessment = reassessmentAfterFirstClick === reassessmentBeforeDup + 1 &&
  reassessmentAfterSecondClick === reassessmentAfterFirstClick;
check(25, noDuplicateReassessment,
  `重复提交不重复写 reassessment (基线=${reassessmentBeforeDup}, 首次=${reassessmentAfterFirstClick}, 二次=${reassessmentAfterSecondClick})`);

/* ═══════════════════════════════════════════════════
 * 五、UI 不存在特殊回顾/重练按钮（检查 26-28）
 * ═══════════════════════════════════════════════════ */
const scene5 = resetAndRender();
clickPrimary(scene5.container); // t1 → t2
clickPrev(scene5.container); // t2 → t1 (revisit)

/* 26. 页面不存在"返回当前步骤" */
check(26, !findByText(scene5.container, "返回当前步骤"),
  "页面不存在'返回当前步骤'");

/* 27. 页面不存在"重新练习本步骤" */
check(27, !findByText(scene5.container, "重新练习本步骤"),
  "页面不存在'重新练习本步骤'");

/* 28. 页面不存在"退出重练" */
check(28, !findByText(scene5.container, "退出重练"),
  "页面不存在'退出重练'");

/* ═══════════════════════════════════════════════════
 * 六、源码边界检查（检查 29-34）
 * ═══════════════════════════════════════════════════ */
const shellSource = readFile("js/lesson-session/lesson-session-shell.js");

/* 29. 正式 Shell 不存在 history_review */
check(29, !/history_review/.test(shellSource),
  "正式 Shell 不存在 history_review");

/* 30. 正式 Shell 不存在 history_retry */
check(30, !/history_retry/.test(shellSource),
  "正式 Shell 不存在 history_retry");

/* 31. 正式 Shell 不存在 history_retry_completed */
check(31, !/history_retry_completed/.test(shellSource),
  "正式 Shell 不存在 history_retry_completed");

/* 32. 正式 Shell 不存在 reviewTaskIndex */
check(32, !/reviewTaskIndex/.test(shellSource),
  "正式 Shell 不存在 reviewTaskIndex");

/* 33. 正式 Shell 不存在 resumeSnapshot */
check(33, !/resumeSnapshot/.test(shellSource),
  "正式 Shell 不存在 resumeSnapshot");

/* 34. 正式 Shell 不存在 retryStateByTask */
check(34, !/retryStateByTask/.test(shellSource),
  "正式 Shell 不存在 retryStateByTask");

/* ═══════════════════════════════════════════════════
 * 七、单一真源检查（检查 35-36）
 * ═══════════════════════════════════════════════════ */
const appSource = readFile("app.js");
const indexSource = readFile("index.html");

/* 35. index.html 仍只有课程挂载容器 */
const lessonPageMatch = indexSource.match(/<section[^>]*data-page="lesson"[^>]*>([\s\S]*?)<\/section>/);
const lessonPageInner = lessonPageMatch ? lessonPageMatch[1] : "";
const hasStaticTopbar = /class="[^"]*ls-topbar[^"]*"/.test(lessonPageInner);
const hasStaticCard = /class="[^"]*ls-card[^"]*"/.test(lessonPageInner);
const hasStaticActions = /<section[^>]*class="[^"]*ls-actions[^"]*"/.test(lessonPageInner);
const hasStaticMic = /class="[^"]*ls-mic[^"]*"/.test(lessonPageInner);
const hasStaticReturnCurrent = /class="[^"]*ls-return-current[^"]*"/.test(lessonPageInner);
const hasStaticRetryStep = /class="[^"]*ls-retry-step[^"]*"/.test(lessonPageInner);
const hasStaticConfirmPanel = /class="[^"]*ls-confirm-panel[^"]*"/.test(lessonPageInner);
const hasStaticBird = /class="[^"]*ls-bird[^"]*"/.test(lessonPageInner);
const hasMountContainer = /class="[^"]*lesson-mount[^"]*"/.test(lessonPageInner);
const staticContentRemoved = !hasStaticTopbar && !hasStaticCard && !hasStaticActions && !hasStaticMic &&
  !hasStaticReturnCurrent && !hasStaticRetryStep && !hasStaticConfirmPanel && !hasStaticBird;
check(35, staticContentRemoved && hasMountContainer,
  "index.html 课程页只保留路由和挂载容器 (无静态模板, 有 lesson-mount)");

/* 36. app.js 不存在第二套课程状态机 */
const hasStaticIife = /lessonInteractionMode/.test(appSource) ||
  /resolveLessonActions/.test(appSource) ||
  /enterHistoryReview/.test(appSource) ||
  /function\s+returnCurrentTask/.test(appSource) ||
  /enterHistoryRetry/.test(appSource) ||
  /function\s+exitRetry/.test(appSource) ||
  /history_review/.test(appSource) ||
  /history_retry/.test(appSource) ||
  /retryStateByTask/.test(appSource);
check(36, !hasStaticIife,
  "app.js 不存在第二套课程状态机 (无 lessonInteractionMode/resolveLessonActions/enterHistoryReview/returnCurrentTask/enterHistoryRetry/exitRetry/history_review/history_retry/retryStateByTask)");

/* ═══════════════════════════════════════════════════
 * 八、保留功能检查（检查 37-40）
 * ═══════════════════════════════════════════════════ */

/* 37. 当前任务答错后再次作答仍可用 */
const scene37 = resetAndRender();
clickPrimary(scene37.container); // t1 → t2
// 在 t2 选择错误选项
const wrongClicked = clickOption(scene37.container, "Help me");
const feedbackAfterWrong = scene37.state ? scene37.state.microTaskState.feedback : "";
// 再选择正确选项
const correctClicked = clickOption(scene37.container, "Could you help me");
const primaryAfterCorrect = getPrimaryBtn(scene37.container);
check(37, wrongClicked && feedbackAfterWrong && correctClicked &&
  !!primaryAfterCorrect && primaryAfterCorrect.disabled !== true,
  `当前任务答错后再次作答仍可用 (错选=${wrongClicked}, 反馈="${feedbackAfterWrong}", 正选=${correctClicked}, 主按钮启用=${primaryAfterCorrect && primaryAfterCorrect.disabled !== true})`);

/* 38. 单词级收藏仍存在 */
const hasWordFav = indexSource.includes("data-add-to-vocab");
check(38, hasWordFav, "单词级收藏仍存在 (data-add-to-vocab)");

/* 39. 阅读收藏仍存在 */
const hasFavPage = indexSource.includes('data-page="favorites"');
const hasFavStore = appSource.includes("STORE.KEYS.FAVORITES");
check(39, hasFavPage && hasFavStore,
  `阅读收藏仍存在 (favorites 页=${hasFavPage}, STORE.KEYS.FAVORITES=${hasFavStore})`);

/* 40. 四 Tab 保持：首页 / 练习 / 阅读 / 我的 */
const hasFourTabs = indexSource.includes('data-page="home"') &&
  indexSource.includes('data-page="practice"') &&
  indexSource.includes('data-page="reader"') &&
  indexSource.includes('data-page="profile"');
check(40, hasFourTabs, "四 Tab 保持：首页 / 练习 / 阅读 / 我的");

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
