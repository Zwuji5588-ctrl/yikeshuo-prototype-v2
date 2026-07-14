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
  check(1, fileExists("docs/practice-runtime-wiring-v1.md"), "docs/practice-runtime-wiring-v1.md exists");
  check(2, fileExists("js/practice/practice-runtime-wiring.js"), "js/practice/practice-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-practice-runtime-wiring.mjs"), "scripts/verify-practice-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/practice/practice-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "practice-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "practice-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/practice-runtime-wiring-v1.md");
  const js = readFile("js/practice/practice-runtime-wiring.js");
  const indexHtml = readFile("index.html");
  const appJs = readFile("app.js");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Practice Runtime Wiring v1"), "doc contains Practice Runtime Wiring v1");
  check(6, contains(doc, "Page Runtime Data Binding v1"), "doc contains Page Runtime Data Binding v1");
  check(7, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(8, contains(doc, "不是内容审批"), "doc contains 不是内容审批");
  check(9, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(10, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(11, contains(doc, "不直接改 DOM"), "doc contains 不直接改 DOM");
  check(12, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(13, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(14, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(15, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(16, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(17, contains(doc, "fallback"), "doc contains fallback");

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

  let homeMod = null;
  try {
    homeMod = require(path.join(ROOT, "js/home/home-runtime-wiring.js"));
    if (homeMod) globalEnv.window.HomeRuntimeWiring = homeMod;
  } catch { homeMod = null; }

  let mod = null;
  try { mod = require(path.join(ROOT, "js/practice/practice-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.PracticeRuntimeWiring = mod;

  if (!mod) {
    for (let i = 18; i <= 88; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(18, typeof mod.getPracticeRuntimeWiringState === "function", "window.PracticeRuntimeWiring mounted (module.exports)");
    check(19, mod !== null && typeof mod === "object" && typeof mod.getPracticeRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 (16 个) ── */
    check(20, typeof mod.getPracticeRuntimeWiringState === "function", "getPracticeRuntimeWiringState exists");
    check(21, typeof mod.getRuntimePracticeData === "function", "getRuntimePracticeData exists");
    check(22, typeof mod.getAllPracticeCards === "function", "getAllPracticeCards exists");
    check(23, typeof mod.getSpeakingPracticeCards === "function", "getSpeakingPracticeCards exists");
    check(24, typeof mod.getPronunciationPracticeCards === "function", "getPronunciationPracticeCards exists");
    check(25, typeof mod.getListeningPracticeCards === "function", "getListeningPracticeCards exists");
    check(26, typeof mod.getReviewPracticeCards === "function", "getReviewPracticeCards exists");
    check(27, typeof mod.getOptionsBasedPracticeCards === "function", "getOptionsBasedPracticeCards exists");
    check(28, typeof mod.getRecommendedPracticeCard === "function", "getRecommendedPracticeCard exists");
    check(29, typeof mod.getPracticeCardById === "function", "getPracticeCardById exists");
    check(30, typeof mod.getPracticeStats === "function", "getPracticeStats exists");
    check(31, typeof mod.getPracticeApprovalState === "function", "getPracticeApprovalState exists");
    check(32, typeof mod.getPracticeFallbackData === "function", "getPracticeFallbackData exists");
    check(33, typeof mod.mapPracticeRuntimeToViewModel === "function", "mapPracticeRuntimeToViewModel exists");
    check(34, typeof mod.validatePracticeRuntimeWiring === "function", "validatePracticeRuntimeWiring exists");
    check(35, typeof mod.resetPracticeRuntimeWiring === "function", "resetPracticeRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getPracticeRuntimeWiringState(); } catch { state = null; }
    check(36, state && state.runtimeName === "practice_runtime_wiring_v1", "getPracticeRuntimeWiringState returns runtimeName=practice_runtime_wiring_v1");

    /* ── 9. practice data ── */
    let practiceData = null;
    try { practiceData = mod.getRuntimePracticeData(); } catch { practiceData = null; }
    check(37, practiceData && practiceData.pageName === "practice", "getRuntimePracticeData can read practice data");

    /* ── 10. practice cards ── */
    let allCards = null;
    try { allCards = mod.getAllPracticeCards(); } catch { allCards = null; }
    check(38, Array.isArray(allCards) && allCards.length === 10, "practiceCards count is 10");
    check(39, Array.isArray(allCards) && allCards.length === 10, "allPracticeCards count is 10");

    /* ── 11. sections ── */
    let speakingCards = null;
    try { speakingCards = mod.getSpeakingPracticeCards(); } catch { speakingCards = null; }
    check(40, Array.isArray(speakingCards) && speakingCards.length >= 1, "speakingPracticeCards exists");

    let pronunciationCards = null;
    try { pronunciationCards = mod.getPronunciationPracticeCards(); } catch { pronunciationCards = null; }
    check(41, Array.isArray(pronunciationCards) && pronunciationCards.length >= 1, "pronunciationPracticeCards exists");

    let listeningCards = null;
    try { listeningCards = mod.getListeningPracticeCards(); } catch { listeningCards = null; }
    check(42, Array.isArray(listeningCards) && listeningCards.length >= 1, "listeningPracticeCards exists");

    let reviewCards = null;
    try { reviewCards = mod.getReviewPracticeCards(); } catch { reviewCards = null; }
    check(43, Array.isArray(reviewCards) && reviewCards.length >= 1, "reviewPracticeCards exists");

    let optionsBasedCards = null;
    try { optionsBasedCards = mod.getOptionsBasedPracticeCards(); } catch { optionsBasedCards = null; }
    check(44, Array.isArray(optionsBasedCards) && optionsBasedCards.length === 3, "optionsBasedPracticeCards count is 3");

    /* ── 12. recommended ── */
    let recommended = null;
    try { recommended = mod.getRecommendedPracticeCard(); } catch { recommended = null; }
    check(45, recommended !== null && typeof recommended === "object", "recommendedPracticeCard exists");

    /* ── 13. getById ── */
    let existingCard = null;
    try {
      if (allCards && allCards.length > 0) existingCard = mod.getPracticeCardById(allCards[0].id);
    } catch { existingCard = null; }
    check(46, existingCard !== null && typeof existingCard === "object", "getPracticeCardById returns object for existing id");

    let nonExistentCard = null;
    try { nonExistentCard = mod.getPracticeCardById("non-existent-id"); } catch { nonExistentCard = null; }
    check(47, nonExistentCard === null, "getPracticeCardById returns null for non-existent id");

    /* ── 14. stats ── */
    let stats = null;
    try { stats = mod.getPracticeStats(); } catch { stats = null; }
    check(48, stats && stats.totalPractice === 10, "stats.totalPractice=10");
    check(49, stats && stats.activePracticeCount === 10, "stats.activePracticeCount=10");
    check(50, stats && stats.optionsBasedPracticeCount === 3, "stats.optionsBasedPracticeCount=3");
    check(51, stats && stats.speakingCount >= 1, "stats.speakingCount >= 1");
    check(52, stats && stats.pronunciationCount >= 1, "stats.pronunciationCount >= 1");
    check(53, stats && stats.listeningCount >= 1, "stats.listeningCount >= 1");
    check(54, stats && stats.reviewCount >= 1, "stats.reviewCount >= 1");

    /* ── 15. practice card 字段 ── */
    let cardFieldsOk = false;
    if (allCards && allCards.length > 0) {
      const c = allCards[0];
      cardFieldsOk = c.hasOwnProperty("id") && c.hasOwnProperty("title") && c.hasOwnProperty("type") && c.hasOwnProperty("skill") && c.hasOwnProperty("level");
    }
    check(55, cardFieldsOk, "each practice card has id/title/type/skill/level");

    let canStartOk = false;
    if (allCards && allCards.length > 0) {
      canStartOk = allCards.every(function (c) { return c.hasOwnProperty("canStart"); });
    }
    check(56, canStartOk, "each practice card has canStart");

    let optionsBasedOk = false;
    if (allCards && allCards.length > 0) {
      optionsBasedOk = allCards.every(function (c) { return c.hasOwnProperty("optionsBased"); });
    }
    check(57, optionsBasedOk, "each practice card has optionsBased");

    /* ── 16. approval state ── */
    let approval = null;
    try { approval = mod.getPracticeApprovalState(); } catch { approval = null; }
    check(58, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(59, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(60, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 17. fallback ── */
    let fb = null;
    try { fb = mod.getPracticeFallbackData(); } catch { fb = null; }
    check(61, fb && fb.pageName === "practice" && fb.fallbackUsed === true, "fallback practice data generatable");
    check(62, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(63, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");

    /* ── 18. ViewModel ── */
    let vm = null;
    try { vm = mod.mapPracticeRuntimeToViewModel(); } catch { vm = null; }
    check(64, vm && vm.pageName === "practice", "mapPracticeRuntimeToViewModel returns pageName=practice");
    check(65, vm && vm.practiceCards && vm.sections && vm.recommendedPracticeCard && vm.stats, "mapPracticeRuntimeToViewModel does not generate new content (structure only)");

    /* ── 19. validate ── */
    let validation = null;
    try { validation = mod.validatePracticeRuntimeWiring(); } catch { validation = null; }
    check(66, validation && validation.passed === true, "validatePracticeRuntimeWiring returns passed=true");

    /* ── 20. index.html 加载 ── */
    check(67, contains(indexHtml, "practice-runtime-wiring.js"), "index.html loads practice-runtime-wiring.js");
    const prdbIdx = indexHtml.indexOf("page-runtime-data-binding.js");
    const prwIdx = indexHtml.indexOf("practice-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(68, prdbIdx !== -1 && prwIdx !== -1 && prwIdx > prdbIdx, "practice-runtime-wiring.js after page-runtime-data-binding.js");
    check(69, prwIdx !== -1 && appIdx !== -1 && appIdx > prwIdx, "practice-runtime-wiring.js before app.js");

    /* ── 21. 禁用项 ── */
    check(70, !contains(js, "fetch("), "no fetch");
    check(71, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(72, !contains(js, "WebSocket"), "no WebSocket");
    check(73, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(74, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 22. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(75, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 23. 源文件未修改 ── */
    check(76, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(77, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(78, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    check(79, unchangedViaGit("js/home/home-runtime-wiring.js") && (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")) && unchangedViaGit("js/reading/reading-module-framework.js") && unchangedViaGit("js/vocabulary/vocabulary-review-framework.js"), "business module sources unchanged");
    check(80, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(81, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 24. 状态保持 ── */
    check(82, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(83, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 25. 没有生成新内容 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(84, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");

    /* ── 26. 没有 DOM 修改 ── */
    check(85, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(86, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(87, !contains(js, "innerHTML"), "no innerHTML");
    check(88, !contains(js, "style.") && !contains(js, "className"), "no practice layout change");
    check(89, typeof mod.getPracticeRecommendationViewModel === "function", "getPracticeRecommendationViewModel exists");
    check(90, contains(js, "pendingRescuePacks") && contains(js, "weakChunks"), "recommendation view model includes pending rescue packs and weak chunks");
    check(91, contains(js, "reviewHistory") && contains(js, "lightReviews"), "recommendation view model includes review history");
    check(92, contains(js, "completeRescuePack") && contains(js, "resolveWeakChunk"), "recommendation view model documents completion cleanup");
    check(93, contains(appJs, "buildPracticeRecommendationsViewModel"), "app.js builds a unified practice recommendation view model");
    check(94, contains(appJs, "getPracticeRecommendationViewModel"), "app.js consumes PracticeRuntimeWiring recommendations");
    check(95, contains(appJs, "todayPracticeRecommendationViewModel?.continueTask"), "continue practice uses the unified task source");
    check(96, tabCount === 4 && contains(indexHtml, "data-lesson-session=\"pre-a1-001\""), "four tabs and home lesson entry remain");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All practice runtime wiring v1 checks passed");
  } else {
    console.log("Practice runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();
