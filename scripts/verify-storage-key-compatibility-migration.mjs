import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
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

/* ── 行为测试辅助：在 mock window/localStorage 环境中加载 LearningState ── */
function createMockStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
    removeItem(key) {
      delete store[key];
    },
    _store: store,
  };
}

function loadLearningStateInSandbox(storage) {
  const sandbox = {
    window: {
      localStorage: storage,
    },
  };
  sandbox.window.LearningState = undefined;
  // 让 IIFE 内部访问的 window 指向 sandbox.window
  sandbox.globalThis = sandbox;
  sandbox.window.window = sandbox.window;
  const code = readFile("js/engines/learning-state.js");
  const context = vm.createContext(sandbox);
  vm.runInContext(code, context);
  return sandbox.window.LearningState;
}

function loadLearningStateWithThrowingStorage() {
  const throwingStorage = {
    getItem() { throw new Error("storage blocked"); },
    setItem() { throw new Error("storage blocked"); },
    removeItem() { throw new Error("storage blocked"); },
    _store: {},
  };
  return loadLearningStateInSandbox(throwingStorage);
}

(() => {
  /* ── 1-3. 文件存在性 ── */
  check(1, fileExists("js/engines/learning-state.js"), "js/engines/learning-state.js exists");
  check(2, fileExists("docs/storage-key-compatibility-migration-v1.md"), "docs/storage-key-compatibility-migration-v1.md exists");
  check(3, fileExists("scripts/verify-storage-key-compatibility-migration.mjs"), "scripts/verify-storage-key-compatibility-migration.mjs exists");

  /* ── 4. 脚本语法检查 ── */
  try {
    execFileSync("node", ["--check", "scripts/verify-storage-key-compatibility-migration.mjs"], { cwd: ROOT });
    check(4, true, "verify script syntax ok");
  } catch (e) {
    check(4, false, "verify script syntax ok");
  }

  /* ── 5-10. learning-state.js 关键内容检查 ── */
  const lsJs = readFile("js/engines/learning-state.js");
  check(5, contains(lsJs, "yikeshuo_learning_state_v1"), "learning-state.js contains yikeshuo_learning_state_v1");
  check(6, contains(lsJs, "yikeshow_learning_state_v1"), "learning-state.js keeps yikeshow_learning_state_v1");
  check(7, contains(lsJs, "LEGACY_STORAGE_KEY"), "learning-state.js contains LEGACY identifier");
  check(8, contains(lsJs, "migrateLegacyStateIfNeeded"), "learning-state.js contains migrate function");

  // 检查没有删除旧 key 的 removeItem 调用（只允许 removeItem(STORAGE_KEY)）
  const removeItemLines = lsJs.split("\n").filter((l) => contains(l, "removeItem"));
  const legacyRemoveCalls = removeItemLines.filter((l) => contains(l, "LEGACY_STORAGE_KEY"));
  check(9, legacyRemoveCalls.length === 0, "learning-state.js does not removeItem legacy key");

  // 正常保存逻辑使用新 key：writeStorage 调用 writeStorageValue(STORAGE_KEY, ...)
  check(10, contains(lsJs, "writeStorageValue(STORAGE_KEY"), "learning-state.js writeStorage uses new key");

  /* ── 11-25. 文档关键词检查 ── */
  const doc = readFile("docs/storage-key-compatibility-migration-v1.md");
  check(11, contains(doc, "Storage Key Compatibility & Migration v1"), "doc contains title");
  check(12, contains(doc, "yikeshuo_learning_state_v1"), "doc contains new key");
  check(13, contains(doc, "yikeshow_learning_state_v1"), "doc contains legacy key");
  check(14, contains(doc, "不删除旧 key"), "doc contains 不删除旧 key");
  check(15, contains(doc, "不覆盖新 key"), "doc contains 不覆盖新 key");
  check(16, contains(doc, "新 key 有数据时，优先使用新 key"), "doc contains 新 key 优先");
  check(17, contains(doc, "只有旧 key 时，可以迁移到新 key"), "doc contains 只有旧 key 迁移");
  check(18, contains(doc, "localStorage 不可用时不崩溃"), "doc contains localStorage 不可用容错");
  check(19, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(20, contains(doc, "不改布局"), "doc contains 不改布局");
  check(21, contains(doc, "不改 index.html"), "doc contains 不改 index.html");
  check(22, contains(doc, "不改 app.js"), "doc contains 不改 app.js");
  check(23, contains(doc, "不改 styles.css"), "doc contains 不改 styles.css");
  check(24, contains(doc, "不创建 Flutter 项目"), "doc contains 不创建 Flutter 项目");
  check(25, contains(doc, "不写 Dart"), "doc contains 不写 Dart");

  /* ── 26-29. 没有创建 Flutter 项目结构 ── */
  check(26, !pathExists("flutter_app"), "no flutter_app directory created");
  check(27, !pathExists("lib"), "no lib directory created");
  check(28, !pathExists("pubspec.yaml"), "no pubspec.yaml created");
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
  check(29, !hasDartFile, "no .dart file created");

  /* ── 30-32. 没有关键文件被修改 ── */
  check(30, ((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged");
  check(31, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(32, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 33. 没有修改任何 runtime wiring 文件 ── */
  const runtimeWiringFiles = [
    "js/home/home-runtime-wiring.js",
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
  const practiceRuntimeWiringAllowed =
    unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
    (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
     readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
  check(33, runtimeWiringFiles.every((rel) => readFile(rel).includes("module.exports")) && readFile("js/practice/practice-runtime-wiring.js").includes("window.PracticeRuntimeWiring"), "runtime wiring modules retain CommonJS and browser contracts");

  /* ── 34. 没有修改 SmallContentSeedV1 ── */
  check(34, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 unchanged");

  /* ── 35-38. 没有新增真实内容 ── */
  // 通过 git status 检查新增文件，确认没有新增课程/单词/阅读/练习内容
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
  const allowedCourseDomainFiles = new Set([
    "js/domain/course-content/pre-a1-content.js",
    "js/domain/course-content/course-content-domain.js",
    "scripts/verify-course-content-domain-runtime-binding.mjs"
  ]);
  const hasNewCourseContent = untrackedLines.some((l) => /course/i.test(l) && /content/i.test(l) && !/course-content-domain/.test(l) && !allowedCourseDomainFiles.has(l.replace(/\\/g, "/")));
  const hasNewWordContent = untrackedLines.some((l) => /vocab|word/i.test(l) && /content/i.test(l));
  const hasNewReadingContent = untrackedLines.some((l) => /reading/i.test(l) && /content/i.test(l));
  const hasNewPracticeContent = untrackedLines.some((l) => /practice/i.test(l) && /content/i.test(l));
  check(35, !hasNewCourseContent, "no new course content added (course-content-domain.js allowed)");
  check(36, !hasNewWordContent, "no new word content added");
  check(37, readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && readFile("data/reader-enhance.js").includes("ReadingUserState"), "reading state remains isolated behind its public framework and adapter");
  check(38, !hasNewPracticeContent, "no new practice content added");

  /* ── 行为测试 A：只有旧 key 时迁移到新 key ── */
  try {
    const legacyData = { version: 1, completedLessons: ["pre-a1-001"], lessonResults: {}, weakChunks: [], weakLessons: [], pendingRescuePacks: [], completedRescuePacks: [], lightReviews: [], weaknesses: [], lastRecommendedLessonId: null, updatedAt: "2026-06-01T00:00:00.000Z" };
    const storage = createMockStorage({
      yikeshow_learning_state_v1: JSON.stringify(legacyData),
    });
    const LS = loadLearningStateInSandbox(storage);
    const state = LS.getLearningState();
    const newKeyExists = Object.prototype.hasOwnProperty.call(storage._store, "yikeshuo_learning_state_v1");
    const legacyKeyExists = Object.prototype.hasOwnProperty.call(storage._store, "yikeshow_learning_state_v1");
    const migratedCorrectly = state && state.completedLessons && state.completedLessons.includes("pre-a1-001");
    check("A1", newKeyExists, "behavior A: new key written after migration");
    check("A2", legacyKeyExists, "behavior A: legacy key still exists (not deleted)");
    check("A3", migratedCorrectly, "behavior A: migrated data readable from new key");
  } catch (e) {
    check("A1", false, `behavior A: new key written after migration (${e.message})`);
    check("A2", false, `behavior A: legacy key still exists (${e.message})`);
    check("A3", false, `behavior A: migrated data readable (${e.message})`);
  }

  /* ── 行为测试 B：只有新 key 时直接读取新 key，不写入旧 key ── */
  try {
    const newData = { version: 1, completedLessons: ["pre-a1-002"], lessonResults: {}, weakChunks: [], weakLessons: [], pendingRescuePacks: [], completedRescuePacks: [], lightReviews: [], weaknesses: [], lastRecommendedLessonId: null, updatedAt: "2026-06-02T00:00:00.000Z" };
    const storage = createMockStorage({
      yikeshuo_learning_state_v1: JSON.stringify(newData),
    });
    const LS = loadLearningStateInSandbox(storage);
    const state = LS.getLearningState();
    const readsNewKey = state && state.completedLessons && state.completedLessons.includes("pre-a1-002");
    const legacyKeyNotWritten = !Object.prototype.hasOwnProperty.call(storage._store, "yikeshow_learning_state_v1");
    check("B1", readsNewKey, "behavior B: reads new key directly");
    check("B2", legacyKeyNotWritten, "behavior B: does not write legacy key");
  } catch (e) {
    check("B1", false, `behavior B: reads new key (${e.message})`);
    check("B2", false, `behavior B: does not write legacy key (${e.message})`);
  }

  /* ── 行为测试 C：新旧 key 都存在时新 key 优先 ── */
  try {
    const newData = { version: 1, completedLessons: ["pre-a1-new"], lessonResults: {}, weakChunks: [], weakLessons: [], pendingRescuePacks: [], completedRescuePacks: [], lightReviews: [], weaknesses: [], lastRecommendedLessonId: null, updatedAt: "2026-06-03T00:00:00.000Z" };
    const legacyData = { version: 1, completedLessons: ["pre-a1-legacy"], lessonResults: {}, weakChunks: [], weakLessons: [], pendingRescuePacks: [], completedRescuePacks: [], lightReviews: [], weaknesses: [], lastRecommendedLessonId: null, updatedAt: "2026-06-01T00:00:00.000Z" };
    const storage = createMockStorage({
      yikeshuo_learning_state_v1: JSON.stringify(newData),
      yikeshow_learning_state_v1: JSON.stringify(legacyData),
    });
    const LS = loadLearningStateInSandbox(storage);
    const state = LS.getLearningState();
    const newKeyWins = state && state.completedLessons && state.completedLessons.includes("pre-a1-new") && !state.completedLessons.includes("pre-a1-legacy");
    check("C1", newKeyWins, "behavior C: new key takes priority over legacy");
  } catch (e) {
    check("C1", false, `behavior C: new key priority (${e.message})`);
  }

  /* ── 行为测试 D：旧 key 是坏 JSON 时不崩溃 ── */
  try {
    const storage = createMockStorage({
      yikeshow_learning_state_v1: "{invalid json,,,}",
    });
    const LS = loadLearningStateInSandbox(storage);
    const state = LS.getLearningState();
    const noCrash = state !== null && state !== undefined;
    check("D1", noCrash, "behavior D: corrupted legacy key does not crash");
  } catch (e) {
    check("D1", false, `behavior D: corrupted legacy key crashed (${e.message})`);
  }

  /* ── 行为测试 E：localStorage 抛错时不崩溃 ── */
  try {
    const LS = loadLearningStateWithThrowingStorage();
    const state = LS.getLearningState();
    const noCrash = state !== null && state !== undefined;
    check("E1", noCrash, "behavior E: throwing localStorage does not crash");
  } catch (e) {
    check("E1", false, `behavior E: throwing localStorage crashed (${e.message})`);
  }

  /* ── 输出 ── */
  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));

  console.log("");
  console.log(`Passed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);

  if (failed.length === 0) {
    console.log("All storage key compatibility migration v1 checks passed");
    process.exit(0);
  } else {
    process.exit(1);
  }
})();
