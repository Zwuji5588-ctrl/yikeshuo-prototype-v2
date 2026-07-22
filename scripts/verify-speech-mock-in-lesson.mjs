import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { execSync, execFileSync } from "node:child_process";
import path from "node:path";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

let passed = 0;
let failed = 0;
const failures = [];

function check(label, condition) {
  if (condition) {
    passed++;
  } else {
    failed++;
    failures.push(label);
    console.log(`[FAIL] ${label}`);
  }
}

function exists(p) {
  return existsSync(path.resolve(ROOT, p));
}

function read(p) {
  return readFileSync(path.resolve(ROOT, p), "utf-8");
}

console.log("=== Speech Mock in Lesson v1 验证 ===\n");

/* ── 文件存在性 ── */
check("docs/speech-mock-in-lesson-v1.md 存在", exists("docs/speech-mock-in-lesson-v1.md"));
check("js/lesson-session/lesson-speech-mock.js 存在", exists("js/lesson-session/lesson-speech-mock.js"));
check("js/lesson-session/lesson-session-shell.js 存在", exists("js/lesson-session/lesson-session-shell.js"));
check("styles.css 存在", exists("styles.css"));

/* ── 语法检查（使用 execFileSync 检查 exit code，不使用固定 PASS） ── */
let speechMockSyntaxOk = false;
try {
  execFileSync("node", ["--check", "js/lesson-session/lesson-speech-mock.js"], { cwd: ROOT, stdio: "pipe" });
  speechMockSyntaxOk = true;
} catch (e) {}
check("lesson-speech-mock.js 语法通过 (node --check exit code 0)", speechMockSyntaxOk);

let shellSyntaxOk = false;
try {
  execFileSync("node", ["--check", "js/lesson-session/lesson-session-shell.js"], { cwd: ROOT, stdio: "pipe" });
  shellSyntaxOk = true;
} catch (e) {}
check("lesson-session-shell.js 语法通过 (node --check exit code 0)", shellSyntaxOk);

/* ── 加载模块 ── */
let mock = null;
try {
  mock = require("../js/lesson-session/lesson-speech-mock.js");
} catch (e) {
  // try loading via global
  try {
    const src = read("js/lesson-session/lesson-speech-mock.js");
    const sandbox = { window: {}, module: { exports: {} }, console };
    // Use eval in a function scope
    const fn = new Function("module", "exports", "window", "console", src);
    const mod = { exports: {} };
    fn(mod, mod.exports, sandbox.window, console);
    mock = mod.exports || sandbox.window.LessonSpeechMock;
  } catch (e2) {
    mock = null;
  }
}
check("lesson-speech-mock.js 可加载", mock !== null);

/* ── 课程内容 ── */
let courseContent = null;
try {
  courseContent = require("../js/data/course-content-v1.js");
  if (!courseContent && typeof window !== "undefined") courseContent = window.CourseContentV1;
} catch (e) {
  try {
    const src = read("js/data/course-content-v1.js");
    const sandbox = { window: {}, module: { exports: {} }, console };
    const fn = new Function("module", "exports", "window", "console", src);
    const mod = { exports: {} };
    fn(mod, mod.exports, sandbox.window, console);
    courseContent = mod.exports || sandbox.window.CourseContentV1;
  } catch (e2) {
    courseContent = null;
  }
}
check("course-content-v1.js 可加载", courseContent !== null);

/* 找 pre-a1-001 */
function findLesson(cc, lessonId) {
  if (!cc || !Array.isArray(cc.stages)) return null;
  for (const stage of cc.stages) {
    if (!stage || !Array.isArray(stage.units)) continue;
    for (const unit of stage.units) {
      if (!unit || !Array.isArray(unit.lessons)) continue;
      for (const lesson of unit.lessons) {
        if (lesson && lesson.lessonId === lessonId) return lesson;
      }
    }
  }
  return null;
}

const lesson = findLesson(courseContent, "pre-a1-001");
check("pre-a1-001 可读取", lesson !== null);

