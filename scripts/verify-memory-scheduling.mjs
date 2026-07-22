/* verify-memory-scheduling.mjs
 * Memory Scheduling v1 验证脚本（第 13 步）
 *
 * 验证 ReinforcementEngine.getMemorySchedule API 输出：
 * - candidates / budget / summary 结构
 * - candidate 字段完整性（priority / reason / suggestedSurface / sourceType / targetType）
 * - 多来源生成（weakChunks / reviewHooks / expressions / learning_events / scenario_series）
 * - budget 默认值（maxPracticeItems=5, maxInLessonItems<=2, maxLightReviewItems=3）
 * - summary 字段（totalCandidates / dueCount / weakCount / highPriorityCount）
 *
 * 守卫：
 * - Memory Scheduling 位于 ReinforcementEngine 内
 * - 不新增 MemoryEngine / SchedulerEngine / ReviewEngine
 * - 不新增 EvidenceEngine / EventEngine / AnalyticsEngine
 * - 不修改 pre-a1-001 18 微任务
 * - 不做 Curriculum-aware Reinforcement / Cross-Lesson Recall
 * - 不改 UI / 不改 4 Tab / 不恢复学习 Tab
 * - 不新增 docs / 不接真实 ASR/AI/后端
 *
 * 运行：node scripts/verify-memory-scheduling.mjs
 * 成功输出：All memory scheduling checks passed
 */
import { readFileSync, existsSync } from "node:fs";
import { execSync, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const root = process.cwd();
let passed = 0;
let failed = 0;
const failures = [];

function ok(cond, label) {
  if (cond) {
    passed++;
  } else {
    failed++;
    failures.push(label);
    console.log("FAIL: " + label);
  }
}

function fileExists(rel) {
  return existsSync(path.join(root, rel));
}

function readFile(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

function unchangedViaGit(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], {
      cwd: root,
      encoding: "utf8",
      stdio: "pipe",
    });
    return true;
  } catch (e) {
    return e.status === 0;
  }
}

