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

function stripComments(source) {
  return String(source || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.disabled = false;
    this._text = "";
    this.eventListeners = {};
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
      toggle: (name, force) => {
        if (force === true) classes.add(name);
        else if (force === false) classes.delete(name);
        else if (classes.has(name)) classes.delete(name);
        else classes.add(name);
        return classes.has(name);
      },
    };
    Object.defineProperty(this, "className", {
      get: () => Array.from(classes).join(" "),
      set: (value) => {
        classes.clear();
        String(value || "").split(/\s+/).filter(Boolean).forEach((name) => classes.add(name));
      },
    });
    Object.defineProperty(this, "textContent", {
      get: () => this._text + this.children.map((child) => child.textContent || "").join(""),
      set: (value) => {
        this._text = String(value || "");
        this.children = [];
      },
    });
    Object.defineProperty(this, "firstChild", {
      get: () => this.children[0] || null,
    });
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === "class") this.className = value;
    if (name === "disabled") this.disabled = true;
  }
  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
  }
  appendChild(child) {
    if (!child) return child;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index >= 0) this.children.splice(index, 1);
    if (child) child.parentNode = null;
    return child;
  }
  addEventListener(type, handler) {
    if (!this.eventListeners[type]) this.eventListeners[type] = [];
    this.eventListeners[type].push(handler);
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const result = [];
    const matches = (node) => {
      if (!node) return false;
      if (selector.startsWith(".")) return node.classList.contains(selector.slice(1));
      if (/^\[.+\]$/.test(selector)) {
        const match = selector.match(/^\[([^=]+)(?:="([^"]*)")?\]$/);
        if (!match) return false;
        const value = node.getAttribute(match[1]);
        return match[2] == null ? value != null : value === match[2];
      }
      return node.tagName === selector.toUpperCase();
    };
    const walk = (node) => {
      (node.children || []).forEach((child) => {
        if (matches(child)) result.push(child);
        walk(child);
      });
    };
    walk(this);
    return result;
  }
}

global.document = {
  createElement: (tag) => new FakeElement(tag),
  createElementNS: (ns, tag) => new FakeElement(tag),
  createTextNode: (text) => {
    const node = new FakeElement("#text");
    node.textContent = text;
    return node;
  },
};

for (const file of [
  "js/lesson-session/lesson-session-shell.js",
  "js/lesson-session/lesson-audio-coordinator.js",
]) {
  try {
    execFileSync(process.execPath, ["--check", file], { cwd: ROOT, stdio: "pipe" });
    check(`syntax:${file}`, true, `${file} syntax ok`);
  } catch (error) {
    check(`syntax:${file}`, false, `${file} syntax ok`, error.message);
  }
}

const shellSource = read("js/lesson-session/lesson-session-shell.js");
const shellCode = stripComments(shellSource);
const audioSource = read("js/lesson-session/lesson-audio-coordinator.js");
const allRunner = read("scripts/verify-all.mjs");

let shell = null;
let domain = null;
try {
  delete require.cache[require.resolve("../js/lesson-session/lesson-session-shell.js")];
  shell = require("../js/lesson-session/lesson-session-shell.js");
} catch (error) {
  check(1, false, "lesson shell loads", error.message);
}
check(1, !!shell, "lesson shell loads");

try {
  domain = require("../js/domain/course-content/course-content-domain.js");
} catch (error) {
  check(2, false, "course content domain loads", error.message);
}
check(2, !!domain, "course content domain loads");

const tasks = domain && typeof domain.getTasksByLesson === "function" ? domain.getTasksByLesson("pre-a1-001") : [];
const byId = Object.fromEntries(tasks.map((task) => [task.id, task]));
const types = Array.from(new Set(tasks.map((task) => task.type))).sort();

check(3, tasks.length === 18, "can read the formal coffee microtask list", `count=${tasks.length}`);
check(4, tasks.every((task) => task.id && task.type), "every microtask has id and type");
check(5, types.join(",") === [
  "completion_summary",
  "intro",
  "listen",
  "listen_choice",
  "politeness_choice",
  "recall_prompt",
  "repeat_chunk",
  "repeat_sentence",
  "scenario_output",
  "scene",
  "substitution",
  "tap_to_understand",
].join(","), "expected coffee task types are explicit", types.join(","));

