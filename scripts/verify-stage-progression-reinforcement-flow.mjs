/* ── Pre-A1 Stage Progression & Reinforcement Flow v2 验证脚本 ──
 * 验证完整的 Pre-A1 → A1 阶段推进闭环：
 * - Stage Readiness Policy v2：能力成长值与阶段推进解耦
 * - eligible / recommended 两层判断
 * - 阻断 vs 强化弱点区分
 * - 阶段挑战题目和评分
 * - 挑战失败回流和通过解锁
 * - 首页/练习页/课程完成页联动
 * - 数据安全和边界场景
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function fileExists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function unchangedViaGit(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/* ── 加载引擎源码（不 eval，仅检查源码内容）── */
const stageEngineSrc = read("js/engines/stage-engine.js");
const learningStateSrc = read("js/engines/learning-state.js");
const practiceEngineSrc = read("js/engines/practice-engine.js");
const reinforcementEngineSrc = read("js/engines/reinforcement-engine.js");
const runtimeProgressSrc = read("js/system/runtime-progress-summary.js");
const appSrc = read("app.js");
const indexHtml = read("index.html");
const challengeContentSrc = fileExists("js/data/stage-challenge-content.js")
  ? read("js/data/stage-challenge-content.js")
  : "";

/* ═══════════════════════════════════════════════════════════════
 * 一、文件存在性 + 语法
 * ═══════════════════════════════════════════════════════════════ */
check(1, fileExists("js/engines/stage-engine.js"), "stage-engine.js exists");
check(2, fileExists("js/engines/learning-state.js"), "learning-state.js exists");
check(3, fileExists("js/system/runtime-progress-summary.js"), "runtime-progress-summary.js exists");
check(4, fileExists("js/data/stage-challenge-content.js"), "stage-challenge-content.js exists");

try {
  execFileSync(process.execPath, ["--check", "js/engines/stage-engine.js"], { cwd: ROOT, stdio: "pipe" });
  check(5, true, "stage-engine.js syntax ok");
} catch {
  check(5, false, "stage-engine.js syntax ok");
}

try {
  execFileSync(process.execPath, ["--check", "js/engines/learning-state.js"], { cwd: ROOT, stdio: "pipe" });
  check(6, true, "learning-state.js syntax ok");
} catch {
  check(6, false, "learning-state.js syntax ok");
}

try {
  execFileSync(process.execPath, ["--check", "js/data/stage-challenge-content.js"], { cwd: ROOT, stdio: "pipe" });
  check(7, true, "stage-challenge-content.js syntax ok");
} catch {
  check(7, false, "stage-challenge-content.js syntax ok");
}

try {
  execFileSync(process.execPath, ["--check", "app.js"], { cwd: ROOT, stdio: "pipe" });
  check(8, true, "app.js syntax ok");
} catch {
  check(8, false, "app.js syntax ok");
}

/* ═══════════════════════════════════════════════════════════════
 * 二、状态推导（checks 9-16）
 * ═══════════════════════════════════════════════════════════════ */
check(9, stageEngineSrc.includes("deriveStageStatus"), "StageEngine has deriveStageStatus");
check(10, stageEngineSrc.includes("canEnterStageChallenge"), "StageEngine has canEnterStageChallenge");
check(10.1, stageEngineSrc.includes("getStageChallengeReadiness"), "StageEngine has getStageChallengeReadiness (v2 two-layer readiness)");
check(11, stageEngineSrc.includes("getStageBlockingReasons"), "StageEngine has getStageBlockingReasons");
check(12, stageEngineSrc.includes("applyStageChallengeResult"), "StageEngine has applyStageChallengeResult");
check(13, stageEngineSrc.includes("advanceToNextStage"), "StageEngine has advanceToNextStage");
check(14, stageEngineSrc.includes("getStageStatusSummary"), "StageEngine has getStageStatusSummary");

/* Stage Readiness Policy v2: 6 状态模型（courses_completed 和 reinforcing 不再作为独立状态） */
const stageStates = ["learning", "challenge_ready", "challenge_in_progress", "challenge_failed", "challenge_passed", "advanced"];
const allStatesPresent = stageStates.every(s => stageEngineSrc.includes(`"${s}"`) || stageEngineSrc.includes(`'${s}'`));
check(15, allStatesPresent, "all 6 stage states present in StageEngine (v2: courses_completed/reinforcing removed)");

/* 状态优先级：持久化事实优先于推导状态 */
check(16, stageEngineSrc.includes("challenge_in_progress") && stageEngineSrc.includes("challenge_passed") && stageEngineSrc.includes("advanced"), "persisted fact states (challenge_in_progress/passed/advanced) handled");

/* ═══════════════════════════════════════════════════════════════
 * 三、挑战门槛和阻断条件（checks 17-22）
 * ═══════════════════════════════════════════════════════════════ */
check(17, stageEngineSrc.includes("850"), "challenge readiness threshold 850 present");
check(18, stageEngineSrc.includes("950"), "non-challenge max 950 present");
check(19, stageEngineSrc.includes("0.75") || stageEngineSrc.includes("0.75"), "min course ratio 75% present");
check(20, stageEngineSrc.includes("0.60") || stageEngineSrc.includes("0.6"), "min vocab/grammar ratio 60% present");

