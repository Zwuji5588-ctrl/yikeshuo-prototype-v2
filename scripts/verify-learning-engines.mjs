// @ts-check
/**
 * 五引擎自动化回归验证脚本（无依赖、无测试框架）。
 *
 * 用途：新增/改动课程前后，跑一遍这条命令，确认五个学习引擎 +
 * LearningState 的核心闭环还在正常工作。
 *
 *   node scripts/verify-learning-engines.mjs
 *
 * 设计要点（兼容要求）：
 * - 不引入 jest/vitest/mocha，不改 package.json。
 * - 引擎源码是挂在 window 上的浏览器 IIFE，这里用 global.window = globalThis
 *   让它们在 Node 里正常挂载。
 * - window.STORE（Stage/Reinforcement 用的 localStorage 封装）和
 *   window.localStorage（LearningState 用的）都不存在于 Node，用内存 fallback 模拟，
 *   不能报错。
 * - 不影响浏览器运行：本脚本只在 Node 中执行，不修改任何引擎源码。
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const sourceDir = path.join(repoRoot, "js");

// ────────────────────────────────────────────────────────────────────────────
// 1) 浏览器环境模拟：window / window.localStorage / window.STORE
// ────────────────────────────────────────────────────────────────────────────
// 全部引擎引用 window.XXX，把 global.window 指向 globalThis，让 IIFE 把引擎挂上来。
global.window = globalThis;

// 内存 localStorage：LearningState 会探测可用性后读写。
const memoryStore = new Map();
global.window.localStorage = {
  getItem(key) {
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  },
  setItem(key, value) {
    memoryStore.set(key, String(value));
  },
  removeItem(key) {
    memoryStore.delete(key);
  },
  clear() {
    memoryStore.clear();
  },
};

// window.STORE：StageEngine / ReinforcementEngine 用 getJSON/setJSON 读写状态。
// 与浏览器版 js/store.js 行为一致：get 失败返回 fallback（默认 {}），set 序列化 JSON。
global.window.STORE = {
  getJSON(key, fallback = {}) {
    try {
      const raw = memoryStore.has(key) ? memoryStore.get(key) : null;
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, value) {
    try {
      memoryStore.set(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

// ────────────────────────────────────────────────────────────────────────────
// 2) 按依赖顺序加载引擎源码（IIFE 会挂到 window 上）
// ────────────────────────────────────────────────────────────────────────────
// 顺序很重要：被依赖的先加载。
const ENGINE_FILES = [
  "data/pre-a1-001-microtasks.js",
  "domain/course-content/pre-a1-content.js",
  "domain/course-content/course-content-domain.js",
  "data/mvp-learning-data.js", // window.MvpLearningData（数据源，最先）
  "engines/assessment-engine.js", // window.AssessmentEngine（被 CourseEngine 依赖）
  "engines/course-engine.js", // window.CourseEngine
  "domain/memory/memory-item-identity.js",
  "domain/memory/vocabulary-memory-read-model.js",
  "domain/memory/vocabulary-memory-consumer-projection.js",
  "engines/reinforcement-engine.js", // window.ReinforcementEngine
  "engines/stage-engine.js", // window.StageEngine（依赖 ReinforcementEngine/MvpLearningData）
  "engines/learning-state.js", // window.LearningState
  "engines/practice-engine.js", // window.PracticeEngine（依赖 ReinforcementEngine/LearningState）
];

for (const rel of ENGINE_FILES) {
  const file = path.join(sourceDir, rel);
  const code = readFileSync(file, "utf8");
  // 引擎源码是自执行函数，直接在当前作用域 eval 即可把 window.XXX 挂上。
  // eslint-disable-next-line no-eval
  eval(code);
}

// 便捷引用
const {
  MvpLearningData,
  AssessmentEngine,
  CourseEngine,
  ReinforcementEngine,
  StageEngine,
  LearningState,
  PracticeEngine,
} = global.window;

function buildVocabularyProjection(memoryItems, legacyWords = {}) {
  return global.window.VocabularyMemoryConsumerProjection.buildVocabularyMemoryConsumerProjection({
    memoryItems,
    legacyWords,
    now: "2026-07-16T12:00:00.000Z",
  });
}

// ────────────────────────────────────────────────────────────────────────────
// 3) 极简断言工具（不依赖任何测试框架）
// ────────────────────────────────────────────────────────────────────────────
let failures = 0;

/**
 * @param {boolean} cond
 * @param {string} desc
 * @param {() => unknown} [actual]
 */
function ok(cond, desc, actual) {
  if (cond) return;
  failures += 1;
  const detail = actual ? ` | actual=${JSON.stringify(actual())}` : "";
  console.error(`❌ ${desc}${detail}`);
}

/** @param {unknown} arr */
function asStringArray(arr) {
  return Array.isArray(arr) ? arr.map(String) : [];
}
/** @param {unknown} arr @param {string} v */
function includesValue(arr, v) {
  return Array.isArray(arr) && arr.some((x) => String(x) === v);
}

// ────────────────────────────────────────────────────────────────────────────
// 辅助：跑一节课到 scene_output 再 complete()
// 每个 lessonSteps 流程固定为 warmup→goal_scene→chunk_breakdown→shadowing
// →substitution→scene_output→settlement；只有 scene_output 需要 payload。
// ────────────────────────────────────────────────────────────────────────────
/**
 * @param {string} lessonId
 * @param {string} userInputText  scene_output 的输入文本
 * @param {{name?: string}} [opts]
 */
function runLesson(lessonId, userInputText, opts = {}) {
  CourseEngine.startLesson(lessonId);
  // shadowing：给个合规的跟读文本，保证 step 为 passed
  const shadowText =
    lessonId === "pre-a1-002"
      ? "Nice to meet you."
      : lessonId === "pre-a1-003"
        ? "I like coffee."
        : lessonId === "pre-a1-004"
          ? "I want coffee."
          : lessonId === "pre-a1-005"
            ? "Thank you."
            : "Hello, I'm Zhang.";
  CourseEngine.submitStep("shadowing", { userInputText: shadowText });
  // substitution：给个名字（002/003 无 name 字段也没关系，引擎会兜底）
  CourseEngine.submitStep("substitution", { name: opts.name || "Li" });
  CourseEngine.submitStep("scene_output", { userInputText });
  const complete = CourseEngine.complete();
  return complete;
}

// ────────────────────────────────────────────────────────────────────────────
// 4) 各引擎路径验证
// ────────────────────────────────────────────────────────────────────────────

// ── 一、第一课路径 pre-a1-001 ───────────────────────────────────────────────
{
  // 1) 合格输入 → passed/mastered，nextLessonId → pre-a1-002
  const r = runLesson("pre-a1-001", "Hello, I'm Zhang.");
  ok(
    ["passed", "mastered"].includes(r.completionStatus),
    "pre-a1-001 'Hello, I'm Zhang.' status passed/mastered",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-002",
    "pre-a1-001 nextLessonId == pre-a1-002",
    () => r.nextRecommendationSignal?.targetLessonId,
  );
}
{
  // 2) 部分输入 'Hello' → partial，weakChunks 含 chunk_im，rescuePackId 指向 im
  const r = runLesson("pre-a1-001", "Hello");
  ok(
    r.completionStatus === "partial",
    "pre-a1-001 'Hello' status partial",
    () => r.completionStatus,
  );
  ok(
    includesValue(r.weakChunks, "chunk_im"),
    "pre-a1-001 'Hello' weakChunks includes chunk_im",
    () => r.weakChunks,
  );
  ok(
    r.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_001_im",
    "pre-a1-001 rescuePackId == rescue_pack_pre_a1_001_im",
    () => r.nextRecommendationSignal?.targetPracticeId,
  );
}
console.log("✅ StageEngine paths passed");

// ── 二、第二课路径 pre-a1-002 ───────────────────────────────────────────────
{
  const r = runLesson("pre-a1-002", "Nice to meet you.");
  ok(
    ["passed", "mastered"].includes(r.completionStatus),
    "pre-a1-002 'Nice to meet you.' status passed/mastered",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-003",
    "pre-a1-002 nextLessonId == pre-a1-003",
    () => r.nextRecommendationSignal?.targetLessonId,
  );
}
{
  const r = runLesson("pre-a1-002", "nice");
  ok(
    r.completionStatus === "partial",
    "pre-a1-002 'nice' status partial",
    () => r.completionStatus,
  );
  ok(
    includesValue(r.weakChunks, "chunk_nice_to_meet_you"),
    "pre-a1-002 'nice' weakChunks includes chunk_nice_to_meet_you",
    () => r.weakChunks,
  );
  ok(
    r.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_002_nice_to_meet_you",
    "pre-a1-002 rescuePackId == rescue_pack_pre_a1_002_nice_to_meet_you",
    () => r.nextRecommendationSignal?.targetPracticeId,
  );
}
console.log("✅ CourseEngine paths passed");

// ── 三、第三课路径 pre-a1-003 ───────────────────────────────────────────────
{
  const r = runLesson("pre-a1-003", "I like coffee.");
  ok(
    ["passed", "mastered"].includes(r.completionStatus),
    "pre-a1-003 'I like coffee.' status passed/mastered",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-004",
    "pre-a1-003 nextLessonId == pre-a1-004",
    () => r.nextRecommendationSignal?.targetLessonId,
  );
}
{
  const r = runLesson("pre-a1-003", "like");
  ok(
    r.completionStatus === "partial",
    "pre-a1-003 'like' status partial",
    () => r.completionStatus,
  );
  ok(
    includesValue(r.weakChunks, "chunk_i_like"),
    "pre-a1-003 'like' weakChunks includes chunk_i_like",
    () => r.weakChunks,
  );
  ok(
    r.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_003_i_like",
    "pre-a1-003 rescuePackId == rescue_pack_pre_a1_003_i_like",
    () => r.nextRecommendationSignal?.targetPracticeId,
  );
}
console.log("✅ AssessmentEngine paths passed");

// ── 三点五、第四课路径 pre-a1-004 ─────────────────────────────────────────
{
  // 1) 合格输入 'I want coffee.' → passed/mastered，nextLessonId → pre-a1-005
  const r = runLesson("pre-a1-004", "I want coffee.");
  ok(
    ["passed", "mastered"].includes(r.completionStatus),
    "pre-a1-004 'I want coffee.' status passed/mastered",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-005",
    "pre-a1-004 nextLessonId == pre-a1-005",
    () => r.nextRecommendationSignal?.targetLessonId,
  );
}
{
  // 2) 部分输入 'want' → partial，weakChunks 含 chunk_i_want，rescuePackId 指向 i_want
  const r = runLesson("pre-a1-004", "want");
  ok(
    r.completionStatus === "partial",
    "pre-a1-004 'want' status partial",
    () => r.completionStatus,
  );
  ok(
    includesValue(r.weakChunks, "chunk_i_want"),
    "pre-a1-004 'want' weakChunks includes chunk_i_want",
    () => r.weakChunks,
  );
  ok(
    r.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_004_i_want",
    "pre-a1-004 rescuePackId == rescue_pack_pre_a1_004_i_want",
    () => r.nextRecommendationSignal?.targetPracticeId,
  );
}
console.log("✅ pre-a1-004 paths passed");

// ── 四点五、第五课路径 pre-a1-005 ─────────────────────────────────────────
{
  // 1) 合格输入 'Thank you.' → passed/mastered，nextLessonId → pre-a1-006
  const r = runLesson("pre-a1-005", "Thank you.");
  ok(
    ["passed", "mastered"].includes(r.completionStatus),
    "pre-a1-005 'Thank you.' status passed/mastered",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-006",
    "pre-a1-005 nextLessonId == pre-a1-006",
    () => r.nextRecommendationSignal?.targetLessonId,
  );
}
{
  // 2) 部分输入 'thank' → partial，weakChunks 含 chunk_thank_you，rescuePackId 指向 thank_you
  const r = runLesson("pre-a1-005", "thank");
  ok(
    r.completionStatus === "partial",
    "pre-a1-005 'thank' status partial",
    () => r.completionStatus,
  );
  ok(
    includesValue(r.weakChunks, "chunk_thank_you"),
    "pre-a1-005 'thank' weakChunks includes chunk_thank_you",
    () => r.weakChunks,
  );
  ok(
    r.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_005_thank_you",
    "pre-a1-005 rescuePackId == rescue_pack_pre_a1_005_thank_you",
    () => r.nextRecommendationSignal?.targetPracticeId,
  );
}
console.log("✅ pre-a1-005 paths passed");

// ── 三点六、AssessmentEngine 结构化评测结果 ───────────────────────────────
// 验证 CourseEngine.complete() 输出包含新字段：status / score / mastery / feedback / nextAction
// 同时保持老字段兼容：completionStatus / weakChunks / nextRecommendationSignal.targetLessonId / targetPracticeId
{
  // 1) pre-a1-004 输入 'I want coffee.' → passed/mastered
  const r = runLesson("pre-a1-004", "I want coffee.");
  ok(
    ["passed", "mastered"].includes(r.status),
    "pre-a1-004 'I want coffee.' structured status passed/mastered",
    () => r.status,
  );
  ok(
    typeof r.score === "number" && r.score >= 75,
    "pre-a1-004 passed: score >= 75",
    () => r.score,
  );
  ok(
    typeof r.mastery === "number" && r.mastery >= 0.75,
    "pre-a1-004 passed: mastery >= 0.75",
    () => r.mastery,
  );
  ok(
    r.nextAction === "go_next_lesson",
    "pre-a1-004 passed: nextAction go_next_lesson",
    () => r.nextAction,
  );
  ok(
    r.targetLessonId === "pre-a1-005",
    "pre-a1-004 passed: targetLessonId pre-a1-005",
    () => r.targetLessonId,
  );
  ok(
    !r.weakChunks || r.weakChunks.length === 0,
    "pre-a1-004 passed: weakChunks empty",
    () => r.weakChunks,
  );
  ok(
    r.feedback && typeof r.feedback.title === "string",
    "pre-a1-004 passed: feedback.title exists",
    () => r.feedback,
  );
  // 老字段兼容
  ok(
    r.completionStatus === r.status,
    "pre-a1-004 passed: completionStatus == status (backward compat)",
    () => r.completionStatus,
  );
  ok(
    r.nextRecommendationSignal?.targetLessonId === "pre-a1-005",
    "pre-a1-004 passed: nextRecommendationSignal.targetLessonId still works",
    () => r.nextRecommendationSignal?.targetLessonId,
  );

  // 2) pre-a1-004 输入 'want' → partial
  const r2 = runLesson("pre-a1-004", "want");
  ok(
    r2.status === "partial",
    "pre-a1-004 'want' structured status partial",
    () => r2.status,
  );
  ok(
    typeof r2.score === "number" && r2.score >= 40 && r2.score <= 74,
    "pre-a1-004 partial: score in 40-74",
    () => r2.score,
  );
  ok(
    typeof r2.mastery === "number" && r2.mastery >= 0.4 && r2.mastery <= 0.74,
    "pre-a1-004 partial: mastery in 0.4-0.74",
    () => r2.mastery,
  );
  ok(
    r2.nextAction === "go_rescue_pack",
    "pre-a1-004 partial: nextAction go_rescue_pack",
    () => r2.nextAction,
  );
  ok(
    r2.targetPracticeId === "rescue_pack_pre_a1_004_i_want",
    "pre-a1-004 partial: targetPracticeId rescue_pack_pre_a1_004_i_want",
    () => r2.targetPracticeId,
  );
  ok(
    includesValue(r2.weakChunks, "chunk_i_want"),
    "pre-a1-004 partial: weakChunks includes chunk_i_want",
    () => r2.weakChunks,
  );
  ok(
    r2.feedback && typeof r.feedback.message === "string",
    "pre-a1-004 partial: feedback exists",
    () => r2.feedback,
  );

  // 3) pre-a1-005 输入 'Thank you.' → passed/mastered
  const r3 = runLesson("pre-a1-005", "Thank you.");
  ok(
    ["passed", "mastered"].includes(r3.status),
    "pre-a1-005 'Thank you.' structured status passed/mastered",
    () => r3.status,
  );
  ok(
    typeof r3.score === "number" && r3.score >= 75,
    "pre-a1-005 passed: score >= 75",
    () => r3.score,
  );
  ok(
    r3.nextAction === "go_next_lesson",
    "pre-a1-005 passed: nextAction go_next_lesson",
    () => r3.nextAction,
  );
  ok(
    r3.targetLessonId === "pre-a1-006",
    "pre-a1-005 passed: targetLessonId pre-a1-006",
    () => r3.targetLessonId,
  );

  // 4) pre-a1-005 输入 'thank' → partial
  const r4 = runLesson("pre-a1-005", "thank");
  ok(
    r4.status === "partial",
    "pre-a1-005 'thank' structured status partial",
    () => r4.status,
  );
  ok(
    r4.nextAction === "go_rescue_pack",
    "pre-a1-005 partial: nextAction go_rescue_pack",
    () => r4.nextAction,
  );
  ok(
    r4.targetPracticeId === "rescue_pack_pre_a1_005_thank_you",
    "pre-a1-005 partial: targetPracticeId rescue_pack_pre_a1_005_thank_you",
    () => r4.targetPracticeId,
  );
  ok(
    includesValue(r4.weakChunks, "chunk_thank_you"),
    "pre-a1-005 partial: weakChunks includes chunk_thank_you",
    () => r4.weakChunks,
  );
  ok(
    r4.feedback && typeof r4.feedback.title === "string",
    "pre-a1-005 partial: feedback exists",
    () => r4.feedback,
  );

  // 5) AssessmentEngine.evaluate 直接调用也带结构化字段
  const direct = AssessmentEngine.evaluate({
    lessonId: "pre-a1-004",
    userInputText: "I want coffee.",
    expectedChunks: ["chunk_i_want"],
    stepId: "scene_output",
  });
  ok(
    direct.status === "passed",
    "AssessmentEngine.evaluate direct: status passed",
    () => direct.status,
  );
  ok(
    typeof direct.score === "number" && direct.score >= 75,
    "AssessmentEngine.evaluate direct: score >= 75",
    () => direct.score,
  );
  ok(
    typeof direct.mastery === "number",
    "AssessmentEngine.evaluate direct: mastery is number",
    () => direct.mastery,
  );
  ok(
    direct.feedback && typeof direct.feedback.title === "string",
    "AssessmentEngine.evaluate direct: feedback exists",
    () => direct.feedback,
  );
  // 老字段仍可用
  ok(
    direct.recallPassed === true,
    "AssessmentEngine.evaluate direct: recallPassed still works (backward compat)",
    () => direct.recallPassed,
  );
  ok(
    typeof direct.feedbackText === "string",
    "AssessmentEngine.evaluate direct: feedbackText still works (backward compat)",
    () => direct.feedbackText,
  );
}
console.log("✅ AssessmentEngine structured result passed");