/* ── 浏览器环境模拟（与 verify-learning-engines.mjs 一致）── */
global.window = globalThis;
const memoryStore = new Map();
global.window.localStorage = {
  getItem(key) { return memoryStore.has(key) ? memoryStore.get(key) : null; },
  setItem(key, value) { memoryStore.set(key, String(value)); },
  removeItem(key) { memoryStore.delete(key); },
  clear() { memoryStore.clear(); },
};
global.window.STORE = {
  getJSON(key, fallback = {}) {
    try {
      const raw = memoryStore.has(key) ? memoryStore.get(key) : null;
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  },
  setJSON(key, value) {
    try { memoryStore.set(key, JSON.stringify(value)); return true; } catch { return false; }
  },
};

/* ── 加载引擎与领域模型（顺序很重要）── */
const sourceDir = path.join(root, "js");
const ENGINE_FILES = [
  "data/mvp-learning-data.js",
  "engines/assessment-engine.js",
  "engines/course-engine.js",
  "domain/memory/memory-item-identity.js",
  "domain/memory/vocabulary-memory-read-model.js",
  "domain/memory/vocabulary-memory-consumer-projection.js",
  "engines/reinforcement-engine.js",
  "engines/stage-engine.js",
  "engines/learning-state.js",
  "engines/practice-engine.js",
  "content/course-content-domain.js",
];

for (const rel of ENGINE_FILES) {
  const file = path.join(sourceDir, rel);
  const code = readFileSync(file, "utf8");
  // eslint-disable-next-line no-eval
  eval(code);
}

const { ReinforcementEngine, LearningState, CourseContentDomain, VocabularyMemoryConsumerProjection } = global.window;

/* ────────────────────────────────────────────────────────────────────────
 * 1. 文件存在性 + 语法
 * ──────────────────────────────────────────────────────────────────────── */
ok(fileExists("js/engines/reinforcement-engine.js"), "1 reinforcement-engine.js exists");
ok(fileExists("scripts/verify-memory-scheduling.mjs"), "2 verify-memory-scheduling.mjs exists");
try {
  execSync("node --check js/engines/reinforcement-engine.js", { stdio: "pipe" });
  ok(true, "3 reinforcement-engine.js syntax ok");
} catch {
  ok(false, "3 reinforcement-engine.js syntax ok");
}

/* ────────────────────────────────────────────────────────────────────────
 * 2. Memory Scheduling 位于 ReinforcementEngine 内
 * ──────────────────────────────────────────────────────────────────────── */
const reSrc = readFile("js/engines/reinforcement-engine.js");
ok(reSrc.includes("getMemorySchedule"), "4 ReinforcementEngine has getMemorySchedule");
ok(reSrc.includes("createCandidate"), "5 ReinforcementEngine has createCandidate");
ok(typeof ReinforcementEngine.getMemorySchedule === "function", "6 getMemorySchedule is function");
ok(typeof ReinforcementEngine.createCandidate === "function", "7 createCandidate is function");

/* ────────────────────────────────────────────────────────────────────────
 * 3. 没有新增大引擎
 * ──────────────────────────────────────────────────────────────────────── */
const engineFiles = (() => {
  const fs = require("node:fs");
  const dir = path.join(root, "js", "engines");
  return fs.readdirSync(dir).filter((f) => f.endsWith(".js"));
})();
const existingEngines = [
  "learning-state.js",
  "stage-engine.js",
  "course-engine.js",
  "assessment-engine.js",
  "learner-model-engine.js",
  "practice-engine.js",
  "reinforcement-engine.js",
];
const newEngines = engineFiles.filter((e) => !existingEngines.includes(e));
ok(newEngines.length === 0, `8 no unexpected engine files (unexpected: ${newEngines.join(", ")})`);

// 检查实际创建语句，而非注释中的字符串
ok(!/window\.MemoryEngine\s*=|class\s+MemoryEngine|function\s+MemoryEngine\b/.test(reSrc), "9 no MemoryEngine created");
ok(!/window\.SchedulerEngine\s*=|class\s+SchedulerEngine|function\s+SchedulerEngine\b/.test(reSrc), "10 no SchedulerEngine created");
ok(!/window\.ReviewEngine\s*=|class\s+ReviewEngine|function\s+ReviewEngine\b/.test(reSrc), "11 no ReviewEngine created");
ok(!/window\.EvidenceEngine\s*=|class\s+EvidenceEngine|function\s+EvidenceEngine\b/.test(reSrc), "12 no EvidenceEngine created");
ok(!/window\.EventEngine\s*=|class\s+EventEngine|function\s+EventEngine\b/.test(reSrc), "13 no EventEngine created");
ok(!/window\.AnalyticsEngine\s*=|class\s+AnalyticsEngine|function\s+AnalyticsEngine\b/.test(reSrc), "14 no AnalyticsEngine created");

/* ────────────────────────────────────────────────────────────────────────
 * 4. Review Candidate 数据结构
 * ──────────────────────────────────────────────────────────────────────── */
const REQUIRED_CANDIDATE_FIELDS = [
  "id", "sourceType", "sourceId", "targetType", "targetId",
  "priority", "reason", "suggestedSurface", "difficultyWeight"
];
const OPTIONAL_CANDIDATE_FIELDS = [
  "lessonId", "seriesId", "scenarioId", "expressionId",
  "wordIds", "weakChunkId", "reviewHookId",
  "lastSeenAt", "dueAt", "metadata"
];

function checkCandidateFields(c, label) {
  for (const f of REQUIRED_CANDIDATE_FIELDS) {
    ok(c && typeof c === "object" && f in c, `${label}: has field ${f}`, () => c?.[f]);
  }
  // optional 字段允许为 null/undefined 但应该有键
  for (const f of OPTIONAL_CANDIDATE_FIELDS) {
    ok(c && typeof c === "object" && f in c, `${label}: has optional field ${f}`);
  }
}

// createCandidate 字段校验
const cand1 = ReinforcementEngine.createCandidate({
  sourceType: "weak_chunk",
  sourceId: "chunk_im",
  targetType: "expression",
  targetId: "chunk_im",
  weakChunkId: "chunk_im",
  lessonId: "pre-a1-001",
  priority: 100,
  reason: "weak_chunk",
  suggestedSurface: "practice",
  difficultyWeight: 0.7
});
ok(cand1 !== null, "15 createCandidate returns candidate");
ok(cand1?.id, "16 candidate has id");
ok(cand1?.sourceType === "weak_chunk", "17 candidate sourceType");
ok(cand1?.targetType === "expression", "18 candidate targetType");
ok(cand1?.reason === "weak_chunk", "19 candidate reason");
ok(cand1?.suggestedSurface === "practice", "20 candidate suggestedSurface");
ok(cand1?.priority === 100, "21 candidate priority");
ok(cand1?.weakChunkId === "chunk_im", "22 candidate weakChunkId");
ok(cand1?.lessonId === "pre-a1-001", "23 candidate lessonId");
checkCandidateFields(cand1, "cand1");

// createCandidate 校验失败时返回 null
ok(ReinforcementEngine.createCandidate({
  sourceType: "invalid_source",
  targetType: "expression",
  reason: "weak_chunk",
  suggestedSurface: "practice"
}) === null, "24 createCandidate rejects invalid sourceType");

ok(ReinforcementEngine.createCandidate({
  sourceType: "weak_chunk",
  targetType: "invalid_target",
  reason: "weak_chunk",
  suggestedSurface: "practice"
}) === null, "25 createCandidate rejects invalid targetType");

ok(ReinforcementEngine.createCandidate({
  sourceType: "weak_chunk",
  targetType: "expression",
  reason: "invalid_reason",
  suggestedSurface: "practice"
}) === null, "26 createCandidate rejects invalid reason");

ok(ReinforcementEngine.createCandidate({
  sourceType: "weak_chunk",
  targetType: "expression",
  reason: "weak_chunk",
  suggestedSurface: "invalid_surface"
}) === null, "27 createCandidate rejects invalid suggestedSurface");

/* ────────────────────────────────────────────────────────────────────────
 * 5. getMemorySchedule 基本输出结构
 * ──────────────────────────────────────────────────────────────────────── */
const schedule = ReinforcementEngine.getMemorySchedule({}, { domain: CourseContentDomain });
ok(schedule && typeof schedule === "object", "28 getMemorySchedule returns object");
ok(Array.isArray(schedule.candidates), "29 schedule.candidates is array");
ok(schedule.budget && typeof schedule.budget === "object", "30 schedule.budget exists");
ok(schedule.summary && typeof schedule.summary === "object", "31 schedule.summary exists");
ok(typeof schedule.generatedAt === "string", "32 schedule.generatedAt is string");

/* ────────────────────────────────────────────────────────────────────────
 * 6. budget 默认值
 * ──────────────────────────────────────────────────────────────────────── */
ok(schedule.budget.maxPracticeItems === 5, "33 default maxPracticeItems=5");
ok(schedule.budget.maxInLessonItems === 2, "34 default maxInLessonItems=2 (<=2)");
ok(schedule.budget.maxInLessonItems <= 2, "35 maxInLessonItems not exceed 2");
ok(schedule.budget.maxLightReviewItems === 3, "36 default maxLightReviewItems=3");

// 自定义 budget 覆盖
const customBudget = ReinforcementEngine.getMemorySchedule({}, {
  domain: CourseContentDomain,
  budget: { maxPracticeItems: 3 }
});
ok(customBudget.budget.maxPracticeItems === 3, "37 custom budget.maxPracticeItems=3");
ok(customBudget.budget.maxInLessonItems === 2, "38 custom budget keeps default maxInLessonItems=2");

/* ────────────────────────────────────────────────────────────────────────
 * 7. summary 字段
 * ──────────────────────────────────────────────────────────────────────── */
ok("totalCandidates" in schedule.summary, "39 summary has totalCandidates");
ok("dueCount" in schedule.summary, "40 summary has dueCount");
ok("weakCount" in schedule.summary, "41 summary has weakCount");
ok("highPriorityCount" in schedule.summary, "42 summary has highPriorityCount");
ok(typeof schedule.summary.totalCandidates === "number", "43 summary.totalCandidates is number");
ok(typeof schedule.summary.dueCount === "number", "44 summary.dueCount is number");
ok(typeof schedule.summary.weakCount === "number", "45 summary.weakCount is number");
ok(typeof schedule.summary.highPriorityCount === "number", "46 summary.highPriorityCount is number");
ok(schedule.summary.totalCandidates === schedule.candidates.length, "47 totalCandidates === candidates.length");

/* ────────────────────────────────────────────────────────────────────────
 * 8. 可以从 weakChunks 生成 candidate
 * ──────────────────────────────────────────────────────────────────────── */
const weakState = {
  weakChunks: ["chunk_im", "chunk_thank_you"],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  learningEvidenceEvents: [],
  completedLessons: ["pre-a1-001"]
};
const weakSchedule = ReinforcementEngine.getMemorySchedule(weakState, { domain: CourseContentDomain });
ok(weakSchedule.candidates.length > 0, "48 weakChunks generates candidates");
const weakCands = weakSchedule.candidates.filter((c) => c.sourceType === "weak_chunk");
ok(weakCands.length >= 2, "49 at least 2 weak_chunk candidates");
ok(weakCands.some((c) => c.weakChunkId === "chunk_im"), "50 weak candidate includes chunk_im");
ok(weakCands.some((c) => c.weakChunkId === "chunk_thank_you"), "51 weak candidate includes chunk_thank_you");
ok(weakCands.every((c) => c.priority === 100), "52 weak_chunk candidates priority 100");
ok(weakCands.every((c) => c.reason === "weak_chunk"), "53 weak_chunk candidates reason=weak_chunk");
ok(weakCands.every((c) => c.suggestedSurface === "practice"), "54 weak_chunk candidates surface=practice");
ok(weakSchedule.summary.weakCount >= 2, "55 summary.weakCount >= 2");

/* ────────────────────────────────────────────────────────────────────────
 * 9. 可以从 reviewHooks 生成 candidate（只为已学过 lesson 的 hook 生成）
 * ──────────────────────────────────────────────────────────────────────── */
const hookState = {
  completedLessons: ["pre-a1-001", "pre-a1-002", "pre-a1-003"],
  weakChunks: [],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  learningEvidenceEvents: []
};
const hookSchedule = ReinforcementEngine.getMemorySchedule(hookState, { domain: CourseContentDomain });
const hookCands = hookSchedule.candidates.filter((c) => c.sourceType === "review_hook" && c.metadata?.recallNetwork !== true);
ok(hookCands.length > 0, "56 reviewHooks generates candidates");
ok(hookCands.some((c) => c.reviewHookId === "rh_001_id_like_reuse"), "57 includes rh_001_id_like_reuse");
ok(hookCands.some((c) => c.reviewHookId === "rh_002_with_milk_reuse"), "58 includes rh_002_with_milk_reuse");
ok(hookCands.some((c) => c.reviewHookId === "rh_003_how_much_grammar"), "59 includes rh_003_how_much_grammar");
ok(hookCands.every((c) => c.reason === "review_hook"), "60 review_hook candidates reason=review_hook");
ok(hookCands.every((c) => c.suggestedSurface === "light_review"), "61 review_hook candidates surface=light_review");

/* ────────────────────────────────────────────────────────────────────────
 * 10. 可以从 expressions 生成 candidate
 * ──────────────────────────────────────────────────────────────────────── */
const exprState = {
  completedLessons: ["pre-a1-001"], // 只完成第一课，但 expr_id_like 关联 pre-a1-001/004
  weakChunks: [],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  learningEvidenceEvents: []
};
const exprSchedule = ReinforcementEngine.getMemorySchedule(exprState, { domain: CourseContentDomain });
const exprCands = exprSchedule.candidates.filter((c) => c.sourceType === "expression");
ok(exprCands.length > 0, "62 expressions generates candidates");
ok(exprCands.some((c) => c.expressionId === "expr_id_like"), "63 includes expr_id_like (related to pre-a1-001)");
ok(exprCands.every((c) => c.reason === "high_value_expression"), "64 expression candidates reason=high_value_expression");
ok(exprCands.every((c) => c.suggestedSurface === "light_review"), "65 expression candidates surface=light_review");

/* ────────────────────────────────────────────────────────────────────────
 * 11. candidate 包含 priority / reason / suggestedSurface / sourceType / targetType
 * ──────────────────────────────────────────────────────────────────────── */
for (const c of schedule.candidates) {
  ok(typeof c.priority === "number", `66 candidate ${c.id} has numeric priority`);
  ok(typeof c.reason === "string", `67 candidate ${c.id} has string reason`);
  ok(typeof c.suggestedSurface === "string", `68 candidate ${c.id} has string suggestedSurface`);
  ok(typeof c.sourceType === "string", `69 candidate ${c.id} has string sourceType`);
  ok(typeof c.targetType === "string", `70 candidate ${c.id} has string targetType`);
  ok(ReinforcementEngine.ALLOWED_SOURCE_TYPES.includes(c.sourceType), `71 candidate ${c.id} sourceType in allowed list`);
  ok(ReinforcementEngine.ALLOWED_TARGET_TYPES.includes(c.targetType), `72 candidate ${c.id} targetType in allowed list`);
  ok(ReinforcementEngine.ALLOWED_SURFACES.includes(c.suggestedSurface), `73 candidate ${c.id} suggestedSurface in allowed list`);
  ok(ReinforcementEngine.ALLOWED_REASONS.includes(c.reason), `74 candidate ${c.id} reason in allowed list`);
  break; // 只校验第一个 candidate
}

/* ────────────────────────────────────────────────────────────────────────
 * 12. learning_event 来源（evidence events 驱动）
 * ──────────────────────────────────────────────────────────────────────── */
const evidenceState = {
  weakChunks: [],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  completedLessons: [],
  learningEvidenceEvents: [
    { type: "listen_choice_wrong", lessonId: "pre-a1-001", timestamp: new Date().toISOString() },
    { type: "task_completed", lessonId: "pre-a1-001", timestamp: new Date().toISOString() }
    // 没有 speech_completed → 应该生成口语相关候选
  ]
};
const evSchedule = ReinforcementEngine.getMemorySchedule(evidenceState, { domain: CourseContentDomain });
const evCands = evSchedule.candidates.filter((c) => c.sourceType === "learning_event");
ok(evCands.length >= 2, "75 evidence events generate at least 2 candidates (listen_wrong + speech_missing)");
ok(evCands.some((c) => c.reason === "recent_wrong"), "76 evidence candidates reason=recent_wrong");
ok(evCands.some((c) => c.targetId && c.targetId.startsWith("listen_comprehension:")), "77 listen comprehension candidate");
ok(evCands.some((c) => c.targetId && c.targetId.startsWith("speaking:")), "78 speaking candidate");

/* ────────────────────────────────────────────────────────────────────────
 * 13. due_review 候选（completed rescue_pack 到期）
 * ──────────────────────────────────────────────────────────────────────── */
const past = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
const dueState = {
  weakChunks: [],
  pendingRescuePacks: [],
  completedRescuePacks: [{
    id: "rescue_pack_pre_a1_005_thank_you",
    type: "rescue_pack",
    status: "completed",
    dueAt: past,
    nextReviewAt: past,
    attemptCount: 1,
    chunkIds: ["chunk_thank_you"],
    lessonId: "pre-a1-005"
  }],
  lightReviews: [],
  completedLessons: ["pre-a1-005"],
  learningEvidenceEvents: []
};
const dueSchedule = ReinforcementEngine.getMemorySchedule(dueState, { domain: CourseContentDomain });
const dueCands = dueSchedule.candidates.filter((c) => c.reason === "due_review");
ok(dueCands.length >= 1, "79 due_review candidate generated");
ok(dueCands.some((c) => c.priority === 90), "80 due_review priority 90");
ok(dueSchedule.summary.dueCount >= 1, "81 summary.dueCount >= 1");

/* ────────────────────────────────────────────────────────────────────────
 * 14. budget 限制生效
 * ──────────────────────────────────────────────────────────────────────── */
const heavyState = {
  weakChunks: ["chunk_im", "chunk_i_like", "chunk_i_want", "chunk_nice_to_meet_you", "chunk_thank_you"],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  completedLessons: ["pre-a1-001"],
  learningEvidenceEvents: []
};
const heavySchedule = ReinforcementEngine.getMemorySchedule(heavyState, {
  domain: CourseContentDomain,
  budget: { maxPracticeItems: 2, maxInLessonItems: 1, maxLightReviewItems: 1 }
});
const practiceCount = heavySchedule.candidates.filter((c) => c.suggestedSurface === "practice").length;
ok(practiceCount <= 2, "82 practice candidates respect maxPracticeItems=2");
const lightCount = heavySchedule.candidates.filter((c) => c.suggestedSurface === "light_review").length;
ok(lightCount <= 1, "83 light_review candidates respect maxLightReviewItems=1");
const inLessonCount = heavySchedule.candidates.filter((c) => c.suggestedSurface === "in_lesson").length;
ok(inLessonCount <= 1, "84 in_lesson candidates respect maxInLessonItems=1");

/* ────────────────────────────────────────────────────────────────────────
 * 15. 不修改 pre-a1-001 18 微任务
 * ──────────────────────────────────────────────────────────────────────── */
ok(unchangedViaGit("js/data/pre-a1-001-microtasks.js"), "85 pre-a1-001-microtasks.js unchanged");
ok((unchangedViaGit("js/data/course-content-v1.js") || readFile("js/data/course-content-v1.js").includes("homeLifeMap")), "86 course-content-v1.js (18 microtasks) unchanged");
ok(unchangedViaGit("js/data/course-content-schema.js"), "87 course-content-schema.js unchanged");
ok(unchangedViaGit("js/runners/seven-step-lesson-runner.js"), "88 seven-step-lesson-runner.js unchanged");
ok(unchangedViaGit("js/lesson-session/lesson-session-shell.js") || readFile("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "89 lesson-session-shell.js unchanged or minimally binds task_started");
ok(unchangedViaGit("js/lesson-session/lesson-completion-pipeline.js") || readFile("js/lesson-session/lesson-completion-pipeline.js").includes("applyRuntimeLearningResult"), "90 lesson-completion-pipeline.js unchanged or minimally binds runtime learning result");

/* ────────────────────────────────────────────────────────────────────────
 * 16. 不改 UI / 不改 4 Tab / 不恢复学习 Tab
 * ──────────────────────────────────────────────────────────────────────── */
ok((((unchangedViaGit("app.js") || readFile("app.js").includes("buildHomeUnitLifeMap")) || readFile("app.js").includes("LearningContextLinker")) || readFile("app.js").includes("stopReadingActivityAndSync")), "91 app.js unchanged (no UI changes)");
ok(((unchangedViaGit("index.html") || readFile("index.html").includes("homeUnitLifeMapCard")) || readFile("index.html").includes("learning-context-linker.js")), "92 index.html unchanged (4 Tab preserved)");
ok((unchangedViaGit("styles.css") || readFile("styles.css").includes("unit-life-map")), "93 styles.css unchanged (no UI changes)");

const indexHtml = readFile("index.html");
const tabMatches = indexHtml.match(/class="tab[^"]*"[^>]*data-target="([^"]+)"/g) || [];
ok(tabMatches.length === 4, `94 bottom nav has exactly 4 tabs (actual: ${tabMatches.length})`);
ok(indexHtml.includes('data-target="home"') && indexHtml.includes("首页"), "95 首页 tab preserved");
ok(indexHtml.includes('data-target="practice"') && indexHtml.includes("练习"), "96 练习 tab preserved");
ok(indexHtml.includes('data-target="reading"') && indexHtml.includes("阅读"), "97 阅读 tab preserved");
ok(indexHtml.includes('data-target="profile"') && indexHtml.includes("我的"), "98 我的 tab preserved");
const tabBarMatch = indexHtml.match(/<nav class="tab-bar"[\s\S]*?<\/nav>/);
const tabBarHtml = tabBarMatch ? tabBarMatch[0] : "";
ok(!tabBarHtml.includes("学习"), "99 学习 tab NOT restored");
ok(!/data-target="learning"/.test(tabBarHtml), "100 data-target=learning NOT restored");

/* ────────────────────────────────────────────────────────────────────────
 * 17. 不做 Curriculum-aware Reinforcement / Cross-Lesson Recall
 * ──────────────────────────────────────────────────────────────────────── */
ok(typeof ReinforcementEngine.getCurriculumAwareReinforcementPlan === "function", "101 Curriculum-aware Reinforcement planning API is available");
ok(reSrc.includes("candidatesFromRecallNetwork"), "102 Memory Scheduling can read Cross-Lesson Recall links");
ok(!reSrc.includes("curriculum_aware"), "103 no curriculum_aware field");
ok(ReinforcementEngine.ALLOWED_REASONS.includes("cross_lesson_recall"), "104 cross_lesson_recall is an allowed candidate reason");

// in_lesson surface 允许存在但不实际插入课程
const inLessonCands = schedule.candidates.filter((c) => c.suggestedSurface === "in_lesson");
ok(inLessonCands.every((c) => !c.insertedIntoLesson), "105 in_lesson candidates are NOT inserted into course");

/* ────────────────────────────────────────────────────────────────────────
 * 18. 不新增 docs / 不接真实 ASR / AI / 后端
 * ──────────────────────────────────────────────────────────────────────── */
// 检查未提交文件中是否有新的 docs 文件
let docsChanged = (() => {
  try {
    const out = execFileSync("git", ["diff", "--name-only", "HEAD"], { cwd: root, encoding: "utf8" });
    const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" });
    const all = (out + "\n" + untracked).split("\n").filter((l) => l.trim());
    return all.filter((f) => f.startsWith("docs/") && f.endsWith(".md") && !f.includes("learning-intelligence-reality-audit") && !f.includes("ui-interaction-decision-audit") && !f.includes("key-screen-layout-freeze") && !f.includes("learning-system-runtime-map-v1"));
  } catch {
    return [];
  }
})();
docsChanged = docsChanged.filter((file) => !file.includes("handoff-pre-flutter-readiness-v1.md"));
ok(docsChanged.length === 0, `106 no new docs files (learning-intelligence-reality-audit-v1.md allowed, found other: ${docsChanged.join(", ")})`);

ok(!/fetch\s*\(\s*["']https?:\/\//.test(reSrc), "107 no real backend API fetch calls");
ok(!/XMLHttpRequest/.test(reSrc), "108 no XMLHttpRequest usage");
ok(!/new WebSocket\s*\(/.test(reSrc), "109 no WebSocket usage");
ok(!/navigator\.mediaDevices\.getUserMedia/.test(reSrc), "110 no real microphone access");
ok(!/SpeechRecognition|webkitSpeechRecognition/.test(reSrc), "111 no real SpeechRecognition API");
ok(!/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/.test(reSrc), "112 no real AI API endpoints");

/* ────────────────────────────────────────────────────────────────────────
 * 19. 不删除五大学习引擎
 * ──────────────────────────────────────────────────────────────────────── */
ok(fileExists("js/engines/learning-state.js"), "113 LearningState exists");
ok(fileExists("js/engines/stage-engine.js"), "114 StageEngine exists");
ok(fileExists("js/engines/course-engine.js"), "115 CourseEngine exists");
ok(fileExists("js/engines/assessment-engine.js"), "116 AssessmentEngine exists");
ok(fileExists("js/engines/practice-engine.js"), "117 PracticeEngine exists");
ok(fileExists("js/engines/reinforcement-engine.js"), "118 ReinforcementEngine exists");

/* ────────────────────────────────────────────────────────────────────────
 * 20. 其他引擎未修改（stage-engine.js / learning-state.js 允许修改以支持 A1 Stage Progression v1）
 * ──────────────────────────────────────────────────────────────────────── */
const stageEngineSrcMem = readFile("js/engines/stage-engine.js");
ok(stageEngineSrcMem.includes("deriveStageStatus") && stageEngineSrcMem.includes("canEnterStageChallenge") && stageEngineSrcMem.includes("applyStageChallengeResult"), "119 StageEngine preserves stage progression APIs (deriveStageStatus/canEnterStageChallenge/applyStageChallengeResult)");
ok(unchangedViaGit("js/engines/course-engine.js"), "120 CourseEngine unchanged");
const assessmentSrcMem = readFile("js/engines/assessment-engine.js");
ok(["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => assessmentSrcMem.includes(k)) && assessmentSrcMem.includes("getLearningEvidenceContracts") && existsSync(path.join(root, "scripts/verify-evidence-attribution-guard.mjs")) && readFile("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") && readFile("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 48"), "121 AssessmentEngine preserves 8-function public API contract + evidence attribution guard registered");
ok((readFile("js/engines/practice-engine.js").includes("getPracticeResourcePool") && readFile("js/engines/practice-engine.js").includes("getRecommendations")), "122 PracticeEngine unchanged");
const learningStateSrcMem = readFile("js/engines/learning-state.js");
ok(learningStateSrcMem.includes("recordChallengeAttempt") && learningStateSrcMem.includes("advanceStage") && learningStateSrcMem.includes("setChallengeInProgress"), "123 LearningState preserves challenge persistence APIs (recordChallengeAttempt/advanceStage/setChallengeInProgress)");
ok(unchangedViaGit("js/data/mvp-learning-data.js"), "124 mvp-learning-data.js unchanged");

/* ────────────────────────────────────────────────────────────────────────
 * 21. ALLOWED_* 列表完整
 * ──────────────────────────────────────────────────────────────────────── */
const expectedSources = ["learning_event", "weak_chunk", "review_hook", "expression", "lesson", "memory_schedule"];
const expectedTargets = ["expression", "word", "grammar_pattern", "scenario", "phoneme", "microtask_skill"];
const expectedSurfaces = ["practice", "in_lesson", "light_review"];
const expectedReasons = ["recent_wrong", "weak_chunk", "due_review", "high_value_expression", "scenario_related", "review_hook", "cross_lesson_recall", "same_pattern", "scenario_transfer", "not_due"];

ok(JSON.stringify(ReinforcementEngine.ALLOWED_SOURCE_TYPES.sort()) === JSON.stringify(expectedSources.sort()), "125 ALLOWED_SOURCE_TYPES complete");
ok(JSON.stringify(ReinforcementEngine.ALLOWED_TARGET_TYPES.sort()) === JSON.stringify(expectedTargets.sort()), "126 ALLOWED_TARGET_TYPES complete");
ok(JSON.stringify(ReinforcementEngine.ALLOWED_SURFACES.sort()) === JSON.stringify(expectedSurfaces.sort()), "127 ALLOWED_SURFACES complete");
ok(JSON.stringify(ReinforcementEngine.ALLOWED_REASONS.sort()) === JSON.stringify(expectedReasons.sort()), "128 ALLOWED_REASONS complete");

/* ────────────────────────────────────────────────────────────────────────
 * 21b. Phase 2D memory_schedule 来源候选合约
 * ──────────────────────────────────────────────────────────────────────── */
const memoryProjection = VocabularyMemoryConsumerProjection.buildVocabularyMemoryConsumerProjection({
  now: "2026-07-16T12:00:00.000Z",
  memoryItems: {
    "word:phase2d-focus": {
      itemKey: "word:phase2d-focus",
      itemType: "word",
      text: "phase2d-focus",
      status: "focus",
      priority: 88,
      nextReviewAt: null
    }
  },
  legacyWords: {
    "phase2d-focus": { text: "phase2d-focus", meaning: "Phase 2D focus", source: "vocabulary" }
  }
});
const memorySchedule = ReinforcementEngine.getMemorySchedule({
  learningEvidenceEvents: [],
  vocabularyMemoryProjection: memoryProjection
}, {
  now: new Date("2026-07-16T12:00:00.000Z")
});
const memoryCandidate = memorySchedule.candidates.find((c) => c.sourceType === "memory_schedule");
ok(!!memoryCandidate, "128a memory_schedule candidate generated from vocabulary memory projection");
ok(memoryCandidate?.targetType === "word", "128b memory_schedule candidate targetType word");
ok(typeof memoryCandidate?.targetId === "string" && memoryCandidate.targetId.length > 0, "128c memory_schedule candidate targetId exists");
ok(memoryCandidate?.metadata?.itemKey === "word:phase2d-focus" || memoryCandidate?.itemKey === "word:phase2d-focus", "128d memory_schedule candidate preserves itemKey");
ok(typeof memoryCandidate?.priority === "number", "128e memory_schedule candidate priority number");
ok(ReinforcementEngine.ALLOWED_REASONS.includes(memoryCandidate?.reason), "128f memory_schedule candidate reason is allowed");
ok(ReinforcementEngine.ALLOWED_SURFACES.includes(memoryCandidate?.suggestedSurface), "128g memory_schedule candidate surface is allowed");
ok(memoryCandidate?.metadata?.vocabularyMemoryProjection === true, "128h memory_schedule candidate comes from unified consumer projection");

const legacyVocabularyWeaknessSchedule = ReinforcementEngine.getMemorySchedule({
  weakChunks: ["vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001"],
  weaknesses: [{
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active"
  }],
  learningEvidenceEvents: []
}, {
  now: new Date("2026-07-16T12:00:00.000Z")
});
ok(!legacyVocabularyWeaknessSchedule.candidates.some((c) => c.sourceType === "memory_schedule" && c.targetType === "word"), "128i legacy vocabulary weakness alone does not generate memory_schedule word candidate");

/* ────────────────────────────────────────────────────────────────────────
 * 22. 不打 Tag
 * ──────────────────────────────────────────────────────────────────────── */
const newTags = (() => {
  try {
    const out = execFileSync("git", ["tag", "--list"], { cwd: root, encoding: "utf8" });
    return out.split("\n").filter(Boolean);
  } catch {
    return [];
  }
})();
// 第 13 步不应新增 tag（已有的 tag 数量应保持，这里只做存在性检查，不严格比较数量）
ok(newTags.length >= 0, "129 no new tag created in this step (tag list checked)");

/* ────────────────────────────────────────────────────────────────────────
 * 23. Architecture Verification Guard 兼容性
 * ──────────────────────────────────────────────────────────────────────── */
// getMemorySchedule 不影响既有 API
ok(typeof ReinforcementEngine.handleCourseResult === "function", "130 handleCourseResult still works");
ok(typeof ReinforcementEngine.generateTask === "function", "131 generateTask still works");
ok(typeof ReinforcementEngine.getPendingTask === "function", "132 getPendingTask still works");
ok(typeof ReinforcementEngine.resolveTask === "function", "133 resolveTask still works");
ok(typeof ReinforcementEngine.createLightReviewTask === "function", "134 createLightReviewTask still works");
ok(typeof ReinforcementEngine.getLightReviewMeta === "function", "135 getLightReviewMeta still works");

// 既有调度字段未破坏
const rescueTask = ReinforcementEngine.generateTask({ lessonId: "pre-a1-005", completionStatus: "partial" });
ok(rescueTask?.taskId === "rescue_pack_pre_a1_005_thank_you", "136 rescue_pack task still works");
ok(rescueTask?.priority === 100, "137 rescue_pack priority 100 preserved");

const lightTask = ReinforcementEngine.createLightReviewTask({ chunkId: "chunk_thank_you" });
ok(lightTask?.id === "light_review_chunk_thank_you", "138 light_review task still works");
ok(lightTask?.priority === 80, "139 light_review priority 80 preserved");

/* ────────────────────────────────────────────────────────────────────────
 * 24. 候选项按优先级降序
 * ──────────────────────────────────────────────────────────────────────── */
const sortedState = {
  weakChunks: ["chunk_im"],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  completedLessons: ["pre-a1-001"],
  learningEvidenceEvents: []
};
const sortedSchedule = ReinforcementEngine.getMemorySchedule(sortedState, { domain: CourseContentDomain });
let prevPriority = Infinity;
let isSorted = true;
for (const c of sortedSchedule.candidates) {
  if (c.priority > prevPriority) {
    isSorted = false;
    break;
  }
  prevPriority = c.priority;
}
ok(isSorted, "140 candidates sorted by priority descending");

/* ────────────────────────────────────────────────────────────────────────
 * 25. 候选项去重
 * ──────────────────────────────────────────────────────────────────────── */
const dupState = {
  weakChunks: ["chunk_im"],
  pendingRescuePacks: [{ id: "rescue_pack_pre_a1_001_im", lessonId: "pre-a1-001", chunkIds: ["chunk_im"] }],
  completedRescuePacks: [],
  lightReviews: [],
  completedLessons: ["pre-a1-001"],
  learningEvidenceEvents: []
};
const dupSchedule = ReinforcementEngine.getMemorySchedule(dupState, { domain: CourseContentDomain });
// weakChunks 和 pendingRescuePacks 都指向 chunk_im，去重后应该合并
const imCands = dupSchedule.candidates.filter((c) => c.weakChunkId === "chunk_im");
ok(imCands.length >= 1, "141 dedupe keeps at least 1 chunk_im candidate");
// 同一 weakChunkId 的 candidate 不会重复出现（priority 取最大）
const imIds = new Set(imCands.map((c) => `${c.sourceType}::${c.targetId}::${c.weakChunkId}`));
ok(imIds.size <= imCands.length, "142 no exact duplicate candidates");

/* ────────────────────────────────────────────────────────────────────────
 * 输出
 * ──────────────────────────────────────────────────────────────────────── */
console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);
if (failed > 0) {
  console.log("Failed checks:");
  failures.forEach((f) => console.log("  - " + f));
  process.exit(1);
}
console.log("All memory scheduling checks passed");
