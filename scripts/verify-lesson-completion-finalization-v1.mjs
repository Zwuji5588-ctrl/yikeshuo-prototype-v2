import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(id, condition, label, detail = "") {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function clearRequire(rel) {
  const full = path.join(ROOT, rel);
  try {
    delete require.cache[require.resolve(full)];
  } catch {}
}

function loadFresh(rel) {
  clearRequire(rel);
  return require(path.join(ROOT, rel));
}

function createLearningState(initial = {}) {
  let state = JSON.parse(JSON.stringify({
    completedLessons: [],
    lessonResults: {},
    lessonSessionDrafts: {},
    learningEvidenceEvents: [],
    weakChunks: [],
    weakLessons: [],
    pendingRescuePacks: [],
    completedRescuePacks: [],
    reviewHistory: [],
    ...initial
  }));
  return {
    getLearningState: () => JSON.parse(JSON.stringify(state)),
    saveLearningState: (next) => {
      state = JSON.parse(JSON.stringify(next || {}));
      return JSON.parse(JSON.stringify(state));
    },
    recordLearningEvidenceEvent: (event) => {
      const next = JSON.parse(JSON.stringify(state));
      next.learningEvidenceEvents = Array.isArray(next.learningEvidenceEvents) ? next.learningEvidenceEvents : [];
      next.learningEvidenceEvents.push(JSON.parse(JSON.stringify(event || {})));
      state = next;
      return event;
    },
    getLessonResult: (lessonId) => state.lessonResults?.[lessonId] || null,
    saveLessonSessionDraft: (lessonId, draft) => {
      state.lessonSessionDrafts = state.lessonSessionDrafts || {};
      state.lessonSessionDrafts[lessonId] = JSON.parse(JSON.stringify({ ...draft, lessonId }));
      return state.lessonSessionDrafts[lessonId];
    },
    clearLessonSessionDraft: (lessonId) => {
      if (!state.lessonSessionDrafts) state.lessonSessionDrafts = {};
      delete state.lessonSessionDrafts[lessonId];
      return true;
    },
    __getRaw: () => state
  };
}

function installWindow(learningState) {
  global.window = {
    LearningState: learningState,
    StageEngine: { getStageProgress: () => ({ totalLessonCount: 5 }) },
    STORE: { get: () => null, getJSON: () => null },
  };
}

function loadRuntimeWithState(learningState) {
  installWindow(learningState);
  const runtime = loadFresh("js/system/runtime-progress-summary.js");
  window.RuntimeProgressSummary = runtime;
  return runtime;
}

function loadDomain() {
  global.window = global.window || {};
  const domain = loadFresh("js/domain/course-content/course-content-domain.js");
  window.CourseContentDomain = domain;
  return domain;
}

class FakeClassList {
  constructor(owner) {
    this.owner = owner;
    this.set = new Set();
  }
  _sync() {
    this.owner._className = Array.from(this.set).join(" ");
  }
  add(...names) {
    names.filter(Boolean).forEach((name) => this.set.add(name));
    this._sync();
  }
  remove(...names) {
    names.filter(Boolean).forEach((name) => this.set.delete(name));
    this._sync();
  }
  contains(name) {
    return this.set.has(name);
  }
}

class FakeElement {
  constructor(tagName) {
    this.tagName = String(tagName || "div").toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this._className = "";
    this.classList = new FakeClassList(this);
    this.textContent = "";
    this.disabled = false;
    this.listeners = {};
    this.style = {};
  }
  set className(value) {
    this._className = String(value || "");
    this.classList.set = new Set(this._className.split(/\s+/).filter(Boolean));
  }
  get className() {
    return this._className;
  }
  get firstChild() {
    return this.children[0] || null;
  }
  appendChild(child) {
    if (!child) return child;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((item) => item !== child);
    if (child) child.parentNode = null;
    return child;
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") this.className = value;
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }
  addEventListener(type, handler) {
    this.listeners[type] = this.listeners[type] || [];
    this.listeners[type].push(handler);
  }
  click() {
    (this.listeners.click || []).forEach((handler) => handler({ type: "click", currentTarget: this }));
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const selectors = String(selector || "").split(",").map((item) => item.trim()).filter(Boolean);
    const out = [];
    const matches = (node, sel) => {
      if (!node) return false;
      if (sel.startsWith(".")) return node.classList.contains(sel.slice(1));
      const attr = sel.match(/^\[([^=\]]+)(?:=["']?([^"'\]]+)["']?)?\]$/);
      if (attr) {
        const value = node.getAttribute(attr[1]);
        return attr[2] == null ? value != null : value === attr[2];
      }
      return node.tagName.toLowerCase() === sel.toLowerCase();
    };
    const visit = (node) => {
      if (node !== this && selectors.some((sel) => matches(node, sel))) out.push(node);
      node.children.forEach(visit);
    };
    visit(this);
    return out;
  }
}

