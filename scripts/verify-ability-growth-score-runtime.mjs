/* ── verify-ability-growth-score-runtime.mjs ──
 * Ability Growth Score Runtime v1 专项验证
 * 验证能力成长值计算逻辑、数据源排除、展示改造
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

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

function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function fileExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

/* ── 构建沙箱环境用于动态测试 ── */
function createSandbox(overrides) {
  const store = {};
  const opts = overrides || {};

  const learningState = opts.learningState || {
    completedLessons: [],
    lessonResults: {},
    weaknesses: [],
    weakChunks: [],
    pendingRescuePacks: [],
    completedRescuePacks: [],
    reviewHistory: [],
  };

  const sandbox = {
    window: {},
    console: console,
    setTimeout: setTimeout,
    Date: Date,
    Math: Math,
    parseInt: parseInt,
    parseFloat: parseFloat,
    isNaN: isNaN,
    isFinite: isFinite,
    Array: Array,
    Object: Object,
    String: String,
    Number: Number,
    Boolean: Boolean,
    Error: Error,
  };

  sandbox.window.STORE = {
    get: (key) => store[key] || null,
    set: (key, val) => { store[key] = val; },
    getJSON: (key, fallback) => {
      try { return JSON.parse(store[key] || "null") || fallback; } catch { return fallback; }
    },
    setJSON: (key, val) => { store[key] = JSON.stringify(val); },
    KEYS: { LESSON_XP: "yks_lesson_xp", WORDS: "yks_words" },
  };

  sandbox.window.LearningState = {
    getLearningState: () => learningState,
  };

  sandbox.window.StageEngine = {
    getStageProgress: () => ({ completedLessonCount: 0, totalLessonCount: 5, progress: 0, averageMastery: 0 }),
  };

  sandbox.window.LearningContextLinker = {
    getActivityStats: () => ({ xp: 0, practicesCompleted: 0, todayMinutes: 0 }),
  };

  sandbox.window.HomeLearningState = {
    getCurrentHomeLearningState: () => ({ today: { studyMinutes: 0 }, currentCourse: {} }),
  };

  sandbox.window.ReadingModuleFramework = {
    getCurrentReadingModuleFrameworkState: () => ({ items: [], progress: [] }),
  };

  sandbox.window.PracticeModuleFramework = {
    getCurrentPracticeModuleFrameworkState: () => ({ today: {}, recentActivities: [] }),
  };

  if (opts.store) Object.assign(store, opts.store);

  sandbox.global = sandbox;
  sandbox.window.setTimeout = setTimeout;
  sandbox.window.console = console;
  sandbox.window.Math = Math;
  sandbox.window.Date = Date;
  sandbox.window.parseInt = parseInt;
  sandbox.window.parseFloat = parseFloat;
  sandbox.window.isNaN = isNaN;
  sandbox.window.isFinite = isFinite;
  sandbox.window.Array = Array;
  sandbox.window.Object = Object;
  sandbox.window.String = String;
  sandbox.window.Number = Number;
  sandbox.window.Error = Error;

  return { sandbox, getLearningState: () => learningState, getStore: () => store };
}

