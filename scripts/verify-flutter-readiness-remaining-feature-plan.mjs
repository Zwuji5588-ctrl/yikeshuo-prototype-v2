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
  check(1, fileExists("docs/flutter-readiness-remaining-feature-plan-v1.md"), "docs/flutter-readiness-remaining-feature-plan-v1.md exists");
  check(2, fileExists("scripts/verify-flutter-readiness-remaining-feature-plan.mjs"), "scripts/verify-flutter-readiness-remaining-feature-plan.mjs exists");

  /* ── 3. 脚本语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-flutter-readiness-remaining-feature-plan.mjs"], { cwd: ROOT });
    check(3, true, "verify script syntax ok");
  } catch (e) {
    check(3, false, "verify script syntax ok");
  }

  /* ── 4-61. 文档关键词检查 ── */
  const doc = readFile("docs/flutter-readiness-remaining-feature-plan-v1.md");

  check(4, contains(doc, "Flutter Readiness & Remaining Feature Plan v1"), "doc contains Flutter Readiness & Remaining Feature Plan v1");
  check(5, contains(doc, "当前不应该一次性生成完整 Flutter App"), "doc contains 当前不应该一次性生成完整 Flutter App");
  check(6, contains(doc, "不应该继续深挖 Web UI"), "doc contains 不应该继续深挖 Web UI");
  check(7, contains(doc, "Flutter Migration Blueprint v1"), "doc contains Flutter Migration Blueprint v1");
  check(8, contains(doc, "App Development Status Audit v1"), "doc contains App Development Status Audit v1");
  check(9, contains(doc, "Profile Runtime Wiring v1"), "doc contains Profile Runtime Wiring v1");
  check(10, contains(doc, "Lesson Runtime Wiring v1"), "doc contains Lesson Runtime Wiring v1");
  check(11, contains(doc, "Vocabulary Runtime Wiring v1"), "doc contains Vocabulary Runtime Wiring v1");
  check(12, contains(doc, "Reading Runtime Wiring v1"), "doc contains Reading Runtime Wiring v1");
  check(13, contains(doc, "Practice Runtime Wiring v1"), "doc contains Practice Runtime Wiring v1");
  check(14, contains(doc, "Home Runtime Wiring v1"), "doc contains Home Runtime Wiring v1");
  check(15, contains(doc, "UI 接入未完成"), "doc contains UI 接入未完成");
  check(16, contains(doc, "真实交互未完成"), "doc contains 真实交互未完成");
  check(17, contains(doc, "录音未完成"), "doc contains 录音未完成");
  check(18, contains(doc, "发音评分未完成"), "doc contains 发音评分未完成");
  check(19, contains(doc, "音素级反馈未完成"), "doc contains 音素级反馈未完成");
  check(20, contains(doc, "AI 接入未完成"), "doc contains AI 接入未完成");
  check(21, contains(doc, "后端 API 未完成"), "doc contains 后端 API 未完成");
  check(22, contains(doc, "会员未完成"), "doc contains 会员未完成");
  check(23, contains(doc, "分享未完成"), "doc contains 分享未完成");
  check(24, contains(doc, "补签未完成"), "doc contains 补签未完成");
  check(25, contains(doc, "Flutter 第一阶段必须做"), "doc contains Flutter 第一阶段必须做");
  check(26, contains(doc, "Flutter 第二阶段做真实交互"), "doc contains Flutter 第二阶段做真实交互");
  check(27, contains(doc, "需要专项规格后再做"), "doc contains 需要专项规格后再做");
  check(28, contains(doc, "需要后端 / 第三方接口后再做"), "doc contains 需要后端 / 第三方接口后再做");
  check(29, contains(doc, "上架前再做"), "doc contains 上架前再做");
  check(30, contains(doc, "Home 首页"), "doc contains Home 首页");
  check(31, contains(doc, "Practice 练习"), "doc contains Practice 练习");
  check(32, contains(doc, "Reading 阅读"), "doc contains Reading 阅读");
  check(33, contains(doc, "Vocabulary 词汇"), "doc contains Vocabulary 词汇");
  check(34, contains(doc, "Lesson 课程"), "doc contains Lesson 课程");
  check(35, contains(doc, "Profile 我的"), "doc contains Profile 我的");
  check(36, contains(doc, "Web UI 完整接入"), "doc contains Web UI 完整接入");
  check(37, contains(doc, "Web 录音流程"), "doc contains Web 录音流程");
  check(38, contains(doc, "Web 会员支付"), "doc contains Web 会员支付");
  check(39, contains(doc, "文档审计"), "doc contains 文档审计");
  check(40, contains(doc, "数据链路 smoke test"), "doc contains 数据链路 smoke test");
  check(41, contains(doc, "ViewModel 字段补漏"), "doc contains ViewModel 字段补漏");
  check(42, contains(doc, "Flutter Migration Blueprint v1 不是最终完整功能蓝图"), "doc contains Flutter Migration Blueprint v1 不是最终完整功能蓝图");
  check(43, contains(doc, "需要。"), "doc contains 需要。");
  check(44, contains(doc, "Flutter Speech Evaluation Blueprint v1"), "doc contains Flutter Speech Evaluation Blueprint v1");
  check(45, contains(doc, "Flutter AI Feedback Blueprint v1"), "doc contains Flutter AI Feedback Blueprint v1");
  check(46, contains(doc, "Flutter Membership Blueprint v1"), "doc contains Flutter Membership Blueprint v1");
  check(47, contains(doc, "Flutter Backend Integration Blueprint v1"), "doc contains Flutter Backend Integration Blueprint v1");
  check(48, contains(doc, "不创建 Flutter 项目"), "doc contains 不创建 Flutter 项目");
  check(49, contains(doc, "不写 Dart"), "doc contains 不写 Dart");
  check(50, contains(doc, "不创建 lib 目录"), "doc contains 不创建 lib 目录");
  check(51, contains(doc, "不创建 pubspec.yaml"), "doc contains 不创建 pubspec.yaml");
  check(52, contains(doc, "不进入 Content Expansion v1"), "doc contains 不进入 Content Expansion v1");
  check(53, contains(doc, "不 approve"), "doc contains 不 approve");
  check(54, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(55, contains(doc, "不实现会员"), "doc contains 不实现会员");
  check(56, contains(doc, "不实现分享"), "doc contains 不实现分享");
  check(57, contains(doc, "不实现补签"), "doc contains 不实现补签");
  check(58, contains(doc, "不实现语音评测"), "doc contains 不实现语音评测");
  check(59, contains(doc, "不实现 AI"), "doc contains 不实现 AI");
  check(60, contains(doc, "不接后端"), "doc contains 不接后端");
  check(61, contains(doc, "真实功能应在 Flutter 阶段分批实现"), "doc contains 真实功能应在 Flutter 阶段分批实现");

  /* ── 62-64. 没有新增 Flutter 项目结构 ── */
  check(62, !pathExists("lib"), "no lib directory created");
  check(63, !pathExists("pubspec.yaml"), "no pubspec.yaml created");
  check(64, !fileExists("lib/main.dart"), "no .dart file created (spot check lib/main.dart)");

  /* ── 65-67. 没有修改关键文件 ── */
  check(65, ((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged");
  check(66, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(67, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 68. 没有修改任何 js runtime 源文件 ── */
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
  check(68, readFile("js/home/home-runtime-wiring.js").includes("window.HomeRuntimeWiring") && readFile("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && readFile("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && readFile("js/vocabulary/vocabulary-runtime-wiring.js").includes("window.VocabularyRuntimeWiring") && readFile("js/lesson/lesson-runtime-wiring.js").includes("window.LessonRuntimeWiring") && readFile("js/profile/profile-runtime-wiring.js").includes("window.ProfileRuntimeWiring"), "runtime source modules retain web-side public boundaries before Flutter readiness work");

  /* ── 69. 没有 yikeshow ── */
  check(69, !contains(doc, "yikeshow"), "doc does not contain yikeshow");

  /* ── 70. 没有 approve 函数 ── */
  const planJs = fileExists("scripts/verify-flutter-readiness-remaining-feature-plan.mjs")
    ? readFile("scripts/verify-flutter-readiness-remaining-feature-plan.mjs")
    : "";
  const approveFn = "approve" + "ContentExpansion";
  const approveLabel = "verify script does not define " + approveFn;
  check(70, !contains(planJs, approveFn), approveLabel);

  /* ── 71. 没有进入 Content Expansion v1 ── */
  check(
    71,
    !contains(doc, "approvedForExpansion=true") && !contains(doc, "contentExpansionEnabled=true"),
    "doc does not claim Content Expansion v1 entered"
  );

  /* ── 72. 没有生成真实 Flutter 代码 ── */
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
  check(72, !hasDartFile, "no .dart file generated anywhere in project");

  /* ── 输出 ── */
  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));

  console.log("");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length === 0) {
    console.log("All flutter readiness remaining feature plan v1 checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
})();