// ── 三点五、AssessmentEngine 更细弱点分类 MVP ────────────────────────────
// 验证 weaknesses 结构：passed → []；partial → expression(medium) + 附带(low)；failed → expression(high) + 附带(low)
// 覆盖 pre-a1-005 (chunk_thank_you: expression/pronunciation/vocabulary) 和 pre-a1-004 (chunk_i_want: expression/grammar)
{
  const REQUIRED_WEAKNESS_FIELDS = [
    "type", "id", "label", "severity",
    "source", "relatedLessonId", "relatedChunkId", "recommendationType"
  ];

  function checkWeaknessFields(w, label) {
    for (const f of REQUIRED_WEAKNESS_FIELDS) {
      ok(w && typeof w === "object" && f in w, `${label}: has field ${f}`, () => w?.[f]);
    }
  }

  function findWeaknessByType(weaknesses, type) {
    return weaknesses.find((w) => w.type === type);
  }

  // 1) pre-a1-005 passed → weaknesses = []
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "Thank you." });
    ok(
      (result.status === "passed" || result.status === "mastered") && Array.isArray(result.weaknesses) && result.weaknesses.length === 0,
      "weakness 1: pre-a1-005 passed → weaknesses empty",
      () => ({ status: result.status, weaknessesLen: result.weaknesses?.length }),
    );
    ok(Array.isArray(result.weakChunks) && result.weakChunks.length === 0, "weakness 1: weakChunks still empty (compat)", () => result.weakChunks);
  }

  // 2) pre-a1-005 partial (输入 "thank") → Evidence Attribution Policy v1：只有 expression weakness
  //    文本缺词不能自动推断 pronunciation / vocabulary / grammar
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "thank" });
    ok(result.status === "partial", "weakness 2: pre-a1-005 partial status", () => result.status);
    ok(Array.isArray(result.weakChunks) && result.weakChunks.includes("chunk_thank_you"), "weakness 2: weakChunks has chunk_thank_you", () => result.weakChunks);
    ok(Array.isArray(result.weaknesses) && result.weaknesses.length >= 1, "weakness 2: at least 1 weakness (expression only)", () => result.weaknesses?.length);

    const expr = findWeaknessByType(result.weaknesses, "expression");
    ok(Boolean(expr), "weakness 2: expression weakness exists", () => result.weaknesses.map((w) => w.type));
    ok(expr?.id === "chunk_thank_you", "weakness 2: expression id chunk_thank_you", () => expr?.id);
    ok(expr?.severity === "medium", "weakness 2: expression severity medium", () => expr?.severity);
    ok(expr?.recommendationType === "light_review", "weakness 2: expression recommendationType light_review", () => expr?.recommendationType);
    ok(expr?.relatedLessonId === "pre-a1-005", "weakness 2: expression relatedLessonId", () => expr?.relatedLessonId);
    ok(expr?.relatedChunkId === "chunk_thank_you", "weakness 2: expression relatedChunkId", () => expr?.relatedChunkId);
    ok(expr?.source === "course_output", "weakness 2: expression source", () => expr?.source);
    checkWeaknessFields(expr, "weakness 2 expression");

    // Evidence Attribution Policy v1：文本输入不得自动生成 pronunciation / vocabulary / grammar weakness
    ok(!findWeaknessByType(result.weaknesses, "pronunciation"), "weakness 2: no pronunciation weakness (text cannot infer pronunciation)", () => result.weaknesses.map((w) => w.type));
    ok(!findWeaknessByType(result.weaknesses, "vocabulary"), "weakness 2: no vocabulary weakness (text cannot infer vocabulary)", () => result.weaknesses.map((w) => w.type));
    ok(!findWeaknessByType(result.weaknesses, "grammar"), "weakness 2: no grammar weakness (text cannot infer grammar)", () => result.weaknesses.map((w) => w.type));
  }

  // 3) pre-a1-004 partial (输入 "want") → Evidence Attribution Policy v1：只有 expression weakness
  //    文本缺词不能自动推断 grammar
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-004", userInputText: "want" });
    ok(result.status === "partial", "weakness 3: pre-a1-004 partial status", () => result.status);
    ok(Array.isArray(result.weakChunks) && result.weakChunks.includes("chunk_i_want"), "weakness 3: weakChunks has chunk_i_want", () => result.weakChunks);
    ok(Array.isArray(result.weaknesses) && result.weaknesses.length >= 1, "weakness 3: at least 1 weakness (expression only)", () => result.weaknesses?.length);

    const expr = findWeaknessByType(result.weaknesses, "expression");
    ok(Boolean(expr), "weakness 3: expression weakness exists", () => result.weaknesses.map((w) => w.type));
    ok(expr?.id === "chunk_i_want", "weakness 3: expression id chunk_i_want", () => expr?.id);
    ok(expr?.severity === "medium", "weakness 3: expression severity medium", () => expr?.severity);
    ok(expr?.recommendationType === "light_review", "weakness 3: expression recommendationType light_review", () => expr?.recommendationType);
    checkWeaknessFields(expr, "weakness 3 expression");

    // Evidence Attribution Policy v1：文本输入不得自动生成 grammar / pronunciation / vocabulary weakness
    ok(!findWeaknessByType(result.weaknesses, "grammar"), "weakness 3: no grammar weakness (text cannot infer grammar)", () => result.weaknesses.map((w) => w.type));
    ok(!findWeaknessByType(result.weaknesses, "pronunciation"), "weakness 3: no pronunciation for chunk_i_want", () => result.weaknesses.map((w) => w.type));
    ok(!findWeaknessByType(result.weaknesses, "vocabulary"), "weakness 3: no vocabulary for chunk_i_want", () => result.weaknesses.map((w) => w.type));
  }

  // 4) failed (输入空) → expression severity=high
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "" });
    ok(result.status === "failed", "weakness 4: pre-a1-005 failed status", () => result.status);
    ok(Array.isArray(result.weaknesses) && result.weaknesses.length >= 1, "weakness 4: at least 1 weakness", () => result.weaknesses?.length);

    const expr = findWeaknessByType(result.weaknesses, "expression");
    ok(Boolean(expr), "weakness 4: expression weakness exists", () => result.weaknesses.map((w) => w.type));
    ok(expr?.severity === "high", "weakness 4: expression severity high", () => expr?.severity);
    ok(expr?.relatedChunkId === "chunk_thank_you", "weakness 4: expression relatedChunkId", () => expr?.relatedChunkId);
    checkWeaknessFields(expr, "weakness 4 expression");
  }

  // 5) 老字段兼容：weakChunks / feedback / score / mastery / nextAction / targetLessonId / targetPracticeId 仍存在
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "thank" });
    ok(typeof result.status === "string", "weakness 5: status exists (compat)", () => result.status);
    ok(typeof result.score === "number", "weakness 5: score exists (compat)", () => result.score);
    ok(typeof result.mastery === "number", "weakness 5: mastery exists (compat)", () => result.mastery);
    ok(Array.isArray(result.weakChunks), "weakness 5: weakChunks exists (compat)", () => result.weakChunks);
    ok(result.feedback && typeof result.feedback === "object", "weakness 5: feedback exists (compat)", () => result.feedback);
    ok(typeof result.nextAction === "string", "weakness 5: nextAction exists (compat)", () => result.nextAction);
    ok("targetLessonId" in result, "weakness 5: targetLessonId exists (compat)", () => result.targetLessonId);
    ok("targetPracticeId" in result, "weakness 5: targetPracticeId exists (compat)", () => result.targetPracticeId);
  }

  // 6) buildWeaknesses 独立调用：passed → []
  {
    const empty = AssessmentEngine.buildWeaknesses({ lessonId: "pre-a1-005", status: "passed", weakChunks: ["chunk_thank_you"] });
    ok(Array.isArray(empty) && empty.length === 0, "weakness 6: buildWeaknesses passed → []", () => empty);
    const mastered = AssessmentEngine.buildWeaknesses({ lessonId: "pre-a1-005", status: "mastered", weakChunks: ["chunk_thank_you"] });
    ok(Array.isArray(mastered) && mastered.length === 0, "weakness 6: buildWeaknesses mastered → []", () => mastered);
  }
}
console.log("✅ AssessmentEngine weakness classification passed");

// ── 四、强化任务路径 ReinforcementEngine ───────────────────────────────────
// 验证五个 rescue_pack 都存在并能 complete；第三课强化输入 'I like coffee.'
// 预期 status passed/reinforced，完成后推荐 pre-a1-004。
for (const taskId of [
  "rescue_pack_pre_a1_001_im",
  "rescue_pack_pre_a1_002_nice_to_meet_you",
  "rescue_pack_pre_a1_003_i_like",
  "rescue_pack_pre_a1_004_i_want",
  "rescue_pack_pre_a1_005_thank_you",
]) {
  const task = MvpLearningData.getTask(taskId);
  ok(Boolean(task), `${taskId} exists in MvpLearningData`, () => task);
}
{
  // 第三课强化：完整输入
  const task = MvpLearningData.getTask("rescue_pack_pre_a1_003_i_like");
  PracticeEngine.startPractice(task);
  PracticeEngine.submitStep("fill_like", { choice: "like" }); // 补全 I like...
  PracticeEngine.submitStep("repeat_phrase", {}); // 跟读
  PracticeEngine.submitStep("combined_output", { userInputText: "I like coffee." }); // 合成输出
  const pr = PracticeEngine.complete();
  ok(
    ["passed", "reinforced"].includes(pr.status),
    "rescue_pack_pre_a1_003_i_like 'I like coffee.' status passed/reinforced",
    () => pr.status,
  );
  ok(
    includesValue(pr.resolvedWeakChunks, "chunk_i_like"),
    "rescue_pack_pre_a1_003_i_like resolvedWeakChunks includes chunk_i_like",
    () => pr.resolvedWeakChunks,
  );
}
{
  // 第四课强化：完整输入 'I want coffee.' → reinforced，resolvedWeakChunks 含 chunk_i_want
  const task = MvpLearningData.getTask("rescue_pack_pre_a1_004_i_want");
  PracticeEngine.startPractice(task);
  PracticeEngine.submitStep("fill_want", { choice: "want" }); // 补全 I want...
  PracticeEngine.submitStep("repeat_phrase", {}); // 跟读
  PracticeEngine.submitStep("combined_output", { userInputText: "I want coffee." }); // 合成输出
  const pr = PracticeEngine.complete();
  ok(
    ["passed", "reinforced"].includes(pr.status),
    "rescue_pack_pre_a1_004_i_want 'I want coffee.' status passed/reinforced",
    () => pr.status,
  );
  ok(
    includesValue(pr.resolvedWeakChunks, "chunk_i_want"),
    "rescue_pack_pre_a1_004_i_want resolvedWeakChunks includes chunk_i_want",
    () => pr.resolvedWeakChunks,
  );
}
{
  // 第五课强化：完整输入 'Thank you.' → reinforced，resolvedWeakChunks 含 chunk_thank_you
  const task = MvpLearningData.getTask("rescue_pack_pre_a1_005_thank_you");
  PracticeEngine.startPractice(task);
  PracticeEngine.submitStep("fill_thank", { choice: "Thank" }); // 补全 Thank you
  PracticeEngine.submitStep("repeat_phrase", {}); // 跟读
  PracticeEngine.submitStep("combined_output", { userInputText: "Thank you." }); // 合成输出
  const pr = PracticeEngine.complete();
  ok(
    ["passed", "reinforced"].includes(pr.status),
    "rescue_pack_pre_a1_005_thank_you 'Thank you.' status passed/reinforced",
    () => pr.status,
  );
  ok(
    includesValue(pr.resolvedWeakChunks, "chunk_thank_you"),
    "rescue_pack_pre_a1_005_thank_you resolvedWeakChunks includes chunk_thank_you",
    () => pr.resolvedWeakChunks,
  );
}
console.log("✅ ReinforcementEngine paths passed");