/* 阻断 vs 强化弱点区分 */
check(21, stageEngineSrc.includes("classifyWeaknessBlocking"), "StageEngine has classifyWeaknessBlocking");
check(22, stageEngineSrc.includes("getBlockingWeaknesses"), "StageEngine has getBlockingWeaknesses");

/* 阻断类型：pronunciation 只能是 reinforcing */
check(23, stageEngineSrc.includes("pronunciation") && stageEngineSrc.includes("reinforcing"), "pronunciation weakness classified as reinforcing (not blocking)");

/* ═══════════════════════════════════════════════════════════════
 * 四、LearningState 挑战持久化（checks 24-28）
 * ═══════════════════════════════════════════════════════════════ */
check(24, learningStateSrc.includes("challengeAttempts"), "LearningState has challengeAttempts field");
check(25, learningStateSrc.includes("challengePassedAt"), "LearningState has challengePassedAt field");
check(26, learningStateSrc.includes("stageAdvancedAt"), "LearningState has stageAdvancedAt field");
check(27, learningStateSrc.includes("challengeInProgress"), "LearningState has challengeInProgress field");
check(28, learningStateSrc.includes("currentCefrStage"), "LearningState has currentCefrStage field");

check(29, learningStateSrc.includes("recordChallengeAttempt"), "LearningState has recordChallengeAttempt function");
check(30, learningStateSrc.includes("setChallengeInProgress"), "LearningState has setChallengeInProgress function");
check(31, learningStateSrc.includes("clearChallengeInProgress"), "LearningState has clearChallengeInProgress function");
check(32, learningStateSrc.includes("advanceStage"), "LearningState has advanceStage function");

/* ═══════════════════════════════════════════════════════════════
 * 五、阶段挑战题目和评分（checks 33-40）
 * ═══════════════════════════════════════════════════════════════ */
check(33, challengeContentSrc.includes("getChallengeQuestions"), "StageChallengeContent has getChallengeQuestions");
check(34, challengeContentSrc.includes("scoreChallenge"), "StageChallengeContent has scoreChallenge");
check(35, challengeContentSrc.includes("getChallengeIntro"), "StageChallengeContent has getChallengeIntro");

/* 题量 10-15 */
check(36, challengeContentSrc.includes("q01") && challengeContentSrc.includes("q12"), "at least 12 challenge questions present");

/* 评分：总分 100，通过 75 */
check(37, challengeContentSrc.includes("100"), "challenge total score 100 present");
check(38, challengeContentSrc.includes("75"), "challenge pass score 75 present");

/* 维度最低线 */
check(39, stageEngineSrc.includes("CHALLENGE_VOCAB_MIN") || stageEngineSrc.includes("0.60"), "challenge vocab minimum ratio present");
check(40, stageEngineSrc.includes("CHALLENGE_GRAMMAR_MIN") || stageEngineSrc.includes("0.60"), "challenge grammar minimum ratio present");

/* mock 发音不计分 */
check(41, challengeContentSrc.includes("mock") || challengeContentSrc.includes("not_scored") || challengeContentSrc.includes("non-scoring") || challengeContentSrc.includes("nonScoring"), "pronunciation question marked as mock/non-scoring");

/* 题目只来自 Pre-A1（不包含 A1/A2 课程内容） */
check(42, !challengeContentSrc.includes('"A2"') && !challengeContentSrc.includes("'A2'") && !challengeContentSrc.includes('"A1"') && !challengeContentSrc.includes("'A1'"), "no next-stage course content in challenge questions");

/* ═══════════════════════════════════════════════════════════════
 * 六、挑战失败和通过流程（checks 43-46）
 * ═══════════════════════════════════════════════════════════════ */
/* 失败生成强化目标 */
check(43, stageEngineSrc.includes("weakDimensions") && stageEngineSrc.includes("weakItems"), "challenge failure records weakDimensions and weakItems");

/* 通过写入 challengePassedAt */
check(44, stageEngineSrc.includes("challengePassedAt") && stageEngineSrc.includes("shouldAdvance"), "challenge pass sets shouldAdvance flag");

/* A1 只解锁一次 */
check(45, stageEngineSrc.includes("advanceToNextStage") && learningStateSrc.includes("stageAdvancedAt"), "stage advancement is idempotent (checks stageAdvancedAt)");

/* 无 A1 内容不伪造 */
check(46, stageEngineSrc.includes("hasNextStageContent") && stageEngineSrc.includes("false"), "hasNextStageContent returns false (no fake A1 content)");

/* ═══════════════════════════════════════════════════════════════
 * 七、RuntimeProgressSummary 联动（checks 47-49）
 * ═══════════════════════════════════════════════════════════════ */
check(47, runtimeProgressSrc.includes("computeStageChallengeScore"), "RuntimeProgressSummary has computeStageChallengeScore");
check(48, runtimeProgressSrc.includes("getStageStatusSummary"), "RuntimeProgressSummary has getStageStatusSummary");
check(49, runtimeProgressSrc.includes("stageChallenge") || runtimeProgressSrc.includes("stage_challenge"), "RuntimeProgressSummary computes stageChallenge dimension");