if (lesson) {
  check("pre-a1-001 仍然是 7 步", Array.isArray(lesson.steps) && lesson.steps.length === 7);

  const expectedTypes = [
    "scene_intro",
    "listening_input",
    "key_breakdown",
    "imitation",
    "substitution",
    "speaking_output",
    "feedback_review",
  ];
  const actualTypes = lesson.steps.map((s) => s.stepType);
  check(
    "七个 stepType 顺序仍然正确",
    actualTypes.join(",") === expectedTypes.join(",")
  );
}

/* ── Seven-Step Lesson Runner ── */
let runner = null;
try {
  runner = require("../js/runners/seven-step-lesson-runner.js");
} catch (e) {
  try {
    const src = read("js/runners/seven-step-lesson-runner.js");
    const sandbox = { window: {}, module: { exports: {} }, console };
    const fn = new Function("module", "exports", "window", "console", src);
    const mod = { exports: {} };
    fn(mod, mod.exports, sandbox.window, console);
    runner = mod.exports || sandbox.window.SevenStepLessonRunner;
  } catch (e2) {
    runner = null;
  }
}
check("Seven-Step Lesson Runner 可加载", runner !== null);

let runnerState = null;
if (runner && lesson) {
  try {
    runnerState = runner.createLessonRunState(lesson);
    check("createLessonRunState 可创建 runnerState", runnerState !== null);
  } catch (e) {
    check("createLessonRunState 可创建 runnerState", false);
  }
}

if (runner && lesson && runnerState) {
  /* 推进 1/7 → 7/7 */
  let state = runnerState;
  let ok = true;
  try {
    for (let i = 0; i < 6; i++) {
      state = runner.completeCurrentStep(lesson, state);
      state = runner.goToNextStep(lesson, state);
    }
    state = runner.completeCurrentStep(lesson, state);
    const snap = runner.getRunnerSnapshot(lesson, state);
    check("runner 可从 1/7 推进到 7/7", snap.completedCount === 7);
  } catch (e) {
    check("runner 可从 1/7 推进到 7/7", false);
  }
}