// ── 四点五、ReinforcementEngine 调度字段 MVP ──────────────────────────────
// 验证 rescue_pack / light_review 任务包含 dueAt / nextReviewAt / priority / attemptCount / lastPracticedAt / createdAt / updatedAt
{
  const SCHEDULING_FIELDS = ["dueAt", "nextReviewAt", "priority", "attemptCount", "lastPracticedAt", "createdAt", "updatedAt"];

  function checkSchedulingFields(task, label) {
    for (const f of SCHEDULING_FIELDS) {
      ok(task && typeof task === "object" && f in task, `${label}: has field ${f}`, () => task?.[f]);
    }
  }

  function isISO(v) {
    if (typeof v !== "string" || v.length === 0) return false;
    const t = Date.parse(v);
    return !Number.isNaN(t);
  }

  // 1) rescue_pack task 字段完整（pre-a1-005 thank_you）
  {
    const task = ReinforcementEngine.generateTask({ lessonId: "pre-a1-005", completionStatus: "partial" });
    ok(Boolean(task), "sched 1: rescue_pack task exists", () => task);
    ok(task?.type === "rescue_pack", "sched 1: type rescue_pack", () => task?.type);
    ok(task?.taskId === "rescue_pack_pre_a1_005_thank_you", "sched 1: taskId", () => task?.taskId);
    checkSchedulingFields(task, "sched 1 rescue_pack");
    ok(task?.priority === 100, "sched 1: priority 100", () => task?.priority);
    ok(task?.attemptCount === 0, "sched 1: attemptCount 0", () => task?.attemptCount);
    ok(task?.lastPracticedAt === null, "sched 1: lastPracticedAt null", () => task?.lastPracticedAt);
    ok(isISO(task?.dueAt), "sched 1: dueAt ISO", () => task?.dueAt);
    ok(isISO(task?.nextReviewAt), "sched 1: nextReviewAt ISO", () => task?.nextReviewAt);
    ok(isISO(task?.createdAt), "sched 1: createdAt ISO", () => task?.createdAt);
    ok(isISO(task?.updatedAt), "sched 1: updatedAt ISO", () => task?.updatedAt);
    // 旧字段保留
    ok(task?.title === "Thank you 强化", "sched 1: title preserved", () => task?.title);
    ok(Array.isArray(task?.targetChunkIds) && task?.targetChunkIds.includes("chunk_thank_you"), "sched 1: targetChunkIds preserved", () => task?.targetChunkIds);
    ok(task?.sourceLessonId === "pre-a1-005", "sched 1: sourceLessonId preserved", () => task?.sourceLessonId);
  }

  // 2) light_review task 字段完整（chunk_thank_you）
  {
    const task = ReinforcementEngine.createLightReviewTask({ chunkId: "chunk_thank_you" });
    ok(Boolean(task), "sched 2: light_review task exists", () => task);
    ok(task?.type === "light_review", "sched 2: type light_review", () => task?.type);
    ok(task?.id === "light_review_chunk_thank_you", "sched 2: id", () => task?.id);
    checkSchedulingFields(task, "sched 2 light_review");
    ok(task?.priority === 80, "sched 2: priority 80", () => task?.priority);
    ok(task?.attemptCount === 0, "sched 2: attemptCount 0", () => task?.attemptCount);
    ok(task?.lastPracticedAt === null, "sched 2: lastPracticedAt null", () => task?.lastPracticedAt);
    ok(isISO(task?.dueAt), "sched 2: dueAt ISO", () => task?.dueAt);
    ok(isISO(task?.nextReviewAt), "sched 2: nextReviewAt ISO", () => task?.nextReviewAt);
    ok(isISO(task?.createdAt), "sched 2: createdAt ISO", () => task?.createdAt);
    ok(isISO(task?.updatedAt), "sched 2: updatedAt ISO", () => task?.updatedAt);
    // 2 步流程不变
    ok(Array.isArray(task?.steps) && task?.steps.length === 2, "sched 2: steps.length 2", () => task?.steps?.length);
    ok(task?.steps?.[0]?.id === "lr_recall", "sched 2: step1 lr_recall", () => task?.steps?.[0]?.id);
    ok(task?.steps?.[1]?.id === "lr_output", "sched 2: step2 lr_output", () => task?.steps?.[1]?.id);
    // 旧字段保留
    ok(task?.chunkId === "chunk_thank_you", "sched 2: chunkId preserved", () => task?.chunkId);
    ok(task?.lessonId === "pre-a1-005", "sched 2: lessonId preserved", () => task?.lessonId);
    ok(task?.title === "Thank you 轻复习", "sched 2: title preserved", () => task?.title);
    ok(task?.actionLabel === "开始复习", "sched 2: actionLabel preserved", () => task?.actionLabel);
  }

  // 3) rescue_pack 3 步流程不变（通过 PracticeEngine 跑一遍 pre-a1-005 强化）
  {
    const task = MvpLearningData.getTask("rescue_pack_pre_a1_005_thank_you");
    PracticeEngine.startPractice(task);
    PracticeEngine.submitStep("fill_thank", { choice: "Thank" });
    PracticeEngine.submitStep("repeat_phrase", {});
    PracticeEngine.submitStep("combined_output", { userInputText: "Thank you." });
    const pr = PracticeEngine.complete();
    ok(["passed", "reinforced"].includes(pr.status), "sched 3: rescue_pack 3-step flow still works", () => pr.status);
  }

  // 4) 所有 5 个 rescue_pack 都有调度字段
  for (const [lessonId, taskId] of [
    ["pre-a1-001", "rescue_pack_pre_a1_001_im"],
    ["pre-a1-002", "rescue_pack_pre_a1_002_nice_to_meet_you"],
    ["pre-a1-003", "rescue_pack_pre_a1_003_i_like"],
    ["pre-a1-004", "rescue_pack_pre_a1_004_i_want"],
    ["pre-a1-005", "rescue_pack_pre_a1_005_thank_you"],
  ]) {
    const task = ReinforcementEngine.generateTask({ lessonId, completionStatus: "partial" });
    ok(task?.taskId === taskId, `sched 4: ${lessonId} taskId`, () => task?.taskId);
    ok(task?.priority === 100, `sched 4: ${lessonId} priority 100`, () => task?.priority);
    ok(task?.attemptCount === 0, `sched 4: ${lessonId} attemptCount 0`, () => task?.attemptCount);
    ok(isISO(task?.dueAt), `sched 4: ${lessonId} dueAt ISO`, () => task?.dueAt);
  }

  // 5) 所有 5 个 light_review 都有调度字段
  for (const chunkId of ["chunk_im", "chunk_nice_to_meet_you", "chunk_i_like", "chunk_i_want", "chunk_thank_you"]) {
    const task = ReinforcementEngine.createLightReviewTask({ chunkId });
    ok(task?.priority === 80, `sched 5: ${chunkId} priority 80`, () => task?.priority);
    ok(task?.attemptCount === 0, `sched 5: ${chunkId} attemptCount 0`, () => task?.attemptCount);
    ok(task?.steps?.length === 2, `sched 5: ${chunkId} steps.length 2`, () => task?.steps?.length);
    ok(isISO(task?.dueAt), `sched 5: ${chunkId} dueAt ISO`, () => task?.dueAt);
  }
}
console.log("✅ ReinforcementEngine scheduling fields passed");

// ── 五、LearningState 路径 ─────────────────────────────────────────────────
// 用一个 partial 的 pre-a1-003 结果驱动 recordLessonResult。
{
  // 先重置，确保起始干净
  LearningState.resetLearningState();

  // 构造 pre-a1-003 partial 结果（与 CourseEngine.complete() 输出形状一致）
  const partialResult = {
    lessonId: "pre-a1-003",
    completionStatus: "partial",
    weakChunks: ["chunk_i_like"],
    nextRecommendationSignal: {
      type: "rescue_pack",
      targetPracticeId: "rescue_pack_pre_a1_003_i_like",
      targetLessonId: null,
    },
  };

  LearningState.recordLessonResult(partialResult);
  let state = LearningState.getLearningState();
  ok(
    includesValue(state.weakChunks, "chunk_i_like"),
    "LearningState after partial: weakChunks includes chunk_i_like",
    () => state.weakChunks,
  );
  ok(
    includesValue(state.weakLessons, "pre-a1-003"),
    "LearningState after partial: weakLessons includes pre-a1-003",
    () => state.weakLessons,
  );
  ok(
    includesValue(
      asStringArray(state.pendingRescuePacks.map((t) => t.id)),
      "rescue_pack_pre_a1_003_i_like",
    ),
    "LearningState after partial: pendingRescuePacks includes rescue_pack_pre_a1_003_i_like",
    () => state.pendingRescuePacks.map((t) => t.id),
  );

  // 再 completeRescuePack：应从未完成移到已完成
  LearningState.completeRescuePack("rescue_pack_pre_a1_003_i_like");
  state = LearningState.getLearningState();
  ok(
    !includesValue(
      asStringArray(state.pendingRescuePacks.map((t) => t.id)),
      "rescue_pack_pre_a1_003_i_like",
    ),
    "LearningState after completeRescuePack: pendingRescuePacks no longer has rescue_pack_pre_a1_003_i_like",
    () => state.pendingRescuePacks.map((t) => t.id),
  );
  ok(
    includesValue(
      asStringArray(state.completedRescuePacks.map((t) => t.id)),
      "rescue_pack_pre_a1_003_i_like",
    ),
    "LearningState after completeRescuePack: completedRescuePacks includes rescue_pack_pre_a1_003_i_like",
    () => state.completedRescuePacks.map((t) => t.id),
  );
}
console.log("✅ LearningState paths passed");

// ── 六、PracticeEngine.getRecommendations 推荐函数 ─────────────────────────
// 1) pendingRescuePacks 含 rescue_pack_pre_a1_003_i_like → 第一条 type rescue_pack
{
  LearningState.resetLearningState();
  LearningState.addPendingRescuePack({
    id: "rescue_pack_pre_a1_003_i_like",
    type: "rescue_pack",
    lessonId: "pre-a1-003",
    chunkIds: ["chunk_i_like"],
  });
  const recs = PracticeEngine.getRecommendations(LearningState.getLearningState());
  const first = recs[0];
  ok(
    first?.type === "rescue_pack",
    "PracticeEngine.getRecommendations: first rec type rescue_pack",
    () => first?.type,
  );
  ok(
    first?.taskId === "rescue_pack_pre_a1_003_i_like",
    "PracticeEngine.getRecommendations: first rec taskId rescue_pack_pre_a1_003_i_like",
    () => first?.taskId,
  );

  // 2) 清空 pending，只保留 weakChunks chunk_i_like → light_review
  const state2 = { ...LearningState.getLearningState(), pendingRescuePacks: [], weakChunks: ["chunk_i_like"] };
  const recs2 = PracticeEngine.getRecommendations(state2);
  ok(
    recs2[0]?.type === "light_review",
    "PracticeEngine.getRecommendations: with only weakChunks → light_review",
    () => recs2[0]?.type,
  );
  // light_review 推荐必须带 taskId（指向 light_review 任务，不再伪装成 rescue_pack）
  ok(
    recs2[0]?.taskId === "light_review_chunk_i_like",
    "PracticeEngine.getRecommendations: light_review rec taskId == light_review_chunk_i_like",
    () => recs2[0]?.taskId,
  );

  // 3) 连 weakChunks 也清空 → default_speaking_practice
  const state3 = { ...state2, weakChunks: [] };
  const recs3 = PracticeEngine.getRecommendations(state3);
  ok(
    recs3[0]?.id === "default_speaking_practice",
    "PracticeEngine.getRecommendations: empty state → default_speaking_practice",
    () => recs3[0]?.id,
  );
}
console.log("✅ PracticeEngine paths passed");

// ── 六点五、PracticeEngine 多来源推荐池 MVP ───────────────────────────────
// 验证：rescue_pack / light_review / pronunciation / vocabulary / grammar / default
// 六类推荐统一字段 + 优先级排序 + UI 兼容（无弱点时 default 仍第一）
{
  const REQUIRED_FIELDS = [
    "id", "type", "title", "subtitle", "reason",
    "priority", "source", "actionLabel",
    "targetType", "targetId", "expectedOutcome"
  ];

  function checkRecFields(rec, label) {
    for (const f of REQUIRED_FIELDS) {
      ok(rec && typeof rec === "object" && f in rec, `${label}: has field ${f}`, () => rec?.[f]);
    }
  }

  // 1) pendingRescuePacks 存在 → 第一条 rescue_pack，priority=100，source=pending_rescue_pack
  LearningState.resetLearningState();
  LearningState.addPendingRescuePack({
    id: "rescue_pack_pre_a1_005_thank_you",
    type: "rescue_pack",
    lessonId: "pre-a1-005",
    chunkIds: ["chunk_thank_you"],
  });
  // 同时把 chunk_thank_you 放进 weakChunks，模拟 partial 场景
  LearningState.addWeakChunk("chunk_thank_you");
  {
    const state1 = LearningState.getLearningState();
    const recs1 = PracticeEngine.getRecommendations(state1);
    const first = recs1[0];
    ok(first?.type === "rescue_pack", "multi-source 1: first rec type rescue_pack", () => first?.type);
    ok(first?.priority === 100, "multi-source 1: rescue_pack priority 100", () => first?.priority);
    ok(first?.source === "pending_rescue_pack", "multi-source 1: source pending_rescue_pack", () => first?.source);
    ok(first?.targetId === "rescue_pack_pre_a1_005_thank_you", "multi-source 1: targetId", () => first?.targetId);
    ok(typeof first?.reason === "string" && first.reason.length > 0, "multi-source 1: reason exists", () => first?.reason);
    ok(typeof first?.expectedOutcome === "string" && first.expectedOutcome.length > 0, "multi-source 1: expectedOutcome exists", () => first?.expectedOutcome);
    checkRecFields(first, "multi-source 1 rescue_pack");
    // 旧字段兼容
    ok(first?.taskId === "rescue_pack_pre_a1_005_thank_you", "multi-source 1: taskId backward compat", () => first?.taskId);
    // 有 pending 时不应出现 default
    ok(!recs1.some((r) => r.type === "default"), "multi-source 1: no default when pending exists", () => recs1.map((r) => r.type));
  }

  // 2) 只有 weakChunks（含 chunk_thank_you），无 pending、无 weaknesses → light_review 第一
  //    pronunciation/vocabulary/grammar 只来自 active weaknesses，无 weaknesses 时不生成
  {
    const state2 = {
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
    };
    const recs2 = PracticeEngine.getRecommendations(state2);
    const first2 = recs2[0];
    ok(first2?.type === "light_review", "multi-source 2: first rec type light_review", () => first2?.type);
    ok(first2?.priority === 80, "multi-source 2: light_review priority 80", () => first2?.priority);
    ok(first2?.source === "weak_chunk", "multi-source 2: source weak_chunk", () => first2?.source);
    ok(first2?.relatedChunkId === "chunk_thank_you", "multi-source 2: relatedChunkId chunk_thank_you", () => first2?.relatedChunkId);
    ok(typeof first2?.reason === "string" && first2.reason.length > 0, "multi-source 2: reason exists", () => first2?.reason);
    ok(typeof first2?.expectedOutcome === "string" && first2.expectedOutcome.length > 0, "multi-source 2: expectedOutcome exists", () => first2?.expectedOutcome);
    checkRecFields(first2, "multi-source 2 light_review");
    // 旧字段兼容
    ok(first2?.taskId === "light_review_chunk_thank_you", "multi-source 2: taskId backward compat", () => first2?.taskId);
    // 无 weaknesses 时不生成 pronunciation/vocabulary/grammar
    ok(!recs2.some((r) => r.type === "pronunciation"), "multi-source 2: no pronunciation without weaknesses", () => recs2.map((r) => r.type));
    ok(!recs2.some((r) => r.type === "vocabulary"), "multi-source 2: no vocabulary without weaknesses", () => recs2.map((r) => r.type));
    ok(!recs2.some((r) => r.type === "grammar"), "multi-source 2: no grammar without weaknesses", () => recs2.map((r) => r.type));
  }

  // 3) 只有 weakChunks（不含 chunk_thank_you），无 pending、无 weaknesses → light_review 第一，无 typed 推荐
  {
    const state2b = {
      pendingRescuePacks: [],
      weakChunks: ["chunk_i_like"],
    };
    const recs2b = PracticeEngine.getRecommendations(state2b);
    ok(recs2b[0]?.type === "light_review", "multi-source 2b: first rec type light_review", () => recs2b[0]?.type);
    ok(!recs2b.some((r) => r.type === "pronunciation"), "multi-source 2b: no pronunciation without weaknesses", () => recs2b.map((r) => r.type));
    ok(!recs2b.some((r) => r.type === "vocabulary"), "multi-source 2b: no vocabulary without weaknesses", () => recs2b.map((r) => r.type));
    ok(!recs2b.some((r) => r.type === "grammar"), "multi-source 2b: no grammar without weaknesses", () => recs2b.map((r) => r.type));
  }

  // 4) 无弱点（无 pending、无 weakChunks、无 weaknesses）→ default 第一，无 typed 推荐
  {
    const state3 = { pendingRescuePacks: [], weakChunks: [] };
    const recs3 = PracticeEngine.getRecommendations(state3);
    const first3 = recs3[0];
    ok(first3?.type === "default", "multi-source 3: first rec type default", () => first3?.type);
    ok(first3?.id === "default_speaking_practice", "multi-source 3: first rec id default_speaking_practice", () => first3?.id);
    ok(first3?.title === "今日发音小练习", "multi-source 3: default title", () => first3?.title);
    ok(first3?.targetType === "phonetics", "multi-source 3: default targetType phonetics", () => first3?.targetType);
    ok(first3?.actionLabel === "开始练习", "multi-source 3: default actionLabel", () => first3?.actionLabel);
    checkRecFields(first3, "multi-source 3 default");
    // 无 weaknesses 时不生成 vocabulary/grammar
    ok(!recs3.some((r) => r.type === "vocabulary"), "multi-source 3: no vocabulary without weaknesses", () => recs3.map((r) => r.type));
    ok(!recs3.some((r) => r.type === "grammar"), "multi-source 3: no grammar without weaknesses", () => recs3.map((r) => r.type));
  }

  // 5) getTopRecommendation 与 getRecommendations[0] 一致
  {
    LearningState.resetLearningState();
    LearningState.addPendingRescuePack({
      id: "rescue_pack_pre_a1_003_i_like",
      type: "rescue_pack",
      lessonId: "pre-a1-003",
      chunkIds: ["chunk_i_like"],
    });
    const state = LearningState.getLearningState();
    const top = PracticeEngine.getTopRecommendation(state);
    const first = PracticeEngine.getRecommendations(state)[0];
    ok(top && first && top.id === first.id, "multi-source 5: getTopRecommendation === getRecommendations[0]", () => ({ topId: top?.id, firstId: first?.id }));
  }

  // 重置状态，避免污染后续用例
  LearningState.resetLearningState();
}
console.log("✅ PracticeEngine multi-source recommendations passed");

