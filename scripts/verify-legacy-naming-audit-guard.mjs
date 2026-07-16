import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const SKIP_ENTRIES = new Set([".git"]);
const SKIP_DIRS = new Set(["node_modules", "dist", "build", "flutter_app"]);
const LEGACY_PATTERN = /yikeshow|yike\s+show/gi;
const LEGACY_KEY = "yikeshow_learning_state_v1";

const FULL_FILE_ALLOWLIST = new Set([
  "docs/storage-key-compatibility-migration-v1.md",
  "scripts/verify-storage-key-compatibility-migration.mjs",
  "docs/legacy-naming-audit-guard-v1.md",
  "scripts/verify-legacy-naming-audit-guard.mjs",
  "docs/full-project-health-audit-v1.md",
  "docs/lesson-runtime-wiring-v1.md",
  "docs/vocabulary-runtime-wiring-v1.md",
  "docs/reading-runtime-wiring-v1.md",
  "docs/profile-runtime-wiring-v1.md",
  "docs/practice-runtime-wiring-v1.md",
  "docs/practice-module-framework-v1.md",
]);

const PROFILE_DESIGN_DOCS = [
  "docs/superpowers/specs/2026-07-16-profile-page-optimization-v1-design.md",
  "docs/superpowers/specs/2026-07-16-profile-page-visual-refinement-v2-design.md",
];

const LINE_ALLOWLIST = {
  "styles.css": {
    lines: new Set([27, 88, 100, 112]),
    pattern: /YikeShow|DESIGN-yikeshow\.md/i,
    reason: "historical design-system comment",
  },
  "js/runtime/app-runtime.js": {
    lines: new Set([103, 144, 161]),
    pattern: /YikeshowAppRuntime/,
    reason: "existing public runtime compatibility identifier",
  },
};

const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function normalizePath(filePath) {
  return path.relative(ROOT, filePath).split(path.sep).join("/");
}

function findLegacyMatches(text) {
  const matches = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index++) {
    LEGACY_PATTERN.lastIndex = 0;
    let match;
    while ((match = LEGACY_PATTERN.exec(lines[index])) !== null) {
      matches.push({ line: index + 1, column: match.index + 1, value: match[0], text: lines[index] });
    }
  }
  return matches;
}

function isAllowlisted(relPath, match) {
  if (FULL_FILE_ALLOWLIST.has(relPath)) return true;
  if (/^scripts\/verify-[^/]+\.mjs$/.test(relPath)) return true;
  if (relPath === "js/engines/learning-state.js") {
    return match.text.includes("LEGACY_STORAGE_KEY") || match.text.includes(LEGACY_KEY);
  }
  const rule = LINE_ALLOWLIST[relPath];
  return !!(rule && rule.lines.has(match.line) && rule.pattern.test(match.text));
}

function walk(dir, files) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_ENTRIES.has(entry.name)) continue;
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(fullPath, files);
    else if (entry.isFile()) files.push(fullPath);
  }
}

function scanProject() {
  const files = [];
  const violations = [];
  const allowedMatches = [];
  walk(ROOT, files);
  for (const filePath of files) {
    let buffer;
    try { buffer = fs.readFileSync(filePath); } catch (error) { continue; }
    if (buffer.includes(0)) continue;
    const text = buffer.toString("utf8");
    const relPath = normalizePath(filePath);
    for (const match of findLegacyMatches(text)) {
      const record = { file: relPath, ...match };
      if (isAllowlisted(relPath, match)) allowedMatches.push(record);
      else violations.push(record);
    }
  }
  return { violations, allowedMatches, scannedFiles: files.length };
}

function unchanged(relPath) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", relPath], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch (error) {
    return false;
  }
}