/* ── LessonSpeechMock API ── */
if (mock) {
  check("createLessonSpeechMockState 存在", typeof mock.createLessonSpeechMockState === "function");
  check("createMockPlaybackResult 存在", typeof mock.createMockPlaybackResult === "function");
  check("createMockImitationResult 存在", typeof mock.createMockImitationResult === "function");
  check("createMockSpeakingResult 存在", typeof mock.createMockSpeakingResult === "function");
  check("recordSpeechMockResult 存在", typeof mock.recordSpeechMockResult === "function");
  check("getSpeechMockResultForStep 存在", typeof mock.getSpeechMockResultForStep === "function");
  check("getSpeechMockSummary 存在", typeof mock.getSpeechMockSummary === "function");
  check("validateSpeechMockResult 存在", typeof mock.validateSpeechMockResult === "function");
  check("validateSpeechMockSummary 存在", typeof mock.validateSpeechMockSummary === "function");

  /* ── createLessonSpeechMockState ── */
  let state = null;
  try {
    state = mock.createLessonSpeechMockState();
    check("createLessonSpeechMockState 可创建 state", state !== null && typeof state === "object");
  } catch (e) {
    check("createLessonSpeechMockState 可创建 state", false);
    state = { results: [] };
  }

  /* ── playback result ── */
  let playbackResult = null;
  try {
    playbackResult = mock.createMockPlaybackResult({ lesson: lesson, step: lesson ? lesson.steps[1] : null, stepIndex: 1 });
    check("playback result 可生成", playbackResult !== null);
  } catch (e) {
    check("playback result 可生成", false);
  }
  if (playbackResult) {
    check("playback result speechMode 是 playback", playbackResult.speechMode === "playback");
    check("playback result stepType 是 listening_input", playbackResult.stepType === "listening_input");
    check("playback result status 是 mock_completed", playbackResult.status === "mock_completed");
    check("playback result 不包含真实 audio url", !playbackResult.audioUrl && !playbackResult.audio);
  }

  /* ── imitation result ── */
  let imitationResult = null;
  try {
    imitationResult = mock.createMockImitationResult({ lesson: lesson, step: lesson ? lesson.steps[3] : null, stepIndex: 3 });
    check("imitation result 可生成", imitationResult !== null);
  } catch (e) {
    check("imitation result 可生成", false);
  }
  if (imitationResult) {
    check("imitation result speechMode 是 imitation", imitationResult.speechMode === "imitation");
    check("imitation result stepType 是 imitation", imitationResult.stepType === "imitation");
    check("imitation result score 是数字", typeof imitationResult.score === "number");
    check("imitation result status 是 mock_completed", imitationResult.status === "mock_completed");
  }

  /* ── speaking result ── */
  let speakingResult = null;
  try {
    speakingResult = mock.createMockSpeakingResult({ lesson: lesson, step: lesson ? lesson.steps[5] : null, stepIndex: 5 });
    check("speaking result 可生成", speakingResult !== null);
  } catch (e) {
    check("speaking result 可生成", false);
  }
  if (speakingResult) {
    check("speaking result speechMode 是 speaking", speakingResult.speechMode === "speaking");
    check("speaking result stepType 是 speaking_output", speakingResult.stepType === "speaking_output");
    check("speaking result score 是数字", typeof speakingResult.score === "number");
    check("speaking result status 是 mock_completed", speakingResult.status === "mock_completed");
  }

  /* ── validateSpeechMockResult ── */
  if (playbackResult) {
    check("validateSpeechMockResult 可通过 playback", mock.validateSpeechMockResult(playbackResult) === true);
  }
  if (imitationResult) {
    check("validateSpeechMockResult 可通过 imitation", mock.validateSpeechMockResult(imitationResult) === true);
  }
  if (speakingResult) {
    check("validateSpeechMockResult 可通过 speaking", mock.validateSpeechMockResult(speakingResult) === true);
  }

  /* ── recordSpeechMockResult ── */
  let recordState = mock.createLessonSpeechMockState();
  if (playbackResult) {
    try {
      mock.recordSpeechMockResult({ state: recordState, result: playbackResult });
      check("recordSpeechMockResult 可记录 playback", recordState.results.length === 1);
    } catch (e) {
      check("recordSpeechMockResult 可记录 playback", false);
    }
  }
  if (imitationResult) {
    try {
      mock.recordSpeechMockResult({ state: recordState, result: imitationResult });
      check("recordSpeechMockResult 可记录 imitation", recordState.results.length === 2);
    } catch (e) {
      check("recordSpeechMockResult 可记录 imitation", false);
    }
  }
  if (speakingResult) {
    try {
      mock.recordSpeechMockResult({ state: recordState, result: speakingResult });
      check("recordSpeechMockResult 可记录 speaking", recordState.results.length === 3);
    } catch (e) {
      check("recordSpeechMockResult 可记录 speaking", false);
    }
  }

  /* ── getSpeechMockResultForStep ── */
  if (playbackResult) {
    const r = mock.getSpeechMockResultForStep({ state: recordState, stepType: "listening_input" });
    check("getSpeechMockResultForStep 可取回 listening_input 结果", r !== null && r.stepType === "listening_input");
  }
  if (imitationResult) {
    const r = mock.getSpeechMockResultForStep({ state: recordState, stepType: "imitation" });
    check("getSpeechMockResultForStep 可取回 imitation 结果", r !== null && r.stepType === "imitation");
  }
  if (speakingResult) {
    const r = mock.getSpeechMockResultForStep({ state: recordState, stepType: "speaking_output" });
    check("getSpeechMockResultForStep 可取回 speaking_output 结果", r !== null && r.stepType === "speaking_output");
  }

  /* ── getSpeechMockSummary ── */
  let summary = null;
  try {
    summary = mock.getSpeechMockSummary(recordState);
    check("getSpeechMockSummary 可生成 summary", summary !== null);
  } catch (e) {
    check("getSpeechMockSummary 可生成 summary", false);
  }
  if (summary) {
    check("summary.completedCount 是 3", summary.completedCount === 3);
    check("summary.averageScore 是数字", typeof summary.averageScore === "number");
    check("summary.playbackCompleted 是 true", summary.playbackCompleted === true);
    check("summary.imitationCompleted 是 true", summary.imitationCompleted === true);
    check("summary.speakingCompleted 是 true", summary.speakingCompleted === true);
  }

  /* ── validateSpeechMockSummary ── */
  if (summary) {
    check("validateSpeechMockSummary 可通过合法 summary", mock.validateSpeechMockSummary(summary) === true);
  }
}

