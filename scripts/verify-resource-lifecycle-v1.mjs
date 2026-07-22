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

function createElement(tag) {
  return {
    tagName: String(tag).toUpperCase(),
    children: [],
    attributes: {},
    style: {},
    className: "",
    disabled: false,
    hidden: false,
    textContent: "",
    parentNode: null,
    firstChild: null,
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; }
    },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name]; },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      this.firstChild = this.children[0] || null;
      return child;
    },
    removeChild(child) {
      this.children = this.children.filter((item) => item !== child);
      this.firstChild = this.children[0] || null;
      return child;
    },
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

global.document = {
  createElement,
  createElementNS: (_ns, tag) => createElement(tag),
  createTextNode(text) {
    const node = createElement("#text");
    node.textContent = String(text || "");
    return node;
  }
};

let stopCalls = 0;
let beginRecordingCalls = 0;
let endRecordingCalls = 0;
global.window = {
  LessonAudioCoordinator: {
    stop() { stopCalls += 1; },
    beginRecording() { beginRecordingCalls += 1; },
    endRecording() { endRecordingCalls += 1; },
    getSnapshot() { return { status: "idle", source: null, taskId: null, rate: 1, recording: beginRecordingCalls > endRecordingCalls }; }
  },
  RuntimeProgressSummary: {
    getAbilityGrowth() { return { score: 0, maxScore: 1000 }; }
  },
  LearningState: {
    recordLearningEvidenceEvent() {},
    saveLessonSessionDraft() {},
    getLessonSessionDraft() { return null; },
    clearLessonSessionDraft() {}
  }
};

const shell = await import(`../js/lesson-session/lesson-session-shell.js?resource-lifecycle=${Date.now()}`);
const shellApi = shell.default || shell;
const shellSource = read("js/lesson-session/lesson-session-shell.js");
const audioSource = read("js/lesson-session/lesson-audio-coordinator.js");

const lesson = {
  lessonId: "lifecycle-lesson",
  title: "Lifecycle",
  shortTitle: "Lifecycle",
  microTasks: [
    {
      id: "repeat_one",
      type: "repeat_sentence",
      prompt: "Repeat",
      targetText: "I like coffee.",
      minimumSpeechDurationMs: 800,
      internalLearningPhase: "speaking",
      learningObjective: "lifecycle"
    }
  ]
};
const state = shellApi.createMicroTaskLessonState(lesson);
shellApi.startTaskRecording(state, lesson.microTasks[0]);
shellApi.destroyLessonSessionShell();

check(1, typeof shellApi.destroyLessonSessionShell === "function", "lesson shell exposes destroyLessonSessionShell");
check(2, stopCalls >= 1, "destroyLessonSessionShell stops active lesson audio");
check(3, beginRecordingCalls === 1, "recording runtime entered recording state through coordinator");
check(4, endRecordingCalls >= 1, "destroyLessonSessionShell releases recording state");
check(5, /stopLessonResources\("advance_task"\)/.test(shellSource), "advancing tasks stops active lesson resources");
check(6, /stopLessonResources\("navigate_previous"\)/.test(shellSource), "previous navigation stops active lesson resources");
check(7, /stopLessonResources\("lesson_exit"\)/.test(shellSource), "lesson close stops active lesson resources");
check(8, /stopLessonResources\("next_lesson"\)/.test(shellSource), "next lesson transition stops active lesson resources");
check(9, /resetForTask\(task\.id\)/.test(shellSource), "task switch resets audio for stale task playback");
check(10, /beginRecording\(\)[\s\S]*stop\("recording"\)/.test(audioSource), "beginRecording stops playback before recording");
check(11, /recording\s*=\s*false/.test(audioSource), "audio coordinator can clear recording mode");
check(12, /if\s*\(!currentContainer\s*\|\|\s*!currentShellState\)\s*return/.test(shellSource), "rerender is guarded after teardown");
check(13, /currentShellState\s*&&\s*currentShellState\.lesson/.test(shellSource), "async playback callbacks guard destroyed shell state");
check(14, !/setInterval\s*\(/.test(shellSource), "lesson shell does not create intervals");
check(15, !/window\.addEventListener\s*\(/.test(shellSource), "lesson shell does not register global event listeners");
check(16, !/new\s+LessonAudioCoordinator|createAudioCoordinator/.test(shellSource), "lesson shell does not create a second audio coordinator");
check(17, !/SpeechRecognition|webkitSpeechRecognition|accuracyScore|fluencyScore|pronunciationScore/.test(shellSource), "recording lifecycle does not introduce fake ASR scoring");
check(18, /destroyLessonSessionShell/.test(shellSource) && /stopLessonResources\("destroy"\)/.test(shellSource) && /currentShellState\s*=\s*null/.test(shellSource), "destroy releases resources and clears current shell state");
check(19, /clearContainer\(currentContainer\)/.test(shellSource), "destroy clears owned DOM container");
check(20, /currentRenderedMicroTaskId\s*=\s*null/.test(shellSource), "destroy clears rendered task identity");

for (const line of [...passed, ...failed]) console.log(line);
console.log("");
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Resource lifecycle v1 verification FAILED");
  process.exit(1);
}

console.log("Resource lifecycle v1 verification passed");