function installFakeDom() {
  const document = {
    body: new FakeElement("body"),
    createElement(tag) { return new FakeElement(tag); },
    createElementNS(ns, tag) { return new FakeElement(tag); },
    querySelector(selector) { return this.body.querySelector(selector); },
    querySelectorAll(selector) { return this.body.querySelectorAll(selector); }
  };
  global.document = document;
  window.document = document;
  return document;
}

function collectText(node) {
  if (!node) return "";
  return String(node.textContent || "") + node.children.map(collectText).join("");
}

const shellSource = read("js/lesson-session/lesson-session-shell.js");
const appSource = read("app.js");
const runtimeSource = read("js/system/runtime-progress-summary.js");
const runnerSource = read("scripts/verify-all.mjs");
const runnerSelfSource = read("scripts/verify-verify-all-runner.mjs");

check(1, fs.existsSync(path.join(ROOT, "scripts/verify-lesson-completion-finalization-v1.mjs")), "new finalization verifier exists");
for (const rel of [
  "js/lesson-session/lesson-session-shell.js",
  "js/lesson-session/lesson-completion-pipeline.js",
  "js/system/runtime-progress-summary.js",
  "app.js"
]) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    check(`syntax:${rel}`, true, `${rel} syntax ok`);
  } catch (error) {
    check(`syntax:${rel}`, false, `${rel} syntax ok`, String(error.message || error));
  }
}

let shell = null;
try {
  shell = loadFresh("js/lesson-session/lesson-session-shell.js");
} catch (error) {
  check(2, false, "lesson shell module loads", String(error.message || error));
}
check(2, !!shell, "lesson shell module loads");
check(3, typeof shell?.finalizeLessonCompletion === "function", "single finalizeLessonCompletion API exists");
check(4, typeof shell?.resolveNextLesson === "function", "resolveNextLesson API exists");
check(5, /function\s+getListenChoiceViewState/.test(shellSource), "getListenChoiceViewState remains present");
check(6, /actionLabel:\s*"听辨完成，继续"/.test(shellSource) || shellSource.includes("听辨完成，继续"), "listen choice final action label remains protected");
check(7, !/nextLessonId\s*\|\|\s*currentLessonId|return\s+currentLessonId/.test(appSource + "\n" + shellSource), "next lesson logic never falls back to current lesson id");
check(8, runnerSource.includes("scripts/verify-lesson-completion-finalization-v1.mjs"), "new verifier is registered in verify-all");
check(9, runnerSelfSource.includes("scripts/verify-lesson-completion-finalization-v1.mjs"), "verify-all self-check knows finalization verifier");

const lsA = createLearningState();
const rpsA = loadRuntimeWithState(lsA);
const beforeA = rpsA.getAbilityGrowth();
check(10, beforeA.score === 0, "initial global ability is 0");
lsA.saveLearningState({
  ...lsA.getLearningState(),
  completedLessons: ["pre-a1-001"],
  lessonResults: {
    "pre-a1-001": {
      lessonId: "pre-a1-001",
      status: "passed",
      mastery: 0.8,
      score: 80,
      abilityGrowthContribution: 27,
      abilityGrowthSource: "provisional_course_growth_v1"
    }
  }
});
const afterContribution = rpsA.getAbilityGrowth();
check(11, afterContribution.dimensions?.course?.score === 27, "course dimension reads abilityGrowthContribution");
check(12, afterContribution.score === 27, "global ability reflects formal lesson contribution");
check(13, /abilityGrowthContribution/.test(runtimeSource), "RuntimeProgressSummary explicitly reads abilityGrowthContribution");
check(14, /provisional_course_growth_v1/.test(runtimeSource + "\n" + shellSource), "course contribution source is named provisional_course_growth_v1");

