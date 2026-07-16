import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import vm from "node:vm";

const ROOT = process.cwd();
const DOC = "docs/home-page-information-integration-v1.md";
const SCRIPT = "scripts/verify-home-page-information-integration.mjs";
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch { return false; }
}

function runHomeCtaProbe(appSrc) {
  const start = appSrc.indexOf("function getHomeLessonEvidenceEvents");
  const end = appSrc.indexOf("function buildHomeViewModel", start);
  if (start < 0 || end <= start) return null;
  const sandbox = {
    window: {
      LearningState: {
        getLearningEvidenceEventsForLesson(lessonId) {
          return (sandbox.__events || []).filter((event) => event.lessonId === lessonId);
        }
      }
    },
    __events: []
  };
  vm.createContext(sandbox);
  vm.runInContext(`${appSrc.slice(start, end)}
window.__deriveHomeLessonCtaState = deriveHomeLessonCtaState;`, sandbox);
  const derive = sandbox.window.__deriveHomeLessonCtaState;
  sandbox.__events = [];
  const notStarted = derive({ lessonId: "pre-a1-001", learningState: { learningEvidenceEvents: [] } });
  sandbox.__events = [{ type: "lesson_started", lessonId: "pre-a1-001" }];
  const started = derive({ lessonId: "pre-a1-001", learningState: { learningEvidenceEvents: sandbox.__events } });
  sandbox.__events = [{ type: "task_completed", lessonId: "pre-a1-001" }];
  const partial = derive({ lessonId: "pre-a1-001", learningState: { learningEvidenceEvents: sandbox.__events } });
  sandbox.__events = [{ type: "lesson_completed", lessonId: "pre-a1-001" }];
  const nextUnstarted = derive({
    lessonId: "pre-a1-002",
    learningState: {
      learningEvidenceEvents: sandbox.__events,
      completedLessons: ["pre-a1-001"]
    }
  });
  return { notStarted, started, partial, nextUnstarted };
}

check(1, exists(DOC), `${DOC} exists`);
check(2, exists(SCRIPT), `${SCRIPT} exists`);
try {
  execFileSync(process.execPath, ["--check", SCRIPT], { cwd: ROOT, stdio: "pipe" });
  check(3, true, "verification script syntax ok");
} catch { check(3, false, "verification script syntax ok"); }

const doc = exists(DOC) ? read(DOC) : "";
const index = read("index.html");
const app = read("app.js");
const lessonShell = read("js/lesson-session/lesson-session-shell.js");
const homeStart = index.indexOf('<section class="page page-home');
const homeEnd = index.indexOf('<section class="page page-practice', homeStart);
const homeUi = homeStart >= 0 && homeEnd > homeStart ? index.slice(homeStart, homeEnd) : "";
const buildHomeStart = app.indexOf("function buildHomeViewModel");
const buildHomeEnd = app.indexOf("function renderHomeViewModel", buildHomeStart);
const buildHomeSlice = buildHomeStart >= 0 && buildHomeEnd > buildHomeStart ? app.slice(buildHomeStart, buildHomeEnd) : "";
const renderHomeStart = app.indexOf("function renderHomeViewModel");
const renderHomeEnd = app.indexOf("function integrateHomeLearningInformation", renderHomeStart);
const renderHomeSlice = renderHomeStart >= 0 && renderHomeEnd > renderHomeStart ? app.slice(renderHomeStart, renderHomeEnd) : "";
const syncHomeStart = app.indexOf("function syncHomeProgress");
const syncHomeEnd = app.indexOf("function getHomeLessonEvidenceEvents", syncHomeStart);
const syncHomeSlice = syncHomeStart >= 0 && syncHomeEnd > syncHomeStart ? app.slice(syncHomeStart, syncHomeEnd) : "";
const ctaSupportStart = app.indexOf("function getHomeLessonEvidenceEvents");
const ctaStateStart = app.indexOf("function deriveHomeLessonCtaState");
const ctaStateEnd = ctaStateStart >= 0 ? app.indexOf("function buildHomeViewModel", ctaStateStart) : -1;
const ctaStateSlice = ctaStateStart >= 0 && ctaStateEnd > ctaStateStart ? app.slice(ctaStateStart, ctaStateEnd) : "";
const ctaSupportSlice = ctaSupportStart >= 0 && ctaStateEnd > ctaSupportStart ? app.slice(ctaSupportStart, ctaStateEnd) : ctaStateSlice;
const ctaProbe = runHomeCtaProbe(app);

[
  "Home Page Information Integration v1",
  "学习状态融入顶部副标题和底部轻量摘要",
  "当前课程状态融入继续学习主卡",
  "最近完成课程融入主卡轻提示",
  "下一课占位不显示",
  "摘要只保留轻量三项",
  "顶部问候区",
  "今日课程主卡",
  "今天只做这四步",
  "底部轻量数据摘要",
].forEach((text, index) => check(index + 4, doc.includes(text), `document contains ${text}`));

const forbidden = ["memory mock", "Content Expansion", "不写存储", "更新时间", "下一课占位", "placeholder", "debug"];
forbidden.forEach((text, index) => check(index + 14, !homeUi.toLowerCase().includes(text.toLowerCase()), `home UI excludes ${text}`));

