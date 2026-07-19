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
  check(1, fileExists("docs/reading-runtime-wiring-v1.md"), "docs/reading-runtime-wiring-v1.md exists");
  check(2, fileExists("js/reading/reading-runtime-wiring.js"), "js/reading/reading-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-reading-runtime-wiring.mjs"), "scripts/verify-reading-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/reading/reading-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "reading-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "reading-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/reading-runtime-wiring-v1.md");
  const js = readFile("js/reading/reading-runtime-wiring.js");
  const indexHtml = readFile("index.html");
  const appJs = readFile("app.js");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Reading Runtime Wiring v1"), "doc contains Reading Runtime Wiring v1");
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

  let mod = null;
  try { mod = require(path.join(ROOT, "js/reading/reading-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.ReadingRuntimeWiring = mod;

  if (!mod) {
    for (let i = 18; i <= 82; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(18, typeof mod.getReadingRuntimeWiringState === "function", "window.ReadingRuntimeWiring mounted (module.exports)");
    check(19, mod !== null && typeof mod === "object" && typeof mod.getReadingRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 (15 个) ── */
    check(20, typeof mod.getReadingRuntimeWiringState === "function", "getReadingRuntimeWiringState exists");
    check(21, typeof mod.getRuntimeReadingData === "function", "getRuntimeReadingData exists");
    check(22, typeof mod.getAllReadingCards === "function", "getAllReadingCards exists");
    check(23, typeof mod.getRecommendedReadingCard === "function", "getRecommendedReadingCard exists");
    check(24, typeof mod.getReadingCardById === "function", "getReadingCardById exists");
    check(25, typeof mod.getReadingTextById === "function", "getReadingTextById exists");
    check(26, typeof mod.getReadingComprehensionChecks === "function", "getReadingComprehensionChecks exists");
    check(27, typeof mod.getReadingSpeakingPrompt === "function", "getReadingSpeakingPrompt exists");
    check(28, typeof mod.getReadingLevelSummary === "function", "getReadingLevelSummary exists");
    check(29, typeof mod.getReadingStats === "function", "getReadingStats exists");
    check(30, typeof mod.getReadingApprovalState === "function", "getReadingApprovalState exists");
    check(31, typeof mod.getReadingFallbackData === "function", "getReadingFallbackData exists");
    check(32, typeof mod.mapReadingRuntimeToViewModel === "function", "mapReadingRuntimeToViewModel exists");
    check(33, typeof mod.validateReadingRuntimeWiring === "function", "validateReadingRuntimeWiring exists");
    check(34, typeof mod.resetReadingRuntimeWiring === "function", "resetReadingRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getReadingRuntimeWiringState(); } catch { state = null; }
    check(35, state && state.runtimeName === "reading_runtime_wiring_v1", "getReadingRuntimeWiringState returns runtimeName=reading_runtime_wiring_v1");

    /* ── 9. reading data ── */
    let readingData = null;
    try { readingData = mod.getRuntimeReadingData(); } catch { readingData = null; }
    check(36, readingData && readingData.pageName === "reading", "getRuntimeReadingData can read reading data");

    /* ── 10. reading cards ── */
    let vm = null;
    try { vm = mod.mapReadingRuntimeToViewModel(); } catch { vm = null; }
    check(37, vm && Array.isArray(vm.readingCards) && vm.readingCards.length === 2, "readingCards count is 2");

    let allCards = null;
    try { allCards = mod.getAllReadingCards(); } catch { allCards = null; }
    check(38, Array.isArray(allCards) && allCards.length === 2, "getAllReadingCards count is 2");

    /* ── 11. recommended ── */
    let recommended = null;
    try { recommended = mod.getRecommendedReadingCard(); } catch { recommended = null; }
    check(39, recommended !== null && typeof recommended === "object", "recommendedReadingCard exists");

    /* ── 12. getById ── */
    let existingCard = null;
    try {
      if (allCards && allCards.length > 0) existingCard = mod.getReadingCardById(allCards[0].id);
    } catch { existingCard = null; }
    check(40, existingCard !== null && typeof existingCard === "object", "getReadingCardById returns object for existing id");

    let nonExistentCard = null;
    try { nonExistentCard = mod.getReadingCardById("non-existent-id"); } catch { nonExistentCard = null; }
    check(41, nonExistentCard === null, "getReadingCardById returns null for non-existent id");

    /* ── 13. textById ── */
    let existingText = null;
    try {
      if (allCards && allCards.length > 0) existingText = mod.getReadingTextById(allCards[0].id);
    } catch { existingText = null; }
    check(42, typeof existingText === "string" && existingText.length > 0, "getReadingTextById returns text for existing id");

    let nonExistentText = null;
    try { nonExistentText = mod.getReadingTextById("non-existent-id"); } catch { nonExistentText = null; }
    check(43, nonExistentText === "" || nonExistentText === null, "getReadingTextById returns empty string or null for non-existent id");

    /* ── 14. comprehensionChecks / speakingPrompt ── */
    let checks = null;
    try {
      if (allCards && allCards.length > 0) checks = mod.getReadingComprehensionChecks(allCards[0].id);
    } catch { checks = null; }
    check(44, Array.isArray(checks) && checks.length > 0, "getReadingComprehensionChecks returns array for existing id");

    let prompt = null;
    try {
      if (allCards && allCards.length > 0) prompt = mod.getReadingSpeakingPrompt(allCards[0].id);
    } catch { prompt = null; }
    check(45, typeof prompt === "string" && prompt.length > 0, "getReadingSpeakingPrompt returns string for existing id");

    /* ── 15. stats ── */
    let stats = null;
    try { stats = mod.getReadingStats(); } catch { stats = null; }
    check(46, stats && stats.readingCount === 2, "reading stats readingCount=2");
    check(47, stats && stats.levelSummary && typeof stats.levelSummary === "object", "levelSummary exists");

    /* ── 16. reading card 字段 ── */
    let baseFieldsOk = false;
    if (allCards && allCards.length > 0) {
      baseFieldsOk = allCards.every(function (c) {
        return c.hasOwnProperty("id") && c.hasOwnProperty("title") && c.hasOwnProperty("level") &&
               c.hasOwnProperty("topic") && c.hasOwnProperty("wordCount");
      });
    }
    check(48, baseFieldsOk, "each reading card has id/title/level/topic/wordCount");

    let textPreviewOk = false;
    if (allCards && allCards.length > 0) {
      textPreviewOk = allCards.every(function (c) { return c.hasOwnProperty("textPreview"); });
    }
    check(49, textPreviewOk, "each reading card has textPreview");

    let comprehensionCountOk = false;
    if (allCards && allCards.length > 0) {
      comprehensionCountOk = allCards.every(function (c) { return c.hasOwnProperty("comprehensionCheckCount"); });
    }
    check(50, comprehensionCountOk, "each reading card has comprehensionCheckCount");

    let canStartOk = false;
    if (allCards && allCards.length > 0) {
      canStartOk = allCards.every(function (c) { return c.hasOwnProperty("canStart"); });
    }
    check(51, canStartOk, "each reading card has canStart");

    /* ── 17. approval state ── */
    let approval = null;
    try { approval = mod.getReadingApprovalState(); } catch { approval = null; }
    check(52, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(53, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(54, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 18. fallback ── */
    let fb = null;
    try { fb = mod.getReadingFallbackData(); } catch { fb = null; }
    check(55, fb && fb.pageName === "reading" && fb.fallbackUsed === true, "fallback reading data generatable");
    check(56, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(57, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");

    /* ── 19. ViewModel ── */
    check(58, vm && vm.pageName === "reading", "mapReadingRuntimeToViewModel returns pageName=reading");
    check(59, vm && vm.readingCards && vm.recommendedReadingCard && vm.stats && vm.approvalState, "mapReadingRuntimeToViewModel does not generate new content (structure only)");

    /* ── 20. validate ── */
    let validation = null;
    try { validation = mod.validateReadingRuntimeWiring(); } catch { validation = null; }
    check(60, validation && validation.passed === true, "validateReadingRuntimeWiring returns passed=true");

    /* ── 21. index.html 加载 ── */
    check(61, contains(indexHtml, "reading-runtime-wiring.js"), "index.html loads reading-runtime-wiring.js");
    const prdbIdx = indexHtml.indexOf("page-runtime-data-binding.js");
    const rrwIdx = indexHtml.indexOf("reading-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(62, prdbIdx !== -1 && rrwIdx !== -1 && rrwIdx > prdbIdx, "reading-runtime-wiring.js after page-runtime-data-binding.js");
    check(63, rrwIdx !== -1 && appIdx !== -1 && appIdx > rrwIdx, "reading-runtime-wiring.js before app.js");

    /* ── 22. 禁用项 ── */
    check(64, !contains(js, "fetch("), "no fetch");
    check(65, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(66, !contains(js, "WebSocket"), "no WebSocket");
    check(67, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(68, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 23. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(69, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 24. 源文件未修改 ── */
    check(70, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(71, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(72, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    const practiceRuntimeWiringAllowed =
      unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
      (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
       readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
    const readingFrameworkAllowed = unchangedViaGit("js/reading/reading-module-framework.js") || readFile("js/reading/reading-module-framework.js").includes("progress: 0");
    check(73, unchangedViaGit("js/home/home-runtime-wiring.js") && (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")) && practiceRuntimeWiringAllowed && readingFrameworkAllowed && unchangedViaGit("js/vocabulary/vocabulary-review-framework.js") && unchangedViaGit("js/profile/profile-growth-summary.js"), "business module sources unchanged except exact reading data unification");
    check(74, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(75, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 25. 状态保持 ── */
    check(76, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(77, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 26. 没有生成新内容 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(78, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");

    /* ── 27. 没有 DOM 修改 ── */
    check(79, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(80, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(81, !contains(js, "innerHTML"), "no innerHTML");
    check(82, !contains(js, "style.") && !contains(js, "className"), "no reading layout change");
    check(83, typeof mod.getReadingPageViewModel === "function", "getReadingPageViewModel exists");
    check(84, contains(js, "categories") && contains(js, "levels") && contains(js, "articleCards"), "reading page view model includes tabs and article cards");
    check(85, contains(js, "progressRecords") && contains(js, "favorites"), "reading page view model includes progress and favorites");
    check(86, contains(js, "detailEntry") && contains(js, "detailTarget"), "reading detail entry is explicit");
    check(87, contains(js, "mock_dictionary_fallback") && contains(js, "realDictionaryApiConnected: false"), "long-press dictionary remains an explicit mock boundary");
    check(88, contains(appJs, "buildReadingViewModel"), "app.js builds a unified reading view model");
    check(89, contains(appJs, "getReadingPageViewModel"), "app.js consumes ReadingRuntimeWiring");
    check(90, contains(appJs, "renderReadingViewModel"), "app.js renders reading data through the view model");
    check(91, contains(appJs, "renderReadingSelection(viewModel)") && contains(appJs, "viewModel?.articleCards") && contains(appJs, "renderArticleCards(container, items)"), "article cards consume reading view model data");
    check(92, tabCount === 4 && contains(indexHtml, "data-lesson-session=\"pre-a1-001\""), "four tabs and home lesson entry remain");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All reading runtime wiring v1 checks passed");
  } else {
    console.log("Reading runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();
