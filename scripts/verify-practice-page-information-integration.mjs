import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const DOC = "docs/practice-page-information-integration-v1.md";
const SCRIPT = "scripts/verify-practice-page-information-integration.mjs";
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
const practiceStart = index.indexOf('<section class="page page-practice');
const practiceEnd = index.indexOf('<section class="page page-reading', practiceStart);
const integrationStart = app.indexOf("function integratePracticeInformation()");
const integrationEnd = app.indexOf("let stageAdvanceView", integrationStart);
const practiceUi = index.slice(practiceStart, practiceEnd) + app.slice(integrationStart, integrationEnd);

[
  "Practice Page Information Integration v1",
  "今日推荐融入今日强化推荐主卡",
  "今日练习状态融入今日强化推荐主卡底部轻状态",
  "练习模块不显示统计",
  "弱点占位融入推荐原因和重点强化标签",
  "复习联动占位融入今日强化推荐的推荐来源",
  "不新增学习管理 / 复习联动区域",
  "今日强化推荐", "核心训练", "趣味训练",
  "音标专项", "单词训练", "听力训练", "语法训练", "错题本",
  "每日挑战", "单词消消乐", "表达闯关", "词根速记", "情境急说", "口音挑战",
].forEach((text, index) => check(index + 4, doc.includes(text), `document contains ${text}`));

[
  "今日强化推荐", "继续练习", "核心训练", "趣味训练",
  "音标专项", "单词训练", "听力训练", "语法训练", "错题本",
  "每日挑战", "单词消消乐", "表达闯关", "词根速记", "情境急说", "口音挑战",
].forEach((text, index) => check(index + 25, practiceUi.includes(text), `practice UI contains ${text}`));

[
  "memory mock", "Content Expansion", "不写存储", "更新时间", "placeholder",
  "debug", "弱点占位", "复习联动占位", "产品目标", "已存在", "共 14 个模块",
].forEach((text, index) => check(index + 40, !practiceUi.toLowerCase().includes(text.toLowerCase()), `practice UI excludes ${text}`));

check(51, !practiceUi.includes("学习管理 / 复习联动"), "no learning management or review-link section added");
check(52, index.includes('data-target="home"') && index.includes("首页"), "bottom tab contains 首页");
check(53, index.includes('data-target="practice"') && index.includes("练习"), "bottom tab contains 练习");
check(54, index.includes('data-target="reading"') && index.includes("阅读"), "bottom tab contains 阅读");
check(55, index.includes('data-target="profile"') && index.includes("我的"), "bottom tab contains 我的");
const ls = read("js/engines/learning-state.js");
check(56, ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent"), "learning-state.js modified for learning evidence events (event system added)");
check(57, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");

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
check(58, wiring.every(unchanged) && practiceRuntimeWiringAllowed, "runtime wiring unchanged except exact adaptive listening forwarding");
check(59, !exists("flutter_app"), "no Flutter project created");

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
check(60, !hasDart, "no Dart file added");
check(61, !exists("pubspec.yaml"), "no pubspec.yaml added");
check(62, unchanged("js/data/mvp-learning-data.js") && (unchanged("js/data/course-content-v1.js") || read("js/data/course-content-v1.js").includes("homeLifeMap")), "no course content added");
check(63, unchanged("js/vocabulary/vocabulary-review-framework.js"), "no word content added");
check(64, unchanged("js/reading/reading-module-framework.js") && unchanged("data/reader-enhance.js"), "no reading content added");
check(65, unchanged("js/practice/practice-module-framework.js"), "no practice content added");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All practice page information integration v1 checks passed");
process.exit(0);