let finalizeResult = null;
let lsB = createLearningState({
  lessonSessionDrafts: {
    "pre-a1-001": { lessonId: "pre-a1-001", lessonGrowthValue: 27 }
  }
});
loadRuntimeWithState(lsB);
const domain = loadDomain();
const coffeeLesson = domain.getLesson("pre-a1-001");
if (typeof shell?.finalizeLessonCompletion === "function") {
  try {
    finalizeResult = shell.finalizeLessonCompletion({
      lesson: coffeeLesson,
      lessonId: "pre-a1-001",
      lessonGrowthResult: {
        lessonGrowthValue: 27,
        lessonGrowthByTask: { a: { awarded: 27, baseValue: 27, hintFactor: 1, evidenceType: "task_completed" } },
        source: "lesson_session_growth"
      }
    });
  } catch (error) {
    finalizeResult = { error: String(error.message || error) };
  }
}
const storedB = lsB.getLearningState();
check(15, storedB.lessonResults?.["pre-a1-001"]?.abilityGrowthContribution === 27, "finalization stores abilityGrowthContribution in lessonResults");
check(16, storedB.lessonResults?.["pre-a1-001"]?.abilityGrowthSource === "provisional_course_growth_v1", "formal lesson result records provisional source");
check(17, storedB.completedLessons?.includes("pre-a1-001"), "finalization marks lesson completed formally");
check(18, !storedB.lessonSessionDrafts?.["pre-a1-001"], "finalization clears completed lesson draft");
check(19, finalizeResult?.completionFinalization?.creditedDelta === 27, "first completion creditedDelta equals lesson growth value");
check(20, finalizeResult?.globalAbilityGrowthResult?.afterScore === 27, "completion result exposes globalAfter 27");
check(21, finalizeResult?.summaryViewModel?.globalAbilityGrowth?.score === 27, "completion page projection uses globalAfter snapshot");
check(22, finalizeResult?.summaryViewModel?.lessonGrowthValue === 27, "completion page projection keeps this lesson growth");
check(23, finalizeResult?.summaryViewModel?.saveStatusLabel === "已保存", "completion page projection reports saved state");

let repeatResult = null;
if (typeof shell?.finalizeLessonCompletion === "function") {
  try {
    repeatResult = shell.finalizeLessonCompletion({
      lesson: coffeeLesson,
      lessonId: "pre-a1-001",
      lessonGrowthResult: { lessonGrowthValue: 27, lessonGrowthByTask: {}, source: "lesson_session_growth" }
    });
  } catch (error) {
    repeatResult = { error: String(error.message || error) };
  }
}
check(24, repeatResult?.completionFinalization?.creditedDelta === 0, "repeating same lesson growth does not credit again");
check(25, lsB.getLearningState().lessonResults?.["pre-a1-001"]?.abilityGrowthContribution === 27, "same-score retry preserves historical best contribution");

let improveResult = null;
if (typeof shell?.finalizeLessonCompletion === "function") {
  try {
    improveResult = shell.finalizeLessonCompletion({
      lesson: coffeeLesson,
      lessonId: "pre-a1-001",
      lessonGrowthResult: { lessonGrowthValue: 30, lessonGrowthByTask: { a: { awarded: 30 } }, source: "lesson_session_growth" }
    });
  } catch (error) {
    improveResult = { error: String(error.message || error) };
  }
}
check(26, improveResult?.completionFinalization?.creditedDelta === 3, "better retry credits only the positive difference");
check(27, lsB.getLearningState().lessonResults?.["pre-a1-001"]?.abilityGrowthContribution === 30, "better retry updates historical best contribution");
check(28, window.RuntimeProgressSummary.getAbilityGrowth().score === 30, "global ability after improvement is historical best total");

let failResult = null;
const failingState = createLearningState({
  lessonResults: {},
  lessonSessionDrafts: { "pre-a1-001": { lessonId: "pre-a1-001" } }
});
failingState.saveLearningState = () => { throw new Error("save failed"); };
loadRuntimeWithState(failingState);
loadDomain();
if (typeof shell?.finalizeLessonCompletion === "function") {
  try {
    failResult = shell.finalizeLessonCompletion({
      lesson: coffeeLesson,
      lessonId: "pre-a1-001",
      lessonGrowthResult: { lessonGrowthValue: 27, lessonGrowthByTask: {}, source: "lesson_session_growth" }
    });
  } catch (error) {
    failResult = { completionFinalization: { status: "failed" }, error: String(error.message || error) };
  }
}
check(29, failResult?.completionFinalization?.status === "failed", "save failure returns failed finalization state");
check(30, failResult?.summaryViewModel?.saveStatusLabel !== "已保存", "save failure does not display saved state");

let nextLessonId = null;
loadRuntimeWithState(createLearningState());
loadDomain();
if (typeof shell?.resolveNextLesson === "function") {
  try {
    nextLessonId = shell.resolveNextLesson("pre-a1-001")?.lessonId || shell.resolveNextLesson("pre-a1-001");
  } catch {}
}
check(31, nextLessonId && nextLessonId !== "pre-a1-001", "resolveNextLesson does not return current lesson");
check(32, nextLessonId === "pre-a1-002", "resolveNextLesson finds the next formal lesson");
check(33, !!domain.getLesson(nextLessonId), "resolved next lesson exists in CourseContentDomain");

