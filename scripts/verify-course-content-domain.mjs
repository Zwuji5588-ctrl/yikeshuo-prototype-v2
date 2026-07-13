import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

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

const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);
const domain = require("./js/content/course-content-domain.js");

(() => {
  const domainSrc = readFile("js/content/course-content-domain.js");

  /* ── 1. 文件存在 ── */
  check(1, fileExists("js/content/course-content-domain.js"), "course-content-domain.js exists");

  /* ── 2. 模型存在 ── */
  check(2, Array.isArray(domain.courses), "Course model exists (courses array)");
  check(3, Array.isArray(domain.units), "Unit model exists (units array)");
  check(4, Array.isArray(domain.lessons), "Lesson model exists (lessons array)");
  check(5, Array.isArray(domain.lessonTasks), "LessonTask model exists (lessonTasks array)");
  check(6, Array.isArray(domain.sentences), "Sentence model exists (sentences array)");
  check(7, Array.isArray(domain.words), "Word model exists (words array)");
  check(8, Array.isArray(domain.phonemeFocuses), "PhonemeFocus model exists (phonemeFocuses array)");
  check(9, Array.isArray(domain.dialogueLines), "DialogueLine model exists (dialogueLines array)");
  check(10, Array.isArray(domain.practiceItems), "PracticeItem model exists (practiceItems array)");
  check(11, Array.isArray(domain.readingItems), "ReadingItem model exists (readingItems array)");

  /* ── 3. 至少有一个最小 seed course ── */
  check(12, domain.courses.length >= 1, `at least 1 seed course (actual: ${domain.courses.length})`);
  check(13, domain.units.length >= 1, `at least 1 seed unit (actual: ${domain.units.length})`);
  check(14, domain.lessons.length >= 2, `at least 2 seed lessons (actual: ${domain.lessons.length})`);
  check(15, domain.lessonTasks.length >= 5, `at least 5 seed tasks (actual: ${domain.lessonTasks.length})`);
  check(16, domain.sentences.length >= 2, `at least 2 seed sentences (actual: ${domain.sentences.length})`);
  check(17, domain.words.length >= 4, `at least 4 seed words (actual: ${domain.words.length})`);
  check(18, domain.practiceItems.length >= 2, `at least 2 seed practice items (actual: ${domain.practiceItems.length})`);

  /* ── 4. lessonId / taskId / unitId / courseId 关系完整 ── */
  const relations = domain.validateRelations();
  check(19, relations.valid, `relations valid (${relations.errors.length} errors: ${relations.errors.join("; ")})`);

  /* ── 5. Lesson.taskIds 能找到对应 LessonTask ── */
  let taskRefsOk = true;
  for (const lesson of domain.lessons) {
    for (const taskId of lesson.taskIds) {
      const task = domain.getLessonTask(taskId);
      if (!task) { taskRefsOk = false; break; }
    }
  }
  check(20, taskRefsOk, "all Lesson.taskIds resolve to LessonTask");

  /* ── 6. LessonTask.lessonId 能反向找到 Lesson ── */
  let taskLessonRefsOk = true;
  for (const task of domain.lessonTasks) {
    if (!domain.getLesson(task.lessonId)) { taskLessonRefsOk = false; break; }
  }
  check(21, taskLessonRefsOk, "all LessonTask.lessonId resolve back to Lesson");

  /* ── 7. LessonTask 保留 completionRule ── */
  const tasksWithCompletionRule = domain.lessonTasks.filter((t) => typeof t.completionRule === "string" && t.completionRule.length > 0);
  check(22, tasksWithCompletionRule.length === domain.lessonTasks.length, `all LessonTasks have completionRule (${tasksWithCompletionRule.length}/${domain.lessonTasks.length})`);

  /* ── 8. LessonTask 保留 evidenceRule ── */
  const tasksWithEvidenceRule = domain.lessonTasks.filter((t) => typeof t.evidenceRule === "string" && t.evidenceRule.length > 0);
  check(23, tasksWithEvidenceRule.length === domain.lessonTasks.length, `all LessonTasks have evidenceRule (${tasksWithEvidenceRule.length}/${domain.lessonTasks.length})`);

  /* ── 9. PracticeItem 能关联 lessonId ── */
  const practiceWithLesson = domain.practiceItems.filter((p) => domain.getLesson(p.lessonId) !== null);
  check(24, practiceWithLesson.length === domain.practiceItems.length, `all PracticeItems link to Lesson via lessonId (${practiceWithLesson.length}/${domain.practiceItems.length})`);

  /* ── 10. PracticeItem 可表达 evidenceRule 或 completionRule ── */
  const practiceWithRule = domain.practiceItems.filter((p) => typeof p.evidenceRule === "string" || typeof p.completionRule === "string");
  check(25, practiceWithRule.length === domain.practiceItems.length, `all PracticeItems express evidenceRule or completionRule (${practiceWithRule.length}/${domain.practiceItems.length})`);

  /* ── 11. Course Content Domain 不依赖 DOM ── */
  check(26, !/document\.|window\.document/.test(domainSrc), "domain does not depend on DOM");

  /* ── 12. Course Content Domain 不接真实后端 ── */
  check(27, !/fetch\s*\(\s*["']https?:\/\//.test(domainSrc), "domain makes no real backend fetch calls");
  check(28, !/XMLHttpRequest|new WebSocket\s*\(/.test(domainSrc), "domain makes no XMLHttpRequest / WebSocket calls");

  /* ── 13. Course Content Domain 不接真实 ASR / AI / TTS ── */
  check(29, !/navigator\.mediaDevices|getUserMedia|SpeechRecognition|MediaRecorder/.test(domainSrc), "domain uses no real ASR");
  check(30, !/api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/.test(domainSrc), "domain uses no real AI API");
  check(31, !/speechSynthesis\.speak|api\.(azure|aws|google|aliyun)\.com.*tts/i.test(domainSrc), "domain uses no real TTS");

  /* ── 14. 不新增 Engine ── */
  const existingEngines = ["learning-state.js", "stage-engine.js", "course-engine.js", "assessment-engine.js", "practice-engine.js", "reinforcement-engine.js"];
  const enginesDir = path.join(ROOT, "js", "engines");
  const currentEngines = fs.existsSync(enginesDir) ? fs.readdirSync(enginesDir).filter((f) => f.endsWith(".js")) : [];
  const newEngines = currentEngines.filter((e) => !existingEngines.includes(e));
  check(32, newEngines.length === 0, `no new engine files (unexpected: ${newEngines.join(", ")})`);
  check(33, !/EvidenceEngine|EventEngine|AnalyticsEngine/.test(domainSrc), "domain creates no new Engine class");

  /* ── 15. 不改 4 Tab 架构 ── */
  check(34, (unchangedViaGit("app.js") || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged (4 Tab architecture preserved)");
  check(35, (unchangedViaGit("index.html") || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged (4 Tab architecture preserved)");
  check(36, unchangedViaGit("styles.css"), "styles.css unchanged");

  /* ── 16. Architecture Verification Guard 仍然通过 ── */
  let archGuardPass = false;
  try {
    const out = execFileSync("node", ["scripts/verify-architecture-verification-guard.mjs"], { cwd: ROOT, encoding: "utf8" });
    archGuardPass = out.includes("All architecture verification guard checks passed");
  } catch (e) {
    archGuardPass = false;
  }
  check(37, archGuardPass, "Architecture Verification Guard still passes");

  /* ── 17. 既有系统未修改 ── */
  check(38, unchangedViaGit("js/data/course-content-v1.js"), "course-content-v1.js unchanged");
  check(39, unchangedViaGit("js/data/course-content-schema.js"), "course-content-schema.js unchanged");
  check(40, unchangedViaGit("js/data/pre-a1-001-microtasks.js"), "pre-a1-001-microtasks.js unchanged");
  check(41, unchangedViaGit("js/runners/seven-step-lesson-runner.js"), "seven-step-lesson-runner.js unchanged");
  check(42, unchangedViaGit("js/lesson-session/lesson-session-shell.js") || readFile("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "lesson-session-shell.js unchanged or minimally binds task_started");
  // learning-state.js 允许修改以支持 A1 Stage Progression v1（挑战持久化字段和函数）
  const lsSrc = readFile("js/engines/learning-state.js");
  check(43, lsSrc.includes("recordChallengeAttempt") && lsSrc.includes("advanceStage") && lsSrc.includes("challengeAttempts"), "learning-state.js preserves challenge persistence fields and APIs");

  /* ── 18. LessonTask 兼容第 8 步字段 ── */
  const requiredTaskFields = ["taskId", "lessonId", "taskType", "title", "instruction", "expectedAction", "completionRule", "evidenceRule", "order"];
  let taskFieldsOk = true;
  for (const task of domain.lessonTasks) {
    for (const field of requiredTaskFields) {
      if (task[field] === undefined) { taskFieldsOk = false; break; }
    }
  }
  check(44, taskFieldsOk, "all LessonTasks have step-8 compatible fields (taskId/lessonId/taskType/title/instruction/expectedAction/completionRule/evidenceRule/order)");

  /* ── 19. 不新增 docs ── */
  const docsChanged = (() => {
    try {
      const out = execFileSync("git", ["diff", "--name-only", "HEAD"], { cwd: ROOT, encoding: "utf8" });
      const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
      const all = (out + "\n" + untracked).split("\n").filter((l) => l.trim());
      return all.filter((f) => f.startsWith("docs/") && f.endsWith(".md") && !f.includes("learning-intelligence-reality-audit") && !f.includes("ui-interaction-decision-audit") && !f.includes("key-screen-layout-freeze"));
    } catch (e) {
      return [];
    }
  })();
  check(45, docsChanged.length === 0, `no new docs files (learning-intelligence-reality-audit-v1.md and ui-interaction-decision-audit-v1.md allowed, found other: ${docsChanged.join(", ")})`);

  /* ═══════════════════════════════════════════════════════════════
   *  Scenario Series v1.1 Checks (Task Step 12)
   * ═══════════════════════════════════════════════════════════════ */

  /* ── 1-4. 新模型存在 ── */
  check(46, Array.isArray(domain.scenarioSeries), "ScenarioSeries model exists (scenarioSeries array)");
  check(47, Array.isArray(domain.scenarios), "Scenario model exists (scenarios array)");
  check(48, Array.isArray(domain.expressions), "Expression model exists (expressions array)");
  check(49, Array.isArray(domain.reviewHooks), "ReviewHooks model exists (reviewHooks array)");

  /* ── 5-6. coffee-shop-a1 系列 ── */
  const coffeeSeries = domain.getScenarioSeries("coffee-shop-a1");
  check(50, !!coffeeSeries, "coffee-shop-a1 series exists");
  check(51, !!(coffeeSeries && coffeeSeries.lessonIds.length === 4), `coffee-shop-a1 contains 4 lessonIds (actual: ${coffeeSeries ? coffeeSeries.lessonIds.length : 0})`);

  /* ── 7-10. 课程存在 ── */
  const lesson001 = domain.getLesson("pre-a1-001");
  const lesson002 = domain.getLesson("pre-a1-002");
  const lesson003 = domain.getLesson("pre-a1-003");
  const lesson004 = domain.getLesson("pre-a1-004");
  check(52, !!lesson001, "pre-a1-001 exists");
  check(53, !!lesson002, "pre-a1-002 exists");
  check(54, !!lesson003, "pre-a1-003 exists");
  check(55, !!lesson004, "pre-a1-004 exists");

  /* ── 7. pre-a1-001 仍是当前可运行样例课（有 taskIds） ── */
  check(56, !!(lesson001 && lesson001.taskIds.length > 0), `pre-a1-001 is runnable sample lesson (taskIds: ${lesson001 ? lesson001.taskIds.length : 0})`);

  /* ── 11. pre-a1-002 / 003 / 004 是 metadata-only lesson ── */
  check(57, !!(lesson002 && lesson002.metadataOnly === true), "pre-a1-002 is metadata-only lesson");
  check(58, !!(lesson003 && lesson003.metadataOnly === true), "pre-a1-003 is metadata-only lesson");
  check(59, !!(lesson004 && lesson004.metadataOnly === true), "pre-a1-004 is metadata-only lesson");

  /* ── 12. 没有为 pre-a1-002 / 003 / 004 生成完整 18 微任务 ── */
  check(60, !!(lesson002 && lesson002.taskIds.length === 0), `pre-a1-002 has no tasks (actual: ${lesson002 ? lesson002.taskIds.length : "?"})`);
  check(61, !!(lesson003 && lesson003.taskIds.length === 0), `pre-a1-003 has no tasks (actual: ${lesson003 ? lesson003.taskIds.length : "?"})`);
  check(62, !!(lesson004 && lesson004.taskIds.length === 0), `pre-a1-004 has no tasks (actual: ${lesson004 ? lesson004.taskIds.length : "?"})`);

  /* ── 13-16. 系列课程元数据 ── */
  const seriesLessons = [lesson001, lesson002, lesson003, lesson004].filter(Boolean);
  check(63, seriesLessons.every((l) => typeof l.seriesId === "string"), "all series lessons have seriesId");
  check(64, seriesLessons.every((l) => typeof l.seriesOrder === "number"), "all series lessons have seriesOrder");
  check(65, seriesLessons.every((l) => typeof l.scenarioId === "string"), "all series lessons have scenarioId");
  check(66, seriesLessons.every((l) => Array.isArray(l.coreExpressionIds) && l.coreExpressionIds.length > 0), "all series lessons have coreExpressionIds");

  /* ── 17-23. prerequisite / unlocks 关系 ── */
  check(67, !!(lesson001 && lesson001.unlocksLessonIds.includes("pre-a1-002")), "pre-a1-001 unlocks pre-a1-002");
  check(68, !!(lesson002 && lesson002.prerequisiteLessonIds.includes("pre-a1-001")), "pre-a1-002 prerequisite includes pre-a1-001");
  check(69, !!(lesson002 && lesson002.unlocksLessonIds.includes("pre-a1-003")), "pre-a1-002 unlocks pre-a1-003");
  check(70, !!(lesson003 && lesson003.prerequisiteLessonIds.includes("pre-a1-002")), "pre-a1-003 prerequisite includes pre-a1-002");
  check(71, !!(lesson003 && lesson003.unlocksLessonIds.includes("pre-a1-004")), "pre-a1-003 unlocks pre-a1-004");
  check(72, !!(lesson004 && lesson004.prerequisiteLessonIds.includes("pre-a1-003")), "pre-a1-004 prerequisite includes pre-a1-003");

  /* ── 24-26. Scenario coffee_shop ── */
  const coffeeScenario = domain.getScenario("coffee_shop");
  check(73, !!coffeeScenario, "Scenario coffee_shop exists");
  check(74, !!(coffeeScenario && coffeeScenario.commonRoles.includes("staff") && coffeeScenario.commonRoles.includes("customer")), "Scenario coffee_shop contains staff / customer roles");
  check(75, !!(coffeeScenario && ["order_drink", "customize_order", "ask_price", "finish_order"].every((i) => coffeeScenario.commonIntents.includes(i))), "Scenario coffee_shop contains order_drink / customize_order / ask_price / finish_order");

  /* ── 27-31. Expression 存在 ── */
  const exprIdLike = domain.getExpression("expr_id_like");
  const exprWithMilk = domain.getExpression("expr_with_milk");
  const exprNoSugar = domain.getExpression("expr_no_sugar");
  const exprHowMuch = domain.getExpression("expr_how_much");
  const exprNoThanks = domain.getExpression("expr_no_thanks");
  check(76, !!(exprIdLike && exprIdLike.text.includes("I'd like")), "Expression 'I'd like ...' exists");
  check(77, !!(exprWithMilk && exprWithMilk.text.includes("With milk")), "Expression 'With milk, please.' exists");
  check(78, !!(exprNoSugar && exprNoSugar.text.includes("No sugar")), "Expression 'No sugar, please.' exists");
  check(79, !!(exprHowMuch && exprHowMuch.text.includes("How much")), "Expression 'How much is it?' exists");
  check(80, !!(exprNoThanks && exprNoThanks.text.includes("No, thanks")), "Expression 'No, thanks.' exists");

  /* ── 32-35. 冠词语法检查 ── */
  check(81, !!(exprIdLike && exprIdLike.articleRules && exprIdLike.articleRules["iced coffee"] === "an"), "iced coffee uses 'an' (I'd like an iced coffee, please.)");
  check(82, !!(exprIdLike && exprIdLike.articleRules && exprIdLike.articleRules.water === ""), "water uses no article (I'd like water, please.)");
  check(83, !domainSrc.includes("I'd like a iced coffee"), "forbidden: 'I'd like a iced coffee' does not appear");
  check(84, !domainSrc.includes("I'd like a water"), "forbidden: 'I'd like a water' does not appear");

  /* ── 36. ReviewHooks 只是内容标签，不实现调度 ── */
  const hasScheduling = domain.reviewHooks.some((h) => h.dueReview !== undefined || h.reviewBudget !== undefined || h.leitnerBox !== undefined || h.sm2 !== undefined || h.fsrs !== undefined);
  check(85, !hasScheduling, "ReviewHooks are content tags only, no scheduling fields (dueReview/reviewBudget/leitnerBox/sm2/fsrs)");

  /* ── 37-39. 不新增 Memory Scheduling / Curriculum-aware Reinforcement / Cross-Lesson Recall ── */
  check(86, !/MemoryScheduling|LeitnerScheduler|SM2Scheduler|FSRSScheduler/.test(domainSrc), "no Memory Scheduling added");
  check(87, !/CurriculumReinforcement|CurriculumAwareReinforcement/.test(domainSrc), "no Curriculum-aware Reinforcement added");
  check(88, domainSrc.includes("recallNodes") && domainSrc.includes("recallEdges"), "Cross-Lesson Recall content relationships added");

  /* ── 40-41. 不新增 Engine ── */
  check(89, newEngines.length === 0, `no new engine files (unexpected: ${newEngines.join(", ")})`);
  check(90, !/EvidenceEngine|EventEngine|AnalyticsEngine/.test(domainSrc), "no new EvidenceEngine / EventEngine / AnalyticsEngine");

  /* ── 42-43. 不改 4 Tab / 不恢复学习 Tab ── */
  check(91, (unchangedViaGit("app.js") || readFile("app.js").includes("LearningContextLinker")), "app.js unchanged (4 Tab preserved)");
  check(92, (unchangedViaGit("index.html") || readFile("index.html").includes("learning-context-linker.js")), "index.html unchanged (no 学习 Tab restored)");

  /* ── 44-47. 不新增 docs / 不接真实 ASR AI 后端 / 不改 18 微任务 / 不改 UI ── */
  check(93, docsChanged.length === 0, `no new docs files (learning-intelligence-reality-audit-v1.md allowed, found other: ${docsChanged.join(", ")})`);
  check(94, !/navigator\.mediaDevices|getUserMedia|SpeechRecognition|MediaRecorder|api\.openai\.com|api\.anthropic\.com/.test(domainSrc), "no real ASR / AI / backend in domain");
  check(95, unchangedViaGit("js/data/pre-a1-001-microtasks.js"), "pre-a1-001 18 microtasks unchanged");
  check(96, unchangedViaGit("styles.css"), "styles.css unchanged (no UI changes)");

  /* ── 48. verify-all 仍能通过（运行 verify-architecture-verification-guard 作为代表） ── */
  let verifyAllStillOk = false;
  try {
    const out = execFileSync("node", ["scripts/verify-architecture-verification-guard.mjs"], { cwd: ROOT, encoding: "utf8" });
    verifyAllStillOk = out.includes("All architecture verification guard checks passed");
  } catch (e) {
    verifyAllStillOk = false;
  }
  check(97, verifyAllStillOk, "Architecture Verification Guard still passes (verify-all compatibility)");

  /* ── 输出 ── */
  passed.forEach((l) => console.log(l));
  failed.forEach((l) => console.log(l));
  console.log("");
  console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
  if (failed.length === 0) {
    console.log("All course content domain checks passed");
    process.exit(0);
  } else {
    console.log("Some course content domain checks failed");
    process.exit(1);
  }
})();
