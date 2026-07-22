import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const shell = require("../js/lesson-session/lesson-session-shell.js");
const domain = require("../js/domain/course-content/course-content-domain.js");
const passed = [];
const failed = [];

function check(label, condition, detail = "") {
  const line = `[${condition ? "PASS" : "FAIL"}] ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function extractFunction(source, name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  if (start < 0) return "";
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  return "";
}

function normalizeLineEndings(source) {
  return String(source || "").replace(/\r\n/g, "\n");
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || "div").toUpperCase();
    this.children = [];
    this.attributes = {};
    this.className = "";
    this._text = "";
  }
  appendChild(child) { this.children.push(child); return child; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  get textContent() { return this._text + this.children.map((child) => child.textContent || "").join(""); }
  set textContent(value) { this._text = String(value || ""); this.children = []; }
}

global.document = {
  createElement: (tag) => new FakeElement(tag),
  createElementNS: (ns, tag) => new FakeElement(tag),
};

function withAbility(score, maxScore, callback) {
  const previousWindow = global.window;
  global.window = {
    RuntimeProgressSummary: {
      getAbilityGrowth() { return { score, maxScore }; },
    },
  };
  try {
    return callback();
  } finally {
    global.window = previousWindow;
  }
}

const shellSource = read("js/lesson-session/lesson-session-shell.js");
const styles = read("styles.css");
const lesson = domain.getLesson("pre-a1-001");
const executableTasks = lesson.microTasks.filter((task) => task.type !== "completion_summary");

check("top task position renderer exists", typeof shell.renderTaskPositionBadge === "function");
check("formal task counter excludes completion_summary", executableTasks.length === 17, `executable=${executableTasks.length}`);

const stateAtFive = shell.createMicroTaskLessonState(lesson);
stateAtFive.currentTaskIndex = 4;
stateAtFive.highestReachedTaskIndex = 7;
stateAtFive.lessonGrowthValue = 9;
const vmAtFive = withAbility(286, 1000, () => shell.getMicroTaskViewModel(lesson, stateAtFive));
check("view model exposes current executable task", vmAtFive?.currentExecutableTask === 5, `actual=${vmAtFive?.currentExecutableTask}`);
check("view model exposes executable task total", vmAtFive?.totalExecutableTasks === 17, `actual=${vmAtFive?.totalExecutableTasks}`);
check("stage ability bar reads the global ability snapshot", vmAtFive?.stageAbilityGrowth?.score === 286 && vmAtFive?.stageAbilityGrowth?.maxScore === 1000);
check("stage ability bar rounds 286/1000 to 29 percent", vmAtFive?.stageAbilityProgressPercent === 29, `actual=${vmAtFive?.stageAbilityProgressPercent}`);

const stateReturned = shell.createMicroTaskLessonState(lesson);
stateReturned.currentTaskIndex = 2;
stateReturned.highestReachedTaskIndex = 7;
stateReturned.lessonGrowthValue = 9;
const vmReturned = withAbility(286, 1000, () => shell.getMicroTaskViewModel(lesson, stateReturned));
check("returning to an earlier task updates the visible task position", vmReturned?.currentExecutableTask === 3, `actual=${vmReturned?.currentExecutableTask}`);
check("returning does not change the stage ability bar", vmReturned?.stageAbilityProgressPercent === vmAtFive?.stageAbilityProgressPercent);
check("highest reached remains available as a separate course fact", vmReturned?.highestReachedTaskIndex === 7);

const vmAbilityChanged = withAbility(600, 1000, () => shell.getMicroTaskViewModel(lesson, stateAtFive));
check("ability changes do not change task position", vmAbilityChanged?.currentExecutableTask === vmAtFive?.currentExecutableTask);
check("ability changes update only the stage bar projection", vmAbilityChanged?.stageAbilityProgressPercent === 60);
check("lesson growth is not used as stage ability", vmAtFive?.stageAbilityGrowth?.score !== stateAtFive.lessonGrowthValue);

const completionState = shell.createMicroTaskLessonState(lesson);
completionState.currentTaskIndex = lesson.microTasks.length - 1;
completionState.highestReachedTaskIndex = lesson.microTasks.length - 1;
const completionVm = withAbility(1000, 1000, () => shell.getMicroTaskViewModel(lesson, completionState));
check("completion summary does not create task 18/17", completionVm?.currentExecutableTask === 17 && completionVm?.totalExecutableTasks === 17);
check("full stage score fills the bar", completionVm?.stageAbilityProgressPercent === 100);

const positionBadge = typeof shell.renderTaskPositionBadge === "function"
  ? shell.renderTaskPositionBadge({ current: 5, total: 17 })
  : null;
check("task position badge displays current/total", positionBadge?.textContent === "5/17", `text=${positionBadge?.textContent}`);
check("task position badge has an accurate accessible label", positionBadge?.getAttribute("aria-label") === "当前任务 5/17");

const microRenderer = extractFunction(shellSource, "renderMicroTaskView");
const stepRenderer = extractFunction(shellSource, "renderStepView");
check("microtask top bar renders task position", /renderTaskPositionBadge/.test(microRenderer));
check("microtask top bar does not render lesson growth badge", !/renderAbilityGrowthBadge/.test(microRenderer));
check("microtask progress fill uses stage ability percent", /stageAbilityProgressPercent/.test(microRenderer));
check("legacy top bar follows the same stage ability and task position contract", /renderTaskPositionBadge/.test(stepRenderer) && /stageAbilityProgressPercent/.test(stepRenderer));
check("progress aria label describes stage ability", /阶段能力成长/.test(microRenderer));
check("task position CSS uses tabular numerals and bounded width", /\.ls-task-position\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums[\s\S]*?min-width:/m.test(styles));
check("task position CSS avoids an XP icon dependency", !/\.ls-task-position[\s\S]{0,500}clip-path/m.test(styles));

let checkpointShell = "";
try {
  checkpointShell = execFileSync("git", ["show", "ca6d780:js/lesson-session/lesson-session-shell.js"], { cwd: ROOT, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
} catch {}
check("listen_choice unique ViewState remains unchanged", Boolean(checkpointShell) && normalizeLineEndings(extractFunction(shellSource, "getListenChoiceViewState")) === normalizeLineEndings(extractFunction(checkpointShell, "getListenChoiceViewState")));

for (const line of [...passed, ...failed]) console.log(line);
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) {
  console.error("Top progress and stage ability contract verification FAILED");
  process.exit(1);
}
console.log("Top progress and stage ability contract verification passed");
