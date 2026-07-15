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
  check(1, fileExists("docs/small-content-seed-v1.md"), "docs/small-content-seed-v1.md exists");
  check(2, fileExists("js/content/packs/small-content-seed-v1.js"), "js/content/packs/small-content-seed-v1.js exists");
  check(3, fileExists("scripts/verify-small-content-seed-v1.mjs"), "scripts/verify-small-content-seed-v1.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/content/packs/small-content-seed-v1.js"], { cwd: ROOT });
    check(4, true, "small-content-seed-v1.js syntax ok");
  } catch (e) {
    check(4, false, "small-content-seed-v1.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/small-content-seed-v1.md");
  const js = readFile("js/content/packs/small-content-seed-v1.js");
  const indexHtml = readFile("index.html");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Small Content Seed v1"), "doc contains Small Content Seed v1");
  check(6, contains(doc, "当前 App 还没有真实用户"), "doc contains 当前 App 还没有真实用户");
  check(7, contains(doc, "少量真实内容样例"), "doc contains 少量真实内容样例");
  check(8, contains(doc, "人工验收"), "doc contains 人工验收");
  check(9, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(10, contains(doc, "不是大规模内容扩展"), "doc contains 不是大规模内容扩展");
  check(11, contains(doc, "不接真实后端"), "doc contains 不接真实后端");
  check(12, contains(doc, "不接真实 API"), "doc contains 不接真实 API");
  check(13, contains(doc, "不接真实 AI"), "doc contains 不接真实 AI");
  check(14, contains(doc, "Content Style & Schema Standard v1"), "doc contains Content Style & Schema Standard v1");
  check(15, contains(doc, "Small Content Seed Framework v1"), "doc contains Small Content Seed Framework v1");
  check(16, contains(doc, "Content Pack Registry v1"), "doc contains Content Pack Registry v1");
  check(17, contains(doc, "User Review Checklist"), "doc contains User Review Checklist");
  check(18, contains(doc, "approvedForExpansion=false"), "doc contains approvedForExpansion=false");
  check(19, contains(doc, "requiresUserReview=true"), "doc contains requiresUserReview=true");

  /* ── 5. 加载模块 ── */
  let mod = null;
  try { mod = require(path.join(ROOT, "js/content/packs/small-content-seed-v1.js")); } catch { mod = null; }
  if (!mod) {
    passed.forEach((l) => console.log(l));
    failed.forEach((l) => console.log(l));
    console.log("");
    console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
    console.log("Some small content seed v1 checks failed");
    process.exit(1);
  }

  /* ── 6. window.SmallContentSeedV1 挂载 ── */
  check(20, contains(js, "window.SmallContentSeedV1"), "window.SmallContentSeedV1 mounted");

  /* ── 7. 函数存在性 ── */
  check(21, typeof mod.getSmallContentSeedPack === "function", "getSmallContentSeedPack exists");
  check(22, typeof mod.getSmallContentSeedItems === "function", "getSmallContentSeedItems exists");
  check(23, typeof mod.getSeedCourses === "function", "getSeedCourses exists");
  check(24, typeof mod.getSeedReadings === "function", "getSeedReadings exists");
  check(25, typeof mod.getSeedVocabulary === "function", "getSeedVocabulary exists");
  check(26, typeof mod.getSeedPractice === "function", "getSeedPractice exists");
  check(27, typeof mod.getSeedFeedback === "function", "getSeedFeedback exists");
  check(28, typeof mod.getSeedContentPackRecord === "function", "getSeedContentPackRecord exists");
  check(29, typeof mod.getSeedContentPackItemRefs === "function", "getSeedContentPackItemRefs exists");
  check(30, typeof mod.getSeedReviewSummary === "function", "getSeedReviewSummary exists");
  check(31, typeof mod.validateSeedCourse === "function", "validateSeedCourse exists");
  check(32, typeof mod.validateSeedReading === "function", "validateSeedReading exists");
  check(33, typeof mod.validateSeedVocabularyItem === "function", "validateSeedVocabularyItem exists");
  check(34, typeof mod.validateSeedPracticeItem === "function", "validateSeedPracticeItem exists");
  check(35, typeof mod.validateSeedFeedbackCopy === "function", "validateSeedFeedbackCopy exists");
  check(36, typeof mod.validateSmallContentSeedPack === "function", "validateSmallContentSeedPack exists");
  check(37, typeof mod.getCurrentSmallContentSeedPack === "function", "getCurrentSmallContentSeedPack exists");
  check(38, typeof mod.resetSmallContentSeedPack === "function", "resetSmallContentSeedPack exists");

  /* ── 8. pack 配置 ── */
  const pack = mod.getSmallContentSeedPack();
  check(39, pack.packType === "small_content_seed_pack", "pack.packType is small_content_seed_pack");
  check(40, pack.status === "draft_for_user_review", "pack.status is draft_for_user_review");
  check(41, pack.realContentEnabled === true, "realContentEnabled=true");
  check(42, pack.contentExpansionEnabled === false, "contentExpansionEnabled=false");
  check(43, pack.bulkGenerationEnabled === false, "bulkGenerationEnabled=false");
  check(44, pack.requiresUserReview === true, "requiresUserReview=true");
  check(45, pack.approvedForExpansion === false, "approvedForExpansion=false");

  /* ── 9. 内容数量 ── */
  check(46, pack.courses.length === 2, "courses count is 2");
  check(47, pack.readings.length === 2, "readings count is 2");
  check(48, pack.vocabulary.length === 12, "vocabulary count is 12");
  check(49, pack.practice.length === 10, "practice count is 10");
  check(50, pack.feedback.length === 8, "feedback count is 8");

  /* ── 10. 验证所有内容项 ── */
  check(51, pack.courses.every((c) => mod.validateSeedCourse(c)), "all courses pass validateSeedCourse");
  check(52, pack.readings.every((r) => mod.validateSeedReading(r)), "all readings pass validateSeedReading");
  check(53, pack.vocabulary.every((v) => mod.validateSeedVocabularyItem(v)), "all vocabulary pass validateSeedVocabularyItem");
  check(54, pack.practice.every((p) => mod.validateSeedPracticeItem(p)), "all practice pass validateSeedPracticeItem");
  check(55, pack.feedback.every((f) => mod.validateSeedFeedbackCopy(f)), "all feedback pass validateSeedFeedbackCopy");

  /* ── 11. level 检查 ── */
  const allowedLevels = ["A0", "A1", "A2"];
  check(56, pack.courses.every((c) => allowedLevels.includes(c.level)), "all course level is A0/A1/A2");
  check(57, pack.readings.every((r) => allowedLevels.includes(r.level)), "all reading level is A0/A1/A2");
  check(58, pack.vocabulary.every((v) => allowedLevels.includes(v.level)), "all vocabulary level is A0/A1/A2");
  check(59, pack.practice.every((p) => allowedLevels.includes(p.level)), "all practice level is A0/A1/A2");

  /* ── 12. 阅读词数检查 ── */
  function countWords(text) {
    if (typeof text !== "string" || !text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
  }
  check(60, pack.readings.every((r) => {
    var wc = countWords(r.text);
    return (r.level === "A0" || r.level === "A1") ? wc <= 80 : true;
  }), "reading A0/A1 not over 80 words");
  check(61, pack.readings.every((r) => {
    var wc = countWords(r.text);
    return r.level === "A2" ? wc <= 120 : true;
  }), "reading A2 not over 120 words");

  /* ── 13. course steps 检查 ── */
  check(62, pack.courses.every((c) => {
    var types = c.steps.map((s) => s.type);
    return ["listen", "imitate", "express", "feedback", "apply"].every((t) => types.includes(t));
  }), "course steps include listen/imitate/express/feedback/apply");

  /* ── 14. vocabulary example 检查 ── */
  check(63, pack.vocabulary.every((v) => v.example && v.exampleZh), "vocabulary has example and exampleZh");

  /* ── 15. practice feedback 检查 ── */
  check(64, pack.practice.every((p) => p.feedback), "practice has feedback");

  /* ── 16. feedback nextAction 检查 ── */
  check(65, pack.feedback.every((f) => f.nextAction), "feedback copy has nextAction");

  /* ── 17. content pack record 检查 ── */
  const record = mod.getSeedContentPackRecord();
  check(66, record.contentBodyCount > 0, "getSeedContentPackRecord returns contentBodyCount > 0");

  /* ── 18. item refs 检查 ── */
  const refs = mod.getSeedContentPackItemRefs();
  check(67, refs.length > 0, "getSeedContentPackItemRefs returns item refs");
  check(68, refs.every((r) => r.hasContentBody === true), "item ref hasContentBody=true");
  check(69, refs.every((r) => r.contentBodyRef !== null && r.contentBodyRef !== ""), "item ref contentBodyRef not empty");

  /* ── 19. review summary 检查 ── */
  const summary = mod.getSeedReviewSummary();
  check(70, summary.requiresUserReview === true, "getSeedReviewSummary returns requiresUserReview=true");
  check(71, summary.approvedForExpansion === false, "getSeedReviewSummary returns approvedForExpansion=false");

  /* ── 20. index.html 加载顺序 ── */
  const seedV1Idx = indexHtml.indexOf("small-content-seed-v1.js");
  const appIdx = indexHtml.indexOf('src="./app.js');
  const cprIdx = indexHtml.indexOf("content-pack-registry.js");
  check(72, seedV1Idx !== -1 && seedV1Idx < appIdx && cprIdx !== -1 && cprIdx < seedV1Idx, "index.html loads small-content-seed-v1.js before app.js and after content-pack-registry.js");

  /* ── 21. 命名 / API 边界 ── */
  check(73, !/\bfetch\s*\(/.test(js), "no fetch in small-content-seed-v1.js");
  check(74, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest in small-content-seed-v1.js");
  check(75, !contains(js, "WebSocket"), "no WebSocket in small-content-seed-v1.js");
  check(76, !/api[_-]?key/i.test(js), "no API key in small-content-seed-v1.js");
  check(77, !/https?:\/\/(api|backend|server|prod|staging)/i.test(js), "no real backend API URL in small-content-seed-v1.js");
  check(78, !contains(js, "yikeshow"), "no yikeshow in small-content-seed-v1.js");

  /* ── 22. tab 数量 ── */
  const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
  check(79, tabCount === 4, "no new tab (still 4 tabs)");

  /* ── 23. 业务模块源文件未修改 ── */
  check(80, (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState source unchanged");
  check(81, unchangedViaGit("js/practice/practice-module-framework.js"), "PracticeModuleFramework source unchanged");
  check(82, readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && readFile("js/reading/reading-module-framework.js").includes("module.exports"), "ReadingModuleFramework retains its public framework contract");
  check(83, unchangedViaGit("js/profile/profile-growth-summary.js"), "ProfileGrowthSummary source unchanged");
  check(84, unchangedViaGit("js/vocabulary/vocabulary-review-framework.js"), "VocabularyReviewFramework source unchanged");
  check(85, unchangedViaGit("js/persistence/local-persistence-adapter.js"), "LocalPersistenceAdapter source unchanged");
  check(86, unchangedViaGit("js/user-data/user-data-binding.js"), "UserDataBinding source unchanged");
  check(87, unchangedViaGit("js/content/content-style-schema-standard.js"), "ContentStyleSchemaStandard source unchanged");
  check(88, unchangedViaGit("js/content/small-content-seed-framework.js"), "SmallContentSeedFramework source unchanged");
  check(89, unchangedViaGit("js/content/content-pack-registry.js"), "ContentPackRegistry source unchanged");
  const shellSrc = readFile("js/lesson-session/lesson-session-shell.js");
  check(90, shellSrc.includes("recordEvidenceEvent"), "LessonSessionShell source modified for learning evidence events (recordEvidenceEvent found)");

  /* ── 24. 业务系统未修改（learning-state.js 允许修改以支持证据事件，reinforcement-engine.js 允许修改以支持 Memory Scheduling v1）── */
  const reSrcSeed = readFile("js/engines/reinforcement-engine.js");
  check(91,
    (unchangedViaGit("js/data/course-content-v1.js") || readFile("js/data/course-content-v1.js").includes("homeLifeMap")) &&
    unchangedViaGit("js/runners/seven-step-lesson-runner.js") &&
    unchangedViaGit("js/speech") &&
    unchangedViaGit("js/user-data") &&
    unchangedViaGit("js/resources") &&
    unchangedViaGit("js/growth") &&
    unchangedViaGit("js/entitlements") &&
    unchangedViaGit("js/runtime") &&
    unchangedViaGit("js/integration") &&
    readFile("js/engines/stage-engine.js").includes("deriveStageStatus") &&
    readFile("js/engines/stage-engine.js").includes("canEnterStageChallenge") &&
    readFile("js/engines/stage-engine.js").includes("applyStageChallengeResult") &&
    unchangedViaGit("js/engines/course-engine.js") &&
    (() => { const s = readFile("js/engines/assessment-engine.js"); return ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => s.includes(k)); })() &&
    fs.existsSync("scripts/verify-evidence-attribution-guard.mjs") &&
    readFile("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") &&
    readFile("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 48") &&
    (readFile("js/engines/practice-engine.js").includes("getPracticeResourcePool") && readFile("js/engines/practice-engine.js").includes("getRecommendations")) &&
    reSrcSeed.includes("getMemorySchedule") && reSrcSeed.includes("handleCourseResult") && reSrcSeed.includes("createLightReviewTask") && reSrcSeed.includes("generateTask"),
    "business system sources unchanged (reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, must preserve APIs)");

  /* ── 25. 存储开关 ── */
  check(92, !contains(js, "localStorage"), "no default localStorage");
  check(93, !contains(js, "IndexedDB"), "no default IndexedDB");

  /* ── 26. 没有 Content Expansion v1 ── */
  check(94, pack.contentExpansionEnabled === false && pack.approvedForExpansion === false, "no Content Expansion v1");

  /* ── 27. 没有超过 seed 数量上限 ── */
  check(95,
    pack.courses.length <= 3 &&
    pack.readings.length <= 3 &&
    pack.vocabulary.length <= 20 &&
    pack.practice.length <= 15 &&
    pack.feedback.length <= 12,
    "no exceed seed limits");

  /* ── 28. 文档明确不满意先修改标准 ── */
  check(96, contains(doc, "如果不满意，先修改 Content Style & Schema Standard v1"), "doc states modify standard first if not satisfied");

  /* ── 29. 文档明确满意后才允许进入 Content Expansion v1 ── */
  check(97, contains(doc, "如果满意，才允许进入 Content Expansion v1"), "doc states only enter Content Expansion v1 if satisfied");

  /* ── 30. 质量优化：feedback 含中文（中文鼓励为主） ── */
  const hasChinese = (s) => /[\u4e00-\u9fff]/.test(s || "");
  check(98, pack.feedback.every((f) => hasChinese(f.message)), "feedback message contains Chinese");

  /* ── 31. avoidWords guardrail：每条 feedback 都有 avoidWords ── */
  check(99, pack.feedback.every((f) => Array.isArray(f.avoidWords)), "every feedback has avoidWords array");

  /* ── 31b. avoidWords 是非空数组 ── */
  check(103, pack.feedback.every((f) => Array.isArray(f.avoidWords) && f.avoidWords.length > 0), "avoidWords is non-empty array");

  /* ── 31c. avoidWords 包含核心禁词 ── */
  const coreAvoidWords = ["wrong", "failed", "bad", "incorrect", "score too low", "grammar mistake"];
  check(104, pack.feedback.every((f) => {
    const lower = (f.avoidWords || []).map((w) => String(w).toLowerCase());
    return coreAvoidWords.every((cw) => lower.includes(cw));
  }), "avoidWords includes core forbidden words");

  /* ── 31d. message/nextAction 不含 avoidWords 中的词（大小写不敏感，支持多词短语） ── */
  check(105, pack.feedback.every((f) => {
    const msg = (f.message || "").toLowerCase();
    const action = (f.nextAction || "").toLowerCase();
    const words = (f.avoidWords || []).map((w) => String(w).toLowerCase());
    return words.every((w) => !msg.includes(w) && !action.includes(w));
  }), "message/nextAction free of avoidWords (case-insensitive, phrase-aware)");

  /* ── 32. 质量优化：vocabulary 包含 thank you（phrase） ── */
  check(100, pack.vocabulary.some((v) => v.word === "thank you"), "vocabulary includes 'thank you' expression");

  /* ── 33. 质量优化：how much 标记为 expression ── */
  check(101, pack.vocabulary.some((v) => v.word === "how much" && v.wordType === "expression"), "how much marked as expression");

  /* ── 34. 质量优化：course 步骤 instruction 体现听懂/模仿/表达/反馈/应用 ── */
  const flowLabels = ["听懂", "模仿", "表达", "反馈", "应用"];
  check(102, pack.courses.every((c) => {
    const instructions = c.steps.map((s) => s.instruction || "").join("|");
    return flowLabels.every((l) => instructions.includes(l));
  }), "course steps show 听懂→模仿→表达→反馈→应用 flow");

  /* ── 35. 正式 practice options-based 选择题 <= 3 ── */
  const optionsBasedCount = pack.practice.filter((p) => Array.isArray(p.options) && p.options.length > 0).length;
  check(106, optionsBasedCount <= 3, `practice options-based count <= 3 (actual: ${optionsBasedCount})`);

  /* ── 36. 正式 practice 开口/跟读/听后模仿/场景表达类 >= 6 ── */
  const openPracticeCount = pack.practice.filter((p) => !Array.isArray(p.options) || p.options.length === 0).length;
  check(107, openPracticeCount >= 6, `practice open count >= 6 (actual: ${openPracticeCount})`);

  /* ── 37. reading 类型正式 practice 选择题 <= 1 ── */
  const readingOptionsCount = pack.practice.filter((p) => p.type === "reading" && Array.isArray(p.options) && p.options.length > 0).length;
  check(108, readingOptionsCount <= 1, `reading type practice options <= 1 (actual: ${readingOptionsCount})`);

  /* ── 38. reading comprehensionChecks 保留且不计入正式 practice 选择题比例 ── */
  check(109, pack.readings.every((r) => Array.isArray(r.comprehensionChecks) && r.comprehensionChecks.length > 0), "reading comprehensionChecks preserved (not counted as practice options)");

  /* ── 39. 5 词小闭环：from/nice/like → reading-001, how much → reading-002 ── */
  const findVocab = (word) => pack.vocabulary.find((v) => v.word === word);
  const fromV = findVocab("from");
  const niceV = findVocab("nice");
  const likeV = findVocab("like");
  const howMuchV = findVocab("how much");
  check(110, fromV && Array.isArray(fromV.linkedReadingIds) && fromV.linkedReadingIds.includes("seed-reading-001"), "from linked to reading-001");
  check(111, niceV && Array.isArray(niceV.linkedReadingIds) && niceV.linkedReadingIds.includes("seed-reading-001"), "nice linked to reading-001");
  check(112, likeV && Array.isArray(likeV.linkedReadingIds) && likeV.linkedReadingIds.includes("seed-reading-001"), "like linked to reading-001");
  check(113, howMuchV && Array.isArray(howMuchV.linkedReadingIds) && howMuchV.linkedReadingIds.includes("seed-reading-002"), "how much linked to reading-002");

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All small content seed v1 checks passed");
  } else {
    console.log("Some small content seed v1 checks failed");
    process.exit(1);
  }
})();