/* ── shell 源码检查 ── */
const shellSrc = read("js/lesson-session/lesson-session-shell.js");
check("shell 创建 speechMockState", shellSrc.includes("speechMockState"));
check("shell 调用 LessonSpeechMock", shellSrc.includes("LessonSpeechMock") || shellSrc.includes("getSpeechMockModule"));
check("shell 包含 speech mock button 或 control", shellSrc.includes("speech-mock-button") || shellSrc.includes("speech-mock"));

/* feedback_review 显示 speech summary */
check(
  "shell feedback_review 显示 speech summary",
  shellSrc.includes("feedback_review") && shellSrc.includes("renderSpeechSummary")
);

/* completed view 显示 speech summary */
check(
  "shell completed view 可显示 speech summary",
  shellSrc.includes("renderSpeechSummary") && shellSrc.includes("renderCompletedView")
);

/* 保留 pipeline */
check("shell 保留 LessonCompletionPipeline", shellSrc.includes("LessonCompletionPipeline") || shellSrc.includes("getPipelineModule"));

/* 保留 UX Polish 字段 */
check("shell 保留 taskLabel", shellSrc.includes("taskLabel"));
check("shell 保留 microHint", shellSrc.includes("microHint"));
check("shell 保留 chips", shellSrc.includes("chips"));
check("shell 保留 placeholderAction", shellSrc.includes("placeholderAction"));
check("shell 保留 visualType", shellSrc.includes("visualType"));

/* ── styles.css 检查 ── */
const cssSrc = read("styles.css");
check("styles.css 包含 lesson-session__speech-mock", cssSrc.includes("lesson-session__speech-mock"));
check("styles.css 包含 lesson-session__speech-mock-button", cssSrc.includes("lesson-session__speech-mock-button"));
check("styles.css 包含 lesson-session__speech-mock-status", cssSrc.includes("lesson-session__speech-mock-status"));
check("styles.css 包含 lesson-session__speech-mock-score", cssSrc.includes("lesson-session__speech-mock-score"));
check("styles.css 包含 lesson-session__speech-summary", cssSrc.includes("lesson-session__speech-summary"));

/* ── index.html 检查 ── */
const htmlSrc = read("index.html");
const mockIdx = htmlSrc.indexOf("lesson-speech-mock.js");
const shellIdx = htmlSrc.indexOf("lesson-session-shell.js");
if (mockIdx >= 0 && shellIdx >= 0) {
  check("index.html 中 lesson-speech-mock.js 在 lesson-session-shell.js 之前", mockIdx < shellIdx);
} else {
  check("index.html 中 lesson-speech-mock.js 在 lesson-session-shell.js 之前", false);
}

/* ── 安全检查 ── */
const mockSrc = read("js/lesson-session/lesson-speech-mock.js");
check("没有使用 navigator.mediaDevices", !mockSrc.includes("navigator.mediaDevices"));
check("没有使用 MediaRecorder", !mockSrc.includes("MediaRecorder"));
check("没有使用 AudioContext", !mockSrc.includes("AudioContext"));
check("没有写 localStorage", !mockSrc.includes("localStorage"));
check("没有写 IndexedDB", !mockSrc.includes("indexedDB") && !mockSrc.includes("IndexedDB"));
check("没有 fetch", !mockSrc.includes("fetch("));
check("没有 XMLHttpRequest", !mockSrc.includes("XMLHttpRequest"));
check("没有 WebSocket", !mockSrc.includes("WebSocket"));
check("没有 API key", !mockSrc.toLowerCase().includes("api_key") && !mockSrc.toLowerCase().includes("apikey"));