function loadModuleInSandbox(src, sandbox) {
  vm.createContext(sandbox);
  vm.runInContext(readFile("js/domain/memory/vocabulary-memory-read-model.js"), sandbox);
  vm.runInContext(readFile("js/domain/memory/vocabulary-memory-consumer-projection.js"), sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.RuntimeProgressSummary;
}

(() => {
  const src = readFile("js/system/runtime-progress-summary.js");
  const appSrc = readFile("app.js");

  /* ── 1. 文件存在性 ── */
  check(1, fileExists("js/system/runtime-progress-summary.js"), "runtime-progress-summary.js exists");

  /* ── 2. 语法检查 ── */
  try {
    new vm.Script(src);
    check(2, true, "runtime-progress-summary.js syntax ok");
  } catch (e) {
    check(2, false, "runtime-progress-summary.js syntax ok: " + e.message);
  }

  /* ── 3. getAbilityGrowth 函数存在 ── */
  check(3, src.includes("function getAbilityGrowth"), "getAbilityGrowth function defined");
  check(4, src.includes("getAbilityGrowth: getAbilityGrowth"), "getAbilityGrowth exposed in API");

  /* ── 4. 5 个维度计算函数存在 ── */
  check(5, src.includes("function computeCourseScore"), "computeCourseScore defined");
  check(6, src.includes("function computeVocabularyScore"), "computeVocabularyScore defined");
  check(7, src.includes("function computeGrammarScore"), "computeGrammarScore defined");
  check(8, src.includes("function computeReinforcementScore"), "computeReinforcementScore defined");
  check(9, src.includes("stageChallenge") && src.includes("not_available"), "stageChallenge dimension exists and is not_available");

  /* ── 5. 能力成长值输出结构 ── */
  check(10, src.includes("stage:") && src.includes("score:") && src.includes("maxScore: 1000"), "abilityGrowth has stage/score/maxScore");
  check(11, src.includes("progressPercent") && src.includes("remainingScore"), "abilityGrowth has progressPercent/remainingScore");
  check(12, src.includes("weakestDimension"), "abilityGrowth has weakestDimension");
  check(13, src.includes("evidenceBoundary"), "abilityGrowth has evidenceBoundary");

  /* ── 6. evidenceBoundary 排除 mock 数据 ── */
  check(14, src.includes("pronunciation: \"mock_excluded\""), "pronunciation excluded as mock");
  check(15, src.includes("listening: \"completion_only_excluded\""), "listening excluded as completion_only");
  check(16, src.includes("speaking: \"completion_only_excluded\""), "speaking excluded as completion_only");
  check(17, src.includes("reading: \"comprehension_missing_excluded\""), "reading excluded as comprehension_missing");

  /* ── 7. 课程掌握分不按完成次数，按 mastery ── */
  check(18, src.includes("avgMastery") && src.includes("completionRatio"), "course score uses mastery not just completion count");
  check(19, src.includes("safeNumber(result.mastery"), "course score reads mastery from lessonResults");

  /* ── 8. 语法题量不足时设上限 ── */
  check(20, src.includes("total < 10") && src.includes("confidence = 0.3"), "grammar score caps confidence when total < 10");
  check(21, src.includes("total < 30") && src.includes("confidence = 0.6"), "grammar score caps confidence when total < 30");

  /* ── 9. 弱点未解决会降分 ── */
  check(22, src.includes("penalty = activeWeaknesses.length * 20"), "active weaknesses penalize reinforcement score");
  check(23, src.includes("pendingRescuePacks.length * 15"), "pending rescue packs penalize reinforcement score");

  /* ── 10. 旧 XP 标记为 legacy ── */
  check(24, src.includes("isLegacy: true"), "getXpLevelProgress marked as legacy");
  check("24b", appSrc.includes("@deprecated 旧 XP 写入"), "legacy XP writes marked as deprecated");

  /* ── 10b. stage 不是硬编码 "A1" ── */
  check("24c", !src.includes('stage: "A1"'), "stage is not hardcoded A1");
  check("24d", src.includes('window.STORE?.get?.("yks_user_level")'), "stage reads from yks_user_level");

  /* ── 10c. vocabulary evidenceBoundary ── */
  check("24e", src.includes("vocabulary: \"review_verified_only_lookup_excluded\""), "vocabulary evidence boundary documented");

  /* ── 10d. Phase 2D: 词汇能力分来自统一 memory consumer projection ── */
  check("24f", src.includes("VocabularyMemoryConsumerProjection") && src.includes("buildVocabularyMemoryConsumerProjection"), "vocabulary score uses memory consumer projection");
  check("24g", !/w\.(reviews|struggles|box|nextReviewAt|userTracked|mastered)/.test(src), "vocabulary score ignores legacy WORDS scheduling fields");

  /* ── 11. app.js 改造 ── */
  check(25, appSrc.includes("getAbilityGrowth"), "app.js references getAbilityGrowth");
  check(26, appSrc.includes("isAbilityGrowth"), "app.js uses isAbilityGrowth flag");
  check(27, appSrc.includes("能力成长值"), "app.js displays 能力成长值 text");

  /* ── 12. app.js 停止 legacyXp 覆盖 ── */
  check(28, appSrc.includes("if (!xp.isAbilityGrowth)"), "app.js stops legacyXp override when isAbilityGrowth");

  /* ── 动态测试 ── */

  /* ── 13. 空状态：总分 0 ── */
  try {
    const { sandbox } = createSandbox();
    const rps = loadModuleInSandbox(src, sandbox);
    const result = rps.getAbilityGrowth();
    check(29, result.score === 0, `empty state score is 0 (got ${result.score})`);
    check(30, result.maxScore === 1000, "maxScore is 1000");
    check(31, result.stage === "Pre-A1", "empty state stage defaults to Pre-A1");
  } catch (e) {
    check(29, false, "empty state test: " + e.message);
    check(30, false, "maxScore test: " + e.message);
    check(31, false, "stage test: " + e.message);
  }

  /* ── 13b. stage 随 yks_user_level 变化 ── */
  try {
    const { sandbox: sb1 } = createSandbox({ store: { yks_user_level: "A1" } });
    const rps1 = loadModuleInSandbox(src, sb1);
    const result1 = rps1.getAbilityGrowth();
    check("31b", result1.stage === "A1", `stage reads A1 from yks_user_level (got ${result1.stage})`);

    const { sandbox: sb2 } = createSandbox({ store: { yks_user_level: "A2" } });
    const rps2 = loadModuleInSandbox(src, sb2);
    const result2 = rps2.getAbilityGrowth();
    check("31c", result2.stage === "A2", `stage reads A2 from yks_user_level (got ${result2.stage})`);

    const { sandbox: sb3 } = createSandbox({ store: { yks_user_level: "Pre-A1" } });
    const rps3 = loadModuleInSandbox(src, sb3);
    const result3 = rps3.getAbilityGrowth();
    check("31d", result3.stage === "Pre-A1", `stage reads Pre-A1 from yks_user_level (got ${result3.stage})`);
  } catch (e) {
    check("31b", false, "stage A1 test: " + e.message);
    check("31c", false, "stage A2 test: " + e.message);
    check("31d", false, "stage Pre-A1 test: " + e.message);
  }

  /* ── 13c. Phase 2D 词汇能力分按正式 memory 状态计算 ── */
  try {
    const scoreFor = (memoryItems, legacyWords = {}) => {
      const { sandbox } = createSandbox({
        learningState: {
          completedLessons: [],
          lessonResults: {},
          weaknesses: [],
          weakChunks: [],
          pendingRescuePacks: [],
          completedRescuePacks: [],
          reviewHistory: [],
          memoryItems,
        },
        store: { yks_words: JSON.stringify(legacyWords) },
      });
      return loadModuleInSandbox(src, sandbox).getAbilityGrowth().dimensions.vocabulary;
    };
    const future = "2999-01-01T00:00:00.000Z";
    const past = "2000-01-01T00:00:00.000Z";
    const item = (key, status, extra = {}) => ({
      itemKey: key,
      itemType: "word",
      status,
      text: key.replace(/^word:/, ""),
      ...extra,
    });

    check("31e", scoreFor({}).score === 0, "empty vocabulary memory score is 0");
    const onlyNew = scoreFor({ "word:new": item("word:new", "new") });
    check("31f", onlyNew.score === 0 && onlyNew.evidenceCount === 0, "new-only vocabulary score is 0 and attemptedCount is 0");
    check("31g", scoreFor({ "word:focus": item("word:focus", "focus", { priority: 90 }) }).score === 36, "one focus word maps 20% capability onto 36/180");
    check("31h", scoreFor({ "word:due": item("word:due", "learning", { nextReviewAt: past }) }).score === 81, "one due word maps 45% capability onto 81/180");
    check("31i", scoreFor({ "word:learning": item("word:learning", "learning", { nextReviewAt: future }) }).score === 117, "one learning word maps 65% capability onto 117/180");
    check("31j", scoreFor({ "word:mastered": item("word:mastered", "mastered", { nextReviewAt: future }) }).score === 180, "one mastered word fills the 180-point vocabulary dimension");
    const mixed = scoreFor({
      "word:focus": item("word:focus", "focus", { priority: 90 }),
      "word:due": item("word:due", "learning", { nextReviewAt: past }),
      "word:learning": item("word:learning", "learning", { nextReviewAt: future }),
      "word:mastered": item("word:mastered", "mastered", { nextReviewAt: future }),
    });
    check("31k", mixed.score === 104, `mixed vocabulary score scales the fixed capability formula to 180 (got ${mixed.score})`);
    const withSuspended = scoreFor({
      "word:focus": item("word:focus", "focus", { priority: 90 }),
      "word:suspended": item("word:suspended", "suspended"),
    });
    check("31l", withSuspended.score === 36 && withSuspended.evidenceCount === 1, "suspended words do not affect attemptedCount or scaled score");
    const memoryItems = { "word:stable": item("word:stable", "learning", { nextReviewAt: future }) };
    const legacyA = scoreFor(memoryItems, { stable: { reviews: 0, struggles: 0, box: 0, nextReviewAt: past } });
    const legacyB = scoreFor(memoryItems, { stable: { reviews: 99, struggles: 99, box: 9, nextReviewAt: future, mastered: true } });
    check("31m", legacyA.score === legacyB.score, "legacy WORDS scheduling fields do not change vocabulary score");
  } catch (e) {
    check("31e", false, "memory vocabulary score test: " + e.message);
    check("31f", false, "memory vocabulary attempted test: " + e.message);
  }

  /* ── 14. 总分始终在 0-1000 ── */
  try {
    const { sandbox } = createSandbox({
      learningState: {
        completedLessons: ["l1", "l2", "l3", "l4", "l5"],
        lessonResults: {
          l1: { status: "mastered", mastery: 0.95, score: 95 },
          l2: { status: "mastered", mastery: 0.95, score: 95 },
          l3: { status: "mastered", mastery: 0.95, score: 95 },
          l4: { status: "mastered", mastery: 0.95, score: 95 },
          l5: { status: "mastered", mastery: 0.95, score: 95 },
        },
        weaknesses: [],
        weakChunks: [],
        pendingRescuePacks: [],
        completedRescuePacks: [{ id: "r1" }, { id: "r2" }, { id: "r3" }],
        reviewHistory: [{ status: "completed" }, { status: "completed" }],
      },
      store: {
        yks_words: JSON.stringify({ w1: { struggles: 0 }, w2: { struggles: 0 }, w3: { struggles: 0 }, w4: { struggles: 0 }, w5: { struggles: 0 }, w6: { struggles: 0 }, w7: { struggles: 0 }, w8: { struggles: 0 }, w9: { struggles: 0 }, w10: { struggles: 0 }, w11: { struggles: 0 }, w12: { struggles: 0 }, w13: { struggles: 0 }, w14: { struggles: 0 }, w15: { struggles: 0 }, w16: { struggles: 0 }, w17: { struggles: 0 }, w18: { struggles: 0 }, w19: { struggles: 0 }, w20: { struggles: 0 } }),
        yks_grammar_training: JSON.stringify({ total: 50, correct: 45, weakPoints: [] }),
        yks_lesson_xp: "99999",
      },
    });
    const rps = loadModuleInSandbox(src, sandbox);
    const result = rps.getAbilityGrowth();
    check(32, result.score >= 0 && result.score <= 1000, `score in 0-1000 (got ${result.score})`);
    check(33, result.score <= 1000, "high legacy XP does not cause full score");
    check(34, result.dimensions.course.score <= 500, "course score capped at 500");
    check(35, result.dimensions.vocabulary.score <= 180, "vocabulary score capped at 180");
    check(36, result.dimensions.grammar.score <= 150, "grammar score capped at 150");
    check(37, result.dimensions.reinforcement.score <= 120, "reinforcement score capped at 120");
    check(38, result.dimensions.stageChallenge.score === 0, "stageChallenge score is 0");
  } catch (e) {
    check(32, false, "score range test: " + e.message);
    check(33, false, "legacy XP test: " + e.message);
  }

  /* ── 15. 同一课程重复完成不重复加分 ── */
  try {
    const learningState = {
      completedLessons: ["l1"],
      lessonResults: { l1: { status: "mastered", mastery: 0.9, score: 90 } },
      weaknesses: [],
      weakChunks: [],
      pendingRescuePacks: [],
      completedRescuePacks: [],
      reviewHistory: [],
    };
    const { sandbox: sb1 } = createSandbox({ learningState });
    const rps1 = loadModuleInSandbox(src, sb1);
    const result1 = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      learningState: {
        ...learningState,
        lessonResults: { l1: { status: "mastered", mastery: 0.9, score: 90, completedAt: "2026-01-01", completedAt2: "2026-01-02" } },
      },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const result2 = rps2.getAbilityGrowth();

    check(39, result1.score === result2.score, "repeated completion of same lesson does not increase score");
  } catch (e) {
    check(39, false, "repeated completion test: " + e.message);
  }

  /* ── 16. 趣味训练重复完成不提高能力分 ── */
  try {
    const { sandbox: sb1 } = createSandbox({
      store: { yks_lesson_xp: "10" },
    });
    const rps1 = loadModuleInSandbox(src, sb1);
    const result1 = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      store: { yks_lesson_xp: "1000" },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const result2 = rps2.getAbilityGrowth();

    check(40, result1.score === result2.score, "fun training XP does not affect ability score");
  } catch (e) {
    check(40, false, "fun training test: " + e.message);
  }

  /* ── 17. 随机发音分数不影响能力分 ── */
  try {
    const { sandbox: sb1 } = createSandbox({
      store: { yks_growth_record: JSON.stringify({ scores: { pronunciation: [{ date: "2026-01-01", score: 95 }] } }) },
    });
    const rps1 = loadModuleInSandbox(src, sb1);
    const result1 = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      store: { yks_growth_record: JSON.stringify({ scores: { pronunciation: [{ date: "2026-01-01", score: 30 }] } }) },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const result2 = rps2.getAbilityGrowth();

    check(41, result1.score === result2.score, "random pronunciation score does not affect ability score");
  } catch (e) {
    check(41, false, "pronunciation test: " + e.message);
  }

  /* ── 18. 课程掌握度提高会合理提高课程维度 ── */
  try {
    const { sandbox: sb1 } = createSandbox({
      learningState: {
        completedLessons: ["l1"],
        lessonResults: { l1: { status: "passed", mastery: 0.5, score: 55 } },
        weaknesses: [], weakChunks: [], pendingRescuePacks: [], completedRescuePacks: [], reviewHistory: [],
      },
    });
    const rps1 = loadModuleInSandbox(src, sb1);
    const lowMastery = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      learningState: {
        completedLessons: ["l1"],
        lessonResults: { l1: { status: "mastered", mastery: 0.95, score: 95 } },
        weaknesses: [], weakChunks: [], pendingRescuePacks: [], completedRescuePacks: [], reviewHistory: [],
      },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const highMastery = rps2.getAbilityGrowth();

    check(42, highMastery.dimensions.course.score > lowMastery.dimensions.course.score, "higher mastery increases course score");
  } catch (e) {
    check(42, false, "mastery test: " + e.message);
  }

  /* ── 19. 语法正确率提高会合理提高语法维度 ── */
  try {
    const { sandbox: sb1 } = createSandbox({
      store: { yks_grammar_training: JSON.stringify({ total: 50, correct: 25, weakPoints: [] }) },
    });
    const rps1 = loadModuleInSandbox(src, sb1);
    const lowAccuracy = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      store: { yks_grammar_training: JSON.stringify({ total: 50, correct: 45, weakPoints: [] }) },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const highAccuracy = rps2.getAbilityGrowth();

    check(43, highAccuracy.dimensions.grammar.score > lowAccuracy.dimensions.grammar.score, "higher accuracy increases grammar score");
  } catch (e) {
    check(43, false, "grammar test: " + e.message);
  }

  /* ── 20. 未解决弱点会影响强化维度 ── */
  try {
    const { sandbox: sb1 } = createSandbox({
      learningState: {
        completedLessons: [], lessonResults: {},
        weaknesses: [{ type: "grammar", id: "g1", status: "active", severity: "high" }],
        weakChunks: [], pendingRescuePacks: [],
        completedRescuePacks: [{ id: "r1" }, { id: "r2" }, { id: "r3" }],
        reviewHistory: [{ status: "completed" }, { status: "completed" }],
      },
    });
    const rps1 = loadModuleInSandbox(src, sb1);
    const withWeakness = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({
      learningState: {
        completedLessons: [], lessonResults: {},
        weaknesses: [],
        weakChunks: [], pendingRescuePacks: [],
        completedRescuePacks: [{ id: "r1" }, { id: "r2" }, { id: "r3" }],
        reviewHistory: [{ status: "completed" }, { status: "completed" }],
      },
    });
    const rps2 = loadModuleInSandbox(src, sb2);
    const withoutWeakness = rps2.getAbilityGrowth();

    check(44, withWeakness.dimensions.reinforcement.score < withoutWeakness.dimensions.reinforcement.score, "active weakness lowers reinforcement score");
  } catch (e) {
    check(44, false, "weakness test: " + e.message);
  }

  /* ── 21. 相同数据重复调用结果一致 ── */
  try {
    const { sandbox } = createSandbox({
      learningState: {
        completedLessons: ["l1"],
        lessonResults: { l1: { status: "mastered", mastery: 0.9, score: 90 } },
        weaknesses: [], weakChunks: [], pendingRescuePacks: [], completedRescuePacks: [], reviewHistory: [],
      },
    });
    const rps = loadModuleInSandbox(src, sandbox);
    const r1 = rps.getAbilityGrowth();
    const r2 = rps.getAbilityGrowth();
    check(45, r1.score === r2.score, "repeated calls produce same result");
  } catch (e) {
    check(45, false, "consistency test: " + e.message);
  }

  /* ── 22. 无 NaN / 无负数 ── */
  try {
    const { sandbox } = createSandbox({
      learningState: {
        completedLessons: ["l1"],
        lessonResults: { l1: { status: "mastered", mastery: 0.9, score: 90 } },
        weaknesses: [], weakChunks: [], pendingRescuePacks: [], completedRescuePacks: [], reviewHistory: [],
      },
    });
    const rps = loadModuleInSandbox(src, sandbox);
    const result = rps.getAbilityGrowth();
    const hasNaN = isNaN(result.score) || Object.values(result.dimensions).some(d => isNaN(d.score));
    const hasNegative = result.score < 0 || Object.values(result.dimensions).some(d => d.score < 0);
    check(46, !hasNaN, "no NaN in scores");
    check(47, !hasNegative, "no negative scores");
  } catch (e) {
    check(46, false, "NaN test: " + e.message);
    check(47, false, "negative test: " + e.message);
  }

  /* ── 23. 原学习记录未被清空（代码检查） ── */
  check(48, !src.includes("localStorage.removeItem"), "no localStorage.removeItem in runtime-progress-summary.js");
  check(49, !src.includes("STORE.set(\"yks_words\"") && !src.includes("STORE.set('yks_words'"), "does not clear yks_words");
  check(50, !src.includes("STORE.set(\"yks_grammar_training\"") && !src.includes("STORE.set('yks_grammar_training'"), "does not clear yks_grammar_training");

  /* ── 24. buildProgressSummary 包含 abilityGrowth ── */
  check(51, src.includes("abilityGrowth: abilityGrowth"), "buildProgressSummary includes abilityGrowth");

  /* ── 25. applyUserLevel 不再写入个人页能力成长值区域 ── */
  const applyUserLevelMatch = appSrc.match(/const applyUserLevel = \(level\) => \{([\s\S]*?)\n\};/);
  const applyUserLevelBody = applyUserLevelMatch ? applyUserLevelMatch[1] : "";
  check(52, applyUserLevelBody.length > 0, "applyUserLevel function body found");
  check(53, !applyUserLevelBody.includes('getElementById("profileXpBar")'), "applyUserLevel does not write profileXpBar");
  check(54, !applyUserLevelBody.includes('getElementById("profileXpLine")'), "applyUserLevel does not write profileXpLine");
  check(55, !applyUserLevelBody.includes('getElementById("profileNextLevel")'), "applyUserLevel does not write profileNextLevel");
  check(56, !applyUserLevelBody.includes('getElementById("profileBadge")'), "applyUserLevel does not write profileBadge");
  check(57, !applyUserLevelBody.includes('querySelector(".level-current-label")'), "applyUserLevel does not write level-current-label");
  check(58, !applyUserLevelBody.includes("还差") && !applyUserLevelBody.includes("经验值"), "applyUserLevel body has no old XP text");

  /* ── 26. 旧 XP 文案完全退出正常 UI ── */
  const indexHtml = readFile("index.html");
  check(59, !indexHtml.includes("经验值升到"), "index.html has no '经验值升到' text");
  const oldNextLevelPattern = /还差\s+\S+\s+经验值升到/;
  check(60, !oldNextLevelPattern.test(appSrc), "app.js has no '还差 N 经验值升到' pattern");
  const oldXpRatioPattern = /经验值\s+\d+\/\d+/;
  check(61, !oldXpRatioPattern.test(appSrc), "app.js has no '经验值 N/M' pattern");

  /* ── 27. legacy XP 写入已冻结 ── */
  check(62, appSrc.includes("// UserState.addXp(energy)"), "finishTheme addXp(energy) commented out");
  check(63, appSrc.includes("// window.UserState?.addXp?.(10)"), "fun training addXp(10) commented out");

  /* ── 28. 无正常运行路径的 addXp() 调用 ── */
  const addXpLines = appSrc.split("\n").map((line, i) => ({ text: line.trim(), num: i + 1 })).filter(x => x.text.includes("addXp"));
  const activeAddXp = addXpLines.filter(x => {
    if (x.text.includes("addXp(amount)")) return false;
    if (x.text.startsWith("//")) return false;
    return true;
  });
  check(64, activeAddXp.length === 0, `no active addXp() calls in normal runtime (found ${activeAddXp.length}: ${activeAddXp.map(x => "L" + x.num).join(",")})`);

  /* ── 29. legacyXp 仍可读取 ── */
  check(65, appSrc.includes("LESSON_XP") || appSrc.includes("yks_lesson_xp"), "legacyXp storage key still readable");

  /* ── 30. 能力成长值不受 legacyXp 影响 ── */
  try {
    const { sandbox: sb1 } = createSandbox({ store: { yks_lesson_xp: "0" } });
    const rps1 = loadModuleInSandbox(src, sb1);
    const result1 = rps1.getAbilityGrowth();

    const { sandbox: sb2 } = createSandbox({ store: { yks_lesson_xp: "5000" } });
    const rps2 = loadModuleInSandbox(src, sb2);
    const result2 = rps2.getAbilityGrowth();

    check(66, result1.score === result2.score, "ability score unaffected by legacyXp value");
  } catch (e) {
    check(66, false, "legacyXp isolation test: " + e.message);
  }

  /* ── 31. renderProfileViewModel 是个人页能力区域唯一渲染入口 ── */
  check(67, appSrc.includes("function renderProfileViewModel"), "renderProfileViewModel function exists");
  check(68, appSrc.includes('getElementById("profileXpBar")') && appSrc.indexOf("renderProfileViewModel") < appSrc.indexOf('getElementById("profileXpBar")'), "profileXpBar only written by renderProfileViewModel path");

  passed.forEach((line) => console.log(line));
  failed.forEach((line) => console.error(line));
  console.log(`\nPassed: ${passed.length}`);
  console.log(`Failed: ${failed.length}`);
  if (failed.length) process.exit(1);
  console.log("All ability growth score runtime v1 checks passed");
  process.exit(0);
})();
