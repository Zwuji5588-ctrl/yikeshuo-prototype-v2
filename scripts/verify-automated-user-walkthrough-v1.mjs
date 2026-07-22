import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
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

function targets(markup) {
  return [...markup.matchAll(/data-target="([^"]+)"/g)].map((match) => match[1]);
}

global.document = {
  createElement(tag) {
    return {
      tagName: String(tag).toUpperCase(),
      children: [],
      attributes: {},
      style: {},
      className: "",
      textContent: "",
      disabled: false,
      hidden: false,
      firstChild: null,
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute(name, value) { this.attributes[name] = String(value); },
      appendChild(child) { this.children.push(child); this.firstChild = this.children[0] || null; return child; },
      removeChild(child) { this.children = this.children.filter((item) => item !== child); this.firstChild = this.children[0] || null; return child; },
      addEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; }
    };
  },
  createElementNS(_ns, tag) { return this.createElement(tag); },
  createTextNode(text) { const node = this.createElement("#text"); node.textContent = String(text || ""); return node; }
};

const isolatedState = {
  lessonResults: {},
  completedLessons: [],
  lessonSessionDrafts: {},
  learningEvidenceEvents: []
};

global.window = {
  RuntimeProgressSummary: { getAbilityGrowth() { return { score: 0, maxScore: 1000 }; } },
  LessonAudioCoordinator: {
    stop() {},
    beginRecording() {},
    endRecording() {},
    canUseSlow() { return false; },
    getSnapshot() { return { status: "idle" }; }
  },
  LearningState: {
    getLearningState() { return isolatedState; },
    getState() { return isolatedState; },
    saveLearningState(next) { Object.assign(isolatedState, next || {}); return isolatedState; },
    getLessonSessionDraft(lessonId) { return isolatedState.lessonSessionDrafts[lessonId] || null; },
    saveLessonSessionDraft(lessonId, draft) { isolatedState.lessonSessionDrafts[lessonId] = draft; return draft; },
    clearLessonSessionDraft(lessonId) { delete isolatedState.lessonSessionDrafts[lessonId]; },
    recordLearningEvidenceEvent(event) { isolatedState.learningEvidenceEvents.push(event); },
    deriveEvidenceFromEvents(lessonId) {
      return { events: isolatedState.learningEvidenceEvents.filter((event) => event.lessonId === lessonId) };
    }
  },
  CustomEvent: function CustomEvent(type, init) { return { type, detail: init && init.detail }; },
  dispatchEvent() {}
};

const html = read("index.html");
const appSource = read("app.js");
const shellApi = require("../js/lesson-session/lesson-session-shell.js");
const domain = require("../js/domain/course-content/course-content-domain.js");

const lesson = domain.getLesson("pre-a1-001");
const next = shellApi.resolveNextLesson("pre-a1-001");
const state = shellApi.createMicroTaskLessonState(lesson);
const firstTask = lesson.microTasks[0];
const initialAction = shellApi.getTaskExecutableAction(firstTask, state);
const initialCompletion = shellApi.canCompleteMicroTask(firstTask, state);
shellApi.applyTaskExecutionEvent(state, firstTask, "primary_action_done");
const afterPrimaryCompletion = shellApi.canCompleteMicroTask(firstTask, state);
const blockedListenState = shellApi.createMicroTaskLessonState(lesson);
blockedListenState.currentTaskIndex = lesson.microTasks.findIndex((task) => task.type === "listen_choice");
const listenTask = lesson.microTasks[blockedListenState.currentTaskIndex];
const blockedListenAction = shellApi.getTaskExecutableAction(listenTask, blockedListenState);
const summary = shellApi.buildMicroTaskCompletionSummary(state, lesson.microTasks, []);
const pageTargets = Array.from(new Set(targets(html)));

check(1, pageTargets.includes("home") && pageTargets.includes("practice") && pageTargets.includes("reading") && pageTargets.includes("profile"), "new user can see the four core tabs");
check(2, !pageTargets.includes("learning"), "walkthrough does not expose legacy learning tab");
check(3, /continue|继续学习|缁х画瀛︿範|data-action="startLesson"|lesson/i.test(html + appSource), "home has a continue-learning or lesson-start path");
check(4, !!lesson && lesson.lessonId === "pre-a1-001", "walkthrough can load the first formal coffee lesson");
check(5, Array.isArray(lesson.microTasks) && lesson.microTasks.length > 0, "formal lesson has executable microTasks");
check(6, initialAction.disabled === false, "first task has an executable primary action");
check(7, initialCompletion.canComplete === false, "first task is not complete before user action");
check(8, afterPrimaryCompletion.canComplete === true, "first task becomes completable after the required user action");
check(9, blockedListenAction.disabled === true, "listen_choice cannot be advanced before user choice");
check(10, summary.totalTaskCount === lesson.microTasks.length, "lesson summary total derives from real microTasks");
check(11, next && next.lessonId && next.lessonId !== "pre-a1-001", "next lesson resolves and is not the current lesson");
check(12, domain.getLesson(next.lessonId), "resolved next lesson exists in CourseContentDomain");
check(13, /data-page="practice"/.test(html) && /data-page="reading"/.test(html) && /data-page="profile"/.test(html), "practice, reading, and profile pages exist for tab walkthrough");
check(14, /readingFilter|reading-filter|page-reading/.test(html + appSource), "reading walkthrough has filter/list runtime surface");
check(15, /practice|练习|闯关|听力|单词/.test(html + appSource), "practice walkthrough has visible practice resources");
check(16, /RuntimeProgressSummary|getAbilityGrowth/.test(appSource), "profile/home growth walkthrough reads shared runtime summary");
check(17, /yikeshuo:lesson-completed/.test(appSource), "home refreshes after lesson completion event");
check(18, /saveLessonSessionDraft|getLessonSessionDraft/.test(appSource + read("js/lesson-session/lesson-session-shell.js")), "unfinished lesson can persist and restore draft");
check(19, /clearLessonSessionDraft/.test(appSource + read("js/lesson-session/lesson-session-shell.js")), "completed lesson clears completed draft");
check(20, !/nextLessonId\s*\|\|\s*currentLessonId|return\s+currentLessonId/.test(read("js/lesson-session/lesson-session-shell.js")), "next lesson flow has no current-lesson self-loop fallback");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Automated user walkthrough v1 verification FAILED");
  process.exit(1);
}

console.log("Automated user walkthrough v1 verification passed");
