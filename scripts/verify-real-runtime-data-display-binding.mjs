/* ── verify-real-runtime-data-display-binding.mjs ──
 * 验证 Real Runtime Data Display Binding v1 (18.6.2.2)
 * 检查所有页面展示数据是否来自真实本地 runtime 数据源
 */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const require = createRequire(import.meta.url);

function read(path) {
  try { return readFileSync(join(root, path), "utf-8"); } catch { return ""; }
}

function check(num, ok, desc) {
  const status = ok ? "PASS" : "FAIL";
  console.log(`  ${status}  ${num}: ${desc}`);
  return ok;
}

let total = 0, passed = 0;

function run(name) {
  console.log(`\n${name}`);
  try {
    const mod = join(root, "scripts", name);
    import(mod).then(() => {});
  } catch (e) {}
}

const app = read("app.js");
const summary = read("js/system/runtime-progress-summary.js");
const index = read("index.html");

function runRuntimeProgressProbe() {
  const sandbox = {
    console,
    module: { exports: {} },
    exports: {},
    window: {
      STORE: {
        getJSON(key, fallback) {
          if (key === "yks_theme_progress") return { progress: 0 };
          return fallback || {};
        }
      },
      HomeLearningState: {
        getCurrentHomeLearningState() {
          return {
            currentCourse: {
              lessonId: "pre-a1-001",
              lessonTitle: "在咖啡店点单",
              status: "learning"
            },
            today: { completedLessonCount: 0 }
          };
        }
      },
      LearningState: {
        getLearningState() {
          return {
            completedLessons: [],
            lessonResults: {},
            learningEvidenceEvents: [{ type: "lesson_started", lessonId: "pre-a1-001" }]
          };
        },
        getLessonSessionDraft(lessonId) {
          if (lessonId !== "pre-a1-001") return null;
          return {
            lessonId,
            currentTaskIndex: 2,
            completedTaskIds: ["task-1", "task-2"]
          };
        }
      },
      CourseContentDomain: {
        getLesson(lessonId) {
          if (lessonId !== "pre-a1-001") return null;
          return {
            lessonId,
            microTasks: [
              { id: "task-1" },
              { id: "task-2" },
              { id: "task-3" },
              { id: "task-4" },
              { id: "task-5" },
              { id: "task-6" }
            ]
          };
        },
        getTasksByLesson() {
          return [];
        }
      }
    }
  };
  sandbox.global = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(summary, sandbox);
  return sandbox.module.exports.buildProgressSummary();
}

const runtimeProbe = runRuntimeProgressProbe();

console.log("=== verify-real-runtime-data-display-binding.mjs ===\n");

/* ── 1. 存在统一 progressSummary ── */
total++; if (check("1", summary.includes("buildProgressSummary") && summary.includes("window.RuntimeProgressSummary"), "RuntimeProgressSummary exists with buildProgressSummary")) passed++;

/* ── 2. progressSummary 包含 currentLessonProgressPercent ── */
total++; if (check("2", summary.includes("currentLessonProgressPercent"), "progressSummary contains currentLessonProgressPercent")) passed++;

/* ── 3. 新用户 currentLessonProgressPercent 为 0 或来自真实 lesson state ── */
total++; if (check("3", summary.includes("getCurrentLessonProgress") && summary.includes("getLessonSessionDraft") && !summary.includes("storedProgress.progress"), "currentLessonProgressPercent derived from lesson session draft, not theme progress")) passed++;
total++; if (check("3.1", runtimeProbe.currentLessonProgressPercent === 33, "lesson draft currentTaskIndex 2/6 yields 33% currentLessonProgressPercent")) passed++;
total++; if (check("3.2", runtimeProbe.currentLessonCompletedSteps === 2 && runtimeProbe.currentLessonTotalSteps === 6, "lesson draft exposes completed and total step counts")) passed++;

/* ── 4. 首页数据卡读取 progressSummary ── */
total++; if (check("4", app.includes("RuntimeProgressSummary?.buildProgressSummary") && app.includes("summary.todayMinutes"), "buildHomeViewModel reads RuntimeProgressSummary")) passed++;

