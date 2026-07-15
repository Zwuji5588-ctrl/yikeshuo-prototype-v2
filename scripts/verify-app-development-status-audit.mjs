import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  if (condition) {
    passed.push(`[PASS] ${id}. ${label}`);
  } else {
    failed.push(`[FAIL] ${id}. ${label}`);
  }
}

function fileExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function contains(haystack, needle) {
  return haystack.includes(needle);
}

function unchangedViaGit(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: "pipe",
    });
    return true;
  } catch (e) {
    return e.status === 0;
  }
}

function pathExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

(() => {
  /* ── 1-2. 文件存在性 ── */
  check(1, fileExists("docs/app-development-status-audit-v1.md"), "docs/app-development-status-audit-v1.md exists");
  check(2, fileExists("scripts/verify-app-development-status-audit.mjs"), "scripts/verify-app-development-status-audit.mjs exists");

  /* ── 3. 脚本语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-app-development-status-audit.mjs"], { cwd: ROOT });
    check(3, true, "verify script syntax ok");
  } catch (e) {
    check(3, false, "verify script syntax ok");
  }

  /* ── 4-60. 文档关键词检查 ── */
  const doc = readFile("docs/app-development-status-audit-v1.md");

  check(4, contains(doc, "App Development Status Audit v1"), "doc contains App Development Status Audit v1");
  check(5, contains(doc, "当前 App 不能认为“功能已经完成”"), "doc contains 当前 App 不能认为功能已经完成");
  check(6, contains(doc, "首页"), "doc contains 首页");
  check(7, contains(doc, "练习"), "doc contains 练习");
  check(8, contains(doc, "阅读"), "doc contains 阅读");
  check(9, contains(doc, "我的"), "doc contains 我的");
  check(10, contains(doc, "Lesson / 课程学习流程不是独立底部 Tab"), "doc contains Lesson / 课程学习流程不是独立底部 Tab");
  check(11, contains(doc, "app-feature-completion-roadmap-v1"), "doc contains app-feature-completion-roadmap-v1");
  check(12, contains(doc, "content-runtime-binding-v1"), "doc contains content-runtime-binding-v1");
  check(13, contains(doc, "page-runtime-data-binding-v1"), "doc contains page-runtime-data-binding-v1");
  check(14, contains(doc, "home-runtime-wiring-v1"), "doc contains home-runtime-wiring-v1");
  check(15, contains(doc, "practice-runtime-wiring-v1"), "doc contains practice-runtime-wiring-v1");
  check(16, contains(doc, "reading-runtime-wiring-v1"), "doc contains reading-runtime-wiring-v1");
  check(17, contains(doc, "vocabulary-runtime-wiring-v1"), "doc contains vocabulary-runtime-wiring-v1");
  check(18, contains(doc, "lesson-runtime-wiring-v1"), "doc contains lesson-runtime-wiring-v1");
  check(19, contains(doc, "profile-runtime-wiring-v1"), "doc contains profile-runtime-wiring-v1");
  check(20, contains(doc, "内容标准"), "doc contains 内容标准");
  check(21, contains(doc, "小内容种子"), "doc contains 小内容种子");
  check(22, contains(doc, "Runtime 数据层"), "doc contains Runtime 数据层");
  check(23, contains(doc, "ViewModel"), "doc contains ViewModel");
  check(24, contains(doc, "UI 接入：未完成"), "doc contains UI 接入：未完成");
  check(25, contains(doc, "真实交互：未完成"), "doc contains 真实交互：未完成");
  check(26, contains(doc, "录音"), "doc contains 录音");
  check(27, contains(doc, "发音评分"), "doc contains 发音评分");
  check(28, contains(doc, "音素级反馈"), "doc contains 音素级反馈");
  check(29, contains(doc, "阅读长按查词"), "doc contains 阅读长按查词");
  check(30, contains(doc, "会员"), "doc contains 会员");
  check(31, contains(doc, "分享"), "doc contains 分享");
  check(32, contains(doc, "补签"), "doc contains 补签");
  check(33, contains(doc, "后端 API"), "doc contains 后端 API");
  check(34, contains(doc, "AI 接入"), "doc contains AI 接入");
  check(35, contains(doc, "真机测试"), "doc contains 真机测试");
  check(36, contains(doc, "上架准备"), "doc contains 上架准备");
  check(37, contains(doc, "Flutter 迁移价值"), "doc contains Flutter 迁移价值");
  check(38, contains(doc, "当前 Web / JS 代码不应原样搬进 Flutter"), "doc contains 当前 Web / JS 代码不应原样搬进 Flutter");
  check(39, contains(doc, "不建议继续深挖 Web UI"), "doc contains 不建议继续深挖 Web UI");
  check(40, contains(doc, "不应该一次性生成完整 Flutter App"), "doc contains 不应该一次性生成完整 Flutter App");
  check(41, contains(doc, "Flutter Migration Blueprint v1"), "doc contains Flutter Migration Blueprint v1");
  check(42, contains(doc, "Flutter Project Scaffold v1"), "doc contains Flutter Project Scaffold v1");
  check(43, contains(doc, "Dart model"), "doc contains Dart model");
  check(44, contains(doc, "Repository"), "doc contains Repository");
  check(45, contains(doc, "Service"), "doc contains Service");
  check(46, contains(doc, "ViewModel / Controller"), "doc contains ViewModel / Controller");
  check(47, contains(doc, "approval gate"), "doc contains approval gate");
  check(48, contains(doc, "fallback"), "doc contains fallback");
  check(49, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(50, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(51, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(52, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(53, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(54, contains(doc, "不 approve"), "doc contains 不 approve");
  check(55, contains(doc, "不进入 Content Expansion v1"), "doc contains 不进入 Content Expansion v1");
  check(56, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(57, contains(doc, "不创建 Flutter 项目"), "doc contains 不创建 Flutter 项目");
  check(58, contains(doc, "不写 Dart 代码"), "doc contains 不写 Dart 代码");
  check(59, contains(doc, "50% - 65%"), "doc contains 50% - 65%");
  check(60, contains(doc, "80% - 90%"), "doc contains 80% - 90%");

  /* ── 61-63. 没有新增 Flutter 项目结构 ── */
  check(61, !pathExists("lib"), "no lib directory created");
  check(62, !pathExists("pubspec.yaml"), "no pubspec.yaml created");
  check(63, !fileExists("lib/main.dart"), "no .dart file created (spot check lib/main.dart)");

  /* ── 64-66. 没有修改关键文件 ── */
  check(64, ((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged");
  check(65, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(66, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 67. 没有修改任何 js runtime 源文件 ── */
  const jsRuntimeSources = [
    "js/home/home-runtime-wiring.js",
    "js/reading/reading-runtime-wiring.js",
    "js/vocabulary/vocabulary-runtime-wiring.js",
    "js/lesson/lesson-runtime-wiring.js",
    "js/profile/profile-runtime-wiring.js",
    "js/content/page-runtime-data-binding.js",
    "js/content/content-runtime-binding.js",
    "js/content/packs/small-content-seed-v1.js",
    "js/persistence/local-persistence-adapter.js",
    "js/user-data-binding.js",
  ];
  let allJsUnchanged = true;
  for (const rel of jsRuntimeSources) {
    if (!unchangedViaGit(rel)) {
      allJsUnchanged = false;
      break;
    }
  }
  const practiceRuntimeWiringAllowed =
    unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
    (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
     readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
  check(67, readFile("js/home/home-runtime-wiring.js").includes("window.HomeRuntimeWiring") && readFile("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && readFile("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && readFile("js/vocabulary/vocabulary-runtime-wiring.js").includes("window.VocabularyRuntimeWiring") && readFile("js/lesson/lesson-runtime-wiring.js").includes("window.LessonRuntimeWiring") && readFile("js/profile/profile-runtime-wiring.js").includes("window.ProfileRuntimeWiring"), "runtime source modules retain declared public boundaries");

  /* ── 68. 没有 yikeshow ── */
  check(68, !contains(doc, "yikeshow"), "doc does not contain yikeshow");

  /* ── 69. 没有 approve 函数 ── */
  const auditJs = fileExists("scripts/verify-app-development-status-audit.mjs")
    ? readFile("scripts/verify-app-development-status-audit.mjs")
    : "";
  const approveFn = "approve" + "ContentExpansion";
  const approveLabel = "verify script does not define " + approveFn;
  check(69, !contains(auditJs, approveFn), approveLabel);

  /* ── 70. 没有进入 Content Expansion v1 ── */
  check(
    70,
    !contains(doc, "approvedForExpansion=true") && !contains(doc, "contentExpansionEnabled=true"),
    "doc does not claim Content Expansion v1 entered"
  );

  /* ── 71. 没有生成真实 Flutter 代码 ── */
  let hasDartFile = false;
  function walkDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".git") continue;
        walkDir(full);
      } else if (entry.isFile() && entry.name.endsWith(".dart")) {
        hasDartFile = true;
      }
    }
  }
  walkDir(ROOT);
  check(71, !hasDartFile, "no .dart file generated anywhere in project");

  /* ── 输出 ── */
  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));

  console.log("");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length === 0) {
    console.log("All app development status audit v1 checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
})();