// ── 六点六、PracticeEngine 读取 LearningState.weaknesses MVP ──────────────
// 验证 pronunciation / vocabulary / grammar 推荐优先来自真实 active weaknesses
{
  const REQUIRED_FIELDS = [
    "id", "type", "title", "subtitle", "reason",
    "priority", "source", "actionLabel",
    "targetType", "targetId", "expectedOutcome"
  ];
  function checkRecFields(rec, label) {
    for (const f of REQUIRED_FIELDS) {
      ok(rec && typeof rec === "object" && f in rec, `${label}: has field ${f}`, () => rec?.[f]);
    }
  }

  // 1) rescue_pack 仍最高优先级（即便有 weaknesses）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", lessonId: "pre-a1-005", chunkIds: ["chunk_thank_you"] }],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" },
        { type: "vocabulary", id: "word_thank", label: "thank", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" },
        { type: "grammar", id: "grammar_i_want", label: "I want + 名词", status: "active", relatedLessonId: "pre-a1-004", relatedChunkId: "chunk_i_want" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "rescue_pack", "weak-rec 1: first rec rescue_pack", () => recs[0]?.type);
  }

  // 2) light_review 仍高于 typed weaknesses（有 weakChunks 且无 pending）
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "light_review", "weak-rec 2: first rec light_review", () => recs[0]?.type);
    // pronunciation 应在 light_review 之后
    const lightIdx = recs.findIndex((r) => r.type === "light_review");
    const pronIdx = recs.findIndex((r) => r.type === "pronunciation");
    ok(lightIdx >= 0 && pronIdx >= 0 && lightIdx < pronIdx, "weak-rec 2: light_review before pronunciation", () => ({ lightIdx, pronIdx }));
  }

  // 3) pronunciation weakness → pronunciation 推荐
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you", recommendationType: "pronunciation" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    const first = recs[0];
    ok(first?.type === "pronunciation", "weak-rec 3: first rec pronunciation", () => first?.type);
    ok(first?.priority === 60, "weak-rec 3: priority 60", () => first?.priority);
    ok(first?.source === "weakness", "weak-rec 3: source weakness", () => first?.source);
    ok(first?.targetId === "phonetics_th", "weak-rec 3: targetId phonetics_th", () => first?.targetId);
    ok(first?.relatedChunkId === "chunk_thank_you", "weak-rec 3: relatedChunkId chunk_thank_you", () => first?.relatedChunkId);
    ok(typeof first?.reason === "string" && first.reason.length > 0, "weak-rec 3: reason exists", () => first?.reason);
    ok(typeof first?.expectedOutcome === "string" && first.expectedOutcome.length > 0, "weak-rec 3: expectedOutcome exists", () => first?.expectedOutcome);
    checkRecFields(first, "weak-rec 3 pronunciation");
  }

  // 4) Phase 2D: vocabulary recommendation comes from memory projection, not legacy vocabulary weakness.
  {
    const projection = buildVocabularyProjection({
      "word:thank": {
        itemKey: "word:thank",
        itemType: "word",
        text: "thank",
        status: "focus",
        category: "focus",
        priority: 96,
        lessonId: "pre-a1-005",
      },
    }, {
      thank: { text: "thank", meaning: "谢谢", source: "reading" },
    });
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [],
      vocabularyMemoryProjection: projection,
    };
    const recs = PracticeEngine.getRecommendations(state);
    const first = recs[0];
    ok(first?.type === "vocabulary", "weak-rec 4: first rec vocabulary from memory projection", () => first?.type);
    ok(first?.priority === 75, "weak-rec 4: memory focus priority 75", () => first?.priority);
    ok(first?.targetId === "thank", "weak-rec 4: targetId thank", () => first?.targetId);
    ok(first?.source === "vocabulary_memory_consumer_projection", "weak-rec 4: source memory projection", () => first?.source);
    ok(first?.memoryItemKey === "word:thank", "weak-rec 4: memory item key word:thank", () => first?.memoryItemKey);
    checkRecFields(first, "weak-rec 4 vocabulary memory");
  }

  // 4b) Legacy vocabulary weaknesses no longer create formal vocabulary recommendations.
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "vocabulary", id: "word_thank", label: "thank", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you", recommendationType: "vocabulary" }
      ],
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(!recs.some((r) => r.type === "vocabulary"), "weak-rec 4b: legacy vocabulary weakness alone does not create vocabulary recommendation", () => recs.map((r) => r.type));
  }

  // 5) grammar weakness → grammar 推荐
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "grammar", id: "grammar_i_want", label: "I want + 名词", status: "active", relatedLessonId: "pre-a1-004", relatedChunkId: "chunk_i_want", recommendationType: "grammar" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    const first = recs[0];
    ok(first?.type === "grammar", "weak-rec 5: first rec grammar", () => first?.type);
    ok(first?.priority === 40, "weak-rec 5: priority 40", () => first?.priority);
    ok(first?.targetId === "grammar_i_want", "weak-rec 5: targetId grammar_i_want", () => first?.targetId);
    ok(first?.source === "weakness", "weak-rec 5: source weakness", () => first?.source);
    checkRecFields(first, "weak-rec 5 grammar");
  }

  // 6) resolved weakness 不参与推荐 → 回到 default
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "resolved", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(!recs.some((r) => r.type === "pronunciation"), "weak-rec 6: no pronunciation for resolved weakness", () => recs.map((r) => r.type));
    ok(recs[0]?.type === "default", "weak-rec 6: first rec default", () => recs[0]?.type);
  }

  // 7) expression weakness 不直接生成 typed 推荐 → 回到 default
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "expression", id: "chunk_thank_you", label: "Thank you 表达", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(!recs.some((r) => r.type === "pronunciation"), "weak-rec 7: no pronunciation for expression weakness", () => recs.map((r) => r.type));
    ok(!recs.some((r) => r.type === "vocabulary"), "weak-rec 7: no vocabulary for expression weakness", () => recs.map((r) => r.type));
    ok(!recs.some((r) => r.type === "grammar"), "weak-rec 7: no grammar for expression weakness", () => recs.map((r) => r.type));
    ok(recs[0]?.type === "default", "weak-rec 7: first rec default", () => recs[0]?.type);
  }

  // 8) 无 weaknesses 字段兼容 → 不报错，首条 default
  {
    const state = { pendingRescuePacks: [], weakChunks: [] };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "default", "weak-rec 8: first rec default without weaknesses field", () => recs[0]?.type);
  }

  // 9) getTopRecommendation 与 getRecommendations[0] 一致（有 weaknesses 时）
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ]
    };
    const top = PracticeEngine.getTopRecommendation(state);
    const first = PracticeEngine.getRecommendations(state)[0];
    ok(top && first && top.id === first.id, "weak-rec 9: getTopRecommendation === getRecommendations[0]", () => ({ topId: top?.id, firstId: first?.id }));
  }

  // 10) Multiple sources: memory vocabulary recommendation plus non-vocabulary weaknesses.
  {
    const projection = buildVocabularyProjection({
      "word:thank": {
        itemKey: "word:thank",
        itemType: "word",
        text: "thank",
        status: "focus",
        category: "focus",
        priority: 90,
        lessonId: "pre-a1-005",
      },
    }, {
      thank: { text: "thank", meaning: "谢谢" },
    });
    const state = {
      pendingRescuePacks: [],
      weakChunks: [],
      weaknesses: [
        { type: "grammar", id: "grammar_i_want", label: "I want + 名词", status: "active", relatedLessonId: "pre-a1-004", relatedChunkId: "chunk_i_want" },
        { type: "pronunciation", id: "phonetics_th", label: "th 发音", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ],
      vocabularyMemoryProjection: projection,
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "vocabulary", "weak-rec 10: first vocabulary from memory projection", () => recs[0]?.type);
    ok(recs[1]?.type === "pronunciation", "weak-rec 10: second pronunciation", () => recs[1]?.type);
    ok(recs[2]?.type === "grammar", "weak-rec 10: third grammar", () => recs[2]?.type);
    // default 应在 typed weaknesses 之后
    const defIdx = recs.findIndex((r) => r.type === "default");
    ok(defIdx >= 3, "weak-rec 10: default after typed weaknesses", () => ({ defIdx, types: recs.map((r) => r.type) }));
  }
}
console.log("✅ PracticeEngine reads weaknesses passed");

// ── 六点五、PracticeEngine 调度优先级 MVP ──────────────────────────────────
// 验证 isDue / getSchedulePriority / 未到期任务不抢第一
{
  const now = Date.now();
  const past = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const future = new Date(now + 24 * 60 * 60 * 1000).toISOString();
  const pronunciationWeak = {
    type: "pronunciation", id: "phonetics_th", label: "th 发音",
    severity: "low", source: "course_output",
    relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you",
    recommendationType: "pronunciation", status: "active"
  };

  // 1) 旧字符串 rescue_pack 兼容（无 dueAt 视为 due）
  {
    const state = {
      pendingRescuePacks: ["rescue_pack_pre_a1_005_thank_you"],
      weakChunks: ["chunk_thank_you"],
      weaknesses: []
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "rescue_pack", "sched 1: string rescue_pack due → first", () => recs[0]?.type);
    ok(recs[0]?.targetId === "rescue_pack_pre_a1_005_thank_you", "sched 1: targetId", () => recs[0]?.targetId);
  }

  // 2) due rescue_pack 仍第一（对象 dueAt=past）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", dueAt: past, priority: 100 }],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [pronunciationWeak]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "rescue_pack", "sched 2: due rescue_pack first", () => recs[0]?.type);
    ok(recs[0]?.priority === 100, "sched 2: priority 100", () => recs[0]?.priority);
    ok(recs[0]?.scheduleStatus === "due", "sched 2: scheduleStatus due", () => recs[0]?.scheduleStatus);
    ok(recs[0]?.dueAt === past, "sched 2: dueAt preserved", () => recs[0]?.dueAt);
  }

  // 3) future rescue_pack 不抢第一（让位 typed weakness）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", dueAt: future, priority: 100 }],
      weakChunks: [],
      weaknesses: [pronunciationWeak]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "pronunciation", "sched 3: future rescue_pack → pronunciation first", () => recs[0]?.type);
    ok(!recs.some((r) => r.type === "rescue_pack"), "sched 3: no rescue_pack in recs", () => recs.map((r) => r.type));
  }

  // 4) due light_review 仍高于 typed weaknesses
  {
    const state = {
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [pronunciationWeak]
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "light_review", "sched 4: due light_review first", () => recs[0]?.type);
    ok(recs[0]?.priority === 80, "sched 4: priority 80", () => recs[0]?.priority);
  }

  // 5) future light_review 不抢第一（mock createLightReviewTask 返回 future dueAt）
  {
    const originalCreate = window.ReinforcementEngine.createLightReviewTask;
    const futureTask = originalCreate({ chunkId: "chunk_thank_you" });
    futureTask.dueAt = future;
    window.ReinforcementEngine.createLightReviewTask = () => futureTask;
    try {
      const state = {
        pendingRescuePacks: [],
        weakChunks: ["chunk_thank_you"],
        weaknesses: [pronunciationWeak]
      };
      const recs = PracticeEngine.getRecommendations(state);
      ok(recs[0]?.type === "pronunciation", "sched 5: future light_review → pronunciation first", () => recs[0]?.type);
      ok(!recs.some((r) => r.type === "light_review"), "sched 5: no light_review in recs", () => recs.map((r) => r.type));
    } finally {
      window.ReinforcementEngine.createLightReviewTask = originalCreate;
    }
  }

  // 6) priority 读取任务自身数字（120）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", dueAt: past, priority: 120 }],
      weakChunks: [],
      weaknesses: []
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.priority === 120, "sched 6: priority from task (120)", () => recs[0]?.priority);
  }

  // 7) 无 dueAt 兼容（对象无 dueAt 仍推荐）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", priority: 100 }],
      weakChunks: [],
      weaknesses: []
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "rescue_pack", "sched 7: no dueAt → due → rescue_pack first", () => recs[0]?.type);
  }

  // 8) invalid dueAt 兼容（"bad-date" 视为 due）
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", dueAt: "bad-date", priority: 100 }],
      weakChunks: [],
      weaknesses: []
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "rescue_pack", "sched 8: invalid dueAt → due → rescue_pack first", () => recs[0]?.type);
    ok(recs[0]?.scheduleStatus === "due", "sched 8: scheduleStatus due", () => recs[0]?.scheduleStatus);
  }

  // 9) default 兜底
  {
    const state = { pendingRescuePacks: [], weakChunks: [], weaknesses: [] };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "default", "sched 9: default first", () => recs[0]?.type);
  }

  // 10) getTopRecommendation 与 getRecommendations()[0] 一致
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", dueAt: past, priority: 100 }],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [pronunciationWeak]
    };
    const top = PracticeEngine.getTopRecommendation(state);
    const first = PracticeEngine.getRecommendations(state)[0];
    ok(top?.id === first?.id && top?.type === first?.type, "sched 10: getTopRecommendation === getRecommendations()[0]", () => ({ top: top?.id, first: first?.id }));
  }

  // 11) 所有 rescue_pack 都未到期 + 无 typed weaknesses → default 第一
  {
    const state = {
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", dueAt: future, priority: 100 }],
      weakChunks: [],
      weaknesses: []
    };
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0]?.type === "default", "sched 11: all future → default first", () => recs[0]?.type);
  }
}
console.log("✅ PracticeEngine scheduling priority passed");

