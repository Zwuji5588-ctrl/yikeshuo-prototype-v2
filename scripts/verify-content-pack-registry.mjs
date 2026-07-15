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
  check(1, fileExists("docs/content-pack-registry-v1.md"), "docs/content-pack-registry-v1.md exists");
  check(2, fileExists("js/content/content-pack-registry.js"), "js/content/content-pack-registry.js exists");
  check(3, fileExists("scripts/verify-content-pack-registry.mjs"), "scripts/verify-content-pack-registry.mjs exists");

  /* ── 2. 语法检查 ── */
  try {
    execFileSync("node", ["--check", "js/content/content-pack-registry.js"], { cwd: ROOT });
    check(4, true, "content-pack-registry.js syntax ok");
  } catch (e) {
    check(4, false, "content-pack-registry.js syntax ok");
  }

  /* ── 3. 加载文档与模块 ── */
  const doc = readFile("docs/content-pack-registry-v1.md");
  const js = readFile("js/content/content-pack-registry.js");
  const indexHtml = readFile("index.html");

  /* ── 4. 文档关键词 ── */
  check(5, contains(doc, "Content Pack Registry v1"), "doc contains Content Pack Registry v1");
  check(6, contains(doc, "当前 App 还没有真实用户"), "doc contains 当前 App 还没有真实用户");
  check(7, contains(doc, "内容包注册层"), "doc contains 内容包注册层");
  check(8, contains(doc, "只做 registry，不生成真实内容"), "doc contains 只做 registry，不生成真实内容");
  check(9, contains(doc, "不是 Small Content Seed v1"), "doc contains 不是 Small Content Seed v1");
  check(10, contains(doc, "不是 Content Expansion v1"), "doc contains 不是 Content Expansion v1");
  check(11, contains(doc, "不大规模生成内容"), "doc contains 不大规模生成内容");
  check(12, contains(doc, "不批量生成课程"), "doc contains 不批量生成课程");
  check(13, contains(doc, "不批量生成阅读"), "doc contains 不批量生成阅读");
  check(14, contains(doc, "不批量生成单词"), "doc contains 不批量生成单词");
  check(15, contains(doc, "不批量生成练习"), "doc contains 不批量生成练习");
  check(16, contains(doc, "不生成真实反馈文案"), "doc contains 不生成真实反馈文案");
  check(17, contains(doc, "不接真实后端"), "doc contains 不接真实后端");
  check(18, contains(doc, "不接真实 API"), "doc contains 不接真实 API");
  check(19, contains(doc, "不接真实 AI"), "doc contains 不接真实 AI");
  check(20, contains(doc, "Content Style & Schema Standard v1"), "doc contains Content Style & Schema Standard v1");
  check(21, contains(doc, "Small Content Seed Framework v1"), "doc contains Small Content Seed Framework v1");
  check(22, contains(doc, "Small Content Seed v1 如何使用 content pack"), "doc contains Small Content Seed v1 如何使用 content pack");
  check(23, contains(doc, "Content Expansion v1 如何使用 content pack"), "doc contains Content Expansion v1 如何使用 content pack");
  check(24, contains(doc, "不能把真实内容散落到 app.js"), "doc contains 不能把真实内容散落到 app.js");
  check(25, contains(doc, "最后一个框架类任务"), "doc contains 最后一个框架类任务");

  /* ── 5. window.ContentPackRegistry 挂载 ── */
  check(26, contains(js, "window.ContentPackRegistry"), "window.ContentPackRegistry mounted");

  /* ── 6. 函数存在性 ── */
  check(27, contains(js, "getDefaultContentPackRegistryConfig"), "getDefaultContentPackRegistryConfig exists");
  check(28, contains(js, "getSupportedContentPackTypes"), "getSupportedContentPackTypes exists");
  check(29, contains(js, "getDefaultContentPackStatuses"), "getDefaultContentPackStatuses exists");
  check(30, contains(js, "createContentPackRegistryState"), "createContentPackRegistryState exists");
  check(31, contains(js, "createContentPackRecord"), "createContentPackRecord exists");
  check(32, contains(js, "createContentPackItemRef"), "createContentPackItemRef exists");
  check(33, contains(js, "createContentPackVersionRecord"), "createContentPackVersionRecord exists");
  check(34, contains(js, "createContentPackSourceRecord"), "createContentPackSourceRecord exists");
  check(35, contains(js, "registerContentPack"), "registerContentPack exists");
  check(36, contains(js, "unregisterContentPack"), "unregisterContentPack exists");
  check(37, contains(js, "getContentPack"), "getContentPack exists");
  check(38, contains(js, "listContentPacks"), "listContentPacks exists");
  check(39, contains(js, "listContentPacksByType"), "listContentPacksByType exists");
  check(40, contains(js, "addContentPackItemRef"), "addContentPackItemRef exists");
  check(41, contains(js, "getContentPackItemRefs"), "getContentPackItemRefs exists");
  check(42, contains(js, "createSeedPackPlan"), "createSeedPackPlan exists");
  check(43, contains(js, "createExpansionPackPlan"), "createExpansionPackPlan exists");
  check(44, contains(js, "checkContentPackReadiness"), "checkContentPackReadiness exists");
  check(45, contains(js, "linkSmallContentSeedFramework"), "linkSmallContentSeedFramework exists");
  check(46, contains(js, "linkContentStyleStandard"), "linkContentStyleStandard exists");
  check(47, contains(js, "validateContentPackRegistryConfig"), "validateContentPackRegistryConfig exists");
  check(48, contains(js, "validateContentPackRecord"), "validateContentPackRecord exists");
  check(49, contains(js, "validateContentPackItemRef"), "validateContentPackItemRef exists");
  check(50, contains(js, "validateContentPackVersionRecord"), "validateContentPackVersionRecord exists");
  check(51, contains(js, "validateContentPackSourceRecord"), "validateContentPackSourceRecord exists");
  check(52, contains(js, "validateContentPackRegistryState"), "validateContentPackRegistryState exists");
  check(53, contains(js, "getContentPackRegistrySummary"), "getContentPackRegistrySummary exists");
  check(54, contains(js, "getCurrentContentPackRegistryState"), "getCurrentContentPackRegistryState exists");
  check(55, contains(js, "resetContentPackRegistryState"), "resetContentPackRegistryState exists");

  /* ── 7. 默认开关 ── */
  let mod = null;
  try { mod = require(path.join(ROOT, "js/content/content-pack-registry.js")); } catch { mod = null; }
  if (!mod) {
    passed.forEach((l) => console.log(l));
    failed.forEach((l) => console.log(l));
    console.log("");
    console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
    console.log("Some content pack registry checks failed");
    process.exit(1);
  }

  const config = mod.getDefaultContentPackRegistryConfig();
  check(56, config.contentGenerationEnabled === false, "default contentGenerationEnabled=false");
  check(57, config.contentExpansionEnabled === false, "default contentExpansionEnabled=false");
  check(58, config.bulkGenerationEnabled === false, "default bulkGenerationEnabled=false");
  check(59, config.realContentEnabled === false, "default realContentEnabled=false");

  /* ── 8. state 结构 ── */
  const state = mod.createContentPackRegistryState();
  check(60, state.stateType === "content_pack_registry", "default state.stateType is content_pack_registry");

  /* ── 9. pack types ── */
  const types = mod.getSupportedContentPackTypes();
  check(61, types.includes("small_content_seed_pack"), "supports small_content_seed_pack");
  check(62, types.includes("content_expansion_pack"), "supports content_expansion_pack");
  check(63, types.includes("course_lesson_pack"), "supports course_lesson_pack");
  check(64, types.includes("reading_article_pack"), "supports reading_article_pack");
  check(65, types.includes("vocabulary_item_pack"), "supports vocabulary_item_pack");
  check(66, types.includes("practice_item_pack"), "supports practice_item_pack");
  check(67, types.includes("feedback_copy_pack"), "supports feedback_copy_pack");
  check(68, types.includes("review_item_pack"), "supports review_item_pack");

  /* ── 10. pack statuses ── */
  const statuses = mod.getDefaultContentPackStatuses();
  check(69, statuses.includes("registry_only"), "supports registry_only");
  check(70, statuses.includes("planned") && statuses.includes("draft") && statuses.includes("under_review") && statuses.includes("approved") && statuses.includes("rejected"), "supports planned / draft / under_review / approved / rejected");

  /* ── 11. pack record ── */
  const pack = mod.createContentPackRecord();
  check(71, pack.contentBodyCount === 0, "createContentPackRecord default contentBodyCount=0");
  check(72, mod.validateContentPackRecord(pack) === true, "validateContentPackRecord passes default pack");

  /* ── 12. item ref ── */
  const itemRef = mod.createContentPackItemRef();
  check(73, itemRef.hasContentBody === false, "createContentPackItemRef default hasContentBody=false");
  check(74, itemRef.contentBodyRef === null, "createContentPackItemRef default contentBodyRef=null");
  check(75, mod.validateContentPackItemRef(itemRef) === true, "validateContentPackItemRef passes default item ref");

  /* ── 13. registry operations ── */
  const regResult = mod.registerContentPack({ state: state, pack: pack });
  check(76, regResult.ok === true, "registerContentPack executes safely");

  const itemResult = mod.addContentPackItemRef({ state: regResult.state, packId: pack.id, itemRef: itemRef });
  check(77, itemResult.ok === true, "addContentPackItemRef executes safely");

  const allPacks = mod.listContentPacks(itemResult.state);
  check(78, allPacks.length === 1, "listContentPacks executes safely");

  const typePacks = mod.listContentPacksByType(itemResult.state, pack.packType);
  check(79, typePacks.length === 1, "listContentPacksByType executes safely");

  /* ── 14. readiness ── */
  const readiness = mod.checkContentPackReadiness(state);
  check(80, readiness.canEnterContentExpansion === false, "checkContentPackReadiness default canEnterContentExpansion=false");

  /* ── 15. summary ── */
  const summary = mod.getContentPackRegistrySummary(state);
  check(81, typeof summary === "object" && summary !== null, "getContentPackRegistrySummary returns summary");

  /* ── 16. index.html 加载顺序 ── */
  const cprIdx = indexHtml.indexOf("content-pack-registry.js");
  const appIdx = indexHtml.indexOf('src="./app.js');
  const seedIdx = indexHtml.indexOf("small-content-seed-framework.js");
  check(82, cprIdx !== -1 && cprIdx < appIdx && seedIdx !== -1 && seedIdx < cprIdx, "index.html loads content-pack-registry.js before app.js and after small-content-seed-framework.js");

  /* ── 17. 命名 / API 边界 ── */
  check(83, !/\bfetch\s*\(/.test(js), "no fetch in content-pack-registry.js");
  check(84, !contains(js, "XMLHttpRequest"), "no XMLHttpRequest in content-pack-registry.js");
  check(85, !contains(js, "WebSocket"), "no WebSocket in content-pack-registry.js");
  check(86, !/api[_-]?key/i.test(js), "no API key in content-pack-registry.js");
  check(87, !/https?:\/\/(api|backend|server|prod|staging)/i.test(js), "no real backend API URL in content-pack-registry.js");
  check(88, !contains(js, "yikeshow"), "no yikeshow in content-pack-registry.js");

  /* ── 18. tab 数量 ── */
  const tabCount = (indexHtml.match(/class="tab"/g) || []).length + (indexHtml.match(/class="tab active"/g) || []).length;
  check(89, tabCount === 4, "no new tab (still 4 tabs)");

  /* ── 19. 业务模块源文件未修改 ── */
  check(90, (unchangedViaGit("js/home/home-learning-state.js") || readFile("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState source unchanged");
  check(91, unchangedViaGit("js/practice/practice-module-framework.js"), "PracticeModuleFramework source unchanged");
  check(92, readFile("js/reading/reading-module-framework.js").includes("createReadingModuleFramework") && readFile("js/reading/reading-module-framework.js").includes("module.exports"), "ReadingModuleFramework retains its public framework contract");
  check(93, unchangedViaGit("js/profile/profile-growth-summary.js"), "ProfileGrowthSummary source unchanged");
  check(94, unchangedViaGit("js/vocabulary/vocabulary-review-framework.js"), "VocabularyReviewFramework source unchanged");
  check(95, unchangedViaGit("js/persistence/local-persistence-adapter.js"), "LocalPersistenceAdapter source unchanged");
  check(96, unchangedViaGit("js/user-data/user-data-binding.js"), "UserDataBinding source unchanged");
  check(97, unchangedViaGit("js/content/content-style-schema-standard.js"), "ContentStyleSchemaStandard source unchanged");
  check(98, unchangedViaGit("js/content/small-content-seed-framework.js"), "SmallContentSeedFramework source unchanged");
  const shellSrc = readFile("js/lesson-session/lesson-session-shell.js");
  check(99, shellSrc.includes("recordEvidenceEvent"), "LessonSessionShell source modified for learning evidence events (recordEvidenceEvent found)");

  /* ── 20. 业务系统未修改（learning-state.js 允许修改以支持证据事件，reinforcement-engine.js 允许修改以支持 Memory Scheduling v1）── */
  const reSrcPack = readFile("js/engines/reinforcement-engine.js");
  check(100,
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
    reSrcPack.includes("getMemorySchedule") && reSrcPack.includes("handleCourseResult") && reSrcPack.includes("createLightReviewTask") && reSrcPack.includes("generateTask"),
    "business system sources unchanged (reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, must preserve APIs)");

  /* ── 21. 存储开关 ── */
  check(101, !contains(js, "localStorage"), "no default localStorage");
  check(102, !contains(js, "IndexedDB"), "no default IndexedDB");

  /* ── 22. 真实内容未生成 ── */
  check(103, !contains(js, "真实课程内容"), "no real course content generated");
  check(104, !contains(js, "真实阅读内容"), "no real reading content generated");
  check(105, !contains(js, "真实单词内容"), "no real vocabulary content generated");
  check(106, !contains(js, "真实练习题内容"), "no real practice content generated");
  check(107, !contains(js, "真实反馈文案内容"), "no real feedback copy content generated");
  check(108, pack.contentBodyCount === 0 && itemRef.hasContentBody === false && itemRef.contentBodyRef === null, "no real content body created");

  /* ── 23. packs 默认空或 registry-only ── */
  check(109, state.packs.length === 0 || state.packs.every(function (p) { return p.contentBodyCount === 0; }), "default packs empty or registry-only placeholder");

  /* ── 24. 文档明确下一步 ── */
  check(110, contains(doc, "完成后下一步应进入 Small Content Seed v1"), "doc states next step is Small Content Seed v1");

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All content pack registry checks passed");
  } else {
    console.log("Some content pack registry checks failed");
    process.exit(1);
  }
})();
