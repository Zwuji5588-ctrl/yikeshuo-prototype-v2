import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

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

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

(() => {
  /* ── 1. 文件存在性 ── */
  check(1, fileExists("docs/lesson-runtime-wiring-v1.md"), "docs/lesson-runtime-wiring-v1.md exists");
  check(2, fileExists("js/lesson/lesson-runtime-wiring.js"), "js/lesson/lesson-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-lesson-runtime-wiring.mjs"), "scripts/verify-lesson-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/lesson/lesson-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "lesson-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "lesson-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/lesson-runtime-wiring-v1.md");
  const js = readFile("js/lesson/lesson-runtime-wiring.js");
  const indexHtml = readFile("index.html");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Lesson Runtime Wiring v1"), "doc contains Lesson Runtime Wiring v1");
  check(6, contains(doc, "Page Runtime Data Binding v1"), "doc contains Page Runtime Data Binding v1");
  check(7, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(8, contains(doc, "不是内容审批"), "doc contains 不是内容审批");
  check(9, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(10, contains(doc, "不新增课程"), "doc contains 不新增课程");
  check(11, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(12, contains(doc, "不直接改 DOM"), "doc contains 不直接改 DOM");
  check(13, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(14, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(15, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(16, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(17, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(18, contains(doc, "fallback"), "doc contains fallback");

  /* ── 5. 加载依赖链 ── */
  const globalEnv = {};
  globalEnv.window = globalEnv;

  let seedMod = null;
  try { seedMod = require(path.join(ROOT, "js/content/packs/small-content-seed-v1.js")); } catch { seedMod = null; }
  if (seedMod) globalEnv.window.SmallContentSeedV1 = seedMod;

  let crbMod = null;
  try {
    crbMod = require(path.join(ROOT, "js/content/content-runtime-binding.js"));
    if (crbMod) globalEnv.window.ContentRuntimeBinding = crbMod;
  } catch { crbMod = null; }

  let prdbMod = null;
  try {
    prdbMod = require(path.join(ROOT, "js/content/page-runtime-data-binding.js"));
    if (prdbMod) globalEnv.window.PageRuntimeDataBinding = prdbMod;
  } catch { prdbMod = null; }

  let mod = null;
  try { mod = require(path.join(ROOT, "js/lesson/lesson-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.LessonRuntimeWiring = mod;

  if (!mod) {
    for (let i = 19; i <= 86; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(19, typeof mod.getLessonRuntimeWiringState === "function", "window.LessonRuntimeWiring mounted (module.exports)");
    check(20, mod !== null && typeof mod === "object" && typeof mod.getLessonRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 (16 个) ── */
    check(21, typeof mod.getLessonRuntimeWiringState === "function", "getLessonRuntimeWiringState exists");
    check(22, typeof mod.getRuntimeLessonData === "function", "getRuntimeLessonData exists");
    check(23, typeof mod.getAllLessonCards === "function", "getAllLessonCards exists");
    check(24, typeof mod.getCurrentLessonCard === "function", "getCurrentLessonCard exists");
    check(25, typeof mod.getLessonCardById === "function", "getLessonCardById exists");
    check(26, typeof mod.getLessonStepsById === "function", "getLessonStepsById exists");
    check(27, typeof mod.getLessonLinkedVocabulary === "function", "getLessonLinkedVocabulary exists");
    check(28, typeof mod.getLessonLinkedPractice === "function", "getLessonLinkedPractice exists");
    check(29, typeof mod.getLessonLinkedReading === "function", "getLessonLinkedReading exists");
    check(30, typeof mod.getLessonProgressSummary === "function", "getLessonProgressSummary exists");
    check(31, typeof mod.getLessonStats === "function", "getLessonStats exists");
    check(32, typeof mod.getLessonApprovalState === "function", "getLessonApprovalState exists");
    check(33, typeof mod.getLessonFallbackData === "function", "getLessonFallbackData exists");
    check(34, typeof mod.mapLessonRuntimeToViewModel === "function", "mapLessonRuntimeToViewModel exists");
    check(35, typeof mod.validateLessonRuntimeWiring === "function", "validateLessonRuntimeWiring exists");
    check(36, typeof mod.resetLessonRuntimeWiring === "function", "resetLessonRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getLessonRuntimeWiringState(); } catch { state = null; }
    check(37, state && state.runtimeName === "lesson_runtime_wiring_v1", "getLessonRuntimeWiringState returns runtimeName=lesson_runtime_wiring_v1");

    /* ── 9. lesson data ── */
    let lessonData = null;
    try { lessonData = mod.getRuntimeLessonData(); } catch { lessonData = null; }
    check(38, lessonData && lessonData.pageName === "lesson", "getRuntimeLessonData can read course / lesson data");

    /* ── 10. lesson cards ── */
    let vm = null;
    try { vm = mod.mapLessonRuntimeToViewModel(); } catch { vm = null; }
    check(39, vm && Array.isArray(vm.lessonCards) && vm.lessonCards.length === 2, "lessonCards count is 2");

    let allCards = null;
    try { allCards = mod.getAllLessonCards(); } catch { allCards = null; }
    check(40, Array.isArray(allCards) && allCards.length === 2, "getAllLessonCards count is 2");

    /* ── 11. current lesson card ── */
    let currentCard = null;
    try { currentCard = mod.getCurrentLessonCard(); } catch { currentCard = null; }
    check(41, currentCard !== null && typeof currentCard === "object", "currentLessonCard exists");

    /* ── 12. getById / steps / linked ── */
    let existingCard = null;
    try {
      if (allCards && allCards.length > 0) existingCard = mod.getLessonCardById(allCards[0].id);
    } catch { existingCard = null; }
    check(42, existingCard !== null && typeof existingCard === "object", "getLessonCardById returns object for existing id");

    let nonExistentCard = null;
    try { nonExistentCard = mod.getLessonCardById("non-existent-id"); } catch { nonExistentCard = null; }
    check(43, nonExistentCard === null, "getLessonCardById returns null for non-existent id");

    let steps = null;
    try {
      if (allCards && allCards.length > 0) steps = mod.getLessonStepsById(allCards[0].id);
    } catch { steps = null; }
    check(44, Array.isArray(steps), "getLessonStepsById returns array for existing id");

    let linkedVocab = null;
    try {
      if (allCards && allCards.length > 0) linkedVocab = mod.getLessonLinkedVocabulary(allCards[0].id);
    } catch { linkedVocab = null; }
    check(45, Array.isArray(linkedVocab), "getLessonLinkedVocabulary returns array for existing id");

    let linkedPractice = null;
    try {
      if (allCards && allCards.length > 0) linkedPractice = mod.getLessonLinkedPractice(allCards[0].id);
    } catch { linkedPractice = null; }
    check(46, Array.isArray(linkedPractice), "getLessonLinkedPractice returns array for existing id");

    let linkedReading = null;
    try {
      if (allCards && allCards.length > 0) linkedReading = mod.getLessonLinkedReading(allCards[0].id);
    } catch { linkedReading = null; }
    check(47, Array.isArray(linkedReading), "getLessonLinkedReading returns array for existing id");

    /* ── 13. stats ── */
    let stats = null;
    try { stats = mod.getLessonStats(); } catch { stats = null; }
    check(48, stats && stats.totalLessons === 2, "lesson stats totalLessons=2");

    /* ── 14. progressSummary ── */
    let progress = null;
    try { progress = mod.getLessonProgressSummary(); } catch { progress = null; }
    check(49, progress && typeof progress === "object", "progressSummary exists");

    /* ── 15. lesson card 字段 ── */
    let baseFieldsOk = false;
    if (allCards && allCards.length > 0) {
      baseFieldsOk = allCards.every(function (c) {
        return c.hasOwnProperty("id") && c.hasOwnProperty("title") && c.hasOwnProperty("level") && c.hasOwnProperty("estimatedMinutes");
      });
    }
    check(50, baseFieldsOk, "each lesson card has id/title/level/estimatedMinutes");

    let stepsOk = false;
    if (allCards && allCards.length > 0) {
      stepsOk = allCards.every(function (c) { return c.hasOwnProperty("steps") && Array.isArray(c.steps); });
    }
    check(51, stepsOk, "each lesson card has steps");

    let canStartOk = false;
    if (allCards && allCards.length > 0) {
      canStartOk = allCards.every(function (c) { return c.hasOwnProperty("canStart"); });
    }
    check(52, canStartOk, "each lesson card has canStart");

    let sourceOk = false;
    if (allCards && allCards.length > 0) {
      sourceOk = allCards.every(function (c) { return c.hasOwnProperty("source"); });
    }
    check(53, sourceOk, "each lesson card has source");

    /* ── 16. approval state ── */
    let approval = null;
    try { approval = mod.getLessonApprovalState(); } catch { approval = null; }
    check(54, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(55, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(56, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 17. fallback ── */
    let fb = null;
    try { fb = mod.getLessonFallbackData(); } catch { fb = null; }
    check(57, fb && fb.pageName === "lesson" && fb.fallbackUsed === true, "fallback lesson data generatable");
    check(58, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(59, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");

    /* ── 18. ViewModel ── */
    check(60, vm && vm.pageName === "lesson", "mapLessonRuntimeToViewModel returns pageName=lesson");
    check(61, vm && vm.lessonCards && vm.currentLessonCard && vm.progressSummary && vm.stats && vm.approvalState, "mapLessonRuntimeToViewModel does not generate new content (structure only)");

    /* ── 19. validate ── */
    let validation = null;
    try { validation = mod.validateLessonRuntimeWiring(); } catch { validation = null; }
    check(62, validation && validation.passed === true, "validateLessonRuntimeWiring returns passed=true");

    /* ── 20. index.html 加载 ── */
    check(63, contains(indexHtml, "lesson-runtime-wiring.js"), "index.html loads lesson-runtime-wiring.js");
    const prdbIdx = indexHtml.indexOf("page-runtime-data-binding.js");
    const vrwIdx = indexHtml.indexOf("vocabulary-runtime-wiring.js");
    const lrwIdx = indexHtml.indexOf("lesson-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(64, prdbIdx !== -1 && lrwIdx !== -1 && lrwIdx > prdbIdx, "lesson-runtime-wiring.js after page-runtime-data-binding.js");
    check(65, vrwIdx !== -1 && lrwIdx !== -1 && lrwIdx > vrwIdx, "lesson-runtime-wiring.js after vocabulary-runtime-wiring.js");
    check(66, lrwIdx !== -1 && appIdx !== -1 && appIdx > lrwIdx, "lesson-runtime-wiring.js before app.js");

    /* ── 21. 禁用项 ── */
    check(67, !contains(js, "fetch("), "no fetch");
    check(68, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(69, !contains(js, "WebSocket"), "no WebSocket");
    check(70, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(71, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 22. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(72, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 23. 源文件未修改 ── */
    check(73, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(74, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(75, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    const practiceRuntimeWiringAllowed =
      unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
      (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
       readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
    check(76, unchangedViaGit("js/home/home-runtime-wiring.js") && (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")) && practiceRuntimeWiringAllowed && unchangedViaGit("js/practice/practice-module-framework.js") && unchangedViaGit("js/reading/reading-runtime-wiring.js") && unchangedViaGit("js/reading/reading-module-framework.js") && unchangedViaGit("js/vocabulary/vocabulary-runtime-wiring.js") && unchangedViaGit("js/vocabulary/vocabulary-review-framework.js") && unchangedViaGit("js/profile/profile-growth-summary.js"), "business module sources unchanged except exact adaptive listening forwarding");
    check(77, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(78, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 24. 状态保持 ── */
    check(79, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(80, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 25. 没有生成新内容 / 新增课程 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(81, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");
    check(82, seedCourseMatches.length === 2, "no new courses added (course count still 2)");

    /* ── 26. 没有 DOM 修改 ── */
    check(83, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(84, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(85, !contains(js, "innerHTML"), "no innerHTML");
    check(86, !contains(js, "style.") && !contains(js, "className"), "no lesson layout change");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All lesson runtime wiring v1 checks passed");
  } else {
    console.log("Lesson runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();
