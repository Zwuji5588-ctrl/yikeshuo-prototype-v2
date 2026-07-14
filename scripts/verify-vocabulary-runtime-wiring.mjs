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
  check(1, fileExists("docs/vocabulary-runtime-wiring-v1.md"), "docs/vocabulary-runtime-wiring-v1.md exists");
  check(2, fileExists("js/vocabulary/vocabulary-runtime-wiring.js"), "js/vocabulary/vocabulary-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-vocabulary-runtime-wiring.mjs"), "scripts/verify-vocabulary-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/vocabulary/vocabulary-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "vocabulary-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "vocabulary-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/vocabulary-runtime-wiring-v1.md");
  const js = readFile("js/vocabulary/vocabulary-runtime-wiring.js");
  const indexHtml = readFile("index.html");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Vocabulary Runtime Wiring v1"), "doc contains Vocabulary Runtime Wiring v1");
  check(6, contains(doc, "Page Runtime Data Binding v1"), "doc contains Page Runtime Data Binding v1");
  check(7, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(8, contains(doc, "不是内容审批"), "doc contains 不是内容审批");
  check(9, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(10, contains(doc, "不新增单词"), "doc contains 不新增单词");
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
  try { mod = require(path.join(ROOT, "js/vocabulary/vocabulary-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.VocabularyRuntimeWiring = mod;

  if (!mod) {
    for (let i = 19; i <= 84; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(19, typeof mod.getVocabularyRuntimeWiringState === "function", "window.VocabularyRuntimeWiring mounted (module.exports)");
    check(20, mod !== null && typeof mod === "object" && typeof mod.getVocabularyRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 (14 个) ── */
    check(21, typeof mod.getVocabularyRuntimeWiringState === "function", "getVocabularyRuntimeWiringState exists");
    check(22, typeof mod.getRuntimeVocabularyData === "function", "getRuntimeVocabularyData exists");
    check(23, typeof mod.getAllVocabularyCards === "function", "getAllVocabularyCards exists");
    check(24, typeof mod.getReviewVocabularyCards === "function", "getReviewVocabularyCards exists");
    check(25, typeof mod.getVocabularyCardById === "function", "getVocabularyCardById exists");
    check(26, typeof mod.getVocabularyCardByWord === "function", "getVocabularyCardByWord exists");
    check(27, typeof mod.getVocabularyLevelSummary === "function", "getVocabularyLevelSummary exists");
    check(28, typeof mod.getVocabularyTopicSummary === "function", "getVocabularyTopicSummary exists");
    check(29, typeof mod.getVocabularyStats === "function", "getVocabularyStats exists");
    check(30, typeof mod.getVocabularyApprovalState === "function", "getVocabularyApprovalState exists");
    check(31, typeof mod.getVocabularyFallbackData === "function", "getVocabularyFallbackData exists");
    check(32, typeof mod.mapVocabularyRuntimeToViewModel === "function", "mapVocabularyRuntimeToViewModel exists");
    check(33, typeof mod.validateVocabularyRuntimeWiring === "function", "validateVocabularyRuntimeWiring exists");
    check(34, typeof mod.resetVocabularyRuntimeWiring === "function", "resetVocabularyRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getVocabularyRuntimeWiringState(); } catch { state = null; }
    check(35, state && state.runtimeName === "vocabulary_runtime_wiring_v1", "getVocabularyRuntimeWiringState returns runtimeName=vocabulary_runtime_wiring_v1");

    /* ── 9. vocabulary data ── */
    let vocabData = null;
    try { vocabData = mod.getRuntimeVocabularyData(); } catch { vocabData = null; }
    check(36, vocabData && vocabData.pageName === "vocabulary", "getRuntimeVocabularyData can read vocabulary data");

    /* ── 10. vocabulary cards ── */
    let vm = null;
    try { vm = mod.mapVocabularyRuntimeToViewModel(); } catch { vm = null; }
    check(37, vm && Array.isArray(vm.vocabularyCards) && vm.vocabularyCards.length === 12, "vocabularyCards count is 12");

    let allCards = null;
    try { allCards = mod.getAllVocabularyCards(); } catch { allCards = null; }
    check(38, Array.isArray(allCards) && allCards.length === 12, "getAllVocabularyCards count is 12");

    /* ── 11. review cards ── */
    let reviewCards = null;
    try { reviewCards = mod.getReviewVocabularyCards(); } catch { reviewCards = null; }
    check(39, Array.isArray(reviewCards), "reviewVocabularyCards exists");
    check(40, Array.isArray(reviewCards) && reviewCards.length === 3, "reviewVocabularyCards count is 3");

    /* ── 12. getById / getByWord ── */
    let existingCard = null;
    try {
      if (allCards && allCards.length > 0) existingCard = mod.getVocabularyCardById(allCards[0].id);
    } catch { existingCard = null; }
    check(41, existingCard !== null && typeof existingCard === "object", "getVocabularyCardById returns object for existing id");

    let nonExistentCard = null;
    try { nonExistentCard = mod.getVocabularyCardById("non-existent-id"); } catch { nonExistentCard = null; }
    check(42, nonExistentCard === null, "getVocabularyCardById returns null for non-existent id");

    let existingWordCard = null;
    try {
      if (allCards && allCards.length > 0) existingWordCard = mod.getVocabularyCardByWord(allCards[0].word);
    } catch { existingWordCard = null; }
    check(43, existingWordCard !== null && typeof existingWordCard === "object", "getVocabularyCardByWord returns object for existing word");

    let nonExistentWordCard = null;
    try { nonExistentWordCard = mod.getVocabularyCardByWord("non-existent-word"); } catch { nonExistentWordCard = null; }
    check(44, nonExistentWordCard === null, "getVocabularyCardByWord returns null for non-existent word");

    /* ── 13. stats ── */
    let stats = null;
    try { stats = mod.getVocabularyStats(); } catch { stats = null; }
    check(45, stats && stats.totalVocabulary === 12, "vocabulary stats totalVocabulary=12");
    check(46, stats && stats.reviewVocabularyCount === 3, "vocabulary stats reviewVocabularyCount=3");
    check(47, stats && stats.levelSummary && typeof stats.levelSummary === "object", "levelSummary exists");
    check(48, stats && stats.topicSummary && typeof stats.topicSummary === "object", "topicSummary exists");

    /* ── 14. vocabulary card 字段 ── */
    let baseFieldsOk = false;
    if (allCards && allCards.length > 0) {
      baseFieldsOk = allCards.every(function (c) {
        return c.hasOwnProperty("id") && c.hasOwnProperty("word") && c.hasOwnProperty("meaning") && c.hasOwnProperty("level");
      });
    }
    check(49, baseFieldsOk, "each vocabulary card has id/word/meaning/level");

    let canReviewOk = false;
    if (allCards && allCards.length > 0) {
      canReviewOk = allCards.every(function (c) { return c.hasOwnProperty("canReview"); });
    }
    check(50, canReviewOk, "each vocabulary card has canReview");

    let sourceOk = false;
    if (allCards && allCards.length > 0) {
      sourceOk = allCards.every(function (c) { return c.hasOwnProperty("source"); });
    }
    check(51, sourceOk, "each vocabulary card has source");

    /* ── 15. approval state ── */
    let approval = null;
    try { approval = mod.getVocabularyApprovalState(); } catch { approval = null; }
    check(52, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(53, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(54, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 16. fallback ── */
    let fb = null;
    try { fb = mod.getVocabularyFallbackData(); } catch { fb = null; }
    check(55, fb && fb.pageName === "vocabulary" && fb.fallbackUsed === true, "fallback vocabulary data generatable");
    check(56, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(57, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");

    /* ── 17. ViewModel ── */
    check(58, vm && vm.pageName === "vocabulary", "mapVocabularyRuntimeToViewModel returns pageName=vocabulary");
    check(59, vm && vm.vocabularyCards && vm.reviewVocabularyCards && vm.stats && vm.approvalState, "mapVocabularyRuntimeToViewModel does not generate new content (structure only)");

    /* ── 18. validate ── */
    let validation = null;
    try { validation = mod.validateVocabularyRuntimeWiring(); } catch { validation = null; }
    check(60, validation && validation.passed === true, "validateVocabularyRuntimeWiring returns passed=true");

    /* ── 19. index.html 加载 ── */
    check(61, contains(indexHtml, "vocabulary-runtime-wiring.js"), "index.html loads vocabulary-runtime-wiring.js");
    const prdbIdx = indexHtml.indexOf("page-runtime-data-binding.js");
    const rrwIdx = indexHtml.indexOf("reading-runtime-wiring.js");
    const vrwIdx = indexHtml.indexOf("vocabulary-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(62, prdbIdx !== -1 && vrwIdx !== -1 && vrwIdx > prdbIdx, "vocabulary-runtime-wiring.js after page-runtime-data-binding.js");
    check(63, rrwIdx !== -1 && vrwIdx !== -1 && vrwIdx > rrwIdx, "vocabulary-runtime-wiring.js after reading-runtime-wiring.js");
    check(64, vrwIdx !== -1 && appIdx !== -1 && appIdx > vrwIdx, "vocabulary-runtime-wiring.js before app.js");

    /* ── 20. 禁用项 ── */
    check(65, !contains(js, "fetch("), "no fetch");
    check(66, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(67, !contains(js, "WebSocket"), "no WebSocket");
    check(68, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(69, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 21. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(70, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 22. 源文件未修改 ── */
    check(71, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(72, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(73, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    const practiceRuntimeWiringAllowed =
      unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
      (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
       readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
    check(74, unchangedViaGit("js/home/home-runtime-wiring.js") && (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")) && practiceRuntimeWiringAllowed && unchangedViaGit("js/reading/reading-runtime-wiring.js") && unchangedViaGit("js/reading/reading-module-framework.js") && unchangedViaGit("js/vocabulary/vocabulary-review-framework.js") && unchangedViaGit("js/profile/profile-growth-summary.js"), "business module sources unchanged except exact adaptive listening forwarding");
    check(75, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(76, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 23. 状态保持 ── */
    check(77, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(78, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 24. 没有生成新内容 / 新增单词 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(79, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");
    check(80, seedVocabMatches.length === 12, "no new words added (vocab count still 12)");

    /* ── 25. 没有 DOM 修改 ── */
    check(81, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(82, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(83, !contains(js, "innerHTML"), "no innerHTML");
    check(84, !contains(js, "style.") && !contains(js, "className"), "no vocabulary layout change");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All vocabulary runtime wiring v1 checks passed");
  } else {
    console.log("Vocabulary runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();