const requiredApi = [
  "createMicroTaskLessonState",
  "normalizeTaskExecutionState",
  "getTaskExecutionDefinition",
  "getTaskExecutableAction",
  "canCompleteMicroTask",
  "applyTaskExecutionEvent",
  "buildMicroTaskCompletionSummary",
  "startTaskAudioPlayback",
  "completeTaskAudioPlayback",
  "startTaskRecording",
  "finishTaskRecording",
  "confirmTaskRecording",
];
requiredApi.forEach((name, index) => check(6 + index, typeof shell?.[name] === "function", `${name} exists`));

const state = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(state);

check(20, state && typeof state.taskExecutionByTask === "object", "microtask state owns taskExecutionByTask");
check(21, state && typeof state.taskPlaybackByTask === "object", "microtask state owns taskPlaybackByTask");
check(22, state && typeof state.recordingByTask === "object", "microtask state owns recordingByTask");
check(23, state && typeof state.listenChoiceByTask === "object", "microtask state owns listenChoiceByTask");
check(24, state && typeof state.tapTargetsByTask === "object", "microtask state owns tapTargetsByTask");

for (const task of tasks) {
  const def = shell?.getTaskExecutionDefinition ? shell.getTaskExecutionDefinition(task) : null;
  check(`25:${task.id}`, !!def && def.type === task.type && def.executableAction && def.completionCondition, `${task.id} has an explicit execution contract`);
}

const unknownTask = { id: "unknown-real-task", type: "mystery_task", completionCondition: "mystery" };
const unknownDef = shell?.getTaskExecutionDefinition ? shell.getTaskExecutionDefinition(unknownTask) : null;
check(26, unknownDef?.known === false, "unknown task type does not silently pass");
check(27, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(unknownTask, state).canComplete === false : false, "unknown task cannot complete");

check(28, /LessonAudioCoordinator/.test(shellSource) && /play\(/.test(audioSource), "listening tasks use LessonAudioCoordinator");
check(29, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_staff, state).canComplete === false : false, "listen task cannot advance before playback completes");

const listenState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(listenState);
let playResult = shell?.applyTaskExecutionEvent ? shell.applyTaskExecutionEvent(listenState, byId.listen_staff, "playback_started") : null;
check(30, playResult?.changed === true && listenState.taskPlaybackByTask.listen_staff?.playbackStarted === true, "playback_started marks playback as started");
check(31, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_staff, listenState).canComplete === false : false, "playback_started alone cannot complete listen task");
playResult = shell?.applyTaskExecutionEvent ? shell.applyTaskExecutionEvent(listenState, byId.listen_staff, "playback_completed") : null;
check(32, playResult?.changed === true && listenState.taskPlaybackByTask.listen_staff?.playbackCompleted === true, "playback_completed marks listen task complete-ready");
check(33, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_staff, listenState).canComplete === true : false, "playback completion allows listen task to advance");

const listenChoiceState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(listenChoiceState);
check(34, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_choice, listenChoiceState).canComplete === false : false, "listen_choice cannot complete initially");
const staleListenChoiceState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(staleListenChoiceState);
staleListenChoiceState.taskProgress.listen_choice = {};
const normalizedRound = shell?.getListenChoiceRuntimeState
  ? shell.getListenChoiceRuntimeState(staleListenChoiceState, byId.listen_choice)
  : null;
check(34.1, normalizedRound?.roundIndex === 0 && normalizedRound?.displayIndex === 1, "listen_choice empty draft renders first round instead of NaN");
check(34.2, normalizedRound?.round?.id === byId.listen_choice?.rounds?.[0]?.id, "listen_choice empty draft resolves the first real round");
const taskLevelPlaybackState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(taskLevelPlaybackState);
taskLevelPlaybackState.taskPlaybackByTask.listen_choice = { playbackCompleted: true };
const taskLevelRoundPlayback = shell?.getListenChoiceRoundPlaybackState
  ? shell.getListenChoiceRoundPlaybackState(taskLevelPlaybackState, byId.listen_choice, byId.listen_choice?.rounds?.[0])
  : null;