// ── 七、light_review MVP 完整流程 ──────────────────────────────────────────
// 验证：createLightReviewTask 5 个 chunk 都返回 2 步结构；
// PracticeEngine 能跑通 light_review（lr_recall + lr_output → complete）；
// 完成后 resolveWeakChunk 清理 weakChunks；推荐刷新为 default。
{
  // 1) 5 个 chunk 都能创建 light_review 任务，且 steps 长度为 2
  for (const chunkId of [
    "chunk_im",
    "chunk_nice_to_meet_you",
    "chunk_i_like",
    "chunk_i_want",
    "chunk_thank_you",
  ]) {
    const task = ReinforcementEngine.createLightReviewTask({ chunkId });
    ok(Boolean(task), `${chunkId}: createLightReviewTask returns task`, () => task);
    ok(task?.type === "light_review", `${chunkId}: task.type === light_review`, () => task?.type);
    ok(task?.id === `light_review_${chunkId}`, `${chunkId}: task.id === light_review_${chunkId}`, () => task?.id);
    ok(Array.isArray(task?.steps) && task.steps.length === 2, `${chunkId}: task.steps.length === 2`, () => task?.steps?.length);
    ok(task?.steps[0]?.id === "lr_recall", `${chunkId}: step1 id lr_recall`, () => task?.steps[0]?.id);
    ok(task?.steps[1]?.id === "lr_output", `${chunkId}: step2 id lr_output`, () => task?.steps[1]?.id);
  }

  // 2) PracticeEngine 跑通 light_review_chunk_thank_you（正确输入 → passed）
  LearningState.resetLearningState();
  LearningState.addWeakChunk("chunk_thank_you");
  const taskObj = ReinforcementEngine.createLightReviewTask({ chunkId: "chunk_thank_you" });
  PracticeEngine.startPractice(taskObj);
  PracticeEngine.submitStep("lr_recall", { choice: "Thank you." }); // 正确选择
  PracticeEngine.submitStep("lr_output", { userInputText: "Thank you." }); // 正确输出
  const lrResult = PracticeEngine.complete();
  ok(
    lrResult.type === "light_review",
    "light_review_chunk_thank_you complete: result.type === light_review",
    () => lrResult.type,
  );
  ok(
    lrResult.status === "passed",
    "light_review_chunk_thank_you 'Thank you.' status passed",
    () => lrResult.status,
  );
  ok(
    includesValue(lrResult.resolvedWeakChunks, "chunk_thank_you"),
    "light_review_chunk_thank_you resolvedWeakChunks includes chunk_thank_you",
    () => lrResult.resolvedWeakChunks,
  );
  ok(
    lrResult.practiceId === "light_review_chunk_thank_you",
    "light_review_chunk_thank_you complete: practiceId === light_review_chunk_thank_you（不再伪装成 rescue_pack）",
    () => lrResult.practiceId,
  );

  // 3) 调用 resolveWeakChunk 后 weakChunks 应清空，推荐刷新为 default
  LearningState.resolveWeakChunk("chunk_thank_you");
  const stateAfter = LearningState.getLearningState();
  ok(
    !includesValue(asStringArray(stateAfter.weakChunks), "chunk_thank_you"),
    "LearningState after resolveWeakChunk: weakChunks no longer has chunk_thank_you",
    () => stateAfter.weakChunks,
  );
  const recsAfter = PracticeEngine.getRecommendations(stateAfter);
  ok(
    recsAfter[0]?.type === "default",
    "After light_review + resolveWeakChunk: recommendation refreshes to default",
    () => recsAfter[0]?.type,
  );

  // 4) 错误输入 → failed，resolvedWeakChunks 为空
  PracticeEngine.startPractice(ReinforcementEngine.createLightReviewTask({ chunkId: "chunk_i_like" }));
  PracticeEngine.submitStep("lr_recall", { choice: "I want coffee." }); // 错误选择
  PracticeEngine.submitStep("lr_output", { userInputText: "want" }); // 缺 like
  const failResult = PracticeEngine.complete();
  ok(
    failResult.status === "failed",
    "light_review_chunk_i_like wrong input status failed",
    () => failResult.status,
  );
  ok(
    !failResult.resolvedWeakChunks || failResult.resolvedWeakChunks.length === 0,
    "light_review_chunk_i_like failed: resolvedWeakChunks empty",
    () => failResult.resolvedWeakChunks,
  );
}
console.log("✅ light_review MVP paths passed");

// ── 五点五、StageEngine 阶段推进 MVP ───────────────────────────────────────
// 验证基于 learningState 的阶段进度 / 升级判定 / 推荐结构
{
  // 1) 空 learningState
  const empty = { completedLessons: [], lessonResults: {}, weakChunks: [], pendingRescuePacks: [] };
  const stage0 = StageEngine.getCurrentStage(empty);
  ok(stage0.stageId === "pre-a1", "stage empty: stageId pre-a1", () => stage0.stageId);
  ok(stage0.completedLessonCount === 0, "stage empty: completedLessonCount 0", () => stage0.completedLessonCount);
  ok(stage0.progress === 0, "stage empty: progress 0", () => stage0.progress);
  ok(stage0.canAdvance === false, "stage empty: canAdvance false", () => stage0.canAdvance);
  ok(stage0.nextLessonId === "pre-a1-001", "stage empty: nextLessonId pre-a1-001", () => stage0.nextLessonId);
  const rec0 = StageEngine.getNextRecommendation(empty);
  ok(rec0.type === "next_lesson", "stage empty: rec type next_lesson", () => rec0.type);
  ok(rec0.lessonId === "pre-a1-001", "stage empty: rec lessonId pre-a1-001", () => rec0.lessonId);

  // 2) 已完成 pre-a1-001 / 002（带 mastery）
  const ls2 = {
    completedLessons: ["pre-a1-001", "pre-a1-002"],
    lessonResults: {
      "pre-a1-001": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-002": { completionStatus: "mastered", mastery: 0.95 }
    },
    weakChunks: [],
    pendingRescuePacks: []
  };
  const stage2 = StageEngine.getCurrentStage(ls2);
  ok(stage2.completedLessonCount === 2, "stage 2 done: completedLessonCount 2", () => stage2.completedLessonCount);
  ok(stage2.progress > 0, "stage 2 done: progress > 0", () => stage2.progress);
  ok(stage2.nextLessonId === "pre-a1-003", "stage 2 done: nextLessonId pre-a1-003", () => stage2.nextLessonId);
  ok(stage2.averageMastery > 0, "stage 2 done: averageMastery > 0", () => stage2.averageMastery);
  const rec2 = StageEngine.getNextRecommendation(ls2);
  ok(rec2.type === "next_lesson", "stage 2 done: rec type next_lesson", () => rec2.type);
  ok(rec2.lessonId === "pre-a1-003", "stage 2 done: rec lessonId pre-a1-003", () => rec2.lessonId);

  // 3) 有 pendingRescuePacks → review_needed (强化)
  const ls3 = {
    completedLessons: ["pre-a1-001"],
    lessonResults: { "pre-a1-001": { completionStatus: "partial", mastery: 0.5 } },
    weakChunks: ["chunk_im"],
    pendingRescuePacks: [{ id: "rescue_pack_pre_a1_001_im" }]
  };
  const rec3 = StageEngine.getNextRecommendation(ls3);
  ok(rec3.type === "review_needed", "stage rescue: rec type review_needed", () => rec3.type);
  ok(/强化/.test(rec3.reason), "stage rescue: reason contains 强化", () => rec3.reason);

  // 4) 有 weakChunks 但无 pendingRescuePacks → review_needed (复习)
  const ls4 = {
    completedLessons: ["pre-a1-001"],
    lessonResults: { "pre-a1-001": { completionStatus: "passed", mastery: 0.8 } },
    weakChunks: ["chunk_thank_you"],
    pendingRescuePacks: []
  };
  const rec4 = StageEngine.getNextRecommendation(ls4);
  ok(rec4.type === "review_needed", "stage weak: rec type review_needed", () => rec4.type);
  ok(/复习/.test(rec4.reason), "stage weak: reason contains 复习", () => rec4.reason);

  // 5) 完成 5 课，averageMastery >= 0.75，无弱点 → canAdvance + stage_complete
  const ls5 = {
    completedLessons: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"],
    lessonResults: {
      "pre-a1-001": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-002": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-003": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-004": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-005": { completionStatus: "mastered", mastery: 0.95 }
    },
    weakChunks: [],
    pendingRescuePacks: []
  };
  const adv5 = StageEngine.canAdvanceStage(ls5);
  ok(adv5.canAdvance === true, "stage complete: canAdvance true", () => adv5);
  const rec5 = StageEngine.getNextRecommendation(ls5);
  ok(rec5.type === "stage_complete", "stage complete: rec type stage_complete", () => rec5.type);
  const stage5 = StageEngine.getCurrentStage(ls5);
  ok(stage5.progress === 1, "stage complete: progress 1", () => stage5.progress);
  ok(stage5.canAdvance === true, "stage complete: canAdvance true (via getCurrentStage)", () => stage5.canAdvance);

  // 6) 完成 5 课但有 weakChunks → !canAdvance + review_needed
  const ls6 = {
    completedLessons: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"],
    lessonResults: {
      "pre-a1-001": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-002": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-003": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-004": { completionStatus: "passed", mastery: 0.8 },
      "pre-a1-005": { completionStatus: "partial", mastery: 0.5 }
    },
    weakChunks: ["chunk_thank_you"],
    pendingRescuePacks: []
  };
  const adv6 = StageEngine.canAdvanceStage(ls6);
  ok(adv6.canAdvance === false, "stage weak after done: canAdvance false", () => adv6);
  const rec6 = StageEngine.getNextRecommendation(ls6);
  ok(rec6.type === "review_needed", "stage weak after done: rec type review_needed", () => rec6.type);

  // 7) 老接口兼容：getCurrentStage() 无参数返回字符串
  const oldStyle = StageEngine.getCurrentStage();
  ok(typeof oldStyle === "string", "stage old API: getCurrentStage() returns string", () => typeof oldStyle);

  // 8) 老 recommendNext 仍可用（不报错即可）
  const oldRec = StageEngine.recommendNext();
  ok(oldRec && typeof oldRec.type === "string", "stage old API: recommendNext() still works", () => oldRec?.type);
}
console.log("✅ StageEngine stage progression passed");

// ── 五点八、StageEngine 阶段升级结果 MVP ───────────────────────────────────
// 验证 getStageAdvanceResult / getNextStagePlaceholder / getNextRecommendation stage_complete
{
  // Helper: 5 课全完成的基础 state
  function fiveLessonsDone(mastery) {
    return {
      completedLessons: ["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"],
      lessonResults: {
        "pre-a1-001": { completionStatus: "passed", mastery },
        "pre-a1-002": { completionStatus: "passed", mastery },
        "pre-a1-003": { completionStatus: "passed", mastery },
        "pre-a1-004": { completionStatus: "passed", mastery },
        "pre-a1-005": { completionStatus: "passed", mastery }
      },
      weakChunks: [],
      pendingRescuePacks: [],
      weaknesses: []
    };
  }

  // 1) 未完成课程时不能升级
  {
    const state = {
      completedLessons: ["pre-a1-001", "pre-a1-002"],
      lessonResults: {
        "pre-a1-001": { completionStatus: "passed", mastery: 0.8 },
        "pre-a1-002": { completionStatus: "passed", mastery: 0.8 }
      },
      weakChunks: [],
      pendingRescuePacks: [],
      weaknesses: []
    };
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === false, "advance 1: canAdvance false", () => result.canAdvance);
    ok(result.blockingReasons.some((r) => r.type === "incomplete_lessons"), "advance 1: blockingReasons has incomplete_lessons", () => result.blockingReasons);
    ok(result.completedLessonCount === 2, "advance 1: completedLessonCount 2", () => result.completedLessonCount);
    ok(result.totalLessonCount === 5, "advance 1: totalLessonCount 5", () => result.totalLessonCount);
    ok(result.progress === 0.4, "advance 1: progress 0.4", () => result.progress);
  }

  // 2) 五课完成但 mastery 不足不能升级
  {
    const state = fiveLessonsDone(0.6);
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === false, "advance 2: canAdvance false", () => result.canAdvance);
    ok(result.blockingReasons.some((r) => r.type === "low_mastery"), "advance 2: blockingReasons has low_mastery", () => result.blockingReasons);
  }

  // 3) 五课完成但有 pendingRescuePacks 不能升级
  {
    const state = {
      ...fiveLessonsDone(0.8),
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you" }]
    };
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === false, "advance 3: canAdvance false", () => result.canAdvance);
    ok(result.blockingReasons.some((r) => r.type === "pending_rescue"), "advance 3: blockingReasons has pending_rescue", () => result.blockingReasons);
  }

  // 4) 五课完成但有 weakChunks 不能升级
  {
    const state = {
      ...fiveLessonsDone(0.8),
      weakChunks: ["chunk_thank_you"]
    };
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === false, "advance 4: canAdvance false", () => result.canAdvance);
    ok(result.blockingReasons.some((r) => r.type === "weak_chunks"), "advance 4: blockingReasons has weak_chunks", () => result.blockingReasons);
  }

  // 5) 五课完成但有 active weaknesses 不能升级
  {
    const state = {
      ...fiveLessonsDone(0.8),
      weaknesses: [
        { type: "pronunciation", id: "phonetics_th", status: "active", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you" }
      ]
    };
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === false, "advance 5: canAdvance false", () => result.canAdvance);
    ok(result.blockingReasons.some((r) => r.type === "active_weaknesses"), "advance 5: blockingReasons has active_weaknesses", () => result.blockingReasons);
  }

  // 6) 五课完成且 mastery 足够且无弱点，可以升级
  {
    const state = fiveLessonsDone(0.85);
    const result = StageEngine.getStageAdvanceResult(state);
    ok(result.canAdvance === true, "advance 6: canAdvance true", () => result.canAdvance);
    ok(result.resultType === "stage_complete", "advance 6: resultType stage_complete", () => result.resultType);
    ok(result.nextStage?.stageId === "a1", "advance 6: nextStage.stageId a1", () => result.nextStage?.stageId);
    ok(result.nextStage?.status === "locked_placeholder", "advance 6: nextStage.status locked_placeholder", () => result.nextStage?.status);
    ok(/Pre-A1/.test(result.title), "advance 6: title contains Pre-A1", () => result.title);
    ok(typeof result.actionLabel === "string" && result.actionLabel.length > 0, "advance 6: actionLabel exists", () => result.actionLabel);
  }

  // 7) getNextStagePlaceholder("pre-a1") → a1 placeholder
  {
    const placeholder = StageEngine.getNextStagePlaceholder("pre-a1");
    ok(placeholder?.stageId === "a1", "placeholder 1: stageId a1", () => placeholder?.stageId);
    ok(placeholder?.stageName === "A1 起步阶段", "placeholder 1: stageName", () => placeholder?.stageName);
    ok(placeholder?.status === "locked_placeholder", "placeholder 1: status locked_placeholder", () => placeholder?.status);
    ok(placeholder?.unitId === "daily-basics", "placeholder 1: unitId", () => placeholder?.unitId);
    ok(placeholder?.unitName === "日常基础表达", "placeholder 1: unitName", () => placeholder?.unitName);
  }

  // 8) getNextStagePlaceholder("a1") → null (no next stage yet)
  {
    const placeholder = StageEngine.getNextStagePlaceholder("a1");
    ok(placeholder === null, "placeholder 2: a1 → null", () => placeholder);
  }

  // 9) getNextRecommendation 阶段完成 → stage_complete
  {
    const state = fiveLessonsDone(0.85);
    const rec = StageEngine.getNextRecommendation(state);
    ok(rec.type === "stage_complete", "rec stage_complete: type", () => rec.type);
    ok(rec.nextStageId === "a1", "rec stage_complete: nextStageId a1", () => rec.nextStageId);
    ok(rec.actionLabel === "查看下一阶段", "rec stage_complete: actionLabel", () => rec.actionLabel);
  }

  // 10) getNextRecommendation 阶段完成但有弱点 → review_needed
  {
    const state = {
      ...fiveLessonsDone(0.8),
      weakChunks: ["chunk_thank_you"]
    };
    const rec = StageEngine.getNextRecommendation(state);
    ok(rec.type === "review_needed", "rec review_needed: type", () => rec.type);
  }
}
console.log("✅ StageEngine advance result passed");