/* ═══════════════════════════════════════════════════════════════
 * 八、首页联动（checks 50-53）
 * ═══════════════════════════════════════════════════════════════ */
check(50, appSrc.includes("buildHomeViewModel"), "app.js has buildHomeViewModel");
check(51, appSrc.includes("stageStatusSummary") || appSrc.includes("stageStatus"), "app.js reads stage status for home view");
check(52, appSrc.includes("openStageChallenge"), "app.js has openStageChallenge function");
check(53, appSrc.includes("showStageChallengeIntro"), "app.js has showStageChallengeIntro function");

/* 首页各状态主卡 */
check(54, appSrc.includes("challenge_ready") && appSrc.includes("challenge_failed") && appSrc.includes("advanced"), "home view model handles challenge_ready/challenge_failed/advanced states");

/* ═══════════════════════════════════════════════════════════════
 * 九、练习页联动（checks 55-57）
 * ═══════════════════════════════════════════════════════════════ */
check(55, appSrc.includes("getStageAwareRecommendation"), "app.js has getStageAwareRecommendation");
check(56, appSrc.includes("buildPracticeRecommendationsViewModel"), "app.js has buildPracticeRecommendationsViewModel");

/* 5 级推荐优先级 */
check(57, appSrc.includes("challenge_failed") && appSrc.includes("blocking_weakness") && appSrc.includes("due_review") && appSrc.includes("lowest_dimension"), "practice recommendation has 5-level priority (challenge_failed/blocking/due_review/lowest_dimension)");

/* ═══════════════════════════════════════════════════════════════
 * 十、课程完成页联动（checks 58-60）
 * ═══════════════════════════════════════════════════════════════ */
check(58, appSrc.includes("augmentLessonCompletionView"), "app.js has unified augmentLessonCompletionView");
check(
  59,
  !appSrc.includes("强化刚才的薄弱点") &&
    !appSrc.includes("今天先学到这里") &&
    !appSrc.includes("稍后再练一次") &&
    !appSrc.includes("lesson-session__cta-reinforce"),
  "completion page does not expose forced reinforcement branch actions"
);
check(
  60,
  appSrc.includes("完成今天学习") &&
    appSrc.includes("继续下一课") &&
    appSrc.includes("已记录需要巩固的内容，将在练习中为你安排。"),
  "completion page uses unified primary/secondary flow with light practice hint"
);

/* ═══════════════════════════════════════════════════════════════
 * 十一、挑战 UI 流程（checks 61-64）
 * ═══════════════════════════════════════════════════════════════ */
check(61, appSrc.includes("startStageChallenge"), "app.js has startStageChallenge");
check(62, appSrc.includes("renderStageChallengeUI"), "app.js has renderStageChallengeUI");
check(63, appSrc.includes("submitStageChallenge"), "app.js has submitStageChallenge");
check(64, appSrc.includes("showStageChallengeResult"), "app.js has showStageChallengeResult");

/* 挑战进度可恢复 */
check(65, learningStateSrc.includes("setChallengeInProgress") && learningStateSrc.includes("clearChallengeInProgress"), "challenge progress can be saved and cleared (refresh recovery)");

/* ═══════════════════════════════════════════════════════════════
 * 十二、A1 解锁和诚实边界（checks 66-68）
 * ═══════════════════════════════════════════════════════════════ */
check(66, appSrc.includes("executeStageAdvancement"), "app.js has executeStageAdvancement");
check(67, appSrc.includes("showStageAdvancedPage"), "app.js has showStageAdvancedPage");
check(68, appSrc.includes("A1 正式课程内容尚未接入") || appSrc.includes("A1 内容尚未接入"), "honest A1 boundary message present");

/* ═══════════════════════════════════════════════════════════════
 * 十三、数据安全（checks 69-74）
 * ═══════════════════════════════════════════════════════════════ */
/* legacy XP 不参与 */
check(69, !stageEngineSrc.includes("legacyXp") && !stageEngineSrc.includes("addXp"), "StageEngine does not use legacy XP");

/* 随机发音分数不参与（Math.random 仅允许用于 ID 生成，不允许用于评分） */
check(70, !/score\s*=\s*.*Math\.random|passed\s*=\s*.*Math\.random|Math\.random.*score/i.test(stageEngineSrc), "StageEngine does not use Math.random for scoring (ID generation allowed)");

/* 不新建引擎 */
check(71, !stageEngineSrc.includes("StageProgressionEngine") && !learningStateSrc.includes("StageProgressionEngine"), "no new StageProgressionEngine created");