check(21, !homeUi.includes("今日课程："), "home UI no longer contains 今日课程 prefix");
check(22, homeUi.includes("继续学习"), "home UI contains 继续学习");
check(23, homeUi.includes("学习路径"), "home UI contains 学习路径");
check(24, homeUi.includes("连续天数"), "home UI contains 连续天数");
check(25, homeUi.includes("累计词汇"), "home UI contains 累计词汇");
check(26, homeUi.includes("今日分钟"), "home UI contains 今日分钟");
check(27, index.includes('data-target="home"') && index.includes("首页"), "bottom tab contains 首页");
check(28, index.includes('data-target="practice"') && index.includes("练习"), "bottom tab contains 练习");
check(29, index.includes('data-target="reading"') && index.includes("阅读"), "bottom tab contains 阅读");
check(30, index.includes('data-target="profile"') && index.includes("我的"), "bottom tab contains 我的");
const ls = read("js/engines/learning-state.js");
check(31, ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent"), "learning-state.js modified for learning evidence events (event system added)");
check(32, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");

const wiring = [
  "js/home/home-runtime-wiring.js",
  "js/reading/reading-runtime-wiring.js", "js/vocabulary/vocabulary-runtime-wiring.js",
  "js/lesson/lesson-runtime-wiring.js", "js/profile/profile-runtime-wiring.js",
  "js/content/content-runtime-binding.js", "js/content/page-runtime-data-binding.js",
];
const practiceRuntimeWiringAllowed =
  unchanged("js/practice/practice-runtime-wiring.js") ||
  (read("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
   read("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
check(33, read("js/home/home-runtime-wiring.js").includes("window.HomeRuntimeWiring") && read("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && read("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring"), "home, practice, and reading runtime contracts remain mounted");
check(34, !exists("flutter_app"), "no Flutter project created");

let hasDart = false;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules", "dist", "build"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".dart")) hasDart = true;
  }
}
walk(ROOT);
check(35, !hasDart, "no Dart file added");
check(36, !exists("pubspec.yaml"), "no pubspec.yaml added");
check(37, unchanged("js/data/mvp-learning-data.js") && (unchanged("js/data/course-content-v1.js") || read("js/data/course-content-v1.js").includes("homeLifeMap")), "no course content added");
check(38, unchanged("js/vocabulary/vocabulary-review-framework.js"), "no word content added");
check(39, read("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && read("data/reader-enhance.js").includes("ReadingUserState"), "reading integration retains framework and unified-state boundaries");
check(40, unchanged("js/practice/practice-module-framework.js"), "no practice content added");
check(41, !/<h2[^>]+id="heroTitle"[^>]*>\s*今日课程：/.test(homeUi), "static home hero title does not include 今日课程 prefix");
check(42, renderHomeSlice.includes('setText("heroTitle", viewModel.continueLearningCard.title)') && !renderHomeSlice.includes("heroTitlePrefix"), "runtime home hero title does not add 今日课程 prefix");
check(43, app.includes("function deriveHomeLessonCtaState"), "home CTA has formal derived lesson state helper");
check(44, ctaSupportSlice.includes("getLearningEvidenceEventsForLesson") && ctaSupportSlice.includes("lesson_started"), "home CTA state derives from formal lesson evidence");
check(45, ctaStateSlice.includes('label: "开始学习"') && ctaStateSlice.includes('label: "继续学习"'), "home CTA exposes only start/continue labels");
check(46, !buildHomeSlice.includes('heroActionLabel = stageStatus.primaryActionLabel || "继续下一课"') && buildHomeSlice.includes("deriveHomeLessonCtaState"), "home learning CTA does not pass through stage 下一课 copy");
check(47, !ctaStateSlice.includes("localStorage") && !ctaStateSlice.includes("STORE.setJSON"), "home CTA state helper does not write parallel storage");
check(48, !ctaStateSlice.includes("heroProgress") && !ctaStateSlice.includes("querySelector"), "home CTA state helper does not infer from DOM progress");
check(49, !ctaStateSlice.includes("includes(\"咖啡\")") && !ctaStateSlice.includes("includes('咖啡')"), "home CTA state helper does not infer from Chinese title");
check(50, lessonShell.includes("recordEvidenceEvent(\"lesson_started\"") || lessonShell.includes("recordEvidenceEvent('lesson_started'"), "lesson entry still records formal lesson_started evidence");
check(51, ctaProbe?.notStarted?.label === "开始学习" && ctaProbe?.notStarted?.state === "not_started", "unstarted current lesson returns 开始学习");
check(52, ctaProbe?.started?.label === "继续学习" && ctaProbe?.started?.state === "in_progress", "lesson_started current lesson returns 继续学习");
check(53, ctaProbe?.partial?.label === "继续学习" && ctaProbe?.partial?.state === "in_progress", "partial task evidence returns 继续学习");
check(54, ctaProbe?.nextUnstarted?.label === "开始学习" && ctaProbe?.nextUnstarted?.state === "not_started", "completed previous lesson with next unstarted returns 开始学习");

check(55, homeUi.includes("本课进度") && !homeUi.includes("今日进度 18%"), "static home hero progress label uses 本课进度");
check(56, buildHomeSlice.includes("summary.currentLessonProgressPercent") && !buildHomeSlice.includes("storedProgress.progress") && !buildHomeSlice.includes("levelConfig.heroProgress"), "home hero progress comes from RuntimeProgressSummary lesson progress");
check(57, !syncHomeSlice.includes("heroProgressFill") && !syncHomeSlice.includes("heroProgressText") && !syncHomeSlice.includes("THEME_PROGRESS"), "syncHomeProgress no longer overrides hero progress from legacy theme progress");
check(58, renderHomeSlice.includes('setText("heroProgressText", viewModel.continueLearningCard.progressLabel)') && renderHomeSlice.includes("heroProgressFill"), "renderHomeViewModel remains the single hero progress renderer");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All home page information integration v1 checks passed");
process.exit(0);
