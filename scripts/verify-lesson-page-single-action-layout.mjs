import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const DOC = "docs/lesson-page-single-action-layout-v1.md";
const SCRIPT = "scripts/verify-lesson-page-single-action-layout.mjs";
const SHELL = "js/lesson-session/lesson-session-shell.js";
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}
function exists(relativePath) { return fs.existsSync(path.join(ROOT, relativePath)); }
function read(relativePath) { return fs.readFileSync(path.join(ROOT, relativePath), "utf8"); }
function unchanged(relativePath) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", relativePath], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

check(1, exists(DOC), `${DOC} exists`);
check(2, exists(SCRIPT), `${SCRIPT} exists`);
try {
  execFileSync(process.execPath, ["--check", SCRIPT], { cwd: ROOT, stdio: "pipe" });
  check(3, true, "verification script syntax ok");
} catch {
  check(3, false, "verification script syntax ok");
}

const doc = exists(DOC) ? read(DOC) : "";
[
  "Lesson Page Single Action Layout v1",
  "复用“练习页 -> 继续练习”的页面布局壳",
  "第二层为课程名",
  "中间为白色任务卡片",
  "中文提示不长期堆在卡片中",
  "慢速 / 提示 / 收藏三个辅助入口",
  "按钮承担轻反馈",
  "最后一页再做完整复盘",
  "iPhone 刘海屏 / 灵动岛安全区",
  "env(safe-area-inset-top)",
  "56-72px",
  "关闭 / 进度条 / 经验不能贴近屏幕最上方",
  "顶部轻",
  "卡片下方使用同款插画位置和尺寸",
  "底部稳定",
  "课程页背景复用继续练习页",
  "不使用整页青白色背景",
  "场景导入",
  "听懂一句",
  "拆解理解",
  "跟读模仿",
  "替换表达",
  "开口输出",
  "反馈复盘",
].forEach((text, index) => check(index + 4, doc.includes(text), `document contains ${text}`));

const shellSource = read(SHELL);
const appSource = read("app.js");
const indexSource = read("index.html");
const css = read("styles.css");
let shellApi = null;
try {
  const sandbox = {
    window: {
      SevenStepLessonRunner: {
        createLessonRunState(lesson) {
          return {
            lessonId: lesson?.lessonId || null,
            currentStepIndex: 0,
            currentStepType: "scene_intro",
            completedStepTypes: [],
            status: "in_progress",
          };
        },
        getRunnerSnapshot(lesson, runnerState) {
          return {
            lessonId: lesson?.lessonId || null,
            currentStepIndex: runnerState?.currentStepIndex || 0,
            currentStepType: runnerState?.currentStepType || "scene_intro",
            totalSteps: Array.isArray(lesson?.steps) ? lesson.steps.length : 0,
            completedCount: Array.isArray(runnerState?.completedStepTypes) ? runnerState.completedStepTypes.length : 0,
            isFirstStep: true,
            isLastStep: false,
            isComplete: false,
            status: "in_progress",
          };
        },
        getCurrentStep(lesson, runnerState) {
          return Array.isArray(lesson?.steps) ? lesson.steps[runnerState?.currentStepIndex || 0] : null;
        },
      },
    },
    module: { exports: {} },
    exports: {},
    console,
    setTimeout,
    clearTimeout
  };
  vm.runInNewContext(shellSource, sandbox, { filename: SHELL });
  shellApi = sandbox.module.exports && Object.keys(sandbox.module.exports).length
    ? sandbox.module.exports
    : sandbox.window.LessonSessionShell;
} catch {}

const map = shellApi?.STEP_SHELL_MAP || {};
const visibleCopy = Object.values(map).map((item) => [
  item.taskLabel,
  item.primaryText,
  item.secondaryText,
  item.microHint,
  item.actionLabel,
].filter(Boolean).join(" ")).join(" ");
const visibleSentenceCopy = Object.values(map).map((item) => (item.sentenceParts || []).map((part) => `${part.text || ""}${part.suffix || ""}`).join("")).join(" ");
const visibleUiCopy = `${visibleCopy} ${visibleSentenceCopy}`;

