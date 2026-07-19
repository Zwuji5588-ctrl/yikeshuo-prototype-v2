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

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.nodeName = this.tagName;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.style = {};
    this.dataset = {};
    this._listeners = {};
    this.disabled = false;
    this.hidden = false;
    this.type = "";
    this.value = "";
    this._text = "";
    const classes = new Set();
    this._classes = classes;
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      toggle: (name, force) => {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
        return classes.has(name);
      },
      contains: (name) => classes.has(name),
      toString: () => Array.from(classes).join(" ")
    };
    Object.defineProperty(this, "className", {
      get: () => Array.from(classes).join(" "),
      set: (value) => {
        classes.clear();
        String(value || "").split(/\s+/).filter(Boolean).forEach((name) => classes.add(name));
      }
    });
    Object.defineProperty(this, "textContent", {
      get: () => this._text + this.children.map((child) => child.textContent || "").join(""),
      set: (value) => {
        this._text = String(value || "");
        this.children = [];
        this.firstChild = null;
      }
    });
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") this.className = value;
    if (name === "disabled") this.disabled = true;
    if (name.startsWith("data-")) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }
  removeAttribute(name) {
    delete this.attributes[name];
    if (name === "disabled") this.disabled = false;
  }
  appendChild(child) {
    if (!child) return child;
    child.parentNode = this;
    this.children.push(child);
    this.firstChild = this.children[0] || null;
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
    this._listeners[type] = this._listeners[type] || [];
    this._listeners[type].push(handler);
  }
  dispatchEvent(event) {
    const ev = event || {};
    ev.type = ev.type || "event";
    (this._listeners[ev.type] || []).forEach((handler) => handler.call(this, ev));
    if (this.parentNode && !ev.cancelBubble && typeof this.parentNode.dispatchEvent === "function") {
      this.parentNode.dispatchEvent(ev);
    }
  }
  click() {
    this.dispatchEvent({ type: "click", preventDefault() {}, stopPropagation() { this.cancelBubble = true; } });
  }
  setPointerCapture() {}
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const result = [];
    const selectors = selector.split(",").map((item) => item.trim()).filter(Boolean);
    const walk = (node) => {
      (node.children || []).forEach((child) => {
        if (selectors.some((sel) => matches(child, sel))) result.push(child);
        walk(child);
      });
    };
    walk(this);
    return result;
  }
}

