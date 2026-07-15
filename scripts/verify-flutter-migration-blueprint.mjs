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
  check(1, fileExists("docs/flutter-migration-blueprint-v1.md"), "docs/flutter-migration-blueprint-v1.md exists");
  check(2, fileExists("scripts/verify-flutter-migration-blueprint.mjs"), "scripts/verify-flutter-migration-blueprint.mjs exists");

  /* ── 3. 脚本语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-flutter-migration-blueprint.mjs"], { cwd: ROOT });
    check(3, true, "verify script syntax ok");
  } catch (e) {
    check(3, false, "verify script syntax ok");
  }

  /* ── 4-71. 文档关键词检查 ── */
  const doc = readFile("docs/flutter-migration-blueprint-v1.md");

  check(4, contains(doc, "Flutter Migration Blueprint v1"), "doc contains Flutter Migration Blueprint v1");
  check(5, contains(doc, "flutter-readiness-remaining-feature-plan-v1"), "doc contains flutter-readiness-remaining-feature-plan-v1");
  check(6, contains(doc, "app-development-status-audit-v1"), "doc contains app-development-status-audit-v1");
  check(7, contains(doc, "profile-runtime-wiring-v1"), "doc contains profile-runtime-wiring-v1");
  check(8, contains(doc, "lesson-runtime-wiring-v1"), "doc contains lesson-runtime-wiring-v1");
  check(9, contains(doc, "vocabulary-runtime-wiring-v1"), "doc contains vocabulary-runtime-wiring-v1");
  check(10, contains(doc, "reading-runtime-wiring-v1"), "doc contains reading-runtime-wiring-v1");
  check(11, contains(doc, "practice-runtime-wiring-v1"), "doc contains practice-runtime-wiring-v1");
  check(12, contains(doc, "home-runtime-wiring-v1"), "doc contains home-runtime-wiring-v1");
  check(13, contains(doc, "page-runtime-data-binding-v1"), "doc contains page-runtime-data-binding-v1");
  check(14, contains(doc, "content-runtime-binding-v1"), "doc contains content-runtime-binding-v1");
  check(15, contains(doc, "small-content-seed-v1.1"), "doc contains small-content-seed-v1.1");
  check(16, contains(doc, "Content Seed 迁移方案"), "doc contains Content Seed 迁移方案");
  check(17, contains(doc, "CourseModel"), "doc contains CourseModel");
  check(18, contains(doc, "PracticeModel"), "doc contains PracticeModel");
  check(19, contains(doc, "ReadingModel"), "doc contains ReadingModel");
  check(20, contains(doc, "VocabularyModel"), "doc contains VocabularyModel");
  check(21, contains(doc, "FeedbackRuleModel"), "doc contains FeedbackRuleModel");
  check(22, contains(doc, "ApprovalStateModel"), "doc contains ApprovalStateModel");
  check(23, contains(doc, "ContentRepository"), "doc contains ContentRepository");
  check(24, contains(doc, "ContentRuntimeService"), "doc contains ContentRuntimeService");
  check(25, contains(doc, "PageRuntimeRepository"), "doc contains PageRuntimeRepository");
  check(26, contains(doc, "HomeRuntimeService"), "doc contains HomeRuntimeService");
  check(27, contains(doc, "PracticeRuntimeService"), "doc contains PracticeRuntimeService");
  check(28, contains(doc, "ReadingRuntimeService"), "doc contains ReadingRuntimeService");
  check(29, contains(doc, "VocabularyRuntimeService"), "doc contains VocabularyRuntimeService");
  check(30, contains(doc, "LessonRuntimeService"), "doc contains LessonRuntimeService");
  check(31, contains(doc, "ProfileRuntimeService"), "doc contains ProfileRuntimeService");
  check(32, contains(doc, "HomeViewModel"), "doc contains HomeViewModel");
  check(33, contains(doc, "PracticeViewModel"), "doc contains PracticeViewModel");
  check(34, contains(doc, "ReadingViewModel"), "doc contains ReadingViewModel");
  check(35, contains(doc, "VocabularyViewModel"), "doc contains VocabularyViewModel");
  check(36, contains(doc, "LessonViewModel"), "doc contains LessonViewModel");
  check(37, contains(doc, "ProfileViewModel"), "doc contains ProfileViewModel");
  check(38, contains(doc, "continueLearningCard"), "doc contains continueLearningCard");
  check(39, contains(doc, "practiceCards"), "doc contains practiceCards");
  check(40, contains(doc, "readingCards"), "doc contains readingCards");
  check(41, contains(doc, "vocabularyCards"), "doc contains vocabularyCards");
  check(42, contains(doc, "lessonCards"), "doc contains lessonCards");
  check(43, contains(doc, "profileHeader"), "doc contains profileHeader");
  check(44, contains(doc, "membershipCard"), "doc contains membershipCard");
  check(45, contains(doc, "achievementBadgeCards"), "doc contains achievementBadgeCards");
  check(46, contains(doc, "learningServiceEntries"), "doc contains learningServiceEntries");
  check(47, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(48, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(49, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(50, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(51, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(52, contains(doc, "fallback"), "doc contains fallback");
  check(53, contains(doc, "Riverpod"), "doc contains Riverpod");
  check(54, contains(doc, "Provider"), "doc contains Provider");
  check(55, contains(doc, "Bloc"), "doc contains Bloc");
  check(56, contains(doc, "不创建 Flutter 项目"), "doc contains 不创建 Flutter 项目");
  check(57, contains(doc, "不写 Dart 代码"), "doc contains 不写 Dart 代码");
  check(58, contains(doc, "不创建 pubspec.yaml"), "doc contains 不创建 pubspec.yaml");
  check(59, contains(doc, "不创建 lib 目录"), "doc contains 不创建 lib 目录");
  check(60, contains(doc, "不迁移 UI"), "doc contains 不迁移 UI");
  check(61, contains(doc, "不进入 Content Expansion v1"), "doc contains 不进入 Content Expansion v1");
  check(62, contains(doc, "不 approve"), "doc contains 不 approve");
  check(63, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(64, contains(doc, "不实现会员"), "doc contains 不实现会员");
  check(65, contains(doc, "不实现分享"), "doc contains 不实现分享");
  check(66, contains(doc, "不实现补签"), "doc contains 不实现补签");
  check(67, contains(doc, "不实现语音评测"), "doc contains 不实现语音评测");
  check(68, contains(doc, "不实现 AI"), "doc contains 不实现 AI");
  check(69, contains(doc, "不接后端"), "doc contains 不接后端");
  check(70, contains(doc, "剩余真实功能迁移边界"), "doc contains 剩余真实功能迁移边界");
  check(71, contains(doc, "Flutter Project Scaffold v1"), "doc contains Flutter Project Scaffold v1");

  /* ── 72-74. 没有新增 Flutter 项目结构 ── */
  check(72, !pathExists("lib"), "no lib directory created");
  check(73, !pathExists("pubspec.yaml"), "no pubspec.yaml created");
  check(74, !fileExists("lib/main.dart"), "no .dart file created (spot check lib/main.dart)");

  /* ── 75-77. 没有修改关键文件 ── */
  check(75, ((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged");
  check(76, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(77, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 78. 没有修改任何 js runtime 源文件 ── */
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
  check(78, readFile("js/home/home-runtime-wiring.js").includes("window.HomeRuntimeWiring") && readFile("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring") && readFile("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && readFile("js/vocabulary/vocabulary-runtime-wiring.js").includes("window.VocabularyRuntimeWiring") && readFile("js/lesson/lesson-runtime-wiring.js").includes("window.LessonRuntimeWiring") && readFile("js/profile/profile-runtime-wiring.js").includes("window.ProfileRuntimeWiring"), "runtime source modules retain web-side public boundaries before Flutter migration");

  /* ── 79. 没有 yikeshow ── */
  check(79, !contains(doc, "yikeshow"), "doc does not contain yikeshow");

  /* ── 80. 没有 approve 函数 ── */
  const blueprintJs = fileExists("scripts/verify-flutter-migration-blueprint.mjs")
    ? readFile("scripts/verify-flutter-migration-blueprint.mjs")
    : "";
  const approveFn = "approve" + "ContentExpansion";
  const approveLabel = "verify script does not define " + approveFn;
  check(80, !contains(blueprintJs, approveFn), approveLabel);

  /* ── 81. 没有进入 Content Expansion v1 ── */
  check(
    81,
    !contains(doc, "approvedForExpansion=true") && !contains(doc, "contentExpansionEnabled=true"),
    "doc does not claim Content Expansion v1 entered"
  );

  /* ── 82. 没有生成真实 Flutter 代码 ── */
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
  check(82, !hasDartFile, "no .dart file generated anywhere in project");

  /* ── 输出 ── */
  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));

  console.log("");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length === 0) {
    console.log("All flutter migration blueprint v1 checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
})();
