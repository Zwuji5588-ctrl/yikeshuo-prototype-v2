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

function stripComments(source) {
  return String(source || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.style = {};
    this._text = "";
    this.disabled = false;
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
  addEventListener() {}
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const result = [];
    const walk = (node) => {
      (node.children || []).forEach((child) => {
        if (matches(child, selector)) result.push(child);
        walk(child);
      });
    };
    walk(this);
    return result;
  }
}

function matches(el, selector) {
  if (!el) return false;
  if (selector.startsWith(".")) return el.classList.contains(selector.slice(1));
  if (/^\[.+\]$/.test(selector)) {
    const match = selector.match(/^\[([^=]+)(?:="([^"]*)")?\]$/);
    if (!match) return false;
    const value = el.getAttribute(match[1]);
    return match[2] == null ? value != null : value === match[2];
  }
  return el.tagName === selector.toUpperCase();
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

check(1, exists("scripts/verify-lesson-ability-growth-badge-v1.mjs"), "new verifier file exists");

for (const file of [
  "js/lesson-session/lesson-session-shell.js",
  "js/lesson-session/lesson-completion-pipeline.js",
  "js/system/runtime-progress-summary.js",
  "styles.css",
]) {
  try {
    if (file.endsWith(".js")) execFileSync(process.execPath, ["--check", file], { cwd: ROOT, stdio: "pipe" });
    check(`syntax:${file}`, true, `${file} syntax ok`);
  } catch {
    check(`syntax:${file}`, false, `${file} syntax ok`);
  }
}

const shellSource = read("js/lesson-session/lesson-session-shell.js");
const shellCode = stripComments(shellSource);
const completionSource = read("js/lesson-session/lesson-completion-pipeline.js");
const runtimeSummarySource = read("js/system/runtime-progress-summary.js");
const css = read("styles.css");
const allRunner = read("scripts/verify-all.mjs");

let shell = null;
try {
  delete require.cache[require.resolve("../js/lesson-session/lesson-session-shell.js")];
  shell = require("../js/lesson-session/lesson-session-shell.js");
} catch (error) {
  check(2, false, "lesson shell module loads", error.message);
}
check(2, !!shell, "lesson shell module loads");

check(3, shellSource.includes("lesson-session__back ls-close"), "course topbar keeps close button");
check(4, shellSource.includes("lesson-session__progress ls-progress"), "course topbar keeps progress bar");
check(5, /highestReachedTaskIndex/.test(shellSource) && /progressPercent/.test(shellSource), "progress still uses highestReachedTaskIndex projection");
check(6, !/M12 21s-7\.5-4\.5/.test(shellSource), "topbar no longer renders heart svg path");
check(7, !shellSource.includes("剩余爱心"), "source no longer contains remaining-hearts copy");
check(8, !/生命值|剩余次数/.test(shellSource), "source no longer contains life-count semantics");
check(9, !/var\s+energy\b|energyCount|lesson-session__energy-count|ls-energy/.test(shellCode), "course topbar no longer uses energy/heart variable or class names");
check(10, !/\(\s*viewModel\.(?:currentTaskIndex|currentStepIndex)[^)]*\)\s*\+\s*1[\s\S]{0,160}(?:ability|badge|energy|count|xp)/i.test(shellCode), "right top value is not derived from current task index plus one");
check(11, typeof shell?.getCurrentAbilityGrowthSnapshot === "function", "global ability growth snapshot helper exists for completion summary");
check(12, shellSource.includes("RuntimeProgressSummary") && shellSource.includes("getAbilityGrowth"), "global snapshot helper calls RuntimeProgressSummary.getAbilityGrowth");
check(13, !/localStorage\.(?:getItem|setItem)\([^)]*(?:yks_lesson_xp|lessonXp|sessionXp|legacy XP)/i.test(shellSource), "shell does not read or write legacy XP localStorage");
check(14, !/mock\s*growthResult\.xpDelta|growthResult\.xpDelta[\s\S]{0,120}ability/i.test(shellSource), "topbar ability does not read mock growthResult xpDelta");
check(15, typeof shell?.renderAbilityGrowthBadge === "function", "ability growth badge renderer exists");
check(15.1, typeof shell?.normalizeLessonGrowthState === "function", "lesson growth state normalizer exists");
check(15.2, typeof shell?.getLessonGrowthValue === "function", "lesson growth value helper exists");
check(15.3, typeof shell?.getLessonGrowthBaseValue === "function", "lesson growth base weight helper exists");
check(15.4, typeof shell?.calculateTaskLessonGrowthAward === "function", "task lesson growth award calculator exists");
check(15.5, typeof shell?.awardLessonGrowthForTask === "function", "lesson growth award helper exists");
check(15.6, typeof shell?.buildLessonGrowthResult === "function", "lesson growth result builder exists");
check(16, typeof shell?.buildGlobalAbilityGrowthResult === "function", "global ability growth completion result builder exists");
check(17, typeof shell?.formatAbilityGrowthSummaryRows === "function", "ability growth summary formatter exists");

function withAbilityGrowth(value, fn) {
  global.window = { RuntimeProgressSummary: { getAbilityGrowth: () => value } };
  return fn();
}

let snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: 286, maxScore: 1000 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(18, snapshot?.score === 286, "snapshot exposes score from RuntimeProgressSummary");
check(19, snapshot?.maxScore === 1000, "snapshot exposes maxScore from RuntimeProgressSummary");
check(20, snapshot?.available === true, "snapshot marks RuntimeProgressSummary data as available");
check(21, snapshot?.progressPercent === 29, "snapshot returns clamped rounded percent");

snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: -4, maxScore: 1000 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(22, snapshot?.score === 0, "ability score supports and clamps to 0");

snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: 1000, maxScore: 1000 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(23, snapshot?.score === 1000, "ability score supports 1000");

snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: 1234, maxScore: 1000 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(24, snapshot?.score === 1000, "ability score above max is clamped");

snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: Number.NaN, maxScore: 1000 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(25, snapshot?.score === 0 && snapshot?.available === false, "non-finite score falls back safely");

snapshot = shell?.getCurrentAbilityGrowthSnapshot
  ? withAbilityGrowth({ score: 286, maxScore: 0 }, () => shell.getCurrentAbilityGrowthSnapshot())
  : null;
check(26, snapshot?.score === 0 && snapshot?.maxScore === 1000 && snapshot?.available === false, "invalid maxScore falls back safely");

global.window = {};
snapshot = shell?.getCurrentAbilityGrowthSnapshot ? shell.getCurrentAbilityGrowthSnapshot() : null;
check(27, snapshot?.score === 0 && snapshot?.maxScore === 1000 && snapshot?.available === false, "API unavailable falls back to 0/1000");

const badge = shell?.renderAbilityGrowthBadge ? shell.renderAbilityGrowthBadge({ lessonGrowthValue: 7 }) : null;
check(28, !!badge && badge.classList.contains("lesson-session__ability-growth"), "XP badge root exists");
check(29, !!badge && badge.querySelector(".lesson-session__ability-growth-icon")?.textContent === "XP", "XP icon is text, not emoji");
check(30, !!badge && badge.querySelector(".lesson-session__ability-growth-value")?.textContent === "7", "badge displays lesson growth value");
check(31, !!badge && badge.getAttribute("aria-label") === "本课成长值 7", "badge aria-label uses lesson growth wording");
check(32, !!badge && !/能力成长值|满分|经验值|本课成长值/.test(badge.textContent.replace("XP", "")), "visible badge avoids Chinese long copy");
check(32.1, !/renderAbilityGrowthBadge\(\s*getCurrentAbilityGrowthSnapshot/.test(shellSource), "top badge no longer reads global ability score directly");
check(32.2, /lessonGrowthValue/.test(shellSource), "course state and view model expose lessonGrowthValue");

const lesson = {
  lessonId: "lesson-a",
  title: "Full",
  microTasks: [{ id: "a", type: "intro" }, { id: "b", type: "listen" }, { id: "c", type: "completion_summary" }],
};
const createdState = shell?.createMicroTaskLessonState?.(lesson);
check(32.3, createdState && createdState.lessonGrowthByTask && Object.keys(createdState.lessonGrowthByTask).length === 0, "new lesson state starts with empty lessonGrowthByTask");
check(32.4, createdState?.lessonGrowthValue === 0, "new lesson state starts with lessonGrowthValue 0");
const vmA = shell?.getMicroTaskViewModel?.(lesson, {
  currentTaskIndex: 0,
  highestReachedTaskIndex: 2,
  completedTaskIds: [],
  speechCompletedTaskIds: [],
  startedTaskIds: [],
  feedback: "",
  taskProgress: {},
  lessonGrowthByTask: {},
  lessonGrowthValue: 0,
});
const vmB = shell?.getMicroTaskViewModel?.(lesson, {
  currentTaskIndex: 1,
  highestReachedTaskIndex: 2,
  completedTaskIds: [],
  speechCompletedTaskIds: [],
  startedTaskIds: [],
  feedback: "",
  taskProgress: {},
  lessonGrowthByTask: { b: { awarded: 2, baseValue: 2, hintFactor: 1, evidenceType: "task_completed" } },
  lessonGrowthValue: 2,
});
check(33, vmA?.progressPercent === vmB?.progressPercent && vmA?.progressPercent === 67, "returning to an earlier task does not reduce progress");
check(34, vmA?.lessonGrowthValue === 0 && vmB?.lessonGrowthValue === 2 && vmA?.progressPercent === vmB?.progressPercent, "same progress position can have different lesson growth values");
check(34.1, shell?.getLessonGrowthBaseValue?.({ type: "tap_to_understand" }) === 1, "tap_to_understand base lesson growth is 1");
check(34.2, shell?.getLessonGrowthBaseValue?.({ type: "listen_choice" }) === 2, "listen_choice base lesson growth is 2");
check(34.3, shell?.getLessonGrowthBaseValue?.({ type: "scenario_output" }) === 3, "scenario_output base lesson growth is 3");
check(34.4, shell?.getLessonGrowthBaseValue?.({ type: "intro" }) === 0 && shell?.getLessonGrowthBaseValue?.({ type: "completion_summary" }) === 0, "intro and completion summary do not award lesson growth");
check(34.5, shell?.calculateTaskLessonGrowthAward?.({ type: "scenario_output" }, { hintFactor: 1 })?.awarded === 3, "scenario output without hint awards 3");
check(34.6, shell?.calculateTaskLessonGrowthAward?.({ type: "scenario_output" }, { hintFactor: 0.4 })?.awarded === 1, "scenario output with level-3 hint awards minimum 1");
check(34.7, shell?.calculateTaskLessonGrowthAward?.({ type: "scene" }, { hintFactor: 1 })?.awarded === 0, "scene does not award lesson growth");

const awardState = shell?.createMicroTaskLessonState?.({ lessonId: "award", microTasks: [] });
const firstAward = shell?.awardLessonGrowthForTask?.(awardState, { id: "tap", type: "tap_to_understand" }, { hintFactor: 1, evidenceType: "task_completed" });
const duplicateAward = shell?.awardLessonGrowthForTask?.(awardState, { id: "tap", type: "tap_to_understand" }, { hintFactor: 1, evidenceType: "task_completed" });
check(34.8, firstAward?.delta === 1 && awardState?.lessonGrowthValue === 1, "first completed tap task increases lesson growth by 1");
check(34.9, duplicateAward?.delta === 0 && awardState?.lessonGrowthValue === 1, "duplicate completion does not increase lesson growth");
const hintedAward = shell?.awardLessonGrowthForTask?.(awardState, { id: "scenario", type: "scenario_output" }, { hintFactor: 0.4, evidenceType: "task_completed" });
const improvedAward = shell?.awardLessonGrowthForTask?.(awardState, { id: "scenario", type: "scenario_output" }, { hintFactor: 1, evidenceType: "task_reassessment_completed" });
check(34.10, hintedAward?.delta === 1 && improvedAward?.delta === 2 && awardState?.lessonGrowthByTask?.scenario?.awarded === 3, "better revisit only grants the positive difference");
check(34.11, shell?.buildLessonGrowthResult?.(awardState)?.lessonGrowthValue === 4, "lesson growth result uses summed lessonGrowthByTask awards");

const result = shell?.buildGlobalAbilityGrowthResult?.(
  { score: 286, maxScore: 1000, available: true },
  { score: 298, maxScore: 1000, available: true },
);
check(35, result?.beforeScore === 286, "globalAbilityGrowthResult records beforeScore");
check(36, result?.afterScore === 298, "globalAbilityGrowthResult records afterScore");
check(37, result?.delta === 12, "globalAbilityGrowthResult delta equals after-before");
check(38, result?.maxScore === 1000 && result?.source === "runtime_progress_summary", "globalAbilityGrowthResult records maxScore and source");

const noNegativeDelta = shell?.buildGlobalAbilityGrowthResult?.(
  { score: 300, maxScore: 1000, available: true },
  { score: 286, maxScore: 1000, available: true },
);
check(39, noNegativeDelta?.delta === 0, "globalAbilityGrowthResult delta is never negative");

const unavailableResult = shell?.buildGlobalAbilityGrowthResult?.(
  { score: 0, maxScore: 1000, available: false },
  { score: 0, maxScore: 1000, available: false },
);
check(40, unavailableResult?.source === "unavailable", "globalAbilityGrowthResult reports unavailable source");

const positiveRows = shell?.formatAbilityGrowthSummaryRows?.({ lessonGrowthValue: 7 }, result) || [];
const zeroRows = shell?.formatAbilityGrowthSummaryRows?.({ lessonGrowthValue: 0 }, noNegativeDelta) || [];
const unavailableRows = shell?.formatAbilityGrowthSummaryRows?.({ lessonGrowthValue: 0 }, unavailableResult) || [];
check(41, positiveRows.some((row) => row.label === "本课能力成长" && row.value === "+7"), "completion summary shows this lesson growth delta");
check(41.1, positiveRows.some((row) => row.label === "当前能力成长值" && row.value === "298 / 1000"), "completion summary still shows global total/max");
check(42, !positiveRows.some((row) => row.label === "能力成长值" && row.value === "+12"), "completion summary does not confuse global delta with lesson growth");
check(43, !zeroRows.some((row) => row.value === "+0"), "completion summary does not show +0");
check(44, zeroRows.some((row) => row.label === "当前能力成长值" && row.value === "286 / 1000"), "zero delta summary shows current total/max");
check(45, unavailableRows.some((row) => row.label === "能力成长值" && row.value === "暂未更新"), "unavailable summary reports not updated");

check(46, shellSource.includes("globalAbilityGrowthBefore") && shellSource.includes("globalAbilityGrowthAfter"), "course completion captures before and after global ability scores");
check(47, shellSource.includes("lessonGrowthResult") && shellSource.includes("globalAbilityGrowthResult"), "completion result separates lessonGrowthResult and globalAbilityGrowthResult");
check(48, !/DEFAULT_XP_DELTA[\s\S]{0,160}abilityGrowth/i.test(shellSource), "ability growth delta does not use DEFAULT_XP_DELTA");
check(49, /DEFAULT_XP_DELTA/.test(completionSource), "legacy DEFAULT_XP_DELTA remains only in compatibility pipeline");
check(50, /computeAbilityGrowthScore|getAbilityGrowth/.test(runtimeSummarySource), "existing RuntimeProgressSummary remains the ability score authority");
check(51, !/yks_lesson_xp|lessonXp|sessionXp/.test(shellSource), "no new lesson XP account key is introduced");
check(52, !/阅读|reading-filter|ReadingFilterRuntime/.test(shellSource), "lesson badge work does not touch reading page runtime");
check(53, css.includes(".ls-ability-growth") && css.includes(".lesson-session__ability-growth-icon"), "CSS defines XP ability badge");
check(54, !/\.ls-energy\b|lesson-session__energy-count/.test(css), "CSS no longer defines topbar heart energy classes");
check(55, /tabular-nums/.test(css), "ability score value uses tabular nums");
check(56, allRunner.includes("scripts/verify-lesson-ability-growth-badge-v1.mjs"), "new verifier is registered in verify-all");
check(57, read("scripts/verify-verify-all-runner.mjs").includes("verify-lesson-ability-growth-badge-v1"), "verify-all runner self-check knows new verifier");
check(58, runtimeSummarySource.includes("abilityGrowthContribution") && runtimeSummarySource.includes("provisional_course_growth_v1"), "RuntimeProgressSummary reads formal lesson contribution without changing task weights");
check(59, !/js\/reading\//.test(execFileSync("git", ["diff", "--name-only"], { cwd: ROOT, encoding: "utf8" })), "reading files are not modified");
check(60, !/feature-profile/.test(execFileSync("git", ["branch", "--show-current"], { cwd: ROOT, encoding: "utf8" })), "current branch is not feature-profile");

console.log("");
for (const line of passed) console.log(line);
for (const line of failed) console.log(line);
console.log("");
console.log(`Total: ${passed.length + failed.length}`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) process.exit(1);