check(34.3, taskLevelRoundPlayback?.playbackCompleted === true, "listen_choice option click accepts legacy task-level playback completion for the current round");
const listenChoiceAction = shell?.getTaskExecutableAction ? shell.getTaskExecutableAction(byId.listen_choice, taskLevelPlaybackState) : null;
check(34.4, typeof listenChoiceAction?.label === "string" && !listenChoiceAction.label.includes("?"), "listen_choice primary action label is readable Chinese rather than placeholder question marks");
let wrong = shell?.applyTaskExecutionEvent ? shell.applyTaskExecutionEvent(listenChoiceState, byId.listen_choice, "listen_choice_selected", { selected: "wrong" }) : null;
check(35, wrong?.evidenceEvent === "listen_choice_wrong", "wrong listen choice returns wrong evidence");
check(36, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_choice, listenChoiceState).canComplete === false : false, "wrong listen choice cannot complete task");
for (const round of byId.listen_choice?.rounds || []) {
  shell?.applyTaskExecutionEvent?.(listenChoiceState, byId.listen_choice, "listen_choice_selected", { roundId: round.id, selected: round.correctAnswer });
}
check(37, listenChoiceState.listenChoiceByTask?.listen_choice?.correctRounds === byId.listen_choice?.rounds.length, "all listen_choice rounds are tracked");
check(38, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.listen_choice, listenChoiceState).canComplete === true : false, "listen_choice completes only after all rounds");
check(38.1, !/progress\.roundIndex\s*\+=\s*1/.test(shellCode), "listen_choice render does not double-advance roundIndex after applyTaskExecutionEvent");
const transitionState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(transitionState);
const transitionTask = byId.listen_choice;
const firstTransition = shell?.applyListenChoiceCorrectAnswer
  ? shell.applyListenChoiceCorrectAnswer(transitionState, transitionTask, transitionTask?.rounds?.[0]?.correctAnswer)
  : null;
const secondTransition = shell?.applyListenChoiceCorrectAnswer
  ? shell.applyListenChoiceCorrectAnswer(transitionState, transitionTask, transitionTask?.rounds?.[1]?.correctAnswer)
  : null;
const secondRoundState = shell?.getListenChoiceRuntimeState
  ? shell.getListenChoiceRuntimeState(transitionState, transitionTask)
  : null;
const thirdTransition = shell?.applyListenChoiceCorrectAnswer
  ? shell.applyListenChoiceCorrectAnswer(transitionState, transitionTask, transitionTask?.rounds?.[2]?.correctAnswer)
  : null;