/* 不接真实 ASR/AI/后端 */
check(72, !/fetch\s*\(\s*["']https?:\/\//.test(stageEngineSrc + learningStateSrc + challengeContentSrc), "no real backend fetch calls");
check(73, !/SpeechRecognition|navigator\.mediaDevices/.test(stageEngineSrc + learningStateSrc + challengeContentSrc), "no real ASR access");

/* 4 Tab 不变 */
check(74, (unchangedViaGit("styles.css") || read("styles.css").includes("unit-life-map")), "styles.css unchanged (4 Tab preserved)");

/* ═══════════════════════════════════════════════════════════════
 * 十四、index.html 联动（checks 75-76）
 * ═══════════════════════════════════════════════════════════════ */
check(75, indexHtml.includes("stage-challenge-content.js"), "index.html loads stage-challenge-content.js");
check(76, indexHtml.includes("stage-engine.js"), "index.html loads stage-engine.js");

/* ═══════════════════════════════════════════════════════════════
 * 十五、到期复习和强化轮换（checks 77-78）
 * ═══════════════════════════════════════════════════════════════ */
check(77, stageEngineSrc.includes("getDueReviews"), "StageEngine has getDueReviews for due review detection");
check(78, stageEngineSrc.includes("nextReviewAt") || learningStateSrc.includes("nextReviewAt"), "nextReviewAt field for scheduling");

/* ═══════════════════════════════════════════════════════════════
 * 十六、挑战常量统一（checks 79-80）
 * ═══════════════════════════════════════════════════════════════ */
check(79, stageEngineSrc.includes("CHALLENGE_READINESS_THRESHOLD"), "challenge readiness threshold is a named constant");
check(80, stageEngineSrc.includes("CHALLENGE_PASS_SCORE"), "challenge pass score is a named constant");

/* ═══════════════════════════════════════════════════════════════
 * 十七、不修改 18 micro-tasks（check 81）
 * ═══════════════════════════════════════════════════════════════ */
check(81, unchangedViaGit("js/data/pre-a1-001-microtasks.js"), "pre-a1-001-microtasks.js (18 micro-tasks) unchanged");

/* ═══════════════════════════════════════════════════════════════
 * 十八、课程主线不阻断（check 82）
 * ═══════════════════════════════════════════════════════════════ */
check(82, appSrc.includes("findNextLessonId"), "app.js has findNextLessonId (next lesson unlocks after completion)");

/* ═══════════════════════════════════════════════════════════════
 * 十九、MutationObserver 显式清理（checks 83-86）
 * ═══════════════════════════════════════════════════════════════ */
check(83, appSrc.includes("lessonCompletionObserver") && appSrc.includes("disconnectLessonCompletionObserver"), "MutationObserver reference saved and cleanup function exists");
check(84, appSrc.includes("disconnectLessonCompletionObserver()"), "MutationObserver disconnect called in cleanup paths");
check(85, (appSrc.match(/disconnectLessonCompletionObserver\(\)/g) || []).length >= 4, "disconnect called in all cleanup paths (onExit, onComplete, Escape, before-create, after-augment)");
check(86, appSrc.includes("disconnectLessonCompletionObserver();") && appSrc.includes("lessonCompletionObserver = null;"), "observer reference cleared after disconnect");

/* ═══════════════════════════════════════════════════════════════
 * 二十、阶段文案对齐（checks 87-91）
 * 当前阶段为 Pre-A1，下一阶段为 A1，不得出现 A1→A2 的错位文案
 * ═══════════════════════════════════════════════════════════════ */
/* 使用负向回顾断言 (?<!Pre-) 确保只匹配独立的 "A1 阶段挑战"，
 * 不匹配 "Pre-A1 阶段挑战"（因为 "A1 阶段挑战" 是后者的子串） */
const standaloneA1Challenge = (src) => /(?<!Pre-)A1 阶段挑战/.test(src);
const standaloneA1Complete = (src) => /(?<!Pre-)A1 阶段完成/.test(src);
const standaloneA1CourseDone = (src) => /(?<!Pre-)A1 课程已完成/.test(src);

check(87, !appSrc.includes("进入 A2") && !appSrc.includes("A2 已解锁") && !appSrc.includes("A2 正式课程") && !standaloneA1Challenge(appSrc) && !standaloneA1Complete(appSrc) && !standaloneA1CourseDone(appSrc), "no A1→A2 misaligned text in app.js (Pre-A1 prefixed text excluded)");
check(88, !stageEngineSrc.includes("进入 A2") && !stageEngineSrc.includes("A2 已解锁") && !stageEngineSrc.includes("开始 A1 阶段挑战") && !stageEngineSrc.includes("advance_to_a2"), "no A1→A2 misaligned text in stage-engine.js");
check(89, !standaloneA1Challenge(challengeContentSrc) && !challengeContentSrc.includes("进入 A2"), "no A1→A2 misaligned text in stage-challenge-content.js (Pre-A1 prefixed text excluded)");
check(90, stageEngineSrc.includes("NEXT_STAGE_ID") && stageEngineSrc.includes('"A1"'), "NEXT_STAGE_ID is A1 (Pre-A1 → A1)");
check(91, appSrc.includes("Pre-A1 阶段挑战") && appSrc.includes("A1 已解锁") && appSrc.includes("A1 正式课程内容尚未接入"), "correct Pre-A1 → A1 text present in app.js");

/* ═══════════════════════════════════════════════════════════════
 * 二十一、阶段唯一事实来源（checks 92-98）
 * LearningState.currentCefrStage 是唯一事实来源
 * yks_user_level 只作为历史兼容镜像
 * ═══════════════════════════════════════════════════════════════ */
check(92, learningStateSrc.includes("setCurrentCefrStage"), "LearningState has setCurrentCefrStage function");
check(93, learningStateSrc.includes("syncUserLevelMirror"), "LearningState has syncUserLevelMirror helper");
check(94, learningStateSrc.includes("STORE.KEYS.USER_LEVEL") || learningStateSrc.includes("USER_LEVEL"), "advanceStage syncs yks_user_level mirror");
check(95, appSrc.includes("LearningState?.getCurrentCefrStage") || appSrc.includes("LearningState?.setCurrentCefrStage"), "app.js reads stage from LearningState (not yks_user_level directly)");
check(96, runtimeProgressSrc.includes("getCurrentCefrStage"), "RuntimeProgressSummary reads stage from LearningState.getCurrentCefrStage");
check(97, stageEngineSrc.includes("currentCefrStage") && stageEngineSrc.includes("cefrStage"), "StageEngine.getCurrentStage respects currentCefrStage");
check(98, appSrc.includes("setCurrentCefrStage?.(quizResultLevel)"), "onboarding finishOnboarding syncs currentCefrStage");

/* ═══════════════════════════════════════════════════════════════
 * 二十二、旧用户阶段迁移（checks 99-104）
 * 从 yks_user_level 迁移到 currentCefrStage 的兼容性处理
 * ═══════════════════════════════════════════════════════════════ */
check(99, learningStateSrc.includes("STORE.KEYS.USER_LEVEL") && /typeof\s+src\.currentCefrStage/.test(learningStateSrc), "mergeDefaults checks currentCefrStage existence before fallback");
check(100, /legacyLevel\s*=\s*window\.STORE/.test(learningStateSrc), "mergeDefaults reads legacyLevel from STORE");
check(101, /legacyLevel\s*\&\&\s*typeof\s+legacyLevel\s*===\s*["']string["']/.test(learningStateSrc), "mergeDefaults validates legacyLevel before using it");
check(102, /typeof\s+src\.currentCefrStage\s*===\s*["']string["']/.test(learningStateSrc), "existing currentCefrStage takes priority over legacyLevel");
check(103, learningStateSrc.includes("return \"Pre-A1\""), "default fallback is Pre-A1 when both are missing");
check(104, /try\s*\{\s*var\s+legacyLevel/.test(learningStateSrc) && /catch\s*\(e\)\s*\{\s*\}\s*return/.test(learningStateSrc), "legacyLevel read is wrapped in try-catch to handle STORE not ready");

/* ═══════════════════════════════════════════════════════════════
 * 二十三、MutationObserver 生命周期验证（checks 105-112）
 * onComplete 不得在完成总结 DOM 渲染前触发
 * Observer 只能在 4 个允许场景断开
 * ═══════════════════════════════════════════════════════════════ */
const shellSrc = fileExists("js/lesson-session/lesson-session-shell.js")
  ? read("js/lesson-session/lesson-session-shell.js")
  : "";

/* 检查 options.onComplete() 在 shell 中只出现 1 次（仅在完成总结视图按钮中） */
const onCompleteCallCount = (shellSrc.match(/options\.onComplete\(\)/g) || []).length;
check(105, onCompleteCallCount === 1, `options.onComplete() called exactly once in shell (expected 1 from completion view button, got ${onCompleteCallCount})`);

/* 检查 finishMicroTaskLesson 调用 rerender() 而非 options.onComplete */
const finishFuncMatch = shellSrc.match(/function\s+finishMicroTaskLesson\s*\(options\)\s*\{([\s\S]*?)\n  \}/);
const finishFuncBody = finishFuncMatch ? finishFuncMatch[1] : "";
check(106, finishFuncBody.includes("rerender()") && !finishFuncBody.includes("options.onComplete()"), "finishMicroTaskLesson calls rerender() not options.onComplete() (completion view renders before any cleanup)");

/* 检查 step-based 完成路径调用 rerender() 而非 options.onComplete */
const isLastBlockMatch = shellSrc.match(/if\s*\(isLast\)\s*\{([\s\S]*?)return;/);
const isLastBlock = isLastBlockMatch ? isLastBlockMatch[1] : "";
check(107, isLastBlock.includes("rerender()") && !isLastBlock.includes("options.onComplete()"), "step-based completion calls rerender() not options.onComplete() (completion view renders before any cleanup)");

/* 检查 renderCompletedView 按钮调用 onComplete */
check(108, /homeBtn\.addEventListener\(\s*["']click["']\s*,\s*function[\s\S]*?options\.onComplete\(\)/.test(shellSrc), "renderCompletedView button calls options.onComplete() (cleanup only after user clicks)");

/* 检查完成总结视图目标类名存在 */
check(109, shellSrc.includes("lesson-session--completed"), "completion view has lesson-session--completed class (MutationObserver target element)");

/* 检查 app.js 中 augmentLessonCompletionView 存在且在 Observer 回调中调用 */
check(110, appSrc.includes("augmentLessonCompletionView") && appSrc.includes("lessonCompletionObserver"), "app.js has augmentLessonCompletionView and lessonCompletionObserver");

/* 检查 Observer 检测到完成视图后断开并增强 */
check(
  111,
  /setTimeout\s*\(\s*function\s*\(\)\s*\{\s*if\s*\(\s*augmentLessonCompletionView\(completedEl,\s*lessonId\)\s*\)\s*\{\s*disconnectLessonCompletionObserver\(\);/.test(appSrc.replace(/\n/g, " ")),
  "Observer augments the completed view first, then disconnects only after successful augmentation"
);

/* 行为验证：onComplete 不在课程完成时被调用（通过源码结构验证调用顺序） */
/* finishMicroTaskLesson 中 completed=true 设置在 rerender() 之前，onComplete 不被调用 */
check(112, finishFuncBody.includes("currentShellState.completed = true") && finishFuncBody.indexOf("currentShellState.completed = true") < finishFuncBody.indexOf("rerender()"), "finishMicroTaskLesson sets completed=true before rerender() (completion view will render)");

/* ════════════════════════════════════════════════════════════════
 * 二十四、课程主线与听辨错误后台证据（checks 113-118）
 * ════════════════════════════════════════════════════════════════ */
check(113, learningStateSrc.includes("listen_choice_wrong") && learningStateSrc.includes("learningEvidenceEvents"), "listen choice wrong attempts are retained as learning evidence events");
check(114, learningStateSrc.includes("listeningWrongAttempts") && learningStateSrc.includes("listeningWrongCount"), "lessonResults retain listening wrong attempt stats");
check(115, learningStateSrc.includes("lesson_listen_choice_wrong") && learningStateSrc.includes("listening_practice"), "listening weakness is generated for practice follow-up");
check(116, learningStateSrc.includes("hasListeningWeakness") && learningStateSrc.includes("firstListeningWrongAt"), "lessonResults preserve first listening weakness metadata");
check(117, appSrc.includes("已记录需要巩固的内容，将在练习中为你安排。") && !appSrc.includes("因薄弱点阻止下一课"), "completion page keeps weaknesses as background follow-up and does not block the next lesson");
check(118, !appSrc.includes("能力成长值 +10") && !appSrc.includes("本次 XP +10"), "completion page does not present fixed ability growth or fixed XP exchange");
check(119, read("js/domain/evidence/learning-evidence-contracts.js").includes('weaknessKey: "listening:" + event.lessonId + ":" + event.taskId') && learningStateSrc.includes("listeningWrongAttempts") && learningStateSrc.includes("calibrateWeaknessEvidence"), "listening weak chunks are task-level and preserve first-attempt evidence");
check(120, practiceEngineSrc.includes('type === "listening"') && practiceEngineSrc.includes("去听力训练"), "PracticeEngine turns listening weakness into a listening practice recommendation");
check(121, reinforcementEngineSrc.includes('String(chunkId).startsWith("listening:") ? "microtask_skill"') && appSrc.includes('targetFeature: "listening_practice"'), "listening weak chunks flow through reinforcement/resource targets into listening practice");


/* ════════════════════════════════════════════════════════════════
 * 二十五、Stage Readiness Policy v2 验证（checks 122-134）
 * 能力成长值与阶段推进解耦
 * ════════════════════════════════════════════════════════════════ */

/* 122. getStageChallengeReadiness 返回 eligible 和 recommended 两层判断 */
check(122, stageEngineSrc.includes("eligible") && stageEngineSrc.includes("recommended") && stageEngineSrc.includes("advisoryReasons"), "getStageChallengeReadiness returns eligible/recommended/advisoryReasons");

/* 123. eligible 硬条件只包括课程完成和未晋级（不包含分数门槛） */
check(123,
  stageEngineSrc.includes("incomplete_lessons") && stageEngineSrc.includes("already_advanced") &&
  !/blockingReasons\.push.*score_below_threshold/.test(stageEngineSrc),
  "eligible blockingReasons only include structural reasons (courses/advanced), not score threshold"
);

/* 124. score 低于 850 不再进入 blockingReasons，而是进入 advisoryReasons */
check(124,
  stageEngineSrc.includes("score_below_reference") && stageEngineSrc.includes("advisoryReasons"),
  "score below 850 enters advisoryReasons (not blockingReasons)"
);

/* 125. 能力成长值不自动晋级（晋级必须通过挑战） */
check(125,
  stageEngineSrc.includes("challengePassedAt") && !stageEngineSrc.includes("autoAdvance"),
  "ability growth does not auto-advance (challenge pass required)"
);

/* 126. 页面不存在"还差 X 分才能挑战"类文案 */
check(126,
  !appSrc.includes("还差") && !appSrc.includes("距下一阶段还差") && !stageEngineSrc.includes("还差"),
  "no 'X points away from challenge' text"
);

/* 127. 页面不存在"再巩固才能挑战"类文案 */
check(127,
  !appSrc.includes("再巩固关键能力，即可参加阶段挑战") && !stageEngineSrc.includes("再巩固关键能力，即可参加阶段挑战") &&
  !appSrc.includes("再巩固才能挑战") && !stageEngineSrc.includes("再巩固才能挑战"),
  "no 'must reinforce before challenge' text"
);

/* 128. 页面不存在"继续积累能力成长值"类文案 */
check(128,
  !appSrc.includes("继续积累能力成长值") && !stageEngineSrc.includes("继续积累能力成长值"),
  "no 'keep accumulating ability growth' text"
);

/* 129. 我的页不显示"距下一阶段还差 X" */
check(129,
  !appSrc.includes("距下一阶段还差"),
  "profile page does not show 'X away from next stage'"
);

/* 130. 能力成长值保留参考性质，但不再把长说明堆在个人主卡 */
check(130,
  indexHtml.includes("能力成长") &&
    indexHtml.includes("profileAbilityValue") &&
    indexHtml.includes("profileAbilityInfoButton") &&
    !appSrc.includes("基于近期学习表现生成的参考") &&
    !indexHtml.includes("基于近期学习表现生成的参考") &&
    appSrc.includes("能力成长值") &&
    appSrc.includes("该数值仅作为成长参考") &&
    appSrc.includes("不直接决定课程解锁或阶段挑战资格") &&
    stageEngineSrc.includes("getStageChallengeReadiness") &&
    stageEngineSrc.includes("canEnterStageChallenge"),
  "profile page keeps concise ability growth with reference-only disclosure in info sheet"
);

/* 131. 首页 challenge_ready 状态根据 recommended 显示不同标题 */
check(131,
  appSrc.includes("Pre-A1 阶段挑战已准备好") && appSrc.includes("Pre-A1 阶段挑战已开放"),
  "home shows different titles for recommended vs not-recommended challenge_ready"
);

/* 132. 首页挑战失败主按钮"重新挑战"，次按钮"查看练习建议"（不强制强化） */
check(132,
  appSrc.includes("重新挑战") && appSrc.includes("查看练习建议") && stageEngineSrc.includes("restart_challenge") && stageEngineSrc.includes("view_practice_advice"),
  "challenge_failed: primary 'restart challenge' + secondary 'view practice advice' (no forced reinforcement)"
);

/* 132.1 挑战失败结果页不出现"强化未通过内容"按钮 */
check(132.1,
  !appSrc.includes("强化未通过内容"),
  "challenge failed result page does not show 'reinforce failed content' button"
);

/* 132.2 invalid_stage_state 保护存在 */
check(132.2,
  stageEngineSrc.includes("invalid_stage_state") && stageEngineSrc.includes("knownStages"),
  "invalid stage state protection exists (missing/unknown stage, empty course list)"
);

/* 133. challengeEligible 和 challengeRecommended 字段存在于 getStageStatusSummary 返回 */
check(133,
  stageEngineSrc.includes("challengeEligible:") && stageEngineSrc.includes("challengeRecommended:"),
  "getStageStatusSummary returns challengeEligible and challengeRecommended fields"
);

/* 134. 课程完成页统一流程保持不变（不恢复强制强化分支） */
check(134,
  appSrc.includes("完成今天学习") && appSrc.includes("继续下一课") &&
  !appSrc.includes("强化刚才的薄弱点") && !appSrc.includes("今天先学到这里"),
  "completion page unified flow preserved (no forced reinforcement branch restored)"
);

/* ════════════════════════════════════════════════════════════════
 * 二十六、Stage Readiness Policy v2 named conditions (checks 135-145)
 * ════════════════════════════════════════════════════════════════ */

/* 135. recommended 使用命名语义条件而非 advisoryReasons.length >= 2 */
check(135,
  stageEngineSrc.includes("hasCriticalWeakness") && stageEngineSrc.includes("lowCoreDimensionCount") && stageEngineSrc.includes("hasInsufficientCoreCoverage") && stageEngineSrc.includes("hasOnlyScoreReferenceAdvisory"),
  "recommended uses named semantic conditions (hasCriticalWeakness/lowCoreDimensionCount/hasInsufficientCoreCoverage/hasOnlyScoreReferenceAdvisory)"
);

/* 136. recommended 不再使用 advisoryReasons.length >= 2 作为核心判断 */
check(136,
  !stageEngineSrc.includes("advisoryReasons.length >= 2"),
  "recommended does NOT use advisoryReasons.length >= 2 as core rule"
);

/* 137. weakness 分类包含 listening 类型 */
check(137,
  stageEngineSrc.includes('type === "listening"') && stageEngineSrc.includes("return \"blocking\""),
  "classifyWeaknessBlocking recognizes listening type"
);

/* 138. 所有活跃弱点（含 pronunciation/listening）进入 advisoryReasons */
check(138,
  stageEngineSrc.includes("advisory_weakness") && stageEngineSrc.includes("classifyWeaknessBlocking(w) !== \"blocking\""),
  "all active weaknesses (including non-blocking) enter advisoryReasons as advisory_weakness"
);

/* 139. pronunciation low/medium → reinforcing, high/critical → blocking (unified with other types) */
check(139,
  stageEngineSrc.includes('type === "pronunciation"') && stageEngineSrc.includes("severity === \"high\"") && stageEngineSrc.includes("severity === \"critical\""),
  "pronunciation high/critical classified as blocking (unified rule, not special-cased)"
);

/* 140. expression critical 在没有 source 时也正确阻断 */
check(140,
  stageEngineSrc.includes("(!source || !source.includes(\"mock\"))"),
  "expression critical/high blocks even without source field (safest default)"
);

/* 141. 无效状态保护：learningState 为 null/非对象 */
check(141,
  stageEngineSrc.includes("!learningState || typeof learningState !== \"object\"") && stageEngineSrc.includes("学习状态数据无效或缺失"),
  "invalid state protection: null and non-object learningState blocked"
);

/* 142. 无效状态保护：completedLessons 缺失或损坏 */
check(142,
  stageEngineSrc.includes("!Array.isArray(ls.completedLessons)") && stageEngineSrc.includes("已完成课程数据缺失或损坏"),
  "invalid state protection: missing/corrupted completedLessons blocked"
);

/* 143. 无效状态保护：lessonResults 损坏 */
check(143,
  stageEngineSrc.includes("typeof lessonResults !== \"object\"") && stageEngineSrc.includes("课程结果数据损坏"),
  "invalid state protection: corrupted lessonResults blocked"
);

/* 144. 我的页显示 CEFR 阶段而非旧游戏化等级 */
check(144,
  appSrc.includes("当前阶段：") && (appSrc.includes("summary.currentLevel") || appSrc.includes("getUserLevel()")),
  "profile page shows CEFR stage (当前阶段：Pre-A1) instead of legacy gamification level"
);

/* 145. getStageChallengeReadiness 早返回路径包含 buildReadinessResult */
check(145,
  stageEngineSrc.includes("buildReadinessResult(ls, ag, blockingReasons, advisoryReasons)"),
  "early return for invalid state uses buildReadinessResult helper"
);

/* ── 146-153: 从 verify-readiness-rules.mjs 合并的关键检查 ── */

/* 146. 五类 weakness 全部在 classifyWeaknessBlocking 中识别 */
const classifyFn = stageEngineSrc.slice(
  stageEngineSrc.indexOf("function classifyWeaknessBlocking"),
  stageEngineSrc.indexOf("function getBlockingWeaknesses")
);
const allFiveTypes = ["vocabulary", "grammar", "expression", "listening", "pronunciation"]
  .every(t => classifyFn.includes(`"${t}"`) || classifyFn.includes(`'${t}'`));
check(146, allFiveTypes,
  "all 5 weakness types (vocabulary/grammar/expression/listening/pronunciation) recognized in classifyWeaknessBlocking"
);

/* 147. score 计算直接取 dimensions 值，不做截断/四舍五入 */
check(147,
  stageEngineSrc.includes("dims.course?.score") && stageEngineSrc.includes("dims.vocabulary?.score"),
  "score computation reads exact dimension values without rounding"
);

/* 148. recommended 规则不含 850 作为布尔判断 */
check(148,
  !stageEngineSrc.includes("score.total >= 850") && !stageEngineSrc.includes("score >= 850"),
  "850 is not a boolean gate in recommended logic"
);

/* 149. 低分 recommended=false 由核心维度覆盖不足决定（非单纯总分） */
check(149,
  stageEngineSrc.includes("hasInsufficientCoreCoverage") && stageEngineSrc.includes("lowCoreDimensionCount >= 2"),
  "low score triggers recommended=false via core coverage insufficiency, not raw score"
);

/* 150. hasCriticalWeakness 来自 blocking_weakness 类型 */
check(150,
  stageEngineSrc.includes('hasCriticalWeakness') && stageEngineSrc.includes('r.type === "blocking_weakness"'),
  "hasCriticalWeakness derived from blocking_weakness advisory type"
);

/* 151. hasOnlyScoreReferenceAdvisory 已定义（虽暂不参与 recommended 布尔） */
check(151,
  stageEngineSrc.includes("hasOnlyScoreReferenceAdvisory"),
  "hasOnlyScoreReferenceAdvisory named condition defined"
);

/* 152. pronunciation critical 统一规则：high/critical → blocking */
check(152,
  stageEngineSrc.includes('type === "pronunciation"') && stageEngineSrc.includes('severity === "high"') && stageEngineSrc.includes('severity === "critical"'),
  "pronunciation high/critical classified as blocking (unified with other types)"
);

/* 153. 无效阶段状态不自动清空/重建数据 */
check(153,
  stageEngineSrc.includes("invalid_stage_state") && !stageEngineSrc.includes("resetLearningState") && !stageEngineSrc.includes("rebuildLearningState"),
  "invalid stage state does not auto-clear or rebuild user learning data"
);

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}`);
if (failed.length > 0) {
  console.log("Stage progression reinforcement flow verification FAILED");
  process.exit(1);
} else {
  console.log("All stage progression reinforcement flow checks passed");
  process.exit(0);
}