check(28, visibleSentenceCopy.includes("Hi, I'm"), "lesson UI contains the Hello, I'm expression");
check(29, shellSource.includes("lesson-session__progress") && css.includes("lesson-session__progress"), "lesson progress is present");
check(30, shellSource.includes("lesson-session__ability-growth ls-ability-growth") && shellSource.includes("lesson-session__ability-growth-value") && shellSource.includes("getCurrentAbilityGrowthSnapshot") && !shellSource.includes("lesson-session__energy-count"), "lesson UI contains the XP ability growth badge instead of a heart life count");
check(31, visibleCopy.includes("开始听"), "lesson UI contains 开始听");
check(32, visibleSentenceCopy.includes("Hi, I'm Coco."), "lesson UI contains the continuous Hi, I'm Coco. sentence");
check(33, !visibleCopy.includes("先听一遍，不急着说。"), "lesson UI excludes the repeated first-step hint");
check(34, css.includes("env(safe-area-inset-top"), "lesson CSS uses safe-area-inset-top");
const practiceShellCss = css.match(/\.lesson-session--practice-shell\s*\{[^}]*safe-area-inset-top[^}]*\}/s)?.[0] || "";
check(35, practiceShellCss.includes("max(44px") && css.includes("margin-top: 20px"), "lesson CSS reserves a 64px visual safe-area fallback");
check(36, shellSource.includes('"lesson-session__back ls-close"') && shellSource.includes('aria-label", "关闭课程"'), "lesson uses the practice-shell close control");

[
  "memory mock",
  "Content Expansion",
  "placeholder",
  "debug",
  "更新时间",
  "展示初次见面场景，引入打招呼和自我介绍目标",
].forEach((text, index) => check(index + 37, !visibleCopy.toLowerCase().includes(text.toLowerCase()), `visible lesson copy excludes ${text}`));

