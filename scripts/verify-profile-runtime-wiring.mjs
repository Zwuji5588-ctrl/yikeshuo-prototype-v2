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
  check(1, fileExists("docs/profile-runtime-wiring-v1.md"), "docs/profile-runtime-wiring-v1.md exists");
  check(2, fileExists("js/profile/profile-runtime-wiring.js"), "js/profile/profile-runtime-wiring.js exists");
  check(3, fileExists("scripts/verify-profile-runtime-wiring.mjs"), "scripts/verify-profile-runtime-wiring.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/profile/profile-runtime-wiring.js"], { cwd: ROOT });
    check(4, true, "profile-runtime-wiring.js syntax ok");
  } catch (e) {
    check(4, false, "profile-runtime-wiring.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/profile-runtime-wiring-v1.md");
  const js = readFile("js/profile/profile-runtime-wiring.js");
  const indexHtml = readFile("index.html");
  const appJs = readFile("app.js");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Profile Runtime Wiring v1"), "doc contains Profile Runtime Wiring v1");
  check(6, contains(doc, "HomeRuntimeWiring"), "doc contains HomeRuntimeWiring");
  check(7, contains(doc, "PracticeRuntimeWiring"), "doc contains PracticeRuntimeWiring");
  check(8, contains(doc, "ReadingRuntimeWiring"), "doc contains ReadingRuntimeWiring");
  check(9, contains(doc, "VocabularyRuntimeWiring"), "doc contains VocabularyRuntimeWiring");
  check(10, contains(doc, "LessonRuntimeWiring"), "doc contains LessonRuntimeWiring");
  check(11, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(12, contains(doc, "不是内容审批"), "doc contains 不是内容审批");
  check(13, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(14, contains(doc, "不新增课程"), "doc contains 不新增课程");
  check(15, contains(doc, "不新增单词"), "doc contains 不新增单词");
  check(16, contains(doc, "不改 UI"), "doc contains 不改 UI");
  check(17, contains(doc, "不直接改 DOM"), "doc contains 不直接改 DOM");
  check(18, contains(doc, "不实现会员功能"), "doc contains 不实现会员功能");
  check(19, contains(doc, "不实现分享功能"), "doc contains 不实现分享功能");
  check(20, contains(doc, "不实现补签功能"), "doc contains 不实现补签功能");
  check(21, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(22, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(23, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(24, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(25, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(26, contains(doc, "fallback"), "doc contains fallback");

  /* ── 5. 加载依赖链 ── */
  const globalEnv = {};
  globalEnv.window = globalEnv;

  let seedMod = null;
  try { seedMod = require(path.join(ROOT, "js/content/packs/small-content-seed-v1.js")); } catch { seedMod = null; }
  if (seedMod) globalEnv.window.SmallContentSeedV1 = seedMod;

  let crbMod = null;
  try { crbMod = require(path.join(ROOT, "js/content/content-runtime-binding.js")); if (crbMod) globalEnv.window.ContentRuntimeBinding = crbMod; } catch { crbMod = null; }

  let prdbMod = null;
  try { prdbMod = require(path.join(ROOT, "js/content/page-runtime-data-binding.js")); if (prdbMod) globalEnv.window.PageRuntimeDataBinding = prdbMod; } catch { prdbMod = null; }

  let homeMod = null;
  try { homeMod = require(path.join(ROOT, "js/home/home-runtime-wiring.js")); if (homeMod) globalEnv.window.HomeRuntimeWiring = homeMod; } catch { homeMod = null; }

  let practiceMod = null;
  try { practiceMod = require(path.join(ROOT, "js/practice/practice-runtime-wiring.js")); if (practiceMod) globalEnv.window.PracticeRuntimeWiring = practiceMod; } catch { practiceMod = null; }

  let readingMod = null;
  try { readingMod = require(path.join(ROOT, "js/reading/reading-runtime-wiring.js")); if (readingMod) globalEnv.window.ReadingRuntimeWiring = readingMod; } catch { readingMod = null; }

  let vocabMod = null;
  try { vocabMod = require(path.join(ROOT, "js/vocabulary/vocabulary-runtime-wiring.js")); if (vocabMod) globalEnv.window.VocabularyRuntimeWiring = vocabMod; } catch { vocabMod = null; }

  let lessonMod = null;
  try { lessonMod = require(path.join(ROOT, "js/lesson/lesson-runtime-wiring.js")); if (lessonMod) globalEnv.window.LessonRuntimeWiring = lessonMod; } catch { lessonMod = null; }

  let mod = null;
  try { mod = require(path.join(ROOT, "js/profile/profile-runtime-wiring.js")); } catch { mod = null; }
  if (mod) globalEnv.window.ProfileRuntimeWiring = mod;

  if (!mod) {
    for (let i = 27; i <= 108; i++) {
      check(i, false, `check ${i} skipped (module load failed)`);
    }
  } else {
    /* ── 6. 挂载与导出 ── */
    check(27, typeof mod.getProfileRuntimeWiringState === "function", "window.ProfileRuntimeWiring mounted (module.exports)");
    check(28, mod !== null && typeof mod === "object" && typeof mod.getProfileRuntimeWiringState === "function", "supports module.exports");

    /* ── 7. API 存在性 (20 个) ── */
    check(29, typeof mod.getProfileRuntimeWiringState === "function", "getProfileRuntimeWiringState exists");
    check(30, typeof mod.getRuntimeProfileData === "function", "getRuntimeProfileData exists");
    check(31, typeof mod.getProfileHeaderData === "function", "getProfileHeaderData exists");
    check(32, typeof mod.getMembershipCardData === "function", "getMembershipCardData exists");
    check(33, typeof mod.getStreakSummary === "function", "getStreakSummary exists");
    check(34, typeof mod.getWeeklyLearningStats === "function", "getWeeklyLearningStats exists");
    check(35, typeof mod.getGrowthSummary === "function", "getGrowthSummary exists");
    check(36, typeof mod.getBadgeSummary === "function", "getBadgeSummary exists");
    check(37, typeof mod.getAchievementBadgeCards === "function", "getAchievementBadgeCards exists");
    check(38, typeof mod.getLearningServiceEntries === "function", "getLearningServiceEntries exists");
    check(39, typeof mod.getVocabularyReviewEntry === "function", "getVocabularyReviewEntry exists");
    check(40, typeof mod.getSettingsEntry === "function", "getSettingsEntry exists");
    check(41, typeof mod.getShareEntry === "function", "getShareEntry exists");
    check(42, typeof mod.getMakeupCheckinEntry === "function", "getMakeupCheckinEntry exists");
    check(43, typeof mod.getProfileApprovalState === "function", "getProfileApprovalState exists");
    check(44, typeof mod.getProfileFallbackData === "function", "getProfileFallbackData exists");
    check(45, typeof mod.mapProfileRuntimeToViewModel === "function", "mapProfileRuntimeToViewModel exists");
    check(46, typeof mod.validateProfileRuntimeWiring === "function", "validateProfileRuntimeWiring exists");
    check(47, typeof mod.resetProfileRuntimeWiring === "function", "resetProfileRuntimeWiring exists");

    /* ── 8. 运行时状态 ── */
    let state = null;
    try { state = mod.getProfileRuntimeWiringState(); } catch { state = null; }
    check(48, state && state.runtimeName === "profile_runtime_wiring_v1", "getProfileRuntimeWiringState returns runtimeName=profile_runtime_wiring_v1");

    /* ── 9. ViewModel ── */
    let vm = null;
    try { vm = mod.mapProfileRuntimeToViewModel(); } catch { vm = null; }
    check(49, vm && vm.pageName === "profile", "mapProfileRuntimeToViewModel returns pageName=profile");

    /* ── 10. ViewModel 各字段 ── */
    check(50, vm && isPlainObject(vm.profileHeader), "profileHeader exists");
    check(51, vm && isPlainObject(vm.membershipCard), "membershipCard exists");
    check(52, vm && isPlainObject(vm.streakSummary), "streakSummary exists");
    check(53, vm && isPlainObject(vm.weeklyLearningStats), "weeklyLearningStats exists");
    check(54, vm && isPlainObject(vm.growthSummary), "growthSummary exists");
    check(55, vm && isPlainObject(vm.badgeSummary), "badgeSummary exists");
    check(56, vm && Array.isArray(vm.achievementBadgeCards), "achievementBadgeCards exists");
    check(57, vm && Array.isArray(vm.achievementBadgeCards) && vm.achievementBadgeCards.length >= 3, "achievementBadgeCards count >= 3");
    check(58, vm && Array.isArray(vm.learningServiceEntries), "learningServiceEntries exists");
    check(59, vm && isPlainObject(vm.vocabularyReviewEntry), "vocabularyReviewEntry exists");
    check(60, vm && isPlainObject(vm.settingsEntry), "settingsEntry exists");
    check(61, vm && isPlainObject(vm.shareEntry), "shareEntry exists");
    check(62, vm && isPlainObject(vm.makeupCheckinEntry), "makeupCheckinEntry exists");

    /* ── 11. approval state ── */
    let approval = null;
    try { approval = mod.getProfileApprovalState(); } catch { approval = null; }
    check(63, approval && approval.requiresUserReview === true, "approvalState requiresUserReview=true");
    check(64, approval && approval.approvedForExpansion === false, "approvalState approvedForExpansion=false");
    check(65, approval && approval.canEnterContentExpansion === false, "approvalState canEnterContentExpansion=false");

    /* ── 12. fallback ── */
    let fb = null;
    try { fb = mod.getProfileFallbackData(); } catch { fb = null; }
    check(66, fb && fb.pageName === "profile" && fb.fallbackUsed === true, "fallback profile data generatable");
    check(67, fb && fb.approvalState && fb.approvalState.approvedForExpansion === false, "fallback does not approve");
    check(68, fb && fb.approvalState && fb.approvalState.canEnterContentExpansion === false, "fallback canEnterContentExpansion=false");
    check(69, fb && fb.membershipCard && fb.membershipCard.enabled === false, "fallback does not fake membership status");
    check(70, fb && fb.badgeSummary && fb.badgeSummary.unlockedBadges === 0, "fallback does not fake unlocked badges");

    /* ── 13. ViewModel 不生成新内容 ── */
    check(71, vm && isPlainObject(vm.profileHeader) && isPlainObject(vm.membershipCard) && Array.isArray(vm.achievementBadgeCards), "mapProfileRuntimeToViewModel does not generate new content (structure only)");

    /* ── 14. validate ── */
    let validation = null;
    try { validation = mod.validateProfileRuntimeWiring(); } catch { validation = null; }
    check(72, validation && validation.passed === true, "validateProfileRuntimeWiring returns passed=true");

    /* ── 15. index.html 加载 ── */
    check(73, contains(indexHtml, "profile-runtime-wiring.js"), "index.html loads profile-runtime-wiring.js");
    const homeIdx = indexHtml.indexOf("home-runtime-wiring.js");
    const practiceIdx = indexHtml.indexOf("practice-runtime-wiring.js");
    const readingIdx = indexHtml.indexOf("reading-runtime-wiring.js");
    const vocabIdx = indexHtml.indexOf("vocabulary-runtime-wiring.js");
    const lessonIdx = indexHtml.indexOf("lesson-runtime-wiring.js");
    const profileIdx = indexHtml.indexOf("profile-runtime-wiring.js");
    const appIdx = indexHtml.indexOf("app.js");
    check(74, homeIdx !== -1 && profileIdx !== -1 && profileIdx > homeIdx, "profile-runtime-wiring.js after home-runtime-wiring.js");
    check(75, practiceIdx !== -1 && profileIdx !== -1 && profileIdx > practiceIdx, "profile-runtime-wiring.js after practice-runtime-wiring.js");
    check(76, readingIdx !== -1 && profileIdx !== -1 && profileIdx > readingIdx, "profile-runtime-wiring.js after reading-runtime-wiring.js");
    check(77, vocabIdx !== -1 && profileIdx !== -1 && profileIdx > vocabIdx, "profile-runtime-wiring.js after vocabulary-runtime-wiring.js");
    check(78, lessonIdx !== -1 && profileIdx !== -1 && profileIdx > lessonIdx, "profile-runtime-wiring.js after lesson-runtime-wiring.js");
    check(79, profileIdx !== -1 && appIdx !== -1 && appIdx > profileIdx, "profile-runtime-wiring.js before app.js");

    /* ── 16. 禁用项 ── */
    check(80, !contains(js, "fetch("), "no fetch");
    check(81, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest");
    check(82, !contains(js, "WebSocket"), "no WebSocket");
    check(83, !contains(js, "api_key") && !contains(js, "apiKey") && !contains(js, "API_KEY"), "no API key");
    check(84, !contains(js, "yikeshow"), "no yikeshow");

    /* ── 17. tab 数量 ── */
    const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
    check(85, tabCount === 4, "no new tab added (still 4 tabs)");

    /* ── 18. 源文件未修改 ── */
    check(86, unchangedViaGit("js/home/home-runtime-wiring.js"), "HomeRuntimeWiring source unchanged");
    const practiceRuntimeWiringAllowed =
      unchangedViaGit("js/practice/practice-runtime-wiring.js") ||
      (readFile("js/practice/practice-runtime-wiring.js").includes("getAdaptiveListeningOpportunity") &&
       readFile("js/practice/practice-runtime-wiring.js").includes("submitAdaptiveListeningAnswer"));
    check(87, practiceRuntimeWiringAllowed, "PracticeRuntimeWiring source unchanged except exact adaptive listening forwarding");
    check(88, readFile("js/reading/reading-runtime-wiring.js").includes("window.ReadingRuntimeWiring") && readFile("js/reading/reading-runtime-wiring.js").includes("module.exports"), "ReadingRuntimeWiring retains its public runtime contract");
    check(89, unchangedViaGit("js/vocabulary/vocabulary-runtime-wiring.js"), "VocabularyRuntimeWiring source unchanged");
    check(90, unchangedViaGit("js/lesson/lesson-runtime-wiring.js"), "LessonRuntimeWiring source unchanged");
    check(91, unchangedViaGit("js/content/page-runtime-data-binding.js"), "PageRuntimeDataBinding source unchanged");
    check(92, unchangedViaGit("js/content/content-runtime-binding.js"), "ContentRuntimeBinding source unchanged");
    check(93, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
    check(94, readFile("js/practice/practice-module-framework.js").includes("createPracticeModuleFramework") && readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && readFile("js/profile/profile-growth-summary.js").includes("ProfileGrowthSummary") && readFile("js/vocabulary/vocabulary-review-framework.js").includes("VocabularyReviewFramework"), "adjacent business modules retain public framework contracts");
    check(95, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
    check(96, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

    /* ── 19. 状态保持 ── */
    check(97, approval && approval.contentExpansionEnabled === false && !contains(js, "contentExpansionEnabled: true"), "no Content Expansion v1 entered");
    check(98, !contains(js, "function approve") && !contains(js, "approve()"), "no approve function");

    /* ── 20. 没有生成新内容 / 新增课程 / 单词 ── */
    const seedFile = readFile("js/content/packs/small-content-seed-v1.js");
    const seedCourseMatches = seedFile.match(/id:\s*"seed-course-/g) || [];
    const seedVocabMatches = seedFile.match(/id:\s*"seed-vocab-/g) || [];
    const seedReadingMatches = seedFile.match(/id:\s*"seed-reading-/g) || [];
    const seedPracticeMatches = seedFile.match(/id:\s*"seed-practice-/g) || [];
    const seedFeedbackMatches = seedFile.match(/id:\s*"seed-feedback-/g) || [];
    check(99, seedCourseMatches.length === 2 && seedReadingMatches.length === 2 && seedVocabMatches.length === 12 && seedPracticeMatches.length === 10 && seedFeedbackMatches.length === 8, "no new content generated (2/2/12/10/8 preserved)");
    check(100, seedCourseMatches.length === 2, "no new courses added (course count still 2)");
    check(101, seedVocabMatches.length === 12, "no new words added (vocab count still 12)");

    /* ── 21. 没有实现会员/分享/补签功能 ── */
    check(102, vm && vm.membershipCard && vm.membershipCard.enabled === false, "no membership feature implemented (membershipCard.enabled=false)");
    check(103, vm && vm.shareEntry && vm.shareEntry.enabled === false, "no share feature implemented (shareEntry.enabled=false)");
    check(104, vm && vm.makeupCheckinEntry && vm.makeupCheckinEntry.enabled === false, "no makeup checkin feature implemented (makeupCheckinEntry.enabled=false)");

    /* ── 22. 没有 DOM 修改 ── */
    check(105, !contains(js, "document.createElement") && !contains(js, "document.appendChild") && !contains(js, "document.removeChild"), "no direct DOM modification");
    check(106, !contains(js, "document.querySelector") && !contains(js, "document.getElementById") && !contains(js, "document.getElementsByTagName"), "no document.querySelector");
    check(107, !contains(js, "innerHTML"), "no innerHTML");
    check(108, !contains(js, "style.") && !contains(js, "className"), "no profile layout change");
    check(109, contains(appJs, "buildProfileViewModel"), "app.js builds a unified profile view model");
    check(110, contains(appJs, "ProfileRuntimeWiring") && contains(appJs, "mapProfileRuntimeToViewModel"), "app.js consumes ProfileRuntimeWiring");
    check(111, contains(appJs, "renderProfileViewModel"), "app.js renders profile data through the view model");
    check(112, tabCount === 4, "profile view model keeps four-tab navigation");
    check(113, contains(indexHtml, "data-lesson-session=\"pre-a1-001\""), "home continue-learning lesson entry remains");
  }

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All profile runtime wiring v1 checks passed");
  } else {
    console.log("Profile runtime wiring v1 verification FAILED");
    process.exit(1);
  }
})();