const completedAction = shell?.getTaskExecutableAction ? shell.getTaskExecutableAction(transitionTask, transitionState) : null;
check(38.2, firstTransition?.changed === true && firstTransition?.roundIndex === 1, "listen_choice pure transition advances 1/3 to 2/3");
check(38.3, secondTransition?.changed === true && secondTransition?.roundIndex === 2, "listen_choice pure transition advances 2/3 to 3/3");
check(38.4, secondRoundState?.displayIndex === 3 && secondRoundState?.totalRounds === 3, "listen_choice view state says 3/3 after second correct answer");
check(38.5, secondRoundState?.displayIndex !== 2, "listen_choice does not stay stuck at 2/3 after second correct answer");
check(38.6, thirdTransition?.ready === true && transitionState.taskProgress.listen_choice?.ready === true, "listen_choice final round marks task ready");
check(38.7, completedAction?.label === "听辨完成，继续" && completedAction?.disabled === false, "listen_choice final round enables completion action");
const beforeFinalState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(beforeFinalState);
shell?.applyListenChoiceCorrectAnswer?.(beforeFinalState, transitionTask, transitionTask?.rounds?.[0]?.correctAnswer);
shell?.applyListenChoiceCorrectAnswer?.(beforeFinalState, transitionTask, transitionTask?.rounds?.[1]?.correctAnswer);
const beforeFinalView = shell?.getListenChoiceViewState ? shell.getListenChoiceViewState(transitionTask, beforeFinalState) : null;
const beforeFinalAction = shell?.getTaskExecutableAction ? shell.getTaskExecutableAction(transitionTask, beforeFinalState) : null;
shell?.applyListenChoiceCorrectAnswer?.(beforeFinalState, transitionTask, transitionTask?.rounds?.[2]?.correctAnswer);
const finalView = shell?.getListenChoiceViewState ? shell.getListenChoiceViewState(transitionTask, beforeFinalState) : null;
const finalAction = shell?.getTaskExecutableAction ? shell.getTaskExecutableAction(transitionTask, beforeFinalState) : null;
const restoredFinalState = JSON.parse(JSON.stringify(beforeFinalState));
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(restoredFinalState);
const restoredFinalView = shell?.getListenChoiceViewState ? shell.getListenChoiceViewState(transitionTask, restoredFinalState) : null;
const restoredFinalAction = shell?.getTaskExecutableAction ? shell.getTaskExecutableAction(transitionTask, restoredFinalState) : null;
check(38.71, beforeFinalView?.isComplete === false && beforeFinalView?.canAdvance === false && beforeFinalAction?.disabled === true && beforeFinalAction?.label === "选择你听到的内容", "listen_choice third round before final answer keeps primary disabled");
check(38.72, finalView?.isComplete === true && finalView?.canAdvance === true && finalView?.actionLabel === "听辨完成，继续", "listen_choice final answer produces complete view state");
check(38.73, finalAction?.label === "听辨完成，继续" && finalAction?.disabled === false && finalAction?.action === "advance", "listen_choice final answer enables primary action model");
check(38.74, beforeFinalState.taskProgress.listen_choice?.ready === true && beforeFinalState.taskProgress.listen_choice?.correctRounds === 3, "listen_choice final state is written back to authoritative taskProgress");
check(38.75, restoredFinalView?.isComplete === true && restoredFinalAction?.disabled === false, "listen_choice restored draft keeps final primary action enabled");
check(38.76, /getListenChoiceViewState\(task, state\)/.test(shellCode) && /getListenChoiceViewState\(task, state\)[\s\S]{0,220}isComplete/.test(shellCode), "listen_choice completion predicate reads unified view state");
let clickAdvanced = false;
let clickButtonEnabled = false;
let clickButtonLabel = "";
let taskCompletedCountAfterClick = 0;
try {
  const lessonForRender = { lessonId: "pre-a1-001", title: "Coffee", microTasks: tasks };
  const listenIndex = tasks.findIndex((task) => task.id === "listen_choice");
  const container = new FakeElement("div");
  const renderedShellState = shell?.renderLessonSessionShell
    ? shell.renderLessonSessionShell(container, { lesson: lessonForRender })
    : null;
  if (renderedShellState?.microTaskState) {
    renderedShellState.microTaskState.currentTaskIndex = listenIndex;
    renderedShellState.microTaskState.highestReachedTaskIndex = listenIndex;
    renderedShellState.microTaskState.listenChoiceByTask.listen_choice = JSON.parse(JSON.stringify(beforeFinalState.listenChoiceByTask.listen_choice));
    renderedShellState.microTaskState.taskProgress.listen_choice = JSON.parse(JSON.stringify(beforeFinalState.taskProgress.listen_choice));
    shell.__rerenderForTests?.();
    const primaryButton = container.querySelector(".lesson-session__primary-button");
    clickButtonEnabled = !!primaryButton && primaryButton.disabled === false;
    clickButtonLabel = primaryButton?.textContent || "";
    primaryButton?.eventListeners?.click?.[0]?.();
    clickAdvanced = renderedShellState.microTaskState.currentTaskIndex === listenIndex + 1;
    taskCompletedCountAfterClick = (renderedShellState.microTaskState.completedTaskIds || []).filter((id) => id === "listen_choice").length;
  }
} catch (error) {
  clickButtonLabel = error.message;
}
check(38.77, clickButtonEnabled && clickButtonLabel === "听辨完成，继续", "listen_choice rendered primary button is enabled after final round");
check(38.78, clickAdvanced, "listen_choice rendered primary click advances to the next task");
check(38.79, taskCompletedCountAfterClick === 1, "listen_choice rendered primary click writes task_completed once");
check(38.8, !/setTimeout\(function \(\) \{[\s\S]{0,380}progress\.(?:correctRounds|roundIndex|ready|advancing)/.test(shellSource), "listen_choice delayed feedback does not mutate stale captured progress");
const playbackIsolationState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(playbackIsolationState);
shell?.applyTaskExecutionEvent?.(playbackIsolationState, transitionTask, "playback_completed", { roundId: transitionTask?.rounds?.[1]?.id });
const secondPlayback = shell?.getListenChoiceRoundPlaybackState?.(playbackIsolationState, transitionTask, transitionTask?.rounds?.[1]);
const thirdPlayback = shell?.getListenChoiceRoundPlaybackState?.(playbackIsolationState, transitionTask, transitionTask?.rounds?.[2]);
check(38.9, secondPlayback?.playbackCompleted === true && !thirdPlayback?.playbackCompleted, "listen_choice round playback completion does not leak from 2/3 to 3/3");
const hintState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(hintState);
shell?.applyTaskExecutionEvent?.(hintState, transitionTask, "playback_completed", { roundId: transitionTask?.rounds?.[1]?.id });
shell?.applyListenChoiceCorrectAnswer?.(hintState, transitionTask, transitionTask?.rounds?.[0]?.correctAnswer);
const beforeHintRound = shell?.getListenChoiceRuntimeState?.(hintState, transitionTask);
const beforeHintPlayback = shell?.getListenChoiceRoundPlaybackState?.(hintState, transitionTask, transitionTask?.rounds?.[1]);
const levelOneHint = shell?.buildListenChoiceHintMessage?.(transitionTask, beforeHintRound?.round, 1);
const levelTwoHint = shell?.buildListenChoiceHintMessage?.(transitionTask, beforeHintRound?.round, 2);
const levelThreeHint = shell?.buildListenChoiceHintMessage?.(transitionTask, beforeHintRound?.round, 3);
const afterHintRound = shell?.getListenChoiceRuntimeState?.(hintState, transitionTask);
const afterHintPlayback = shell?.getListenChoiceRoundPlaybackState?.(hintState, transitionTask, transitionTask?.rounds?.[1]);
check(38.10, beforeHintRound?.roundIndex === afterHintRound?.roundIndex && beforeHintRound?.listenChoice?.correctRounds === afterHintRound?.listenChoice?.correctRounds, "listen_choice hint does not reset roundIndex or correctRounds");
check(38.11, beforeHintPlayback?.playbackCompleted === afterHintPlayback?.playbackCompleted, "listen_choice hint does not clear current round playback state");
check(38.12, [levelOneHint, levelTwoHint, levelThreeHint].every((message) => typeof message === "string" && message.trim() && !/\?{3,}|�|\\uFFFD|undefined|null|\[object Object\]/.test(message)), "listen_choice hint messages are readable Chinese without placeholder question marks");
check(38.13, typeof levelThreeHint === "string" && /iced|hot|large|coffee|tea|water|milk|please/i.test(levelThreeHint), "listen_choice level-3 hint is generated from current round option differences");
const hintSourceSlice = shellSource.slice(shellSource.indexOf("function resolveHintText"), shellSource.indexOf("function recordHintUse"));
check(38.14, !/\?{3,}|�|\\uFFFD/.test(hintSourceSlice), "user-visible hint source contains no consecutive question mark placeholders or replacement characters");

const tapState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(tapState);
check(39, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.tap_understand, tapState).canComplete === false : false, "tap_to_understand cannot complete before taps");
const tapTargets = Array.isArray(byId.tap_understand?.tapTargets) && byId.tap_understand.tapTargets.length
  ? byId.tap_understand.tapTargets
  : [{ text: byId.tap_understand?.targetText }];
const firstTarget = tapTargets[0]?.text;
if (tapTargets.length > 1) shell?.applyTaskExecutionEvent?.(tapState, byId.tap_understand, "tap_target_completed", { targetText: firstTarget });
check(40, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.tap_understand, tapState).canComplete === false : false, "partial tap targets cannot complete");
for (const target of tapTargets) {
  shell?.applyTaskExecutionEvent?.(tapState, byId.tap_understand, "tap_target_completed", { targetText: target.text });
}
check(41, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.tap_understand, tapState).canComplete === true : false, "all tap targets allow completion");

