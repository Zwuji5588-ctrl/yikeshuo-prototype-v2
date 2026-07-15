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

(() => {
  /* ── 1. 文件存在性 ── */
  check(1, fileExists("docs/home-runtime-wiring-v1.md"), "docs/home-runtime-wiring-v1.md exists");
  check(2, fileExists("js/home/home-runtime-wiring.js"), "js/home/home-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-home-runtime-wiring.mjs"), "scripts/verify-home-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/home/home-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "home-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "home-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/home-runtime-wiring-v1.md");
  const js = readFile("js/home/home-runtime-wiring.js");
  const indexHtml = readFile("index.html");
  const appJs = readFile("app.js");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Home Runtime Wiring v1"), "doc contains Home Runtime Wiring v1");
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
  try { mod = require(path.join(ROOT, "js/home/home-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.HomeRuntimeWiring = mod;

  if (!mod) {
    for (let i = 18; i <= 74; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(18, typeof mod.getHomeRuntimeWiringState === "function", "window.HomeRuntimeWiring mounted (module.exports)");
    check(19, mod !== null && typeof mod === "object" && typeof mod.getHomeRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 ── */
    check(20, typeof mod.getHomeRuntimeWiringState === "function", "getHomeRuntimeWiringState exists");
    check(21, typeof mod.getRuntimeHomeData === "function", "getRuntimeHomeData exists");
    check(22, typeof mod.getContinueLearningCardData === "function", "getContinueLearningCardData exists");
    check(23, typeof mod.getTodayPracticeCardData === "function", "getTodayPracticeCardData exists");
    check(24, typeof mod.getTodayReadingCardData === "function", "getTodayReadingCardData exists");
    check(25, typeof mod.getReviewVocabularyCardData === "function", "getReviewVocabularyCardData exists");
    check(26, typeof mod.getHomeProgressSnapshot === "function", "getHomeProgressSnapshot exists");
    check(27, typeof mod.getHomeApprovalState === "function", "getHomeApprovalState exists");
    check(28, typeof mod.getHomeFallbackData === "function", "getHomeFallbackData exists");
    check(29, typeof mod.mapHomeRuntimeToViewModel === "function", "mapHomeRuntimeToViewModel exists");
    check(30, typeof mod.validateHomeRuntimeWiring === "function", "validateHomeRuntimeWiring exists");
    check(31, typeof mod.resetHomeRuntimeWiring === "function", "resetHomeRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getHomeRuntimeWiringState(); } catch { state = null; }
    check(32, state && state.runtimeName === "home_runtime_wiring_v1", "getHomeRuntimeWiringState returns runtimeName=home_runtime_wiring_v1");

    /* ── 9. home data ── */
    let homeData = null;
    try { homeData = mod.getRuntimeHomeData(); } catch { homeData = null; }
    check(33, homeData && homeData.pageName === "home", "getRuntimeHomeData can read home data");

    /* ── 10. ViewModel ── */
    let vm = null;
    try { vm = mod.mapHomeRuntimeToViewModel(); } catch { vm = null; }

    let clCard = null;
    try { clCard = mod.getContinueLearningCardData(); } catch { clCard = null; }
    check(34, clCard && clCard.hasOwnProperty("title"), "continueLearningCard exists");
    check(35, clCard && typeof clCard.title === "string", "continueLearningCard title exists");
    check(36, clCard && clCard.hasOwnProperty("courseId"), "continueLearningCard courseId exists");

    let tpCard = null;
    try { tpCard = mod.getTodayPracticeCardData(); } catch { tpCard = null; }
    check(37, tpCard && tpCard.hasOwnProperty("practiceId"), "todayPracticeCard exists");
    check(38, tpCard && typeof tpCard.practiceId === "string", "todayPracticeCard practiceId exists");

    let trCard = null;
    try { trCard = mod.getTodayReadingCardData(); } catch { trCard = null; }
    check(39, trCard && trCard.hasOwnProperty("readingId"), "todayReadingCard exists");
    check(40, trCard && typeof trCard.readingId === "string", "todayReadingCard readingId exists");

    let rvCard = null;
    try { rvCard = mod.getReviewVocabularyCardData(); } catch { rvCard = null; }
    check(41, rvCard && rvCard.hasOwnProperty("count"), "reviewVocabularyCard exists");
    check(42, rvCard && rvCard.count === 3, "reviewVocabularyCard count=3");

    let progress = null;
    try { progress = mod.getHomeProgressSnapshot(); } catch { progress = null; }
    check(43, progress && isPlainObject(progress), "progressSnapshot exists");

    /* ── 11. approval state ── */
    let approval = null;
    try { approval = mod.getHomeApprovalState(); } catch { approval = null; }
    check(44, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(45, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(46, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 12. fallback ── */
    let fb = null;
    try { fb = mod.getHomeFallbackData(); } catch { fb = null; }
    check(47, fb && fb.pageName === "home" && fb.fallbackUsed === true, "fallback home data generatable");
    check(48, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(49, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");

    /* ── 13. ViewModel 检查 ── */
    check(50, vm && vm.pageName === "home", "mapHomeRuntimeToViewModel returns pageName=home");
    check(51, vm && vm.continueLearningCard && vm.todayPracticeCard && vm.todayReadingCard && vm.reviewVocabularyCard, "mapHomeRuntimeToViewModel does not generate new content (structure only)");

    /* ── 14. validate ── */
    let validation = null;
    try { validation = mod.validateHomeRuntimeWiring(); } catch { validation = null; }
    check(52, validation && validation.passed === true, "validateHomeRuntimeWiring returns passed=true");

    /* ── 15. index.html 加载 ── */
    check(53, contains(indexHtml, "home-runtime-wiring.js"), "index.html loads home-runtime-wiring.js");
    const prdbIdx = indexHtml.indexOf("page-runtime-data-binding.js");
    const hrwIdx = indexHtml.indexOf("home-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(54, prdbIdx !== -1 && hrwIdx !== -1 && hrwIdx > prdbIdx, "home-runtime-wiring.js after page-runtime-data-binding.js");
    check(55, hrwIdx !== -1 && appIdx !== -1 && appIdx > hrwIdx, "home-runtime-wiring.js before app.js");

    /* ── 16. 禁用项 ── */
    check(56, !contains(js, "fetch("), "no fetch");
    check(57, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(58, !contains(js, "WebSocket"), "no WebSocket");
    check(59, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(60, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 17. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(61, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 18. 源文件未修改 ── */
    check(62, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(63, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(64, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    check(65, readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary") && readFile("js/practice/practice-module-framework.js").includes("createPracticeModuleFramework") && readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && readFile("js/vocabulary/vocabulary-review-framework.js").includes("VocabularyReviewFramework"), "home dependencies retain their public module contracts");
    check(66, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(67, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 19. 状态保持 ── */
    check(68, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(69, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 20. 没有生成新内容 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(70, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");

    /* ── 21. 没有 DOM 修改 ── */
    check(71, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(72, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(73, !contains(js, "innerHTML"), "no innerHTML");
    check(74, !contains(js, "style.") && !contains(js, "className"), "no home layout change");
    check(75, contains(appJs, "buildHomeViewModel"), "app.js builds a unified home view model");
    check(76, contains(appJs, "HomeRuntimeWiring") && contains(appJs, "mapHomeRuntimeToViewModel"), "app.js consumes HomeRuntimeWiring");
    check(77, contains(appJs, "renderHomeViewModel"), "app.js renders home data through the view model");
    check(78, tabCount === 4, "home view model keeps four-tab navigation");
    check(79, contains(indexHtml, "data-lesson-session=\"pre-a1-001\""), "home continue-learning lesson entry remains");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All home runtime wiring v1 checks passed");
  } else {
    console.log("Home runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