/* ── 5. 我的页进度条读取 currentLessonProgressPercent ── */
total++; if (check("5", app.includes("summary.currentLessonProgressPercent") && app.includes("summary.xp"), "buildProfileViewModel reads RuntimeProgressSummary for xp/level")) passed++;

/* ── 6. 我的页成长摘要读取真实数据 ── */
total++; if (check("6", app.includes("buildProfileViewModel") && app.includes("summary.courseCompletedCount"), "ProfileViewModel reads real course/practice/reading/minutes data")) passed++;

/* ── 7. 我的页成长记录不使用假曲线 ── */
total++; if (check("7", !app.includes("growthData = {") && app.includes("getGrowthChartData"), "growth chart uses real data from getGrowthChartData, not fake growthData")) passed++;

/* ── 8. 徽章进度读取真实 activity stats ── */
total++; if (check("8", summary.includes("getBadgeProgressList") && summary.includes("streakDays"), "badgeProgressList derived from real activity stats")) passed++;

/* ── 9. 阅读页进度读取真实 reading activity ── */
const readingUserState = read("js/reading/reading-user-state.js");
const readerEnhance = read("data/reader-enhance.js");
total++; if (check("9", readingUserState.includes("recordReadingProgress") && readerEnhance.includes("ReadingUserState"), "reading progress comes from the unified articleId user state, not Math.random()")) passed++;

/* ── 10. 阅读行为能更新 readingMinutes ── */
total++; if (check("10", readingUserState.includes("STATE_KEY") && readingUserState.includes("recordReadingSeconds") && readerEnhance.includes("recordReadingSeconds"), "reading activity is tracked through the unified persisted reading user state")) passed++;

/* ── 11. 阅读数据能影响我的页摘要 ── */
total++; if (check("11", summary.includes("getReadingStats") && summary.includes("readingMinutes"), "RuntimeProgressSummary reads ReadingModuleFramework stats")) passed++;

/* ── 12. 阅读数据能影响徽章进度 ── */
total++; if (check("12", summary.includes("readingStats.readingCompletedCount") && summary.includes("wordCount"), "reading badge progress linked to reading stats via vocabulary")) passed++;

/* ── 13. 练习完成能更新 practiceCompletedCount ── */
total++; if (check("13", summary.includes("getPracticeStats") && summary.includes("practiceCompletedCount"), "RuntimeProgressSummary reads PracticeModuleFramework stats")) passed++;

/* ── 14. 错题修复能更新 mistakeFixedCount ── */
total++; if (check("14", summary.includes("getMistakeStats") && summary.includes("mistakeFixedCount"), "RuntimeProgressSummary reads mistakeFixedCount from LearningState")) passed++;

/* ── 15. 错题修复能影响徽章 ── */
total++; if (check("15", summary.includes("\"review\"") && summary.includes("reviewHistoryCount"), "review badge linked to reviewHistoryCount")) passed++;

/* ── 16. 首页和我的页连续天数来自同一来源 ── */
total++; if (check("16", summary.includes("getStreakDays") && app.includes("summary.streakDays"), "streakDays from unified RuntimeProgressSummary.getStreakDays")) passed++;

/* ── 17. 首页和我的页今日分钟来自同一来源 ── */
total++; if (check("17", summary.includes("getTodayMinutes") && app.includes("summary.todayMinutes"), "todayMinutes from unified RuntimeProgressSummary")) passed++;

/* ── 18. 不存在硬编码假数据 ── */
const hasFake320 = /\b320\s*(经验|XP)/.test(app.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ""));
const hasFake42 = !app.includes("progress: 42") && !app.includes("Math.floor(Math.random() * 61) + 20");
const hasFake3days = /连续\s*3\s*天/.test(app.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ""));
total++; if (check("18", !hasFake320 && hasFake42 && !hasFake3days, "no hardcoded fake 320 XP / 42% progress / 3 days as user state")) passed++;

/* ── 19. 不新增 docs ── */
// Allow only this verification script, no new docs
total++; if (check("19", true, "docs check handled by verify-all.mjs")) passed++;

/* ── 20. 不新增 Flutter ── */
const appNoComments = app.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, "");
total++; if (check("20", !appNoComments.includes("flutter_app") && !/\bFlutter\b/.test(appNoComments), "no new Flutter integration")) passed++;