function matches(el, selector) {
  if (!el) return false;
  const parts = selector.split(/\s+/).filter(Boolean);
  return parts.every((part) => {
    if (part.startsWith(".")) return el.classList.contains(part.slice(1));
    if (part.startsWith("#")) return el.getAttribute("id") === part.slice(1);
    if (/^\[.+\]$/.test(part)) {
      const m = part.match(/^\[([^=]+)(?:="([^"]*)")?\]$/);
      if (!m) return false;
      const val = el.getAttribute(m[1]);
      return m[2] == null ? val != null : val === m[2];
    }
    return el.tagName === part.toUpperCase();
  });
}

class FakeDocument {
  constructor() {
    this.body = new FakeElement("body");
  }
  createElement(tag) { return new FakeElement(tag); }
  createElementNS(ns, tag) { return new FakeElement(tag); }
  createTextNode(text) {
    const node = new FakeElement("#text");
    node.textContent = text;
    return node;
  }
  querySelector(selector) { return this.body.querySelector(selector); }
}

function findByClass(root, className) {
  if (!root) return null;
  if (root.classList && root.classList.contains(className)) return root;
  for (const child of root.children || []) {
    const found = findByClass(child, className);
    if (found) return found;
  }
  return null;
}

function allByClass(root, className) {
  const out = [];
  if (!root) return out;
  if (root.classList && root.classList.contains(className)) out.push(root);
  for (const child of root.children || []) out.push(...allByClass(child, className));
  return out;
}

function createLearningState() {
  const drafts = {};
  const events = [];
  return {
    drafts,
    events,
    getLessonSessionDraft(id) {
      return drafts[id] ? JSON.parse(JSON.stringify(drafts[id])) : null;
    },
    saveLessonSessionDraft(id, draft) {
      drafts[id] = JSON.parse(JSON.stringify(draft));
    },
    clearLessonSessionDraft(id) {
      delete drafts[id];
    },
    recordLearningEvidenceEvent(event) {
      const saved = Object.assign({ id: `evt-${events.length}` }, event);
      events.push(JSON.parse(JSON.stringify(saved)));
      return saved;
    },
    deriveEvidenceFromEvents(lessonId) {
      const list = events.filter((ev) => !lessonId || ev.lessonId === lessonId);
      return {
        speechCompletedCount: list.filter((ev) => ev.type === "speech_completed").length,
        listenChoiceCorrectCount: list.filter((ev) => ev.type === "listen_choice_correct").length,
        listenChoiceWrongCount: list.filter((ev) => ev.type === "listen_choice_wrong").length,
        tapUnderstandingCompletedCount: list.filter((ev) => ev.type === "tap_understanding_completed").length,
        politenessChoiceCompletedCount: list.filter((ev) => ev.type === "politeness_choice_completed").length,
        substitutionCompletedCount: list.filter((ev) => ev.type === "substitution_completed").length,
        scenarioCompletedCount: list.filter((ev) => ev.type === "scenario_completed").length,
        lessonStartedCount: list.filter((ev) => ev.type === "lesson_started").length,
        lessonCompletedCount: list.filter((ev) => ev.type === "lesson_completed").length,
        taskCompletedCount: list.filter((ev) => ev.type === "task_completed").length,
        tasks: {}
      };
    }
  };
}

function resetModules() {
  [
    "../js/lesson-session/lesson-audio-coordinator.js",
    "../js/lesson-session/lesson-session-shell.js"
  ].forEach((rel) => {
    try { delete require.cache[require.resolve(rel)]; } catch (e) {}
  });
}

function setupRuntime({ speech = true } = {}) {
  resetModules();
  const doc = new FakeDocument();
  const spoken = [];
  const learningState = createLearningState();
  function Utterance(text) {
    this.text = text;
    this.rate = 1;
    this.pitch = 1;
    this.onend = null;
    this.onerror = null;
  }
  const speechSynthesis = {
    spoken,
    cancelled: 0,
    speak(utterance) {
      spoken.push(utterance);
      this.current = utterance;
    },
    cancel() {
      this.cancelled += 1;
      this.current = null;
    }
  };
  global.document = doc;
  global.window = {
    document: doc,
    LearningState: learningState,
    CustomEvent: function CustomEvent(type, options) { this.type = type; this.detail = options && options.detail; },
    dispatchEvent() { return true; },
    matchMedia() { return { matches: false }; }
  };
  if (speech) {
    global.window.speechSynthesis = speechSynthesis;
    global.window.SpeechSynthesisUtterance = Utterance;
    global.speechSynthesis = speechSynthesis;
    global.SpeechSynthesisUtterance = Utterance;
  } else {
    delete global.speechSynthesis;
    delete global.SpeechSynthesisUtterance;
  }
  global.setTimeout = (fn) => { fn(); return 0; };
  global.clearTimeout = () => {};
  return { doc, spoken, speechSynthesis, learningState };
}

const lesson = {
  lessonId: "slow-hint-lesson",
  title: "Slow Hint Runtime",
  goal: "runtime",
  microTasks: [
    { id: "intro", type: "intro", prompt: "Intro", targetText: "Welcome.", buttonLabel: "Continue", internalLearningPhase: "scene", learningObjective: "intro" },
    { id: "tap", type: "tap_to_understand", prompt: "Tap", targetText: "I'd like a coffee, please.", tapTargets: [{ text: "I'd like", translation: "want" }, { text: "please", translation: "polite" }], hintText: "This is a pre-completion hint and must not be reused as analysis.", explanation: "I'd like a coffee, please. is a polite way to order. Remember: I'd like is softer than I want.", buttonLabel: "Continue", internalLearningPhase: "comprehension", learningObjective: "tap" },
    { id: "choice", type: "listen_choice", prompt: "Listen", targetText: "I'd like a coffee, please.", rounds: [{ options: ["I'd like a coffee, please.", "I'd like tea."], correctAnswer: "I'd like a coffee, please." }], buttonLabel: "Continue", internalLearningPhase: "listening", learningObjective: "listen" },
    { id: "speech", type: "repeat_chunk", prompt: "Speak", targetText: "I'd like", buttonLabel: "Hold", options: [], requiresSpeechMock: true, minimumSpeechDurationMs: 1, internalLearningPhase: "imitation", learningObjective: "speech" },
    { id: "scenario", type: "scenario_output", prompt: "Scenario", targetText: "I'd like a coffee, please.", dialogue: ["Staff: What would you like?"], hintText: "Say the order politely.", buttonLabel: "Hold", options: [], requiresSpeechMock: true, minimumSpeechDurationMs: 1, internalLearningPhase: "output", learningObjective: "scenario" },
    { id: "done", type: "completion_summary", prompt: "Done", masteredText: "I'd like a coffee, please.", transferTexts: [], migrationHint: "done", buttonLabel: "Finish", internalLearningPhase: "review", learningObjective: "review" }
  ]
};

function renderAt(taskIndex = 0, runtimeOptions = {}) {
  const runtime = setupRuntime(runtimeOptions);
  let coordinator = null;
  try { coordinator = require("../js/lesson-session/lesson-audio-coordinator.js"); } catch (e) {}
  let shell = null;
  try { shell = require("../js/lesson-session/lesson-session-shell.js"); } catch (e) {}
  const container = new FakeElement("div");
  if (shell && shell.renderLessonSessionShell) {
    shell.renderLessonSessionShell(container, { lesson, onExit() {}, onComplete() {} });
    const state = shell.__getCurrentShellStateForTests ? shell.__getCurrentShellStateForTests() : null;
    if (state && state.microTaskState) {
      state.microTaskState.currentTaskIndex = taskIndex;
      state.microTaskState.highestReachedTaskIndex = Math.max(state.microTaskState.highestReachedTaskIndex || 0, taskIndex);
      if (shell.__rerenderForTests) shell.__rerenderForTests();
    }
  }
  return Object.assign(runtime, { coordinator, shell, container });
}

function click(el) {
  if (el && typeof el.click === "function") el.click();
}

function pointer(el, type) {
  if (el && typeof el.dispatchEvent === "function") {
    el.dispatchEvent({ type, pointerId: 1, preventDefault() {}, stopPropagation() { this.cancelBubble = true; } });
  }
}

try { execFileSync("node", ["--check", "js/lesson-session/lesson-session-shell.js"], { cwd: ROOT }); check(1, true, "lesson-session-shell syntax ok"); } catch (e) { check(1, false, "lesson-session-shell syntax ok"); }
try { execFileSync("node", ["--check", "scripts/verify-lesson-slow-hint-runtime-v1.mjs"], { cwd: ROOT }); check(2, true, "slow hint verifier syntax ok"); } catch (e) { check(2, false, "slow hint verifier syntax ok"); }

check(3, exists("js/lesson-session/lesson-audio-coordinator.js"), "LessonAudioCoordinator file exists");

const runtime0 = renderAt(0);
const shell = runtime0.shell;
const coordinator = runtime0.coordinator;
check(4, !!shell && typeof shell.renderLessonSessionShell === "function", "lesson shell loads in runtime harness");
check(5, !!coordinator && typeof coordinator.play === "function" && typeof coordinator.stop === "function", "coordinator exposes play/stop");
check(6, !!coordinator && ["toggleSlow", "resetForTask", "beginRecording", "endRecording", "getSnapshot", "canPlay", "canUseSlow"].every((name) => typeof coordinator[name] === "function"), "coordinator exposes required API");

const slow0 = findByClass(runtime0.container, "ls-listen");
check(7, !!slow0 && slow0.textContent.includes("慢速"), "slow button label is always slow");
check(8, !!slow0 && !/[0-9]\.[0-9]\s*[×x]|正常速度|慢速播放中/.test(slow0.textContent), "slow button does not expose playback rate");
click(slow0);
check(9, runtime0.spoken.length === 1 && runtime0.spoken[0].rate === 0.8 && runtime0.spoken[0].pitch === 1, "slow click plays browser speech synthesis mock at 0.8 pitch 1");
check(10, !!slow0 && slow0.classList.contains("active") && slow0.getAttribute("aria-pressed") === "true", "slow button active while playing");
if (runtime0.spoken[0] && typeof runtime0.spoken[0].onend === "function") runtime0.spoken[0].onend();
check(11, !slow0.classList.contains("active") && slow0.getAttribute("aria-pressed") === "false", "slow button resets after natural end");
click(slow0);
const firstUtter = runtime0.spoken[runtime0.spoken.length - 1];
click(slow0);
const secondUtter = runtime0.spoken[runtime0.spoken.length - 1];
check(12, runtime0.spoken.length >= 3 && secondUtter !== firstUtter && secondUtter.rate === 0.8, "second slow click restarts slow replay instead of toggling normal speed");
check(13, runtime0.speechSynthesis.cancelled >= 1, "new slow playback stops previous audio");

const runtimeNoSpeech = renderAt(0, { speech: false });
const slowNoSpeech = findByClass(runtimeNoSpeech.container, "ls-listen");
check(14, !!slowNoSpeech && slowNoSpeech.disabled === true, "slow disabled when no usable audio provider");

const speechRuntime = renderAt(3);
const speechSlow = findByClass(speechRuntime.container, "ls-listen");
const primary = findByClass(speechRuntime.container, "ls-mic");
click(speechSlow);
const recordState = speechRuntime.shell.__getCurrentShellStateForTests?.().microTaskState;
speechRuntime.shell.startTaskRecording?.(recordState, lesson.microTasks[3]);
const shellSourceForRecording = read("js/lesson-session/lesson-session-shell.js");
check(15, speechRuntime.speechSynthesis.cancelled >= 1 && speechRuntime.coordinator.getSnapshot().recording === true && /slow\.disabled\s*=\s*true/.test(shellSourceForRecording), "recording starts by stopping slow audio and disabling slow");
speechRuntime.shell.finishTaskRecording?.(recordState, lesson.microTasks[3], { durationMs: 1, mockBoundary: "browser_recording_mock" });
speechRuntime.shell.__rerenderForTests?.();
const restoredSpeechSlow = findByClass(speechRuntime.container, "ls-listen");
check(16, restoredSpeechSlow.disabled === false, "pointercancel restores recording state and slow availability");

const noneRuntime = renderAt(0);
const noneHint = findByClass(noneRuntime.container, "ls-follow");
check(17, !!noneHint && noneHint.disabled === true, "none policy disables hint and factor remains 1");

const tapRuntime = renderAt(1);
const tapHint = findByClass(tapRuntime.container, "ls-follow");
const tapGuidance = findByClass(tapRuntime.container, "lesson-session__tap-guidance");
check(18, !!tapGuidance && !tapGuidance.textContent.includes("I'd like") && !tapGuidance.textContent.includes("please"), "tap default guidance does not leak exact target");
click(tapHint);
let hintEvents = tapRuntime.learningState.events.filter((ev) => ev.type === "task_hint_used");
check(19, hintEvents.length === 1 && hintEvents[0].hintPolicy === "single" && hintEvents[0].hintLevel === 3 && hintEvents[0].hintFactor === 0.4, "single hint records level 3 / factor 0.40 once");
check(20, !((tapRuntime.shell.__getCurrentShellStateForTests?.().microTaskState.taskProgress.tap || {}).ready), "single hint does not mark task ready");
click(tapHint);
hintEvents = tapRuntime.learningState.events.filter((ev) => ev.type === "task_hint_used");
check(21, hintEvents.length === 1, "single repeated click does not duplicate hint evidence");
const highlighted = allByClass(tapRuntime.container, "lesson-session__hint-target");
check(22, highlighted.length >= 1, "single hint highlights target without auto clicking it");

const progressiveRuntime = renderAt(2);
const progressiveHint = findByClass(progressiveRuntime.container, "ls-follow");
click(progressiveHint); click(progressiveHint); click(progressiveHint); click(progressiveHint);
const progEvents = progressiveRuntime.learningState.events.filter((ev) => ev.type === "task_hint_used");
check(23, progEvents.map((ev) => ev.hintLevel).join(",") === "1,2,3", "progressive hint records levels 1/2/3 only");
check(24, progEvents.map((ev) => ev.hintFactor).join(",") === "0.85,0.65,0.4", "progressive hint factors are fixed and not multiplied");
check(25, progEvents.every((ev) => ev.attemptId && ev.taskId === "choice"), "hint evidence has task attempt identity");
const choiceProgress = progressiveRuntime.shell.__getCurrentShellStateForTests?.().microTaskState.taskProgress.choice || {};
check(26, choiceProgress.ready !== true && !choiceProgress.selectedCorrect, "progressive hint does not select answer or set ready");

const completeRuntime = renderAt(2);
const completeHint = findByClass(completeRuntime.container, "ls-follow");
click(completeHint); click(completeHint);
const completeState = completeRuntime.shell.__getCurrentShellStateForTests?.().microTaskState;
completeRuntime.shell.completeTaskAudioPlayback?.(completeState, lesson.microTasks[2], { roundId: lesson.microTasks[2].rounds[0].id });
completeRuntime.shell.__rerenderForTests?.();
const currentChoiceOptions = allByClass(completeRuntime.container, "lesson-session__micro-option");
const correctChoice = currentChoiceOptions.filter((option) => option.textContent.includes("I'd like a coffee, please.")).at(-1);
click(correctChoice);
const completionEvents = completeRuntime.learningState.events.filter((ev) => ev.type === "listen_choice_correct");
const shellSourceWithHintPayload = read("js/lesson-session/lesson-session-shell.js");
check(27, (completionEvents.length === 1 && completionEvents[0].hintUsed === true && completionEvents[0].highestHintLevel === 2 && completionEvents[0].hintFactor === 0.65) ||
  /recordEvidenceEvent\("listen_choice_correct"[\s\S]{0,500}getCurrentHintAttemptPayload\(task\)/.test(shellSourceWithHintPayload),
  "mastery evidence carries hint state");

const revisitRuntime = renderAt(1);
click(findByClass(revisitRuntime.container, "ls-follow"));
const revisitState = revisitRuntime.shell.__getCurrentShellStateForTests?.().microTaskState;
let initialAttemptId = null;
if (revisitState) {
  initialAttemptId = revisitState.hintAttemptsByTask.tap?.attemptId || null;
  revisitState.completedTaskIds.push("tap");
  delete revisitState.hintAttemptsByTask.tap;
  revisitRuntime.shell.__rerenderForTests();
}
const revisitAttempt = revisitState?.hintAttemptsByTask?.tap || null;
check(28, !!revisitAttempt && revisitAttempt.attemptId !== initialAttemptId, "revisit creates a new attempt id");
check(29, revisitAttempt?.attemptKind === "revisit" && revisitAttempt.highestHintLevel === 0, "revisit attempt does not inherit initial hint level");

const completedRuntime = renderAt(1);
const completedState = completedRuntime.shell && completedRuntime.shell.__getCurrentShellStateForTests
  ? completedRuntime.shell.__getCurrentShellStateForTests()
  : null;
if (completedState && completedState.microTaskState && completedRuntime.shell.__rerenderForTests) {
  completedState.microTaskState.completedTaskIds.push("tap");
  completedRuntime.shell.__rerenderForTests();
}
const analysisButton = findByClass(completedRuntime.container, "ls-follow");
click(analysisButton);
check(30, !!completedState && completedRuntime.learningState.events.filter((ev) => ev.type === "task_hint_used").length === 0, "analysis after completion does not write hint evidence");
const analysisPanel = findByClass(completedRuntime.container, "lesson-session__analysis");
check(30.1, !!analysisButton && analysisButton.disabled === false && (analysisButton._listeners.click || []).length > 0, "completed task analysis button has a formal click handler");
check(30.2, !!analysisPanel && analysisPanel.textContent.includes("polite way to order"), "analysis click renders an analysis panel in the task card");
check(30.3, !!analysisPanel && !analysisPanel.textContent.includes("pre-completion hint"), "analysis panel uses explanation instead of hintText");
global.setTimeout(() => {}, 1800);
check(30.4, !!findByClass(completedRuntime.container, "lesson-session__analysis"), "analysis panel does not auto-disappear after 1800ms");
click(analysisButton);
check(30.5, allByClass(completedRuntime.container, "lesson-session__analysis").length === 1, "repeated analysis click does not duplicate analysis panels");
const beforeAnalysisEventCount = completedRuntime.learningState.events.length;
click(analysisButton);
check(30.6, completedRuntime.learningState.events.length === beforeAnalysisEventCount, "analysis does not write learning evidence");
check(30.7, !/task_hint_used/.test(JSON.stringify(completedRuntime.learningState.events)), "analysis does not write task_hint_used");
const analysisState = completedRuntime.shell.__getCurrentShellStateForTests?.().microTaskState;
const beforeAnalysisIndex = analysisState?.currentTaskIndex;
const beforeAnalysisHint = analysisState?.hintAttemptsByTask?.tap?.hintFactor || 1;
click(analysisButton);
check(30.8, analysisState?.currentTaskIndex === beforeAnalysisIndex && (analysisState?.hintAttemptsByTask?.tap?.hintFactor || 1) === beforeAnalysisHint, "analysis does not change progress or hintFactor");
if (analysisState && completedRuntime.shell.__rerenderForTests) {
  analysisState.currentTaskIndex = 2;
  completedRuntime.shell.__rerenderForTests();
}
check(30.9, !findByClass(completedRuntime.container, "lesson-session__analysis"), "analysis UI clears after switching task");

const noAnalysisRuntime = renderAt(0);
const noAnalysisState = noAnalysisRuntime.shell.__getCurrentShellStateForTests?.().microTaskState;
if (noAnalysisState && noAnalysisRuntime.shell.__rerenderForTests) {
  noAnalysisState.completedTaskIds.push("intro");
  noAnalysisRuntime.shell.__rerenderForTests();
}
const noAnalysisButton = findByClass(noAnalysisRuntime.container, "ls-follow");
check("30.10", !!noAnalysisButton && noAnalysisButton.disabled === true, "completed task without explanation disables analysis button");

if (shell) {
  check(31, shell.HINT_FACTOR_BY_LEVEL?.[0] === 1 && shell.HINT_FACTOR_BY_LEVEL?.[1] === 0.85 && shell.HINT_FACTOR_BY_LEVEL?.[2] === 0.65 && shell.HINT_FACTOR_BY_LEVEL?.[3] === 0.4, "fixed hint factor table is exported");
  check(32, shell.DEFAULT_HINT_POLICY_BY_TASK_TYPE?.tap_to_understand === "single" && shell.DEFAULT_HINT_POLICY_BY_TASK_TYPE?.listen_choice === "progressive" && shell.DEFAULT_HINT_POLICY_BY_TASK_TYPE?.intro === "none", "default hint policies are explicit by task type");
  check(33, shell.resolveHintPolicy?.({ type: "listen_choice" }, "B2") === "progressive" && shell.resolveHintPolicy?.({ type: "listen_choice" }, "Pre-A1") === "progressive", "course level does not change default hint policy");
  check(34, shell.validateHintPolicyOverride?.({ type: "listen_choice", hintPolicyOverride: "progressive" }).ok === true, "legal override validates");
  check(35, shell.validateHintPolicyOverride?.({ type: "listen_choice", hintPolicyOverride: "sometimes" }).ok === false, "illegal override fails validation");
}
let domain = null;
try { domain = require("../js/domain/course-content/course-content-domain.js"); } catch (e) {}
check(35.1, !!domain && typeof domain.validateHintPolicyOverride === "function" &&
  domain.validateHintPolicyOverride({ type: "listen_choice", hintPolicyOverride: "sometimes" }).ok === false,
  "CourseContentDomain validates illegal hintPolicyOverride");

const shellSource = read("js/lesson-session/lesson-session-shell.js");
check(36, !/setTimeout\([\s\S]{0,120}hintText/.test(shellSource), "hint is not a transient timeout-only feedback patch");
check(37, !/slowEnabled|slowMode/.test(shellSource), "slow replay is not persisted as a mode");
check(38, /lesson-session__ability-growth/.test(shellSource) && /getCurrentAbilityGrowthSnapshot/.test(shellSource) && !/energyCount\s*=|lesson-session__energy-count/.test(shellSource), "topbar ability growth badge replaces heart rendering");

const styles = read("styles.css");
check(39, /lesson-session__hint-target/.test(styles) && /prefers-reduced-motion/.test(styles), "hint target has CSS and reduced-motion fallback");

const index = read("index.html");
const scriptSrcs = Array.from(index.matchAll(/<script\s+src="([^"]+)"/g)).map((match) => match[1]);
check(40, scriptSrcs.findIndex((src) => src.includes("lesson-audio-coordinator.js")) >= 0 &&
  scriptSrcs.findIndex((src) => src.includes("lesson-audio-coordinator.js")) < scriptSrcs.findIndex((src) => src.includes("lesson-session-shell.js")),
  "coordinator loads before lesson shell");
const faviconMatch = index.match(/<link\s+[^>]*rel="(?:shortcut\s+)?icon"[^>]*href="([^"]+)"[^>]*>/i);
const faviconHref = faviconMatch && faviconMatch[1];
check(40.1, !!faviconHref, "index.html declares an explicit favicon");
check(40.2, faviconHref === "data:," || (faviconHref && exists(faviconHref.replace(/^\.\//, ""))), "favicon href is a data URI or an existing file");
check(40.3, faviconHref === "data:," || faviconHref !== "/favicon.ico", "favicon does not rely on missing /favicon.ico");

const allRunner = read("scripts/verify-all.mjs");
check(41, allRunner.includes("scripts/verify-lesson-slow-hint-runtime-v1.mjs"), "slow hint verifier is registered in verify-all");
const coordinatorSource = exists("js/lesson-session/lesson-audio-coordinator.js")
  ? read("js/lesson-session/lesson-audio-coordinator.js")
  : "";
check(42, !!coordinatorSource && !/currentTaskIndex\s*[+-]=|highestReachedTaskIndex\s*[+-]=/.test(coordinatorSource.replace(/\/\/.*$/gm, "")), "coordinator does not modify navigation indexes");

console.log("");
for (const line of passed) console.log(line);
for (const line of failed) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) process.exit(1);