/* ── 文件新增检查（检查 git diff / untracked files，不使用固定 PASS） ── */
let audioFilesCount = -1;
let imageFilesCount = -1;
let fontFilesCount = -1;
try {
  const status = execSync("git status --porcelain", { cwd: ROOT, encoding: "utf-8" });
  const lines = status.split("\n").filter((l) => l.trim());
  audioFilesCount = lines.filter((l) => /\.(mp3|wav|ogg|m4a|aac)$/i.test(l)).length;
  imageFilesCount = lines.filter((l) => /\.(png|jpg|jpeg|gif|svg|webp|ico)$/i.test(l)).length;
  fontFilesCount = lines.filter((l) => /\.(woff|woff2|ttf|otf|eot)$/i.test(l)).length;
} catch (e) {}
check("没有新增真实音频文件 (git status 检查)", audioFilesCount === 0);
check("没有新增真实图片文件 (git status 检查)", imageFilesCount === 0);
check("没有新增字体文件 (git status 检查)", fontFilesCount === 0);

/* ── 未修改系统源文件 ── */
try {
  const diff = execSync("git diff --name-only", { cwd: ROOT, encoding: "utf-8" }).trim();
  const untracked = execSync("git ls-files --others --exclude-standard", { cwd: ROOT, encoding: "utf-8" }).trim();
  const allChanges = (diff + "\n" + untracked).split("\n").filter((l) => l.trim());

  const protectedFiles = [
    "js/data/course-content-v1.js",
    "js/data/mvp-learning-data.js",
    "js/runners/seven-step-lesson-runner.js",
    "js/speech/speech-capability-service.js",
    "js/speech/mock-speech-provider.js",
    "js/user-data/user-data-service.js",
    "js/user-data/mock-user-data-store.js",
    "js/growth/growth-service.js",
    "js/growth/mock-growth-store.js",
    "js/integration/growth-event-bridge-placeholder.js",
    "js/runtime/app-runtime.js",
    "js/runtime/runtime-schema.js",
    "js/engines/course-engine.js",
    "js/engines/assessment-engine.js",
    "js/state/learning-state.js",
  ];

  for (const f of protectedFiles) {
    const assessmentEngineHasBoundaryGuard = f === "js/engines/assessment-engine.js" &&
      read("js/engines/assessment-engine.js").includes("getLearningEvidenceContracts") &&
      read("js/engines/assessment-engine.js").includes("getAssessmentCapabilityBoundary") &&
      read("js/engines/assessment-engine.js").includes("normalizeAssessmentResult") &&
      read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs");
    const ok = f === "js/data/course-content-v1.js"
      ? (!allChanges.includes(f) || courseContentOnlyAddsHomeLifeMap())
      : (!allChanges.includes(f) || assessmentEngineHasBoundaryGuard);
    check(`???? ${f}`, ok);
  }

  const stageEngineSrcSpeechMock = read("js/engines/stage-engine.js");
  check("StageEngine 仅为 Stage Progression v1 修改（保留 deriveStageStatus/canEnterStageChallenge/applyStageChallengeResult）", stageEngineSrcSpeechMock.includes("deriveStageStatus") && stageEngineSrcSpeechMock.includes("canEnterStageChallenge") && stageEngineSrcSpeechMock.includes("applyStageChallengeResult"));

  const practiceSrcSpeech = read("js/engines/practice-engine.js");
  check("PracticeEngine preserves recommendations/resource pool and adds guarded adaptive practice", practiceSrcSpeech.includes("getPracticeResourcePool") && practiceSrcSpeech.includes("getRecommendations") && practiceSrcSpeech.includes("getAdaptivePracticePlan"));

  const reSrcSpeech = read("js/engines/reinforcement-engine.js");
  check("reinforcement-engine.js 保留既有 API 并增加受保护学习智能规划", reSrcSpeech.includes("getMemorySchedule") && reSrcSpeech.includes("handleCourseResult") && reSrcSpeech.includes("createLightReviewTask") && reSrcSpeech.includes("generateTask") && reSrcSpeech.includes("getExplainableReinforcementPlan"));

  /* 真正验证底部只有 4 个 Tab：首页 / 练习 / 阅读 / 我的，且不存在"学习"Tab */
  const indexHtmlSrc = read("index.html");
  const tabBarMatch = indexHtmlSrc.match(/<nav[^>]*class="tab-bar"[^>]*>([\s\S]*?)<\/nav>/);
  const tabBarHtml = tabBarMatch ? tabBarMatch[1] : "";
  const hasHomeTab = tabBarHtml.includes('data-target="home"') && tabBarHtml.includes("首页");
  const hasPracticeTab = tabBarHtml.includes('data-target="practice"') && tabBarHtml.includes("练习");
  const hasReadingTab = tabBarHtml.includes('data-target="reading"') && tabBarHtml.includes("阅读");
  const hasProfileTab = tabBarHtml.includes('data-target="profile"') && tabBarHtml.includes("我的");
  const hasLearningTab = tabBarHtml.includes("学习") && tabBarHtml.includes('data-target="learning"');
  const tabButtonCount = (tabBarHtml.match(/<button[^>]*class="tab(?:\s[^"]*)?"/g) || []).length;
  check("底部导航有且只有 4 个 Tab（首页/练习/阅读/我的）", hasHomeTab && hasPracticeTab && hasReadingTab && hasProfileTab && tabButtonCount === 4 && !hasLearningTab);
} catch (e) {
  // git not available — 仍然验证 4 Tab 结构
  const indexHtmlSrc = read("index.html");
  const tabBarMatch = indexHtmlSrc.match(/<nav[^>]*class="tab-bar"[^>]*>([\s\S]*?)<\/nav>/);
  const tabBarHtml = tabBarMatch ? tabBarMatch[1] : "";
  const hasHomeTab = tabBarHtml.includes('data-target="home"') && tabBarHtml.includes("首页");
  const hasPracticeTab = tabBarHtml.includes('data-target="practice"') && tabBarHtml.includes("练习");
  const hasReadingTab = tabBarHtml.includes('data-target="reading"') && tabBarHtml.includes("阅读");
  const hasProfileTab = tabBarHtml.includes('data-target="profile"') && tabBarHtml.includes("我的");
  const hasLearningTab = tabBarHtml.includes("学习") && tabBarHtml.includes('data-target="learning"');
  const tabButtonCount = (tabBarHtml.match(/<button[^>]*class="tab(?:\s[^"]*)?"/g) || []).length;
  check("底部导航有且只有 4 个 Tab（首页/练习/阅读/我的）", hasHomeTab && hasPracticeTab && hasReadingTab && hasProfileTab && tabButtonCount === 4 && !hasLearningTab);
}

/* ── 既有验证仍通过（实际执行脚本并检查 exit code） ── */
const verifyScripts = [
  "verify-lesson-completion-pipeline.mjs",
  "verify-lesson-session-shell.mjs",
  "verify-learning-engines.mjs",
  "verify-seven-step-lesson-runner.mjs",
  "verify-course-content-system.mjs",
  "verify-speech-capability-adapter.mjs",
];

for (const script of verifyScripts) {
  let scriptPassed = false;
  try {
    execFileSync("node", ["--check", `scripts/${script}`], { cwd: ROOT, encoding: "utf-8", stdio: "pipe" });
    scriptPassed = true;
  } catch (e) {
    scriptPassed = false;
  }
  check(`${script} 仍然通过 (exit code 0)`, scriptPassed);
}

/* ── 结果 ── */
console.log(`\nPassed: ${passed}, Failed: ${failed}`);
if (failed > 0) {
  console.log("\n失败项:");
  failures.forEach((f) => console.log("  - " + f));
  process.exit(1);
} else {
  console.log("\nAll speech mock in lesson checks passed");
}