const speechState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(speechState);
check(42, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.repeat_like, speechState).canComplete === false : false, "speech task cannot complete before recording");
shell?.applyTaskExecutionEvent?.(speechState, byId.repeat_like, "playback_completed", { standard: true });
shell?.applyTaskExecutionEvent?.(speechState, byId.repeat_like, "recording_finished", { durationMs: 400, mockBoundary: "browser_recording_mock" });
check(43, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.repeat_like, speechState).canComplete === false : false, "recording under 800ms cannot complete");
shell?.applyTaskExecutionEvent?.(speechState, byId.repeat_like, "recording_finished", { durationMs: 900, mockBoundary: "browser_recording_mock" });
check(44, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.repeat_like, speechState).canComplete === false : false, "valid recording still requires user confirmation");
shell?.applyTaskExecutionEvent?.(speechState, byId.repeat_like, "recording_confirmed");
check(45, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.repeat_like, speechState).canComplete === true : false, "confirmed valid recording completes speech task");

const substitutionState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(substitutionState);
check(46, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.substitution_one, substitutionState).canComplete === false : false, "substitution cannot complete before selection");
shell?.applyTaskExecutionEvent?.(substitutionState, byId.substitution_one, "option_selected", { value: "I'd like a tea, please." });
check(47, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.substitution_one, substitutionState).canComplete === false : false, "substitution requiring speech cannot complete from selection only");
shell?.applyTaskExecutionEvent?.(substitutionState, byId.substitution_one, "recording_finished", { durationMs: 1000, mockBoundary: "browser_recording_mock" });
shell?.applyTaskExecutionEvent?.(substitutionState, byId.substitution_one, "recording_confirmed");
check(48, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.substitution_one, substitutionState).canComplete === true : false, "substitution completes after legal selection and recording");