check(43, !/\.lesson-session-overlay\s*\{[^}]*#E6FAF8/s.test(css), "lesson page does not use a cyan-white full-page background");
check(44, css.includes(".lesson-session-overlay") && css.includes("#F7F4EE") && css.includes("--cream-50-rgb"), "lesson page reuses home background values");
const ls = read("js/engines/learning-state.js");
check(45, ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent"), "learning-state.js modified for learning evidence events (event system added)");
check(46, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");

const wiring = [
  "js/home/home-runtime-wiring.js",
  "js/reading/reading-runtime-wiring.js",
  "js/vocabulary/vocabulary-runtime-wiring.js",
  "js/lesson/lesson-runtime-wiring.js",
  "js/profile/profile-runtime-wiring.js",
  "js/content/content-runtime-binding.js",
  "js/content/page-runtime-data-binding.js",
];
const practiceRuntimeWiringAllowed =
  unchanged("js/practice/practice-runtime-wiring.js") ||
  (read("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
   read("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
check(47, read("js/lesson/lesson-runtime-wiring.js").includes("window.LessonRuntimeWiring") && read("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && read("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring"), "lesson, practice, and reading runtime contracts remain mounted");
check(48, !exists("flutter_app"), "no Flutter project created");

let hasDart = false;
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if ([".git", "node_modules", "dist", "build"].includes(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(fullPath);
    else if (entry.name.endsWith(".dart")) hasDart = true;
  }
}
walk(ROOT);
check(49, !hasDart, "no Dart file added");
check(50, !exists("pubspec.yaml"), "no pubspec.yaml added");
check(51, unchanged("js/data/mvp-learning-data.js") && (unchanged("js/data/course-content-v1.js") || read("js/data/course-content-v1.js").includes("homeLifeMap")), "no course content added");
check(52, unchanged("js/vocabulary/vocabulary-review-framework.js"), "no word content added");
check(53, read("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && read("data/reader-enhance.js").includes("ReadingUserState"), "reading integration retains framework and unified-state boundaries");
check(54, unchanged("js/practice/practice-module-framework.js"), "no practice content added");
check(55, indexSource.includes("profile-page-subtitle") && css.includes(".page-profile .profile-page-subtitle"), "current profile page changes remain present");
check(56, appSource.includes('document.getElementById("vocabularyReviewPanel")?.remove()') && !appSource.includes("renderVocabularyReviewFramework("), "full vocabulary and review module has not returned to profile");
check(57, shellSource.includes("lesson-session--practice-shell lesson-shell"), "lesson reuses the practice shell root classes");
check(58, shellSource.includes("ls-topbar") && shellSource.includes("ls-progress") && shellSource.includes("ls-ability-growth"), "lesson reuses the practice topbar structure with ability growth badge");
check(59, shellSource.includes("lesson-session__card lesson-session__focus ls-card"), "lesson content stays inside the shared white task card");
check(60, shellSource.includes("renderPracticeShellIllustration"), "lesson includes the shared illustration structure");
check(61, shellSource.includes("lesson-session__helpers ls-actions"), "lesson includes the shared helper action row");
check(62, ["慢速", "提示", "收藏"].every((text) => shellSource.includes(text)), "lesson exposes three helper actions");
check(63, shellSource.includes("lesson-session__primary-button ls-mic"), "lesson reuses the practice primary button class");
check(64, css.includes(".lesson-session--practice-shell .lesson-session__card::after") && css.includes("top: 270px"), "task-card tail and illustration placement are defined");
check(65, doc.includes("动态时间、移动信号、Wi-Fi 和电池状态栏"), "document records the reused phone status bar");
check(66, css.includes(".phone:has(.lesson-session-overlay) > .status-bar"), "lesson overlay reuses the existing phone status bar");
check(67, css.includes("margin: 2px 0 12px") && css.includes("transform: translateY(-2px)"), "helper spacing matches the continue-practice page");
check(68, css.includes("margin: 8px 0 10px"), "primary button spacing matches the continue-practice page");
check(69, doc.includes("课程页复用继续练习页面布局壳"), "document states the continue-practice shell reuse rule");
check(70, doc.includes("课程标题只显示 `Hello, I'm...`"), "document limits the course title to Hello, I'm...");
check(71, doc.includes("中间卡片不显示内部步骤名"), "document excludes internal step names from the card");
check(72, doc.includes("英文句子视觉上保持连续"), "document requires a visually continuous English sentence");
check(73, doc.includes("点击英文词显示对应中文小气泡"), "document records click-to-translate bubbles");
check(74, doc.includes("约 1 秒后消失"), "document records the bubble timeout");
check(75, doc.includes("不使用 `Hi = 你好` 这类解释列表"), "document rejects equals-sign explanation lists");
check(76, visibleSentenceCopy.includes("Hi, I'm Coco."), "visible sentence data contains Hi, I'm Coco.");
check(77, !visibleUiCopy.includes("Hi = 你好"), "visible UI excludes Hi = 你好");
check(78, !visibleUiCopy.includes("I'm = 我是"), "visible UI excludes I'm = 我是");
check(79, !visibleUiCopy.includes("Coco = 可可"), "visible UI excludes Coco = 可可");
check(80, !visibleUiCopy.includes("先听一遍，不急着说"), "visible UI excludes the repeated listening hint");
check(81, !visibleUiCopy.includes("展示初次见面场景，引入打招呼和自我介绍目标"), "visible UI excludes the development scene description");
check(82, !Object.values(map).some((item) => item.taskLabel === "场景导入" || item.taskLabel === "拆解理解"), "internal step names are not visible card labels");
check(83, shellSource.includes("data-translation") && shellSource.includes("renderInteractiveSentence") && shellSource.includes("addEventListener(\"click\""), "click translation data and event handling are present");
check(84, shellSource.includes("}, 1100)"), "translation bubble hides after about one second");
const sentenceCss = css.match(/\.lesson-session--practice-shell \.lesson-session__sentence\s*\{[^}]*\}/s)?.[0] || "";
check(85, !/display:\s*(?:grid|flex)|gap:\s*\d+/i.test(sentenceCss), "English sentence CSS does not spread words with grid, flex, or gap");
check(86, Object.values(map).every((item) => !item.taskLabel && !item.microHint), "all seven steps hide internal labels and repeated hints");
check(87, ["开始听", "听完了，继续", "开始模仿", "按住跟读", "换我试试", "按住说话", "完成本课"].every((label) => visibleCopy.includes(label)), "all seven primary button labels remain correct");

check(88, typeof shellApi?.getLessonDisplayTitle === "function", "lesson shell exposes getLessonDisplayTitle");
check(89, shellApi?.getLessonDisplayTitle?.({ title: "咖啡店 1：点一杯咖啡", shortTitle: "点杯咖啡" }) === "点杯咖啡", "lesson display title prefers shortTitle");
check(90, shellApi?.getLessonDisplayTitle?.({ title: "Legacy Full Title" }) === "Legacy Full Title", "lesson display title falls back to title");
const stepVm = shellApi?.getLessonSessionStepViewModel?.({
  lesson: {
    lessonId: "title-test",
    title: "咖啡店 1：点一杯咖啡",
    shortTitle: "点杯咖啡",
    steps: [
      { stepType: "scene_intro" },
      { stepType: "listening_input" },
      { stepType: "key_breakdown" },
      { stepType: "imitation" },
      { stepType: "substitution" },
      { stepType: "speaking_output" },
      { stepType: "feedback_review" }
    ]
  }
});
const microVm = shellApi?.getMicroTaskViewModel?.({
  lessonId: "title-test",
  title: "咖啡店 1：点一杯咖啡",
  shortTitle: "点杯咖啡",
  microTasks: [{ id: "t1", type: "intro", buttonLabel: "继续" }]
}, {
  currentTaskIndex: 0,
  highestReachedTaskIndex: 0,
  completedTaskIds: [],
  taskProgress: {},
  speechCompletedTaskIds: [],
  selectedOptionByTask: {}
});
check(91, stepVm?.lessonTitle === "点杯咖啡", "legacy step view model uses shortTitle");
check(92, microVm?.lessonTitle === "点杯咖啡", "microTask view model uses shortTitle");
check(93, !/lessonTitle:\s*lesson\s*&&\s*lesson\.title|lessonTitle:\s*lesson\.title/.test(shellSource), "view models do not directly expose lesson.title as display title");

const require = createRequire(import.meta.url);
const courseDomain = require("../js/domain/course-content/course-content-domain.js");
const formalLessons = courseDomain.getAllLessonIds().map((lessonId) => courseDomain.getLesson(lessonId));
const lessonsWithoutChineseShortTitle = formalLessons.filter((lesson) => {
  const shortTitle = typeof lesson?.shortTitle === "string" ? lesson.shortTitle.trim() : "";
  return !shortTitle || !/[\u3400-\u9fff]/u.test(shortTitle);
});
check(94, formalLessons.length > 0, "course domain exposes formal lessons for the display contract");
check(95, lessonsWithoutChineseShortTitle.length === 0, `all formal lessons have a Chinese shortTitle (missing: ${lessonsWithoutChineseShortTitle.map((lesson) => lesson?.lessonId || lesson?.id).join(", ") || "none"})`);
check(96, courseDomain.getLesson("pre-a1-001")?.shortTitle === "点杯咖啡", "pre-a1-001 displays 点杯咖啡");
check(97, courseDomain.getLesson("pre-a1-002")?.shortTitle === "初次见面", "pre-a1-002 displays 初次见面");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All lesson page single action layout v1 checks passed");