// ── 五点六、CourseEngine 标准化课程结果 ─────────────────────────────────────
// 验证 complete() 输出包含标准化字段：completedAt / assessmentResult / statePatch
// 同时保持老字段兼容：completionStatus / nextRecommendationSignal / assessment
{
  // 1) pre-a1-004 输入 'I want coffee.' → passed/mastered
  const r = runLesson("pre-a1-004", "I want coffee.");
  ok(r.lessonId === "pre-a1-004", "course std 004 pass: lessonId", () => r.lessonId);
  ok(["passed", "mastered"].includes(r.status), "course std 004 pass: status", () => r.status);
  ok(typeof r.score === "number" && r.score >= 75, "course std 004 pass: score >= 75", () => r.score);
  ok(typeof r.mastery === "number" && r.mastery >= 0.75, "course std 004 pass: mastery >= 0.75", () => r.mastery);
  ok(typeof r.completedAt === "string" && r.completedAt.length > 0, "course std 004 pass: completedAt exists", () => r.completedAt);
  ok(r.assessmentResult !== null && typeof r.assessmentResult === "object", "course std 004 pass: assessmentResult exists", () => r.assessmentResult);
  ok(r.nextAction === "go_next_lesson", "course std 004 pass: nextAction go_next_lesson", () => r.nextAction);
  ok(r.targetLessonId === "pre-a1-005", "course std 004 pass: targetLessonId pre-a1-005", () => r.targetLessonId);
  ok(!r.targetPracticeId, "course std 004 pass: targetPracticeId empty", () => r.targetPracticeId);
  ok(!r.weakChunks || r.weakChunks.length === 0, "course std 004 pass: weakChunks empty", () => r.weakChunks);
  ok(r.statePatch.completedLessonId === "pre-a1-004", "course std 004 pass: statePatch.completedLessonId", () => r.statePatch.completedLessonId);
  ok(r.statePatch.pendingRescuePack === null, "course std 004 pass: statePatch.pendingRescuePack null", () => r.statePatch.pendingRescuePack);
  ok(Array.isArray(r.statePatch.weakChunks) && r.statePatch.weakChunks.length === 0, "course std 004 pass: statePatch.weakChunks empty", () => r.statePatch.weakChunks);
  ok(r.statePatch.lessonResult.lessonId === "pre-a1-004", "course std 004 pass: statePatch.lessonResult.lessonId", () => r.statePatch.lessonResult.lessonId);
  ok(r.statePatch.lessonResult.status === r.status, "course std 004 pass: statePatch.lessonResult.status", () => r.statePatch.lessonResult.status);

  // 2) pre-a1-004 输入 'want' → partial
  const r2 = runLesson("pre-a1-004", "want");
  ok(r2.lessonId === "pre-a1-004", "course std 004 partial: lessonId", () => r2.lessonId);
  ok(r2.status === "partial", "course std 004 partial: status partial", () => r2.status);
  ok(typeof r2.score === "number" && r2.score >= 40 && r2.score <= 74, "course std 004 partial: score in 40-74", () => r2.score);
  ok(typeof r2.mastery === "number" && r2.mastery >= 0.4 && r2.mastery <= 0.74, "course std 004 partial: mastery in 0.4-0.74", () => r2.mastery);
  ok(typeof r2.completedAt === "string", "course std 004 partial: completedAt exists", () => r2.completedAt);
  ok(r2.assessmentResult !== null, "course std 004 partial: assessmentResult exists", () => r2.assessmentResult);
  ok(r2.nextAction === "go_rescue_pack", "course std 004 partial: nextAction go_rescue_pack", () => r2.nextAction);
  ok(r2.targetPracticeId === "rescue_pack_pre_a1_004_i_want", "course std 004 partial: targetPracticeId", () => r2.targetPracticeId);
  ok(includesValue(r2.weakChunks, "chunk_i_want"), "course std 004 partial: weakChunks includes chunk_i_want", () => r2.weakChunks);
  ok(r2.statePatch.completedLessonId === null, "course std 004 partial: statePatch.completedLessonId null", () => r2.statePatch.completedLessonId);
  ok(r2.statePatch.pendingRescuePack === "rescue_pack_pre_a1_004_i_want", "course std 004 partial: statePatch.pendingRescuePack", () => r2.statePatch.pendingRescuePack);
  ok(includesValue(r2.statePatch.weakChunks, "chunk_i_want"), "course std 004 partial: statePatch.weakChunks includes chunk_i_want", () => r2.statePatch.weakChunks);

  // 3) pre-a1-005 输入 'Thank you.' → passed/mastered
  const r3 = runLesson("pre-a1-005", "Thank you.");
  ok(r3.lessonId === "pre-a1-005", "course std 005 pass: lessonId", () => r3.lessonId);
  ok(["passed", "mastered"].includes(r3.status), "course std 005 pass: status", () => r3.status);
  ok(r3.targetLessonId === "pre-a1-006", "course std 005 pass: targetLessonId pre-a1-006", () => r3.targetLessonId);
  ok(r3.statePatch.completedLessonId === "pre-a1-005", "course std 005 pass: statePatch.completedLessonId", () => r3.statePatch.completedLessonId);
  ok(typeof r3.completedAt === "string", "course std 005 pass: completedAt exists", () => r3.completedAt);
  ok(r3.assessmentResult !== null, "course std 005 pass: assessmentResult exists", () => r3.assessmentResult);

  // 4) 老字段兼容
  ok(r.completionStatus === r.status, "course std compat: completionStatus == status", () => r.completionStatus);
  ok(r.nextRecommendationSignal !== null && typeof r.nextRecommendationSignal === "object", "course std compat: nextRecommendationSignal exists", () => r.nextRecommendationSignal);
  ok(r.nextRecommendationSignal?.targetLessonId === "pre-a1-005", "course std compat: nextRecommendationSignal.targetLessonId", () => r.nextRecommendationSignal?.targetLessonId);
  ok(r.assessment !== null && typeof r.assessment === "object", "course std compat: assessment (old field) exists", () => r.assessment);
  ok(typeof r.assessment?.recallPassed === "boolean", "course std compat: assessment.recallPassed (old field)", () => r.assessment?.recallPassed);
  ok(typeof r.assessment?.coreChunkCoverage === "number", "course std compat: assessment.coreChunkCoverage (old field)", () => r.assessment?.coreChunkCoverage);

  // 5) partial 路径老字段兼容
  ok(r2.completionStatus === r2.status, "course std partial compat: completionStatus == status", () => r2.completionStatus);
  ok(r2.nextRecommendationSignal?.targetPracticeId === "rescue_pack_pre_a1_004_i_want", "course std partial compat: nextRecommendationSignal.targetPracticeId", () => r2.nextRecommendationSignal?.targetPracticeId);
}
console.log("✅ CourseEngine standardized result passed");

// ── 五点七、LearningState applyCourseResult ─────────────────────────────────
// 验证 LearningState.applyCourseResult(courseResult) 能正确应用 statePatch
// 同时保持 recordLessonResult / completeRescuePack 老接口兼容
{
  // 重置状态，确保干净起点
  LearningState.resetLearningState();

  // 1) passed / mastered 路径：pre-a1-004 输入 'I want coffee.'
  const r1 = runLesson("pre-a1-004", "I want coffee.");
  LearningState.applyCourseResult(r1);
  const s1 = LearningState.getLearningState();
  ok(includesValue(s1.completedLessons, "pre-a1-004"), "apply 004 pass: completedLessons includes pre-a1-004", () => s1.completedLessons);
  ok(s1.lessonResults["pre-a1-004"] !== undefined, "apply 004 pass: lessonResults exists", () => s1.lessonResults["pre-a1-004"]);
  ok(typeof s1.lessonResults["pre-a1-004"].score === "number" && s1.lessonResults["pre-a1-004"].score >= 75, "apply 004 pass: score >= 75", () => s1.lessonResults["pre-a1-004"].score);
  ok(typeof s1.lessonResults["pre-a1-004"].mastery === "number" && s1.lessonResults["pre-a1-004"].mastery >= 0.75, "apply 004 pass: mastery >= 0.75", () => s1.lessonResults["pre-a1-004"].mastery);
  ok(!includesValue(s1.pendingRescuePacks.map((t) => t.id), "rescue_pack_pre_a1_004_i_want"), "apply 004 pass: no pendingRescuePack", () => s1.pendingRescuePacks);
  ok(!includesValue(s1.weakChunks, "chunk_i_want"), "apply 004 pass: no chunk_i_want in weakChunks", () => s1.weakChunks);

  // 2) partial 路径：pre-a1-004 输入 'want'
  LearningState.resetLearningState();
  const r2 = runLesson("pre-a1-004", "want");
  LearningState.applyCourseResult(r2);
  const s2 = LearningState.getLearningState();
  ok(!includesValue(s2.completedLessons, "pre-a1-004"), "apply 004 partial: NOT in completedLessons", () => s2.completedLessons);
  ok(s2.lessonResults["pre-a1-004"] !== undefined, "apply 004 partial: lessonResults exists", () => s2.lessonResults["pre-a1-004"]);
  ok(s2.lessonResults["pre-a1-004"].status === "partial", "apply 004 partial: status partial", () => s2.lessonResults["pre-a1-004"].status);
  ok(includesValue(s2.weakChunks, "chunk_i_want"), "apply 004 partial: weakChunks includes chunk_i_want", () => s2.weakChunks);
  ok(includesValue(s2.pendingRescuePacks.map((t) => t.id), "rescue_pack_pre_a1_004_i_want"), "apply 004 partial: pendingRescuePacks includes rescue_pack_pre_a1_004_i_want", () => s2.pendingRescuePacks.map((t) => t.id));
  ok(s2.pendingRescuePacks.find((t) => t.id === "rescue_pack_pre_a1_004_i_want")?.status === "pending", "apply 004 partial: pendingRescuePack.status pending", () => s2.pendingRescuePacks.find((t) => t.id === "rescue_pack_pre_a1_004_i_want")?.status);

  // 3) pre-a1-005 partial 路径
  LearningState.resetLearningState();
  const r3 = runLesson("pre-a1-005", "thank");
  LearningState.applyCourseResult(r3);
  const s3 = LearningState.getLearningState();
  ok(includesValue(s3.weakChunks, "chunk_thank_you"), "apply 005 partial: weakChunks includes chunk_thank_you", () => s3.weakChunks);
  ok(includesValue(s3.pendingRescuePacks.map((t) => t.id), "rescue_pack_pre_a1_005_thank_you"), "apply 005 partial: pendingRescuePacks includes rescue_pack_pre_a1_005_thank_you", () => s3.pendingRescuePacks.map((t) => t.id));

  // 4) 去重检查：重复 apply 同一个 partial result 两次
  LearningState.applyCourseResult(r3);
  const s4 = LearningState.getLearningState();
  const wc4 = s4.weakChunks.filter((id) => id === "chunk_thank_you").length;
  const pc4 = s4.pendingRescuePacks.filter((t) => t.id === "rescue_pack_pre_a1_005_thank_you").length;
  ok(wc4 === 1, "apply dedup: weakChunks not duplicated", () => wc4);
  ok(pc4 === 1, "apply dedup: pendingRescuePacks not duplicated", () => pc4);

  // 5) 老接口兼容：recordLessonResult 仍可用
  LearningState.resetLearningState();
  const oldStyleResult = {
    lessonId: "pre-a1-001",
    completionStatus: "passed",
    weakChunks: [],
    nextRecommendationSignal: { targetLessonId: "pre-a1-002" }
  };
  LearningState.recordLessonResult(oldStyleResult);
  const s5 = LearningState.getLearningState();
  ok(includesValue(s5.completedLessons, "pre-a1-001"), "apply compat: recordLessonResult still works (completedLessons)", () => s5.completedLessons);
  ok(s5.lessonResults["pre-a1-001"] !== undefined, "apply compat: recordLessonResult lessonResults exists", () => s5.lessonResults["pre-a1-001"]);

  // 6) completeRescuePack 清理逻辑仍正常
  LearningState.resetLearningState();
  const r6 = runLesson("pre-a1-004", "want");
  LearningState.applyCourseResult(r6);
  LearningState.completeRescuePack("rescue_pack_pre_a1_004_i_want");
  const s6 = LearningState.getLearningState();
  ok(!includesValue(s6.pendingRescuePacks.map((t) => t.id), "rescue_pack_pre_a1_004_i_want"), "apply rescue cleanup: pendingRescuePack cleared", () => s6.pendingRescuePacks.map((t) => t.id));
  ok(!includesValue(s6.weakChunks, "chunk_i_want"), "apply rescue cleanup: weakChunk cleared", () => s6.weakChunks);

  // 重置状态，避免污染后续用例
  LearningState.resetLearningState();
}
console.log("✅ LearningState applyCourseResult passed");

