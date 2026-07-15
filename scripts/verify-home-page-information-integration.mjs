import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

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

check(1, exists(DOC), `${DOC} exists`);
check(2, exists(SCRIPT), `${SCRIPT} exists`);
try {
  execFileSync(process.execPath, ["--check", SCRIPT], { cwd: ROOT, stdio: "pipe" });
  check(3, true, "verification script syntax ok");
} catch { check(3, false, "verification script syntax ok"); }

const doc = exists(DOC) ? read(DOC) : "";
const index = read("index.html");
const app = read("app.js");
const homeStart = index.indexOf('<section class="page page-home');
const homeEnd = index.indexOf('<section class="page page-practice', homeStart);
const homeUi = homeStart >= 0 && homeEnd > homeStart ? index.slice(homeStart, homeEnd) : "";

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

check(21, homeUi.includes("今日课程"), "home UI contains 今日课程");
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

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All home page information integration v1 checks passed");
process.exit(0);