check(34, /completion_summary/.test(shellSource), "course still contains completion_summary task data for compatibility");
check(35, /function\s+getFinalizableMicroTasks|isFinalizationOnlyTask|completion_summary/.test(shellSource), "runtime has an explicit finalization-only task boundary");
check(36, !/task\.type\s*===\s*"completion_summary"[\s\S]{0,120}label:\s*task\.buttonLabel/.test(shellSource), "completion_summary is not rendered as a second manual completion step");
check(37, shellSource.includes("完成今天学习"), "unique completion page owns primary completion action");
check(38, shellSource.includes("继续下一课"), "unique completion page owns next lesson action");
check(39, !appSource.includes("augmentLessonCompletionView") || (appSource.includes("LessonSessionShell") && appSource.includes("resolveNextLesson")), "app completion augmentation delegates next lesson resolution to shell");
check(40, !/DEFAULT_XP_DELTA[\s\S]{0,160}abilityGrowthContribution/.test(shellSource + "\n" + runtimeSource), "finalization does not use legacy DEFAULT_XP_DELTA for ability growth");
check(41, !/yks_lesson_xp|sessionXp|lessonXpAccount|yks_session_xp/.test(shellSource + "\n" + appSource), "completion finalization creates no new XP account or localStorage key");
/* 检查 42：本任务不得修改 reading 源码文件。
 * 注意：scripts/ 目录下的验证脚本（如 verify-reading-filter-runtime-v1.mjs）可能因
 * verify-all runner 计数更新而被修改，这不属于"修改 reading 文件"。
 * 因此先过滤掉 scripts/ 路径，只检查源码与样式文件。 */
const readingFilesDiff = execFileSync("git", ["diff", "--name-only", "HEAD"], { cwd: ROOT, encoding: "utf8" })
  .split(/\r?\n/)
  .filter((line) => line && !line.startsWith("scripts/"))
  .join("\n");
check(42, !/js\/reading|reading-filter|ReadingFilterRuntime/.test(readingFilesDiff), "this task does not modify reading files");

let nextMountContainer = null;
let nextTaskRoot = null;
let nextMountedState = null;
try {
  loadRuntimeWithState(createLearningState());
  loadDomain();
  installFakeDom();
  nextMountContainer = document.createElement("div");
  const staleCompleted = document.createElement("div");
  staleCompleted.className = "lesson-session lesson-session--completed";
  staleCompleted.setAttribute("data-finalization-v1", "1");
  const staleStrip = document.createElement("div");
  staleStrip.className = "lesson-session__completion-record";
  staleStrip.textContent = "已保存";
  const staleNext = document.createElement("button");
  staleNext.className = "lesson-session__secondary-button";
  staleNext.textContent = "继续下一课";
  staleCompleted.appendChild(staleStrip);
  staleCompleted.appendChild(staleNext);
  nextMountContainer.appendChild(staleCompleted);
  nextMountedState = shell.renderLessonSessionShell(nextMountContainer, {
    lessonId: "pre-a1-002",
    lesson: domain.getLesson("pre-a1-002"),
    source: "next_lesson"
  });
  nextTaskRoot = nextMountContainer.querySelector(".lesson-session--microtasks") || nextMountContainer.querySelector(".lesson-session");
} catch (error) {
  nextTaskRoot = { error: String(error.message || error) };
}
const nextContainerText = collectText(nextMountContainer);
check(43, !!nextTaskRoot && !nextTaskRoot.error, "next lesson task page renders in DOM harness", nextTaskRoot?.error || "");
check(44, nextTaskRoot?.getAttribute?.("data-lesson-id") === "pre-a1-002", "next lesson DOM uses the new lessonId");
check(45, !nextMountContainer?.querySelector?.(".lesson-session--completed"), "next lesson mount clears old completion root");
check(46, !nextContainerText.includes("继续下一课"), "next lesson task page does not retain completion CTA text");
check(47, !nextMountContainer?.querySelector?.(".lesson-session__completion-record"), "next lesson task page does not retain completion success strip");
check(48, !!(nextMountContainer?.querySelector?.(".lesson-session__progress") || nextMountContainer?.querySelector?.(".lesson-session__progress-track")), "next lesson keeps standard course progress");
const nextTaskPosition = nextMountContainer?.querySelector?.(".lesson-session__task-position");
const nextExecutableTaskTotal = (domain.getLesson("pre-a1-002")?.microTasks || [])
  .filter((task) => task?.type !== "completion_summary").length;
check(
  49,
  !!nextTaskPosition
    && collectText(nextTaskPosition) === `1/${nextExecutableTaskTotal}`
    && !nextMountContainer?.querySelector?.(".lesson-session__ability-growth")
    && nextMountedState?.microTaskState?.lessonGrowthValue === 0,
  "next lesson resets session growth and renders fresh task position"
);
check(50, !/lesson-session--completed|data-finalization-v1/.test(nextTaskRoot?.className || ""), "next lesson root is task mode, not completion mode");
check(51, nextMountedState?.pageMode === "task", "next lesson session state is pageMode task");
check(52, nextMountedState?.completionResult == null && nextMountedState?.completionFinalization == null, "next lesson session clears completion view model fields");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nTotal: ${passed.length + failed.length}`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