// ── 八点五、LearningState weaknesses persistence MVP ──────────────────────
// 验证 weaknesses 保存 / 去重 / 清理（passed 清理本课 / completeRescuePack / resolveWeakChunk）
{
  function findWeaknessByType(weaknesses, type) {
    return weaknesses.find((w) => w.type === type);
  }

  function countWeaknessesByLesson(weaknesses, lessonId) {
    return weaknesses.filter((w) => w.relatedLessonId === lessonId).length;
  }

  // 1) partial 保存 weaknesses（pre-a1-005 thank）
  //    Evidence Attribution Policy v1：文本输入只生成 expression weakness
  {
    LearningState.resetLearningState();
    const result = runLesson("pre-a1-005", "thank");
    LearningState.applyCourseResult(result);
    const state = LearningState.getLearningState();
    ok(Array.isArray(state.weaknesses) && state.weaknesses.length >= 1, "weak-state 1: weaknesses saved (expression only)", () => state.weaknesses?.length);

    const expr = findWeaknessByType(state.weaknesses, "expression");
    ok(Boolean(expr), "weak-state 1: expression weakness exists", () => state.weaknesses.map((w) => w.type));
    ok(expr?.id === "chunk_thank_you", "weak-state 1: expression id chunk_thank_you", () => expr?.id);
    ok(expr?.relatedChunkId === "chunk_thank_you", "weak-state 1: expression relatedChunkId", () => expr?.relatedChunkId);
    ok(expr?.relatedLessonId === "pre-a1-005", "weak-state 1: expression relatedLessonId", () => expr?.relatedLessonId);
    ok(expr?.recommendationType === "light_review", "weak-state 1: expression recommendationType", () => expr?.recommendationType);
    ok(expr?.status === "active", "weak-state 1: expression status active", () => expr?.status);
    ok(typeof expr?.createdAt === "string", "weak-state 1: expression createdAt", () => expr?.createdAt);
    ok(typeof expr?.updatedAt === "string", "weak-state 1: expression updatedAt", () => expr?.updatedAt);

    // Evidence Attribution Policy v1：文本输入不得生成 pronunciation / vocabulary weakness
    ok(!findWeaknessByType(state.weaknesses, "pronunciation"), "weak-state 1: no pronunciation weakness (text cannot infer)", () => state.weaknesses.map((w) => w.type));
    ok(!findWeaknessByType(state.weaknesses, "vocabulary"), "weak-state 1: no vocabulary weakness (text cannot infer)", () => state.weaknesses.map((w) => w.type));
  }

  // 2) 去重检查：重复 apply 同一个 partial result 两次，weaknesses 不重复
  {
    LearningState.resetLearningState();
    const result = runLesson("pre-a1-005", "thank");
    LearningState.applyCourseResult(result);
    LearningState.applyCourseResult(result); // 重复
    const state = LearningState.getLearningState();
    const thankWeaknesses = state.weaknesses.filter((w) => w.relatedLessonId === "pre-a1-005");
    const keys = thankWeaknesses.map((w) => `${w.type}::${w.id}`);
    const uniqueKeys = [...new Set(keys)];
    ok(keys.length === uniqueKeys.length, "weak-state 2: no duplicate weaknesses (type+id+relatedLessonId)", () => ({ keys, uniqueKeys }));
  }

  // 3) passed 清理本课 weaknesses
  {
    LearningState.resetLearningState();
    // 先 partial
    const partialResult = runLesson("pre-a1-005", "thank");
    LearningState.applyCourseResult(partialResult);
    let state = LearningState.getLearningState();
    ok(state.weaknesses.some((w) => w.relatedLessonId === "pre-a1-005"), "weak-state 3: partial added weaknesses", () => state.weaknesses.length);
    ok(state.weakChunks.includes("chunk_thank_you"), "weak-state 3: partial added weakChunk", () => state.weakChunks);

    // 再 passed
    const passedResult = runLesson("pre-a1-005", "Thank you.");
    LearningState.applyCourseResult(passedResult);
    state = LearningState.getLearningState();
    ok(countWeaknessesByLesson(state.weaknesses, "pre-a1-005") === 0, "weak-state 3: passed cleared lesson weaknesses", () => state.weaknesses.filter((w) => w.relatedLessonId === "pre-a1-005"));
    ok(!state.weakChunks.includes("chunk_thank_you"), "weak-state 3: passed cleared weakChunk", () => state.weakChunks);
    ok(!state.pendingRescuePacks.some((t) => t.id === "rescue_pack_pre_a1_005_thank_you"), "weak-state 3: passed cleared pendingRescuePack", () => state.pendingRescuePacks);
  }

  // 4) completeRescuePack 清理 weaknesses
  {
    LearningState.resetLearningState();
    const partialResult = runLesson("pre-a1-005", "thank");
    LearningState.applyCourseResult(partialResult);
    let state = LearningState.getLearningState();
    ok(state.weaknesses.some((w) => w.relatedChunkId === "chunk_thank_you"), "weak-state 4: partial added chunk_thank_you weaknesses", () => state.weaknesses.length);

    LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    state = LearningState.getLearningState();
    ok(!state.weakChunks.includes("chunk_thank_you"), "weak-state 4: completeRescuePack cleared weakChunk", () => state.weakChunks);
    ok(!state.pendingRescuePacks.some((t) => t.id === "rescue_pack_pre_a1_005_thank_you"), "weak-state 4: completeRescuePack cleared pending", () => state.pendingRescuePacks);
    ok(!state.weaknesses.some((w) => w.relatedChunkId === "chunk_thank_you"), "weak-state 4: completeRescuePack cleared weaknesses", () => state.weaknesses.filter((w) => w.relatedChunkId === "chunk_thank_you"));
    ok(state.completedRescuePacks.some((t) => t.id === "rescue_pack_pre_a1_005_thank_you"), "weak-state 4: completedRescuePacks has task", () => state.completedRescuePacks);
  }

  // 5) resolveWeakChunk 清理 weaknesses
  {
    LearningState.resetLearningState();
    // 手动构造 weakChunks + weaknesses
    LearningState.saveLearningState({
      version: 1,
      completedLessons: [],
      lessonResults: {},
      weakChunks: ["chunk_thank_you"],
      weakLessons: ["pre-a1-005"],
      pendingRescuePacks: [],
      completedRescuePacks: [],
      lightReviews: [],
      weaknesses: [
        { type: "expression", id: "chunk_thank_you", relatedChunkId: "chunk_thank_you", relatedLessonId: "pre-a1-005", status: "active" },
        { type: "pronunciation", id: "phonetics_th", relatedChunkId: "chunk_thank_you", relatedLessonId: "pre-a1-005", status: "active" }
      ],
      lastRecommendedLessonId: null,
      updatedAt: new Date().toISOString()
    });
    LearningState.resolveWeakChunk("chunk_thank_you");
    const state = LearningState.getLearningState();
    ok(!state.weakChunks.includes("chunk_thank_you"), "weak-state 5: resolveWeakChunk cleared weakChunk", () => state.weakChunks);
    ok(!state.weaknesses.some((w) => w.relatedChunkId === "chunk_thank_you"), "weak-state 5: resolveWeakChunk cleared weaknesses", () => state.weaknesses);
  }

  // 6) recordLessonResult 老接口兼容（无 weaknesses 不报错；有 weaknesses 可保存）
  {
    LearningState.resetLearningState();
    // 无 weaknesses：不报错
    LearningState.recordLessonResult({
      lessonId: "pre-a1-005",
      status: "partial",
      weakChunks: ["chunk_thank_you"],
      rescueTaskId: "rescue_pack_pre_a1_005_thank_you",
      nextLessonId: null,
      completedAt: new Date().toISOString()
    });
    let state = LearningState.getLearningState();
    ok(state.lessonResults["pre-a1-005"]?.status === "partial", "weak-state 6: recordLessonResult no weaknesses works", () => state.lessonResults["pre-a1-005"]?.status);

    // 有 weaknesses：可保存
    LearningState.recordLessonResult({
      lessonId: "pre-a1-005",
      status: "partial",
      weakChunks: ["chunk_thank_you"],
      weaknesses: [
        { type: "expression", id: "chunk_thank_you", label: "Thank you 表达", severity: "medium", source: "course_output", relatedLessonId: "pre-a1-005", relatedChunkId: "chunk_thank_you", recommendationType: "light_review" }
      ],
      completedAt: new Date().toISOString()
    });
    state = LearningState.getLearningState();
    ok(state.weaknesses.some((w) => w.type === "expression" && w.id === "chunk_thank_you"), "weak-state 6: recordLessonResult with weaknesses saved", () => state.weaknesses);
  }

  // 7) 旧 state 没有 weaknesses 字段时兼容（mergeDefaults 自动补 []）
  {
    LearningState.resetLearningState();
    // 手动写入一个没有 weaknesses 字段的旧 state
    const oldState = {
      version: 1,
      completedLessons: ["pre-a1-001"],
      lessonResults: {},
      weakChunks: [],
      weakLessons: [],
      pendingRescuePacks: [],
      completedRescuePacks: [],
      lightReviews: [],
      lastRecommendedLessonId: null,
      updatedAt: new Date().toISOString()
    };
    LearningState.saveLearningState(oldState);
    const state = LearningState.getLearningState();
    ok(Array.isArray(state.weaknesses) && state.weaknesses.length === 0, "weak-state 7: old state without weaknesses auto-filled", () => state.weaknesses);
  }

  // 重置状态，避免污染后续用例
  LearningState.resetLearningState();
}
console.log("✅ LearningState weaknesses persistence passed");

// ── 五点五、LearningState 完成调度更新 MVP ─────────────────────────────────
// 验证 completeRescuePack / resolveWeakChunk 写入调度记录（attemptCount +1，nextReviewAt = 1 天后）
{
  function isISO(v) {
    if (typeof v !== "string" || v.length === 0) return false;
    return !Number.isNaN(Date.parse(v));
  }

  function freshState() {
    return {
      version: 1,
      completedLessons: [],
      lessonResults: {},
      weakChunks: ["chunk_thank_you"],
      weakLessons: [],
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", lessonId: "pre-a1-005", chunkIds: ["chunk_thank_you"] }],
      completedRescuePacks: [],
      lightReviews: [],
      weaknesses: [{ type: "expression", id: "chunk_thank_you", relatedChunkId: "chunk_thank_you", status: "active" }],
      lastRecommendedLessonId: null,
      updatedAt: null
    };
  }

  // 1) completeRescuePack 写入 completedRescuePacks 调度对象
  {
    LearningState.resetLearningState();
    const state = freshState();
    LearningState.saveLearningState(state);
    const result = LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    ok(Boolean(result), "cs 1: completeRescuePack returns record", () => result);
    ok(result?.id === "rescue_pack_pre_a1_005_thank_you", "cs 1: id", () => result?.id);
    ok(result?.status === "completed", "cs 1: status completed", () => result?.status);
    ok(result?.attemptCount === 1, "cs 1: attemptCount 1", () => result?.attemptCount);
    ok(isISO(result?.lastPracticedAt), "cs 1: lastPracticedAt ISO", () => result?.lastPracticedAt);
    ok(isISO(result?.completedAt), "cs 1: completedAt ISO", () => result?.completedAt);
    ok(isISO(result?.updatedAt), "cs 1: updatedAt ISO", () => result?.updatedAt);
    ok(isISO(result?.nextReviewAt), "cs 1: nextReviewAt ISO", () => result?.nextReviewAt);
    ok(isISO(result?.dueAt), "cs 1: dueAt ISO", () => result?.dueAt);

    const after = LearningState.getLearningState();
    ok(!after.pendingRescuePacks.some((t) => (t?.id || t) === "rescue_pack_pre_a1_005_thank_you"), "cs 1: pendingRescuePacks removed", () => after.pendingRescuePacks);
    ok(!after.weakChunks.includes("chunk_thank_you"), "cs 1: weakChunks cleaned", () => after.weakChunks);
    ok(!after.weaknesses.some((w) => w.relatedChunkId === "chunk_thank_you"), "cs 1: weaknesses cleaned", () => after.weaknesses.length);
    ok(after.completedRescuePacks.some((t) => t?.id === "rescue_pack_pre_a1_005_thank_you"), "cs 1: completedRescuePacks has record", () => after.completedRescuePacks);
  }

  // 2) completeRescuePack 重复完成 attemptCount +1
  {
    LearningState.resetLearningState();
    const state = freshState();
    LearningState.saveLearningState(state);
    LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    // 再次完成（模拟同一天或不同天再次完成）
    const beforeSecond = LearningState.getLearningState();
    // 重新加到 pending 模拟再次完成
    beforeSecond.pendingRescuePacks = [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", chunkIds: ["chunk_thank_you"] }];
    LearningState.saveLearningState(beforeSecond);
    const result2 = LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    ok(result2?.attemptCount === 2, "cs 2: attemptCount 2", () => result2?.attemptCount);
    const after2 = LearningState.getLearningState();
    const records = after2.completedRescuePacks.filter((t) => t?.id === "rescue_pack_pre_a1_005_thank_you");
    ok(records.length === 1, "cs 2: no duplicate", () => records.length);
  }

  // 3) completedRescuePacks 旧字符串兼容
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState({
      ...freshState(),
      pendingRescuePacks: [],
      completedRescuePacks: ["rescue_pack_pre_a1_005_thank_you"]
    });
    const result = LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    ok(result?.id === "rescue_pack_pre_a1_005_thank_you", "cs 3: string upgraded id", () => result?.id);
    ok(result?.status === "completed", "cs 3: status completed", () => result?.status);
    ok(typeof result?.attemptCount === "number" && result.attemptCount >= 1, "cs 3: attemptCount >= 1", () => result?.attemptCount);
    const after = LearningState.getLearningState();
    ok(!after.completedRescuePacks.some((t) => typeof t === "string"), "cs 3: no string records", () => after.completedRescuePacks);
  }

  // 4) resolveWeakChunk 写入 lightReviews 调度对象
  {
    LearningState.resetLearningState();
    const state = {
      ...freshState(),
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [{ type: "expression", id: "chunk_thank_you", relatedChunkId: "chunk_thank_you", status: "active" }]
    };
    LearningState.saveLearningState(state);
    LearningState.resolveWeakChunk("chunk_thank_you");
    const after = LearningState.getLearningState();
    ok(!after.weakChunks.includes("chunk_thank_you"), "cs 4: weakChunks cleaned", () => after.weakChunks);
    ok(!after.weaknesses.some((w) => w.relatedChunkId === "chunk_thank_you"), "cs 4: weaknesses cleaned", () => after.weaknesses.length);
    const rec = after.lightReviews.find((t) => t?.id === "light_review_chunk_thank_you");
    ok(Boolean(rec), "cs 4: lightReviews has record", () => after.lightReviews);
    ok(rec?.type === "light_review", "cs 4: type light_review", () => rec?.type);
    ok(rec?.status === "completed", "cs 4: status completed", () => rec?.status);
    ok(rec?.attemptCount === 1, "cs 4: attemptCount 1", () => rec?.attemptCount);
    ok(isISO(rec?.lastPracticedAt), "cs 4: lastPracticedAt ISO", () => rec?.lastPracticedAt);
    ok(isISO(rec?.completedAt), "cs 4: completedAt ISO", () => rec?.completedAt);
    ok(isISO(rec?.updatedAt), "cs 4: updatedAt ISO", () => rec?.updatedAt);
    ok(isISO(rec?.nextReviewAt), "cs 4: nextReviewAt ISO", () => rec?.nextReviewAt);
    ok(isISO(rec?.dueAt), "cs 4: dueAt ISO", () => rec?.dueAt);
  }

  // 5) resolveWeakChunk 重复完成 attemptCount +1
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState({
      ...freshState(),
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
      weaknesses: []
    });
    LearningState.resolveWeakChunk("chunk_thank_you");
    // 再次完成
    const beforeSecond = LearningState.getLearningState();
    beforeSecond.weakChunks = ["chunk_thank_you"];
    LearningState.saveLearningState(beforeSecond);
    LearningState.resolveWeakChunk("chunk_thank_you");
    const after = LearningState.getLearningState();
    const recs = after.lightReviews.filter((t) => t?.id === "light_review_chunk_thank_you");
    ok(recs.length === 1, "cs 5: no duplicate", () => recs.length);
    ok(recs[0]?.attemptCount === 2, "cs 5: attemptCount 2", () => recs[0]?.attemptCount);
  }

  // 6) lightReviews 旧字符串兼容
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState({
      ...freshState(),
      pendingRescuePacks: [],
      weakChunks: ["chunk_thank_you"],
      weaknesses: [],
      lightReviews: ["light_review_chunk_thank_you"]
    });
    LearningState.resolveWeakChunk("chunk_thank_you");
    const after = LearningState.getLearningState();
    const rec = after.lightReviews.find((t) => t?.id === "light_review_chunk_thank_you");
    ok(Boolean(rec), "cs 6: string upgraded to object", () => after.lightReviews);
    ok(rec?.status === "completed", "cs 6: status completed", () => rec?.status);
    ok(typeof rec?.attemptCount === "number" && rec.attemptCount >= 1, "cs 6: attemptCount >= 1", () => rec?.attemptCount);
    ok(!after.lightReviews.some((t) => typeof t === "string"), "cs 6: no string records", () => after.lightReviews);
  }

  // 7) nextReviewAt / dueAt 时间检查
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState(freshState());
    const result = LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    const lastMs = Date.parse(result.lastPracticedAt);
    const nextMs = Date.parse(result.nextReviewAt);
    const dueMs = Date.parse(result.dueAt);
    ok(nextMs > lastMs, "cs 7: nextReviewAt > lastPracticedAt", () => ({ last: result.lastPracticedAt, next: result.nextReviewAt }));
    ok(result.dueAt === result.nextReviewAt, "cs 7: dueAt === nextReviewAt", () => ({ due: result.dueAt, next: result.nextReviewAt }));
    ok(nextMs - lastMs >= 23 * 60 * 60 * 1000, "cs 7: nextReviewAt ~1 day later", () => nextMs - lastMs);
  }
}
console.log("✅ LearningState completion scheduling updates passed");

