import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label, detail = "") {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

global.window = {
  RuntimeProgressSummary: {
    getAbilityGrowth() { return { score: 0, maxScore: 1000 }; }
  },
  LearningState: null
};
global.document = {
  createElement(tag) {
    return {
      tagName: String(tag).toUpperCase(),
      children: [],
      style: {},
      className: "",
      textContent: "",
      hidden: false,
      disabled: false,
      firstChild: null,
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute() {},
      appendChild(child) { this.children.push(child); this.firstChild = this.children[0] || null; return child; },
      removeChild(child) { this.children = this.children.filter((item) => item !== child); this.firstChild = this.children[0] || null; return child; },
      addEventListener() {}
    };
  },
  createElementNS(_ns, tag) { return this.createElement(tag); },
  createTextNode(text) { const node = this.createElement("#text"); node.textContent = String(text || ""); return node; }
};

const shell = await import(`../js/lesson-session/lesson-session-shell.js?ui-state=${Date.now()}`);
const shellApi = shell.default || shell;
const shellSource = read("js/lesson-session/lesson-session-shell.js");
const appSource = read("app.js");
const stylesSource = read("styles.css");

const lesson = {
  lessonId: "ui-state-lesson",
  title: "UI State",
  shortTitle: "UI State",
  microTasks: [
    {
      id: "listen_choice",
      type: "listen_choice",
      prompt: "Choose",
      rounds: [
        { id: "r1", correctAnswer: "A", options: ["A", "B"], targetText: "A" }
      ],
      internalLearningPhase: "comprehension",
      learningObjective: "ui-state"
    },
    {
      id: "tap",
      type: "tap_to_understand",
      prompt: "Tap",
      targetText: "I like coffee.",
      tapTargets: [{ text: "I like", translation: "like" }],
      internalLearningPhase: "comprehension",
      learningObjective: "ui-state"
    }
  ]
};

const state = shellApi.createMicroTaskLessonState(lesson);
const listenAction = shellApi.getTaskExecutableAction(lesson.microTasks[0], state);
const tapAction = shellApi.getTaskExecutableAction(lesson.microTasks[1], state);
const failedFinalization = shellApi.finalizeLessonCompletion({
  lesson,
  lessonId: lesson.lessonId,
  microTaskState: state,
  lessonGrowthResult: { lessonGrowthValue: 7, lessonGrowthByTask: {} },
  summary: { totalTasks: 2, completedTasks: 0 }
});
const noNext = shellApi.resolveNextLesson("missing-lesson");
const summary = shellApi.buildCompletionSummaryViewModel({
  lessonGrowthResult: { lessonGrowthValue: 0 },
  globalAbilityGrowthResult: null,
  summary: { totalTasks: 0, completedTasks: 0 },
  saveStatusLabel: "保存失败，请重试"
});

check(1, listenAction.disabled === true && listenAction.action === "select_choice", "listen_choice blocks the primary action before required user input");
check(2, tapAction.disabled === true && tapAction.action === "tap_targets", "tap_to_understand blocks the primary action before required taps");
check(3, failedFinalization.status === "failed", "lesson finalization exposes failed status when persistence is unavailable");
check(4, failedFinalization.completionFinalization?.status === "failed", "failed finalization keeps structured failure state");
check(5, failedFinalization.summaryViewModel?.saveStatusLabel !== "已保存", "failed finalization does not display saved state");
check(6, noNext === null, "missing next lesson resolves to null instead of current lesson fallback");
check(7, summary.globalAbilityGrowth.available === false, "completion summary exposes unavailable global growth state");
check(8, summary.stats.totalTasks === 0 && summary.stats.completedTasks === 0, "completion summary handles empty task totals safely");
check(9, /保存失败|淇濆瓨澶辫触/.test(shellSource), "lesson completion has a save-failed user state");
check(10, /已保存|宸蹭繚瀛/.test(shellSource), "lesson completion has a saved user state");
check(11, /返回课程路径|杩斿洖璇剧▼璺/.test(shellSource), "no-next-lesson state has a safe return action");
check(12, /disabled\s*=\s*result\s*&&\s*result\.completionFinalization/.test(shellSource), "completion actions disable while finalization failed");
check(13, /audio_unavailable|unavailable/.test(shellSource), "audio unavailable path is explicit");
check(14, /readMicroTaskLessonDraft[\s\S]*catch\s*\(e\)[\s\S]*return null/.test(shellSource), "corrupt draft read falls back safely");
check(15, /if\s*\(!task\)\s*return\s*\{\s*label:\s*""\s*,\s*disabled:\s*true/.test(shellSource), "missing task produces a disabled action model");
check(16, /lesson-session__empty|empty-state|空状态|暂无|鏆傛棤/.test(appSource + stylesSource), "app includes empty-state UI patterns");
check(17, /error-state|保存失败|unsupported|unavailable|不可用|澶辫触/.test(appSource + shellSource), "app includes error or unsupported-state UI patterns");
check(18, /loading|正在|姝ｅ湪/.test(appSource + shellSource), "app includes loading/in-progress UI patterns");
check(19, !/undefined|null|\[object Object\]/.test(failedFinalization.summaryViewModel?.saveStatusLabel || ""), "failure labels are concrete user text");
check(20, !/nextLessonId\s*\|\|\s*currentLessonId|return\s+currentLessonId/.test(shellSource), "next lesson fallback never loops to current lesson");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("UI state contract v1 verification FAILED");
  process.exit(1);
}

console.log("UI state contract v1 verification passed");