const scenarioState = shell?.createMicroTaskLessonState ? shell.createMicroTaskLessonState({ microTasks: tasks }) : {};
if (shell?.normalizeTaskExecutionState) shell.normalizeTaskExecutionState(scenarioState);
check(49, /task\.type !== "scenario_output"/.test(shellSource), "scenario_output content does not reveal full answer by default");
check(50, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.scenario_fixed, scenarioState).canComplete === false : false, "scenario_output cannot complete before question and recording");
shell?.applyTaskExecutionEvent?.(scenarioState, byId.scenario_fixed, "playback_completed");
check(51, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.scenario_fixed, scenarioState).canComplete === false : false, "scenario question playback alone cannot complete");
shell?.applyTaskExecutionEvent?.(scenarioState, byId.scenario_fixed, "recording_finished", { durationMs: 1000, mockBoundary: "browser_recording_mock" });
shell?.applyTaskExecutionEvent?.(scenarioState, byId.scenario_fixed, "recording_confirmed");
check(52, shell?.canCompleteMicroTask ? shell.canCompleteMicroTask(byId.scenario_fixed, scenarioState).canComplete === true : false, "scenario_output completes after playback and confirmed recording");

const summary = shell?.buildMicroTaskCompletionSummary ? shell.buildMicroTaskCompletionSummary({
  completedTaskIds: ["goal", "listen_choice", "tap_understand", "repeat_like"],
  taskProgress: {
    listen_choice: { correctRounds: 3, wrongAttempts: 1 },
    substitution_one: { displayedSentence: "I'd like a tea, please." },
  },
  speechCompletedTaskIds: ["repeat_like"],
  recordingByTask: { repeat_like: { durationMs: 1100, userConfirmed: true } },
  lessonGrowthByTask: { a: { awarded: 4 } },
  lessonGrowthValue: 4,
}, tasks, [
  { type: "listen_choice_wrong" },
  { type: "listen_choice_correct" },
  { type: "listen_choice_correct" },
  { type: "listen_choice_correct" },
  { type: "speech_completed" },
]) : null;
check(53, summary?.completedTaskCount === 4 && summary?.totalTaskCount === 18, "completion summary uses completed / total from real tasks");
check(54, summary?.listeningCorrectCount === 3 && summary?.listeningWrongCount === 1, "completion summary uses real listen evidence counts");
check(55, summary?.speechCompletedCount === 1 && summary?.recordingDurationMs === 1100, "completion summary uses real recording state");
check(56, summary?.lessonGrowthValue === 4, "completion summary includes lessonGrowthValue");

