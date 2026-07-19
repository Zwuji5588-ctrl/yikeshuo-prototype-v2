import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const DOC = "docs/continue-practice-interaction-cleanup-v1.md";
const SCRIPT = "scripts/verify-continue-practice-interaction-cleanup.mjs";
const APP = "app.js";
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push("[" + (condition ? "PASS" : "FAIL") + "] " + id + ". " + label);
}
function exists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}
function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}
function unchanged(relativePath) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", relativePath], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}
function section(source, startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  return start >= 0 && end > start ? source.slice(start, end) : "";
}

check(1, exists(DOC), DOC + " exists");
check(2, exists(SCRIPT), SCRIPT + " exists");
try {
  execFileSync(process.execPath, ["--check", SCRIPT], { cwd: ROOT, stdio: "pipe" });
  check(3, true, "verification script syntax ok");
} catch {
  check(3, false, "verification script syntax ok");
}

const doc = exists(DOC) ? read(DOC) : "";
const app = read(APP);
const index = read("index.html");
const css = read("styles.css");
const lessonShell = read("js/lesson-session/lesson-session-shell.js");
const practiceConfig = section(app, "  const RESCUE_UI = {", "  function lessonUi(");
const practiceRenderer = section(app, "  function renderRescueStep(", "  function renderPracticeStep(");
const practiceSubmit = section(app, "  function submitPracticeStep(", "  document.addEventListener(");
const hintHandler = section(app, "    const actionButton = event.target.closest", "    const primary = event.target.closest");

[
  "Continue Practice Interaction Cleanup v1",
  "删除 Output",
  "口语回答优先",
  "按住回答",
  "提示按钮点击后再显示例句",
  "默认不弹键盘",
  "不新增大反馈面板",
  "不回滚我的页改动",
  "不回滚课程页改动",
].forEach((text, indexValue) => check(indexValue + 4, doc.includes(text), "document contains " + text));

check(13, !practiceConfig.includes('kicker: "Output"'), "continue-practice UI no longer exposes Output");
check(14, !practiceConfig.includes("输入你的回答，例如"), "continue-practice UI excludes default input instructions");
check(15, practiceConfig.includes('dialogue: ["A: What do you want?", "B: ________"]'), "I want light review contains the question");
check(16, practiceConfig.includes('"B: ________"'), "light review contains the answer blank");
check(17, practiceConfig.includes('primary: "按住回答"'), "spoken output uses 按住回答");
check(18, practiceConfig.includes('hintExample: "可以说：I want coffee."'), "I want example is available as an on-demand hint");
check(19, !practiceConfig.includes("placeholder:"), "continue-practice config has no input placeholder");
check(20, !practiceConfig.toLowerCase().includes("placeholder"), "continue-practice visible config excludes placeholder");
check(21, !practiceConfig.toLowerCase().includes("debug"), "continue-practice visible config excludes debug");
check(22, !practiceConfig.toLowerCase().includes("mock"), "continue-practice visible config excludes mock");
check(23, app.includes('profile-page-subtitle') || index.includes("profile-page-subtitle"), "current profile page changes remain present");
check(24, app.includes('document.getElementById("vocabularyReviewPanel")?.remove()') && !app.includes("renderVocabularyReviewFramework("), "full vocabulary and review module has not returned");
check(25, lessonShell.includes("lesson-session--practice-shell lesson-shell"), "course page keeps the continue-practice layout shell");
check(26, lessonShell.includes("Hi") && lessonShell.includes("I'm") && index.includes("lesson-session-shell.js"), "course page keeps the Hello, I'm lesson");
const ls = read("js/engines/learning-state.js");
check(27, ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent"), "learning-state.js modified for learning evidence events (event system added)");
check(28, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");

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
check(29, read("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && read("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && read("js/vocabulary/vocabulary-runtime-wiring.js").includes("window.VocabularyRuntimeWiring"), "practice-adjacent runtime contracts remain mounted");
check(30, !exists("flutter_app"), "no Flutter project created");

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
check(31, !hasDart, "no Dart file added");
check(32, !exists("pubspec.yaml"), "no pubspec.yaml added");
check(33, (practiceConfig.match(/lr_output:/g) || []).length === 5, "all five light-review output modes remain defined");
check(34, (practiceConfig.match(/combined_output:/g) || []).length === 5, "all five rescue output modes remain defined");
check(35, (practiceConfig.match(/spokenOutput: true/g) || []).length === 10, "all ten expression-output modes are spoken-first");
check(36, practiceRenderer.includes("!config.spokenOutput") && practiceRenderer.includes("data-mvp-spoken-hint hidden"), "spoken output does not render the input and keeps its hint hidden");
check(37, hintHandler.includes("spokenHint.hidden") && hintHandler.includes("1800"), "hint button toggles the example and auto-hides it");
check(38, practiceSubmit.includes("practiceConfig.spokenOutput ? practiceConfig.spokenAnswer"), "spoken prototype submits an internal answer without a keyboard");
check(39, css.includes(".mvp-spoken-hint[hidden]") && css.includes("display: none"), "hidden hint has stable CSS");
check(40, practiceConfig.split("\n").filter((line) => line.includes("lr_output:")).every((line) => !line.includes("placeholder") && line.includes("spokenOutput: true")), "light-review output lines contain no text placeholder");
check(41, !practiceConfig.includes('kicker: "Recall"') && !practiceConfig.includes('kicker: "Practice"') && !practiceConfig.includes('kicker: "Review"'), "other continue-practice modes hide internal English labels");
check(42, app.includes("const kicker = config.kicker ?") && app.includes("return kicker + main + divider + trans + extra"), "card renderer omits empty internal labels");
check(43, !practiceRenderer.includes('kicker: "Output"') && !practiceRenderer.includes('>Output<'), "practice renderer does not hard-code a visible Output label");
check(44, !practiceRenderer.includes("<textarea"), "practice renderer does not hard-code a textarea");
check(45, doc.includes("不确定模式保守处理"), "document records conservative handling for uncertain modes");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log("\nPassed: " + passed.length);
console.log("Failed: " + failed.length);
if (failed.length) process.exit(1);
console.log("All continue practice interaction cleanup v1 checks passed");
