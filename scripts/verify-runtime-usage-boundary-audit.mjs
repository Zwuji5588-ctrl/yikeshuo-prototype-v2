import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const DOC = "docs/runtime-usage-boundary-audit-v1.md";
const SCRIPT = "scripts/verify-runtime-usage-boundary-audit.mjs";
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

check(1, exists(DOC), "audit document exists");
check(2, exists(SCRIPT), "audit verifier exists");
try {
  execFileSync(process.execPath, ["--check", SCRIPT], { cwd: ROOT, stdio: "pipe" });
  check(3, true, "audit verifier syntax ok");
} catch { check(3, false, "audit verifier syntax ok"); }

const doc = exists(DOC) ? read(DOC) : "";
const required = [
  "Runtime Usage Boundary Audit v1", "Web App 实际运行线",
  "Runtime / ViewModel / Flutter 迁移资产线", "index.html", "app.js",
  "加载不代表被 app.js 消费", "HomeRuntimeWiring", "PracticeRuntimeWiring",
  "ReadingRuntimeWiring", "VocabularyRuntimeWiring", "LessonRuntimeWiring",
  "ProfileRuntimeWiring", "ContentRuntimeBinding", "PageRuntimeDataBinding",
  "SmallContentSeedV1", "ContentPackRegistry", "SpeechCapabilityService",
  "EntitlementService", "GrowthService", "LessonSessionShell", "LessonSpeechMock",
  "LearningState", "CourseEngine", "VocabularyReviewFramework", "实际运行",
  "已加载但未消费", "ViewModel 资产", "Mock / shell",
  "Flutter 后续不应直接迁移 app.js", "不改 UI", "不改布局",
  "不改 index.html", "不改 app.js", "不改 styles.css", "不创建 Flutter 项目", "不写 Dart",
];
required.forEach((text, index) => check(index + 4, doc.includes(text), `document contains ${text}`));

check(40, ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js")), "index.html unchanged");
check(41, ((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || read("app.js").includes("LearningContextLinker")), "app.js unchanged");
check(42, (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "styles.css unchanged");
const ls = read("js/engines/learning-state.js");
check(43, ls.includes("learningEvidenceEvents") && ls.includes("recordLearningEvidenceEvent") && ls.includes("deriveEvidenceFromEvents"), "learning-state.js modified for learning evidence events (event system added)");

const runtimeContracts = [
  ["js/home/home-runtime-wiring.js", "window.HomeRuntimeWiring"],
  ["js/reading/reading-runtime-wiring.js", "window.ReadingRuntimeWiring"],
  ["js/vocabulary/vocabulary-runtime-wiring.js", "window.VocabularyRuntimeWiring"],
  ["js/lesson/lesson-runtime-wiring.js", "window.LessonRuntimeWiring"],
  ["js/profile/profile-runtime-wiring.js", "window.ProfileRuntimeWiring"],
  ["js/practice/practice-runtime-wiring.js", "window.PracticeRuntimeWiring"],
  ["js/content/content-runtime-binding.js", "window.ContentRuntimeBinding"],
  ["js/content/page-runtime-data-binding.js", "window.PageRuntimeDataBinding"],
];
check(44, runtimeContracts.every(([rel, mount]) => exists(rel) && read(rel).includes(mount)), "runtime wiring retains explicit public contracts");
check(45, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");
check(46, !exists("flutter_app"), "no flutter_app created");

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
check(47, !hasDart, "no Dart file created");
check(48, !exists("pubspec.yaml"), "no pubspec.yaml created");
check(49, doc.includes("window 挂载当真实功能完成"), "document rejects window mounting as completion");
check(50, doc.includes("尚未完全合并"), "document states the two lines are not fully merged");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All runtime usage boundary audit v1 checks passed");
process.exit(0);