check(57, !/var\s+ready\s*=\s*\[[^\]]*intro[^\]]*scene[^\]]*listen[^\]]*completion_summary/.test(shellCode), "intro/scene/listen are no longer unconditionally ready");
check(58, /canCompleteMicroTask\([^)]*task[^)]*state/.test(shellCode), "advance path uses unified completion predicate");
check(59, /advanceMicroTask[\s\S]{0,900}canCompleteMicroTask/.test(shellCode), "advanceMicroTask guards on completion predicate");
check(60, !/click['"],\s*function\s*\(\)\s*\{\s*if\s*\(ready\)\s*advanceMicroTask/.test(shellCode), "primary click is not a generic ready-then-advance shortcut");
check(61, /MediaRecorder|browser_recording_mock/.test(shellSource), "recording runtime has real API path or explicit mock boundary");
check(62, /beginRecording\(\)/.test(audioSource) && /stop\("recording"\)/.test(audioSource), "recording starts by stopping lesson audio");
check(63, !/new\s+LessonAudioCoordinator|createAudioCoordinator/.test(shellCode), "no second AudioCoordinator is created");
check(64, shell?.getLessonGrowthBaseValue?.(byId.scenario_fixed) === 3 && shell?.HINT_FACTOR_BY_LEVEL?.[3] === 0.4, "existing lesson growth weights and hint factors remain");
check(65, !/yks_lesson_xp|yks_session_xp|lessonXpAccount|sessionXpAccount/.test(shellCode), "no new XP account is created");
check(66, /task_reassessment_completed/.test(shellSource) && /awardLessonGrowthForTask/.test(shellSource), "reassessment remains connected to existing growth settlement");
check(67, /goToPreviousMicroTask/.test(shellSource) && /highestReachedTaskIndex/.test(shellSource), "previous-step and non-decreasing progress contracts remain");
check(68, /toggleSlow/.test(shellSource) && /SLOW_REPLAY_RATE\s*=\s*0\.8/.test(audioSource), "slow playback remains at 0.8 through the coordinator");
check(69, !/RuntimeProgressSummary\.getAbilityGrowth\(\)[\s\S]{0,120}lessonGrowthValue/.test(shellCode), "XP badge continues to read lessonGrowthValue rather than global total");
check(70, !/reading-filter|ReadingFilterRuntime/.test(shellSource), "reading page/runtime is untouched by coffee lesson runtime");
check(71, allRunner.includes("scripts/verify-coffee-lesson-executable-runtime-v1.mjs"), "new verifier is registered in verify-all");
check(
  72,
  /task\.type\s*===\s*"listen_choice"[\s\S]*getListenChoiceRuntimeState[\s\S]*roundId:\s*currentRound\.id[\s\S]*source:\s*"lesson_listen_choice_round"/.test(shellCode),
  "listen_choice current round is eligible for automatic round audio playback"
);

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Total: ${passed.length + failed.length}`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