// ── 五点六、LearningState 按类型间隔规则 MVP ───────────────────────────────
// 验证不同类型弱点使用不同复习间隔
{
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  const TWO_DAYS_MS = 2 * ONE_DAY_MS;

  // 1) getReviewIntervalMs 规则
  ok(LearningState.getReviewIntervalMs("expression") === ONE_DAY_MS, "iv 1: expression 24h", () => LearningState.getReviewIntervalMs("expression"));
  ok(LearningState.getReviewIntervalMs("pronunciation") === SIX_HOURS_MS, "iv 1: pronunciation 6h", () => LearningState.getReviewIntervalMs("pronunciation"));
  ok(LearningState.getReviewIntervalMs("vocabulary") === ONE_DAY_MS, "iv 1: vocabulary 24h", () => LearningState.getReviewIntervalMs("vocabulary"));
  ok(LearningState.getReviewIntervalMs("grammar") === TWO_DAYS_MS, "iv 1: grammar 48h", () => LearningState.getReviewIntervalMs("grammar"));
  ok(LearningState.getReviewIntervalMs("rescue_pack") === ONE_DAY_MS, "iv 1: rescue_pack 24h", () => LearningState.getReviewIntervalMs("rescue_pack"));
  ok(LearningState.getReviewIntervalMs("light_review") === ONE_DAY_MS, "iv 1: light_review 24h", () => LearningState.getReviewIntervalMs("light_review"));
  ok(LearningState.getReviewIntervalMs("unknown") === ONE_DAY_MS, "iv 1: unknown 24h", () => LearningState.getReviewIntervalMs("unknown"));
  ok(LearningState.getReviewIntervalMs({ type: "pronunciation" }) === SIX_HOURS_MS, "iv 1: record.type pronunciation 6h", () => LearningState.getReviewIntervalMs({ type: "pronunciation" }));
  ok(LearningState.getReviewIntervalMs({ recommendationType: "grammar" }) === TWO_DAYS_MS, "iv 1: record.recommendationType grammar 48h", () => LearningState.getReviewIntervalMs({ recommendationType: "grammar" }));

  // 2) createReviewScheduleForType pronunciation（6h）
  {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const sched = LearningState.createReviewScheduleForType("pronunciation", {}, now);
    ok(sched.lastPracticedAt === "2026-01-01T00:00:00.000Z", "iv 2: lastPracticedAt", () => sched.lastPracticedAt);
    ok(sched.nextReviewAt === "2026-01-01T06:00:00.000Z", "iv 2: nextReviewAt 6h later", () => sched.nextReviewAt);
    ok(sched.dueAt === sched.nextReviewAt, "iv 2: dueAt === nextReviewAt", () => sched.dueAt);
    ok(sched.reviewIntervalMs === SIX_HOURS_MS, "iv 2: reviewIntervalMs 6h", () => sched.reviewIntervalMs);
    ok(sched.attemptCount === 1, "iv 2: attemptCount 1", () => sched.attemptCount);
    ok(sched.status === "completed", "iv 2: status completed", () => sched.status);
  }

  // 3) createReviewScheduleForType grammar（48h）
  {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const sched = LearningState.createReviewScheduleForType("grammar", {}, now);
    ok(sched.nextReviewAt === "2026-01-03T00:00:00.000Z", "iv 3: nextReviewAt 2 days later", () => sched.nextReviewAt);
    ok(sched.dueAt === sched.nextReviewAt, "iv 3: dueAt === nextReviewAt", () => sched.dueAt);
    ok(sched.reviewIntervalMs === TWO_DAYS_MS, "iv 3: reviewIntervalMs 48h", () => sched.reviewIntervalMs);
  }

  // 4) attemptCount 兼容
  {
    const now = new Date("2026-01-01T00:00:00.000Z");
    const sched = LearningState.createReviewScheduleForType("vocabulary", { attemptCount: 2 }, now);
    ok(sched.attemptCount === 3, "iv 4: attemptCount 3", () => sched.attemptCount);
    ok(sched.nextReviewAt === "2026-01-02T00:00:00.000Z", "iv 4: nextReviewAt 1 day later", () => sched.nextReviewAt);
  }

  // 5) completeRescuePack 仍为 1 天后
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState({
      version: 1,
      completedLessons: [],
      lessonResults: {},
      weakChunks: ["chunk_thank_you"],
      weakLessons: [],
      pendingRescuePacks: [{ id: "rescue_pack_pre_a1_005_thank_you", type: "rescue_pack", lessonId: "pre-a1-005", chunkIds: ["chunk_thank_you"] }],
      completedRescuePacks: [],
      lightReviews: [],
      weaknesses: [],
      lastRecommendedLessonId: null,
      updatedAt: null
    });
    const result = LearningState.completeRescuePack("rescue_pack_pre_a1_005_thank_you");
    ok(result?.reviewIntervalMs === ONE_DAY_MS, "iv 5: rescue_pack reviewIntervalMs 24h", () => result?.reviewIntervalMs);
    const lastMs = Date.parse(result.lastPracticedAt);
    const nextMs = Date.parse(result.nextReviewAt);
    ok(nextMs - lastMs >= ONE_DAY_MS - 1000 && nextMs - lastMs <= ONE_DAY_MS + 1000, "iv 5: rescue_pack ~24h", () => nextMs - lastMs);
    ok(result.dueAt === result.nextReviewAt, "iv 5: dueAt === nextReviewAt", () => result.dueAt);
  }

  // 6) resolveWeakChunk / light_review 仍为 1 天后
  {
    LearningState.resetLearningState();
    LearningState.saveLearningState({
      version: 1,
      completedLessons: [],
      lessonResults: {},
      weakChunks: ["chunk_thank_you"],
      weakLessons: [],
      pendingRescuePacks: [],
      completedRescuePacks: [],
      lightReviews: [],
      weaknesses: [],
      lastRecommendedLessonId: null,
      updatedAt: null
    });
    LearningState.resolveWeakChunk("chunk_thank_you");
    const after = LearningState.getLearningState();
    const rec = after.lightReviews.find((t) => t?.id === "light_review_chunk_thank_you");
    ok(rec?.reviewIntervalMs === ONE_DAY_MS, "iv 6: light_review reviewIntervalMs 24h", () => rec?.reviewIntervalMs);
    const lastMs = Date.parse(rec.lastPracticedAt);
    const nextMs = Date.parse(rec.nextReviewAt);
    ok(nextMs - lastMs >= ONE_DAY_MS - 1000 && nextMs - lastMs <= ONE_DAY_MS + 1000, "iv 6: light_review ~24h", () => nextMs - lastMs);
    ok(rec.dueAt === rec.nextReviewAt, "iv 6: dueAt === nextReviewAt", () => rec.dueAt);
  }
}
console.log("✅ LearningState review intervals by type passed");

// ── 五点七、PracticeEngine 到期 completed 重新推荐 MVP ─────────────────────
// 验证 completedRescuePacks / lightReviews 到期后重新进入推荐队列
{
  const now = new Date();
  const past = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const future = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  function emptyState() {
    return {
      version: 1,
      completedLessons: [],
      lessonResults: {},
      weakChunks: [],
      weakLessons: [],
      pendingRescuePacks: [],
      completedRescuePacks: [],
      lightReviews: [],
      weaknesses: [],
      lastRecommendedLessonId: null,
      updatedAt: null
    };
  }

  // 1) due completed rescue_pack 重新推荐
  {
    const state = emptyState();
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs.length > 0, "dc 1: has recommendations", () => recs.length);
    ok(recs[0].type === "rescue_pack", "dc 1: first type rescue_pack", () => recs[0]?.type);
    ok(recs[0].source === "completed_schedule", "dc 1: source completed_schedule", () => recs[0]?.source);
    ok(recs[0].scheduleStatus === "due", "dc 1: scheduleStatus due", () => recs[0]?.scheduleStatus);
    ok(recs[0].taskId === "rescue_pack_pre_a1_005_thank_you", "dc 1: taskId", () => recs[0]?.taskId);
    ok(recs[0].priority === 90, "dc 1: priority 90", () => recs[0]?.priority);
    ok(Boolean(recs[0].dueAt), "dc 1: dueAt exists", () => recs[0]?.dueAt);
    ok(recs[0].targetId === "rescue_pack_pre_a1_005_thank_you", "dc 1: targetId", () => recs[0]?.targetId);
  }

  // 2) future completed rescue_pack 不推荐
  {
    const state = emptyState();
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      dueAt: future,
      nextReviewAt: future,
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "default", "dc 2: first default", () => recs[0]?.type);
    ok(!recs.some((r) => r.type === "rescue_pack" && r.source === "completed_schedule"), "dc 2: no completed rescue_pack", () => recs.map(r => r.type));
  }

  // 3) completed rescue_pack 无 dueAt 不推荐
  {
    const state = emptyState();
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "default", "dc 3: first default", () => recs[0]?.type);
    ok(!recs.some((r) => r.source === "completed_schedule"), "dc 3: no completed_schedule", () => recs.map(r => r.source));
  }

  // 4) completed rescue_pack invalid dueAt 不推荐
  {
    const state = emptyState();
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      dueAt: "bad-date",
      nextReviewAt: "bad-date",
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "default", "dc 4: first default", () => recs[0]?.type);
    ok(!recs.some((r) => r.source === "completed_schedule"), "dc 4: no completed_schedule", () => recs.map(r => r.source));
  }

  // 5) pending rescue_pack 高于 due completed rescue_pack
  {
    const state = emptyState();
    state.pendingRescuePacks = ["rescue_pack_pre_a1_004_i_want"];
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "rescue_pack", "dc 5: first rescue_pack", () => recs[0]?.type);
    ok(recs[0].source === "pending_rescue_pack", "dc 5: source pending_rescue_pack", () => recs[0]?.source);
    ok(recs[0].priority === 100, "dc 5: priority 100", () => recs[0]?.priority);
    ok(recs[0].taskId === "rescue_pack_pre_a1_004_i_want", "dc 5: taskId pending", () => recs[0]?.taskId);
  }

  // 6) due completed light_review 重新推荐
  {
    const state = emptyState();
    state.lightReviews = [{
      id: "light_review_chunk_thank_you",
      type: "light_review",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkId: "chunk_thank_you",
      relatedChunkId: "chunk_thank_you"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs.length > 0, "dc 6: has recommendations", () => recs.length);
    ok(recs[0].type === "light_review", "dc 6: first type light_review", () => recs[0]?.type);
    ok(recs[0].source === "completed_schedule", "dc 6: source completed_schedule", () => recs[0]?.source);
    ok(recs[0].scheduleStatus === "due", "dc 6: scheduleStatus due", () => recs[0]?.scheduleStatus);
    ok(recs[0].taskId === "light_review_chunk_thank_you", "dc 6: taskId", () => recs[0]?.taskId);
    ok(recs[0].priority === 70, "dc 6: priority 70", () => recs[0]?.priority);
  }

  // 7) future completed light_review 不推荐
  {
    const state = emptyState();
    state.lightReviews = [{
      id: "light_review_chunk_thank_you",
      type: "light_review",
      status: "completed",
      dueAt: future,
      nextReviewAt: future,
      attemptCount: 1,
      chunkId: "chunk_thank_you",
      relatedChunkId: "chunk_thank_you"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "default", "dc 7: first default", () => recs[0]?.type);
    ok(!recs.some((r) => r.source === "completed_schedule"), "dc 7: no completed_schedule", () => recs.map(r => r.source));
  }

  // 8) active weakChunks light_review 高于 due completed light_review
  {
    const state = emptyState();
    state.weakChunks = ["chunk_i_want"];
    state.lightReviews = [{
      id: "light_review_chunk_thank_you",
      type: "light_review",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkId: "chunk_thank_you",
      relatedChunkId: "chunk_thank_you"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "light_review", "dc 8: first light_review", () => recs[0]?.type);
    ok(recs[0].source === "weak_chunk", "dc 8: source weak_chunk", () => recs[0]?.source);
    ok(recs[0].priority === 80, "dc 8: priority 80", () => recs[0]?.priority);
    ok(recs[0].chunkId === "chunk_i_want", "dc 8: chunkId chunk_i_want", () => recs[0]?.chunkId);
  }

  // 9) due completed light_review 高于 typed weaknesses
  {
    const state = emptyState();
    state.lightReviews = [{
      id: "light_review_chunk_thank_you",
      type: "light_review",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkId: "chunk_thank_you",
      relatedChunkId: "chunk_thank_you"
    }];
    state.weaknesses = [{
      type: "pronunciation",
      id: "phonetics_th",
      label: "th 发音",
      severity: "low",
      relatedLessonId: "pre-a1-005",
      relatedChunkId: "chunk_thank_you",
      recommendationType: "pronunciation",
      status: "active"
    }];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "light_review", "dc 9: first light_review", () => recs[0]?.type);
    ok(recs[0].source === "completed_schedule", "dc 9: source completed_schedule", () => recs[0]?.source);
    ok(recs[0].priority === 70, "dc 9: priority 70", () => recs[0]?.priority);
    const pronunciationIdx = recs.findIndex((r) => r.type === "pronunciation");
    ok(pronunciationIdx > 0, "dc 9: pronunciation after light_review", () => pronunciationIdx);
  }

  // 10) completed old string 不推荐且不报错
  {
    const state = emptyState();
    state.completedRescuePacks = ["rescue_pack_pre_a1_005_thank_you"];
    state.lightReviews = ["light_review_chunk_thank_you"];
    const recs = PracticeEngine.getRecommendations(state);
    ok(recs[0].type === "default", "dc 10: first default", () => recs[0]?.type);
    ok(!recs.some((r) => r.source === "completed_schedule"), "dc 10: no completed_schedule", () => recs.map(r => r.source));
  }

  // 11) getTopRecommendation 一致
  {
    const state = emptyState();
    state.completedRescuePacks = [{
      id: "rescue_pack_pre_a1_005_thank_you",
      type: "rescue_pack",
      status: "completed",
      dueAt: past,
      nextReviewAt: past,
      attemptCount: 1,
      chunkIds: ["chunk_thank_you"],
      lessonId: "pre-a1-005"
    }];
    const top = PracticeEngine.getTopRecommendation(state);
    const first = PracticeEngine.getRecommendations(state)[0];
    ok(Boolean(top), "dc 11: top exists", () => top);
    ok(top?.id === first?.id && top?.type === first?.type, "dc 11: top === first", () => ({ top: top?.id, first: first?.id }));
  }
}
console.log("✅ PracticeEngine due completed reviews passed");

// ────────────────────────────────────────────────────────────────────────────
// 5) 汇总
// ────────────────────────────────────────────────────────────────────────────
if (failures > 0) {
  console.error(`\n❌ ${failures} check(s) failed.`);
  process.exit(1);
}
console.log("✅ All learning engine checks passed");
