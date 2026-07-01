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
  /* ── 1-3. 文件存在性 ── */
  check(1, fileExists("scripts/verify-all.mjs"), "scripts/verify-all.mjs exists");
  check(2, fileExists("scripts/verify-verify-all-runner.mjs"), "scripts/verify-verify-all-runner.mjs exists");
  check(3, fileExists("docs/verify-all-runner-v1.md"), "docs/verify-all-runner-v1.md exists");

  /* ── 4-5. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-all.mjs"], { cwd: ROOT });
    check(4, true, "verify-all.mjs syntax ok");
  } catch (e) {
    check(4, false, "verify-all.mjs syntax ok");
  }
  try {
    execFileSync("node", ["--check", "scripts/verify-verify-all-runner.mjs"], { cwd: ROOT });
    check(5, true, "verify-verify-all-runner.mjs syntax ok");
  } catch (e) {
    check(5, false, "verify-verify-all-runner.mjs syntax ok");
  }

  /* ── 6-8. verify-all.mjs 关键实现检查 ── */
  const verifyAllJs = readFile("scripts/verify-all.mjs");
  check(6, contains(verifyAllJs, "child_process"), "verify-all.mjs contains child_process");
  check(7, contains(verifyAllJs, "spawnSync"), "verify-all.mjs contains spawnSync");
  check(8, contains(verifyAllJs, "process.execPath"), "verify-all.mjs contains process.execPath");

  /* ── 9-27. verify-all.mjs 包含全部 19 个验证脚本 ── */
  const expectedScripts = [
    "scripts/verify-storage-key-compatibility-migration.mjs",
    "scripts/verify-learning-engines.mjs",
    "scripts/verify-full-app-feature-completion-plan.mjs",
    "scripts/verify-flutter-migration-blueprint.mjs",
    "scripts/verify-flutter-readiness-remaining-feature-plan.mjs",
    "scripts/verify-app-development-status-audit.mjs",
    "scripts/verify-profile-runtime-wiring.mjs",
    "scripts/verify-lesson-runtime-wiring.mjs",
    "scripts/verify-vocabulary-runtime-wiring.mjs",
    "scripts/verify-reading-runtime-wiring.mjs",
    "scripts/verify-practice-runtime-wiring.mjs",
    "scripts/verify-home-runtime-wiring.mjs",
    "scripts/verify-page-runtime-data-binding.mjs",
    "scripts/verify-content-runtime-binding.mjs",
    "scripts/verify-small-content-seed-v1.mjs",
    "scripts/verify-content-pack-registry.mjs",
    "scripts/verify-small-content-seed-framework.mjs",
    "scripts/verify-content-style-schema-standard.mjs",
    "scripts/verify-app-feature-completion-roadmap.mjs",
  ];
  let scriptCheckId = 9;
  for (const s of expectedScripts) {
    check(scriptCheckId, contains(verifyAllJs, s), `verify-all.mjs contains ${s}`);
    scriptCheckId++;
  }

  /* ── 28. 不递归调用自己 ── */
  const selfCallPattern = '"scripts/verify-all.mjs"';
  check(28, !contains(verifyAllJs, selfCallPattern), "verify-all.mjs does not put scripts/verify-all.mjs in execution list");

  /* ── 29-30. 退出码 ── */
  check(29, contains(verifyAllJs, "process.exit(1)"), "verify-all.mjs exits 1 on failure");
  check(30, contains(verifyAllJs, "process.exit(0)"), "verify-all.mjs exits 0 on all pass");

  /* ── 31-32. 输出关键词 ── */
  check(31, contains(verifyAllJs, "All verification scripts passed"), "verify-all.mjs contains All verification scripts passed");
  const hasFailedKeyword = contains(verifyAllJs, "failed") || contains(verifyAllJs, "failures") || contains(verifyAllJs, "Failed");
  check(32, hasFailedKeyword, "verify-all.mjs contains failed/failures keyword");

  /* ── 33-38. 文档关键词检查 ── */
  const doc = readFile("docs/verify-all-runner-v1.md");
  check(33, contains(doc, "Verify All Runner v1"), "doc contains title");
  check(34, contains(doc, "node scripts/verify-all.mjs"), "doc contains command");
  check(35, contains(doc, "统一验证入口"), "doc contains 统一验证入口");
  check(36, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(37, contains(doc, "不改布局"), "doc contains 不改布局");
  check(38, contains(doc, "不改业务功能"), "doc contains 不改业务功能");

  /* ── 39-42. 没有关键文件被修改 ── */
  check(39, unchangedViaGit("index.html"), "index.html unchanged");
  check(40, unchangedViaGit("app.js"), "app.js unchanged");
  check(41, unchangedViaGit("styles.css"), "styles.css unchanged");
  check(42, unchangedViaGit("js/engines/learning-state.js"), "js/engines/learning-state.js unchanged");

  /* ── 43. 没有修改 runtime wiring 文件 ── */
  const runtimeWiringFiles = [
    "js/home/home-runtime-wiring.js",
    "js/practice/practice-runtime-wiring.js",
    "js/reading/reading-runtime-wiring.js",
    "js/vocabulary/vocabulary-runtime-wiring.js",
    "js/lesson/lesson-runtime-wiring.js",
    "js/profile/profile-runtime-wiring.js",
    "js/content/page-runtime-data-binding.js",
    "js/content/content-runtime-binding.js",
  ];
  let allWiringUnchanged = true;
  for (const rel of runtimeWiringFiles) {
    if (!unchangedViaGit(rel)) {
      allWiringUnchanged = false;
      break;
    }
  }
  check(43, allWiringUnchanged, "all runtime wiring files unchanged");

  /* ── 44. 没有修改 SmallContentSeedV1 ── */
  check(44, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 unchanged");

  /* ── 45-48. 没有创建 Flutter 项目结构 ── */
  check(45, !pathExists("flutter_app"), "no flutter_app directory created");
  check(46, !pathExists("lib"), "no lib directory created");
  check(47, !pathExists("pubspec.yaml"), "no pubspec.yaml created");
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
  check(48, !hasDartFile, "no .dart file created");

  /* ── 49-52. 没有新增真实内容 ── */
  let untrackedFiles = "";
  try {
    untrackedFiles = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], {
      cwd: ROOT,
      encoding: "utf8",
    });
  } catch (e) {
    untrackedFiles = "";
  }
  const untrackedLines = untrackedFiles.split("\n").filter(Boolean);
  const hasNewCourseContent = untrackedLines.some((l) => /course/i.test(l) && /content/i.test(l));
  const hasNewWordContent = untrackedLines.some((l) => /vocab|word/i.test(l) && /content/i.test(l));
  const hasNewReadingContent = untrackedLines.some((l) => /reading/i.test(l) && /content/i.test(l));
  const hasNewPracticeContent = untrackedLines.some((l) => /practice/i.test(l) && /content/i.test(l));
  check(49, !hasNewCourseContent, "no new course content added");
  check(50, !hasNewWordContent, "no new word content added");
  check(51, !hasNewReadingContent, "no new reading content added");
  check(52, !hasNewPracticeContent, "no new practice content added");

  /* ── 输出 ── */
  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));

  console.log("");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length === 0) {
    console.log("All verify all runner v1 checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
})();