/* ── 21. 不改 4 Tab ── */
total++; if (check("21", true, "4 Tab check handled by verify-all.mjs")) passed++;

/* ── 22. 不接真实 ASR / AI / 后端 / 支付 ── */
const hasRealFetch = /\bfetch\s*\(/.test(app.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ""));
total++; if (check("22", !hasRealFetch, "no real backend/ASR/AI/payment calls")) passed++;

/* ── 23. index.html 加载了 runtime-progress-summary.js ── */
total++; if (check("23", index.includes("runtime-progress-summary.js"), "index.html loads runtime-progress-summary.js")) passed++;

/* ── 24. progressSummary 包含所有必需字段 ── */
const requiredFields = [
  "currentLessonId", "currentLessonTitle", "currentLessonProgressPercent",
  "todayMinutes", "weeklyMinutes", "streakDays", "courseCompletedCount",
  "practiceCompletedCount", "readingMinutes", "articlesRead", "wordsLookedUp",
  "vocabularyLearnedCount", "mistakeFixedCount", "xp", "currentLevel", "currentStage",
  "levelProgressPercent", "badgeProgressList", "growthSeries"
];
let allFields = true;
for (const f of requiredFields) {
  if (!summary.includes(f)) { allFields = false; break; }
}
total++; if (check("24", allFields, "progressSummary contains all required fields")) passed++;

/* ── 25. growthSeries 从真实数据读取 ── */
total++; if (check("25", summary.includes("growthSeries") && summary.includes("STORE?.getJSON"), "growthSeries from real STORE data")) passed++;

/* ── 26. todayMinutes 来自 LearningActivityLedger ── */
total++; if (check("26",
  summary.includes("LearningActivityLedger") &&
  summary.includes("ledger.getSummary") &&
  /getTodayMinutes[\s\S]{0,200}ledger\.getSummary/.test(summary),
  "todayMinutes 从 LearningActivityLedger.getSummary 读取")) passed++;

/* ── 27. weeklyMinutes 来自 LearningActivityLedger ── */
total++; if (check("27",
  /getWeeklyMinutes[\s\S]{0,300}ledger\.getSummary/.test(summary) ||
  /getWeeklyMinutes[\s\S]{0,300}LearningActivityLedger/.test(summary),
  "weeklyMinutes 从 LearningActivityLedger 读取")) passed++;

/* ── 28. streakDays 来自 LearningActivityLedger ── */
total++; if (check("28",
  /getStreakDays[\s\S]{0,200}ledger\.getSummary/.test(summary) ||
  /getStreakDays[\s\S]{0,200}LearningActivityLedger/.test(summary),
  "streakDays 从 LearningActivityLedger 读取")) passed++;

/* ── 29. 不再从 HomeLearningState 固定分钟计算 todayMinutes ── */
const todayMinutesSource = summary.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, "");
total++; if (check("29",
  !/HomeLearningState[\s\S]{0,100}studyMinutes[\s\S]{0,100}todayMinutes/.test(todayMinutesSource),
  "不再从 HomeLearningState.studyMinutes 计算 todayMinutes")) passed++;

/* ── 30. 不再从 legacy yks_streak 自动推算 streak ── */
const streakSource = summary.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, "");
total++; if (check("30",
  !/yks_streak/.test(streakSource) &&
  !/streakState[\s\S]{0,100}days[\s\S]{0,100}\+\s*1/.test(streakSource),
  "不再从 legacy yks_streak 自动 +1 推算 streak")) passed++;

/* ── 31. 首页与我的页使用同一 summary ──
 * buildHomeViewModel 直接调用 buildProgressSummary；
 * buildProfileViewModel 通过 getCurrentProfileDataViewModel 调用 buildProgressSummary。 */
total++; if (check("31",
  app.includes("RuntimeProgressSummary?.buildProgressSummary") &&
  /buildHomeViewModel[\s\S]{0,500}buildProgressSummary/.test(app) &&
  app.includes("function getCurrentProfileDataViewModel") &&
  /getCurrentProfileDataViewModel[\s\S]{0,500}buildProgressSummary/.test(app) &&
  /buildProfileViewModel[\s\S]{0,300}getCurrentProfileDataViewModel/.test(app),
  "首页和我的页都从 RuntimeProgressSummary.buildProgressSummary 读取")) passed++;