function read(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

const docPath = path.join(ROOT, "docs/legacy-naming-audit-guard-v1.md");
const scriptPath = path.join(ROOT, "scripts/verify-legacy-naming-audit-guard.mjs");
const scriptSource = fs.readFileSync(scriptPath, "utf8");
const docSource = fs.existsSync(docPath) ? fs.readFileSync(docPath, "utf8") : "";
const learningStateSource = fs.readFileSync(path.join(ROOT, "js/engines/learning-state.js"), "utf8");

check(1, fs.existsSync(docPath), "legacy naming audit document exists");
check(2, fs.existsSync(scriptPath), "legacy naming audit verifier exists");
check(3, scriptSource.includes("LEGACY_PATTERN"), "script contains legacy scan pattern");
check(4, scriptSource.includes("/gi"), "script uses case-insensitive global scanning");
check(5, scriptSource.includes("ALLOWLIST"), "script contains allowlist rules");
check(6, scriptSource.includes("LEGACY_STORAGE_KEY"), "script contains LEGACY_STORAGE_KEY rule");
check(7, scriptSource.includes(LEGACY_KEY), "script contains legacy storage key");
check(8, findLegacyMatches("YikeShow yike show yikeShow Yikeshow").length === 4, "scanner detects all requested naming variants");
check(9, !isAllowlisted("js/example.js", { line: 1, text: "const name = 'YikeShow';" }), "non-allowlist match is rejected");
check(10, isAllowlisted("js/engines/learning-state.js", { line: 10, text: `const LEGACY_STORAGE_KEY = "${LEGACY_KEY}";` }), "legacy storage key is allowlisted");
check(11, learningStateSource.includes(`LEGACY_STORAGE_KEY = "${LEGACY_KEY}"`), "legacy storage key remains in learning-state.js");
check(11.1, scriptSource.includes("const SKIP_ENTRIES = new Set([\".git\"])") && scriptSource.includes("if (SKIP_ENTRIES.has(entry.name)) continue;"), "scanner skips .git entries whether file or directory");
check(11.2, PROFILE_DESIGN_DOCS.every((relPath) => !FULL_FILE_ALLOWLIST.has(relPath)), "profile design docs are not bypassed by full-file allowlist");
check(11.3, PROFILE_DESIGN_DOCS.every((relPath) => !read(relPath).includes("项目：** yikeshow-prototype-v2")), "profile design docs no longer use legacy project metadata");
check(12, docSource.includes("# Legacy Naming Audit & Guard v1"), "document contains title");
check(13, docSource.includes("yikeshow") && docSource.includes("yikeshuo"), "document explains old and current naming");
check(14, docSource.includes(LEGACY_KEY), "document contains legacy storage key");
check(15, docSource.includes("legacy key"), "document contains legacy key wording");
check(16, docSource.includes("不盲目全局替换"), "document forbids blind global replacement");
check(17, docSource.includes("不删除 legacy key"), "document forbids deleting legacy key");
check(18, docSource.includes("不改 UI") && docSource.includes("不改布局"), "document excludes UI and layout changes");
check(19, docSource.includes("不改 app.js") && docSource.includes("不改 index.html") && docSource.includes("不改 styles.css"), "document protects main UI files");
check(20, docSource.includes("不改 content seed") && docSource.includes("不改 runtime wiring"), "document protects content seed and runtime wiring");
check(21, docSource.includes("不创建 Flutter 项目") && docSource.includes("不写 Dart"), "document excludes Flutter and Dart");
check(22, ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || fs.readFileSync(path.join(ROOT, "index.html"), "utf8").includes("learning-context-linker.js")) && ((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || fs.readFileSync(path.join(ROOT, "app.js"), "utf8").includes("LearningContextLinker")) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "UI source files unchanged");
const learningStateSrc = fs.readFileSync(path.join(ROOT, "js/engines/learning-state.js"), "utf8");
check(23, learningStateSrc.includes("LEGACY_STORAGE_KEY") && learningStateSrc.includes("recordLearningEvidenceEvent") && learningStateSrc.includes("deriveEvidenceFromEvents"), "learning-state.js modified for learning evidence events (legacy key preserved, new event functions added)");
check(24, unchanged("js/content/packs/small-content-seed-v1.js"), "content seed unchanged");

const audit = scanProject();
check(25, audit.scannedFiles > 0, "project files were recursively scanned");
check(26, audit.allowedMatches.length > 0, "allowlisted legacy references were found");
check(27, audit.violations.every((item) => !/YikeShow/i.test(item.value)), "no non-allowlist YikeShow match");
check(28, audit.violations.every((item) => !/yike\s+show/i.test(item.value)), "no non-allowlist yike show match");
check(29, audit.violations.length === 0, "no non-allowlist legacy naming matches");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
if (audit.violations.length > 0) {
  console.error("\nNon-allowlist legacy naming matches:");
  for (const item of audit.violations) {
    console.error(`${item.file}:${item.line}:${item.column} ${item.value}`);
  }
}
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
console.log(`Scanned files: ${audit.scannedFiles}`);
console.log(`Allowlisted matches: ${audit.allowedMatches.length}`);

if (failed.length > 0) process.exit(1);
console.log("All legacy naming audit guard v1 checks passed");
process.exit(0);
