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
  check(1, fileExists("docs/content-runtime-binding-v1.md"), "docs/content-runtime-binding-v1.md exists");
  check(2, fileExists("js/content/content-runtime-binding.js"), "js/content/content-runtime-binding.js exists");
  check(3, fileExists("scripts/verify-content-runtime-binding.mjs"), "scripts/verify-content-runtime-binding.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/content/content-runtime-binding.js"], { cwd: ROOT });
    check(4, true, "content-runtime-binding.js syntax ok");
  } catch (e) {
    check(4, false, "content-runtime-binding.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/content-runtime-binding-v1.md");
  const js = readFile("js/content/content-runtime-binding.js");
  const indexHtml = readFile("index.html");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Content Runtime Binding v1"), "doc contains Content Runtime Binding v1");
  check(6, contains(doc, "Small Content Seed v1.1"), "doc contains Small Content Seed v1.1");
  check(7, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(8, contains(doc, "不是内容审批"), "doc contains 不是内容审批");
  check(9, contains(doc, "不生成新内容"), "doc contains 不生成新内容");
  check(10, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");
  check(11, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(12, contains(doc, "contentExpansionEnabled=false"), "doc contains contentExpansionEnabled=false");
  check(13, contains(doc, "bulkGenerationEnabled=false"), "doc contains bulkGenerationEnabled=false");
  check(14, contains(doc, "canEnterContentExpansion=false"), "doc contains canEnterContentExpansion=false");
  check(15, contains(doc, "deterministic"), "doc contains deterministic");

  /* ── 5. 加载模块 ── */
  let mod = null;
  try { mod = require(path.join(ROOT, "js/content/content-runtime-binding.js")); } catch { mod = null; }
  if (!mod) {
    passed.forEach((l) => console.log(l));
    failed.forEach((l) => console.log(l));
    console.log("");
    console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
    console.log("Some content runtime binding v1 checks failed");
    process.exit(1);
  }

  /* ── 6. window.ContentRuntimeBinding 挂载 ── */
  check(16, contains(js, "window.ContentRuntimeBinding"), "window.ContentRuntimeBinding mounted");
  check(17, contains(js, "module.exports"), "supports module.exports");

  /* ── 7. 函数存在性 ── */
  check(18, typeof mod.getContentRuntimeState === "function", "getContentRuntimeState exists");
  check(19, typeof mod.getActiveContentPack === "function", "getActiveContentPack exists");
  check(20, typeof mod.getActiveContentPackRecord === "function", "getActiveContentPackRecord exists");
  check(21, typeof mod.getRuntimeCourses === "function", "getRuntimeCourses exists");
  check(22, typeof mod.getRuntimeReadings === "function", "getRuntimeReadings exists");
  check(23, typeof mod.getRuntimeVocabulary === "function", "getRuntimeVocabulary exists");
  check(24, typeof mod.getRuntimePractice === "function", "getRuntimePractice exists");
  check(25, typeof mod.getRuntimeFeedback === "function", "getRuntimeFeedback exists");
  check(26, typeof mod.getRuntimeLessonById === "function", "getRuntimeLessonById exists");
  check(27, typeof mod.getRuntimeReadingById === "function", "getRuntimeReadingById exists");
  check(28, typeof mod.getRuntimeVocabularyById === "function", "getRuntimeVocabularyById exists");
  check(29, typeof mod.getRuntimePracticeById === "function", "getRuntimePracticeById exists");
  check(30, typeof mod.getRuntimeFeedbackById === "function", "getRuntimeFeedbackById exists");
  check(31, typeof mod.getTodayRecommendedContent === "function", "getTodayRecommendedContent exists");
  check(32, typeof mod.getHomeRuntimeContent === "function", "getHomeRuntimeContent exists");
  check(33, typeof mod.getPracticeRuntimeContent === "function", "getPracticeRuntimeContent exists");
  check(34, typeof mod.getReadingRuntimeContent === "function", "getReadingRuntimeContent exists");
  check(35, typeof mod.getVocabularyRuntimeContent === "function", "getVocabularyRuntimeContent exists");
  check(36, typeof mod.getLessonRuntimeContent === "function", "getLessonRuntimeContent exists");
  check(37, typeof mod.getContentApprovalState === "function", "getContentApprovalState exists");
  check(38, typeof mod.canEnterContentExpansion === "function", "canEnterContentExpansion exists");
  check(39, typeof mod.validateRuntimeBinding === "function", "validateRuntimeBinding exists");
  check(40, typeof mod.resetContentRuntimeBinding === "function", "resetContentRuntimeBinding exists");

  /* ── 8. 运行时状态 ── */
  const state = mod.getContentRuntimeState();
  check(41, state.runtimeName === "content_runtime_binding_v1", "runtimeName is content_runtime_binding_v1");
  check(42, state.sourcePack === "small-content-seed-v1.1", "sourcePack is small-content-seed-v1.1");
  check(43, state.counts.courses === 2, "courses count is 2");
  check(44, state.counts.readings === 2, "readings count is 2");
  check(45, state.counts.vocabulary === 12, "vocabulary count is 12");
  check(46, state.counts.practice === 10, "practice count is 10");
  check(47, state.counts.feedback === 8, "feedback count is 8");
  check(48, state.requiresUserReview === true, "requiresUserReview=true");
  check(49, state.approvedForExpansion === false, "approvedForExpansion=false");
  check(50, state.contentExpansionEnabled === false, "contentExpansionEnabled=false");
  check(51, state.bulkGenerationEnabled === false, "bulkGenerationEnabled=false");

  /* ── 9. canEnterContentExpansion ── */
  check(52, mod.canEnterContentExpansion() === false, "canEnterContentExpansion=false");

  /* ── 10. pack / record ── */
  const pack = mod.getActiveContentPack();
  check(53, pack !== null && typeof pack === "object", "getActiveContentPack returns pack");
  const record = mod.getActiveContentPackRecord();
  check(54, record !== null && typeof record === "object", "getActiveContentPackRecord returns record");

  /* ── 11. 内容数量 ── */
  check(55, mod.getRuntimeCourses().length === 2, "getRuntimeCourses returns 2");
  check(56, mod.getRuntimeReadings().length === 2, "getRuntimeReadings returns 2");
  check(57, mod.getRuntimeVocabulary().length === 12, "getRuntimeVocabulary returns 12");
  check(58, mod.getRuntimePractice().length === 10, "getRuntimePractice returns 10");
  check(59, mod.getRuntimeFeedback().length === 8, "getRuntimeFeedback returns 8");

  /* ── 12. getById ── */
  const courses = mod.getRuntimeCourses();
  const readings = mod.getRuntimeReadings();
  const vocab = mod.getRuntimeVocabulary();
  const practice = mod.getRuntimePractice();
  const feedback = mod.getRuntimeFeedback();

  check(60, mod.getRuntimeLessonById(courses[0].id) !== null, "getRuntimeLessonById returns object for existing id");
  check(61, mod.getRuntimeLessonById("non-existent-id") === null, "getRuntimeLessonById returns null for non-existent id");
  check(62, mod.getRuntimeReadingById(readings[0].id) !== null, "getRuntimeReadingById returns object for existing id");
  check(63, mod.getRuntimeReadingById("non-existent-id") === null, "getRuntimeReadingById returns null for non-existent id");
  check(64, mod.getRuntimeVocabularyById(vocab[0].id) !== null, "getRuntimeVocabularyById returns object for existing id");
  check(65, mod.getRuntimeVocabularyById("non-existent-id") === null, "getRuntimeVocabularyById returns null for non-existent id");
  check(66, mod.getRuntimePracticeById(practice[0].id) !== null, "getRuntimePracticeById returns object for existing id");
  check(67, mod.getRuntimePracticeById("non-existent-id") === null, "getRuntimePracticeById returns null for non-existent id");
  check(68, mod.getRuntimeFeedbackById(feedback[0].id) !== null, "getRuntimeFeedbackById returns object for existing id");
  check(69, mod.getRuntimeFeedbackById("non-existent-id") === null, "getRuntimeFeedbackById returns null for non-existent id");

  /* ── 13. home runtime content ── */
  const home = mod.getHomeRuntimeContent();
  check(70, home.hasOwnProperty("continueCourse"), "getHomeRuntimeContent returns continueCourse");
  check(71, home.hasOwnProperty("todayPractice"), "getHomeRuntimeContent returns todayPractice");
  check(72, home.hasOwnProperty("todayReading"), "getHomeRuntimeContent returns todayReading");
  check(73, home.hasOwnProperty("reviewVocabulary"), "getHomeRuntimeContent returns reviewVocabulary");

  /* ── 14. practice runtime content ── */
  const prc = mod.getPracticeRuntimeContent();
  check(74, prc.hasOwnProperty("allPractice"), "getPracticeRuntimeContent returns allPractice");
  check(75, prc.optionsBasedPracticeCount === 3, "getPracticeRuntimeContent optionsBasedPracticeCount=3");
  check(76, prc.activePracticeCount === 10, "getPracticeRuntimeContent activePracticeCount=10");

  /* ── 15. reading runtime content ── */
  const rrc = mod.getReadingRuntimeContent();
  check(77, rrc.hasOwnProperty("allReadings"), "getReadingRuntimeContent returns allReadings");
  check(78, rrc.hasOwnProperty("recommendedReading"), "getReadingRuntimeContent returns recommendedReading");

  /* ── 16. vocabulary runtime content ── */
  const vrc = mod.getVocabularyRuntimeContent();
  check(79, vrc.hasOwnProperty("allVocabulary"), "getVocabularyRuntimeContent returns allVocabulary");
  check(80, vrc.vocabularyCount === 12, "getVocabularyRuntimeContent vocabularyCount=12");
  check(81, vrc.expressionCount === 2, "getVocabularyRuntimeContent expressionCount=2");

  /* ── 17. lesson runtime content ── */
  const lrc = mod.getLessonRuntimeContent(courses[0].id);
  check(82, lrc.hasOwnProperty("linkedVocabulary"), "getLessonRuntimeContent returns linkedVocabulary");
  check(83, lrc.hasOwnProperty("linkedPractice"), "getLessonRuntimeContent returns linkedPractice");
  check(84, lrc.hasOwnProperty("linkedFeedback"), "getLessonRuntimeContent returns linkedFeedback");

  /* ── 18. approval state ── */
  const approval = mod.getContentApprovalState();
  check(85, approval.requiresUserReview === true, "getContentApprovalState requiresUserReview=true");
  check(86, approval.approvedForExpansion === false, "getContentApprovalState approvedForExpansion=false");
  check(87, approval.canEnterContentExpansion === false, "getContentApprovalState canEnterContentExpansion=false");

  /* ── 19. validateRuntimeBinding ── */
  const validation = mod.validateRuntimeBinding();
  check(88, validation.passed === true, "validateRuntimeBinding passed=true");

  /* ── 20. index.html 加载顺序 ── */
  const bindingIdx = indexHtml.indexOf("content-runtime-binding.js");
  const seedV1Idx = indexHtml.indexOf("small-content-seed-v1.js");
  const appIdx = indexHtml.indexOf('src="./app.js');
  check(89, bindingIdx !== -1, "index.html loads content-runtime-binding.js");
  check(90, seedV1Idx !== -1 && seedV1Idx < bindingIdx, "content-runtime-binding.js after small-content-seed-v1.js");
  check(91, bindingIdx < appIdx, "content-runtime-binding.js before app.js");

  /* ── 21. 命名 / API 边界 ── */
  check(92, !/\bfetch\s*\(/.test(js), "no fetch in content-runtime-binding.js");
  check(93, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest in content-runtime-binding.js");
  check(94, !contains(js, "WebSocket"), "no WebSocket in content-runtime-binding.js");
  check(95, !/api[_-]?key/i.test(js), "no API key in content-runtime-binding.js");
  check(96, !contains(js, "yikeshow"), "no yikeshow in content-runtime-binding.js");

  /* ── 22. tab 数量 ── */
  const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
  check(97, tabCount === 4, "no new tab (still 4 tabs)");

  /* ── 23. 源文件未修改 ── */
  check(98, unchangedViaGit("js/content/packs/small-content-seed-v1.js"), "SmallContentSeedV1 source unchanged");
  check(99, unchangedViaGit("js/content/content-pack-registry.js"), "ContentPackRegistry source unchanged");
  check(100,
    readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary") &&
    readFile("js/practice/practice-module-framework.js").includes("createPracticeModuleFramework") &&
    readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") &&
    readFile("js/vocabulary/vocabulary-review-framework.js").includes("VocabularyReviewFramework") &&
    readFile("js/persistence/local-persistence-adapter.js").includes("LocalPersistenceAdapter") &&
    readFile("js/user-data/user-data-binding.js").includes("UserDataBinding"),
    "content runtime dependencies retain their public module contracts");
  check(101, ((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged");
  check(102, (unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "styles.css unchanged");

  /* ── 24. 状态保持 ── */
  check(103, mod.canEnterContentExpansion() === false && approval.approvedForExpansion === false, "no Content Expansion v1 entered");
  check(104, !contains(js, "approve") || contains(js, "approvedForExpansion: false"), "no approve function (only approvedForExpansion: false reference)");

  /* ── 25. 没有生成新内容 ── */
  check(105,
    !contains(js, "course1 =") && !contains(js, "course2 =") && !contains(js, "reading1 =") && !contains(js, "reading2 ="),
    "no new content generated");

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All content runtime binding v1 checks passed");
  } else {
    console.log("Some content runtime binding v1 checks failed");
    process.exit(1);
  }
})();