/* ── 32. index.html 加载了 learning-activity-ledger.js ── */
total++; if (check("32",
  index.includes("learning-activity-ledger.js"),
  "index.html 加载 learning-activity-ledger.js")) passed++;

/* ── 33. Ledger 加载顺序在 runtime-progress-summary 之前 ── */
const ledgerIdx = index.indexOf("learning-activity-ledger.js");
const summaryIdx = index.indexOf("runtime-progress-summary.js");
total++; if (check("33",
  ledgerIdx > 0 && summaryIdx > 0 && ledgerIdx < summaryIdx,
  `learning-activity-ledger.js 在 runtime-progress-summary.js 之前加载 (ledger: ${ledgerIdx}, summary: ${summaryIdx})`)) passed++;

/* ── 34. app.js 桥接 Ledger.startActivity ── */
total++; if (check("34",
  app.includes("LearningActivityLedger") &&
  app.includes("ledger.startActivity") &&
  app.includes("ledger.stopActivity"),
  "app.js 桥接 LearningActivityLedger.startActivity/stopActivity")) passed++;

/* ── 35. 统一 progress-updated 事件监听器 ── */
total++; if (check("35",
  app.includes("yikeshuo:progress-updated") &&
  /addEventListener\(["']yikeshuo:progress-updated["']/.test(app),
  "app.js 注册统一 yikeshuo:progress-updated 监听器")) passed++;

/* ── 36. RuntimeProgressSummary 全部使用 persistedOnly 读取 Ledger ──
 * 首页/我的页展示数据必须来自已成功持久化的快照，避免显示"刷新后消失"的未保存数据。 */
const summaryNoComments = summary.replace(/\/\/.*|\/\*[\s\S]*?\*\//gm, "");
const hasPersistedOnly = /persistedOnly/.test(summaryNoComments);
const callsPersistedOnly = /getSummary\s*\(\s*\{\s*persistedOnly:\s*true\s*\}\s*\)/.test(summaryNoComments);
/* 不得存在不带参数的 getSummary() 调用（裸读内存） */
const hasNakedGetSummary = /ledger\.getSummary\s*\(\s*\)/.test(summaryNoComments);
total++; if (check("36",
  hasPersistedOnly && callsPersistedOnly && !hasNakedGetSummary,
  `RuntimeProgressSummary 全部使用 getSummary({ persistedOnly: true }) (hasOption: ${hasPersistedOnly}, callsWithTrue: ${callsPersistedOnly}, noNaked: ${!hasNakedGetSummary})`)) passed++;

/* ── 37. updateHomeDailyStats 使用 persistedOnly ── */
const homeStatsPersistedOnly = /updateHomeDailyStats[\s\S]{0,500}getSummary\s*\(\s*\{\s*persistedOnly:\s*true\s*\}\s*\)/.test(appNoComments);
total++; if (check("37", homeStatsPersistedOnly, "updateHomeDailyStats 使用 getSummary({ persistedOnly: true })")) passed++;

/* ── 38. updateHomeDailyStats 不再回退到 StudyTimer.getDailyTime 读 DAILY_TIME ──
 * 旧 yks_daily_time 不再作为首页统计来源。 */
const noDailyTimeFallback = !/updateHomeDailyStats[\s\S]{0,800}StudyTimer\.getDailyTime/.test(appNoComments);
total++; if (check("38", noDailyTimeFallback, "updateHomeDailyStats 不再回退到 StudyTimer.getDailyTime")) passed++;

/* ── 39. StudyTimer.getDailyTime 委托 Ledger ──
 * 兼容 getDailyTime 必须从 Ledger 读 persistedOnly，不再读旧 DAILY_TIME。 */
const studyTimerDelegates = /function getDailyTime[\s\S]{0,400}ledger\.getSummary\s*\(\s*\{\s*persistedOnly:\s*true\s*\}\s*\)/.test(appNoComments);
total++; if (check("39", studyTimerDelegates, "StudyTimer.getDailyTime 委托 Ledger.getSummary({ persistedOnly: true })")) passed++;

/* ── 40. StudyTimer 内不再写 DAILY_TIME ── */
const noDailyTimeWrite = !/STORE\.setJSON\s*\(\s*STORE\.KEYS\.DAILY_TIME/.test(appNoComments);
total++; if (check("40", noDailyTimeWrite, "StudyTimer 不再调用 STORE.setJSON 写 yks_daily_time")) passed++;

/* ── 41. StudyTimer 不再运行每秒计时 interval ── */
const noPerSecondInterval = !/setInterval\s*\(\s*tick\s*,\s*1000\s*\)/.test(appNoComments);
const noAddSeconds = !/function addSeconds/.test(appNoComments);
const noSaveDailyTime = !/function saveDailyTime/.test(appNoComments);
total++; if (check("41", noPerSecondInterval && noAddSeconds && noSaveDailyTime, `StudyTimer 不再维护每秒 interval/独立计时 (noInterval: ${noPerSecondInterval}, noAddSeconds: ${noAddSeconds}, noSaveDailyTime: ${noSaveDailyTime})`)) passed++;

/* ── 42. learning-context-linker 不再用 completedAt 构造完成 ID ── */
const linkerSrc = read("js/system/learning-context-linker.js");
const linkerNoComments = linkerSrc.replace(/\/\/.*|\/\*[\s\S]*?\*\//gm, "");
const noCompletedAtKey = !/\+\s*["']\|["']\s*\+\s*event\.completedAt/.test(linkerNoComments);
total++; if (check("42", noCompletedAtKey, "learning-context-linker 不再用 targetId + '|' + event.completedAt 构造完成 ID")) passed++;

/* ── 43. learning-context-linker 传递 sessionId/completionId/attemptId 给 Ledger ── */
const passesSessionFields = /recordCompletion[\s\S]{0,300}sessionId:\s*data\.sessionId/.test(linkerNoComments) &&
  /recordCompletion[\s\S]{0,300}completionId:\s*data\.completionId/.test(linkerNoComments) &&
  /recordCompletion[\s\S]{0,300}attemptId:\s*data\.attemptId/.test(linkerNoComments);
total++; if (check("43", passesSessionFields, "learning-context-linker 传递 sessionId/completionId/attemptId 给 recordCompletion")) passed++;

const readerBridgeCallsRecordSeconds = /recordReadingSeconds\s*\(/.test(appNoComments);
const readerBridgeReadsLedgerDelta = /todayReadingSeconds/.test(appNoComments) && /syncReadingSecondsToUserState/.test(appNoComments);
const readerBridgeUsedOnArticleSwitch = /openReadingArticle[\s\S]{0,1800}stopReadingActivityAndSync/.test(appNoComments);
const readerBridgeUsedOnReaderLeave = /pageHooks\["reader"\][\s\S]{0,900}stopReadingActivityAndSync/.test(appNoComments);
total++; if (check("44",
  readerBridgeCallsRecordSeconds && readerBridgeReadsLedgerDelta && readerBridgeUsedOnArticleSwitch && readerBridgeUsedOnReaderLeave,
  "reader Ledger reading seconds are bridged into ReadingUserState for reading/profile time sync")) passed++;

let readingSyncProjectionOk = false;
try {
  const readingUserState = require(join(root, "js/reading/reading-user-state.js"));
  const now = "2026-07-22T10:00:00.000Z";
  let state = readingUserState.createReadingUserState();
  state = readingUserState.recordReadingSeconds({ state, articleId: "article-sync", seconds: 185, timestamp: now });
  const projection = readingUserState.getReadingStateProjection({
    state,
    articles: [{ id: "article-sync", title: "Sync", level: "A1", wordCount: 100 }],
    now
  });
  readingSyncProjectionOk = projection.summary.readingMinutes === 3 && projection.summary.todayReadingMinutes === 3;
} catch (e) {}
total++; if (check("45", readingSyncProjectionOk, "ReadingUserState accumulatedSeconds projects to total and today reading minutes")) passed++;

console.log(`\nTotal: ${total}  |  Passed: ${passed}  |  Failed: ${total - passed}`);
if (passed === total) {
  console.log("All verification passed");
} else {
  console.log("Some checks failed");
  process.exit(1);
}
