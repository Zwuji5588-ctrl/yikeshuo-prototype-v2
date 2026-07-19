import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const domain = require(path.join(ROOT, "js/domain/course-content/course-content-domain.js"));

const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`${condition ? "[PASS]" : "[FAIL]"} ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function unique(items, getId) {
  const seen = new Set();
  for (const item of items) {
    const id = getId(item);
    if (!id || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

const domainSrc = read("js/domain/course-content/course-content-domain.js");
const contentSrc = read("js/domain/course-content/pre-a1-content.js");
const indexSrc = read("index.html");
const stageSrc = read("js/engines/stage-engine.js");
const shellSrc = read("js/lesson-session/lesson-session-shell.js");
const learningStateSrc = read("js/engines/learning-state.js");
const runtimeSummarySrc = read("js/system/runtime-progress-summary.js");
const legacyDomainSrc = read("js/content/course-content-domain.js");
const verifyAllSrc = read("scripts/verify-all.mjs");
const runnerSrc = read("scripts/verify-verify-all-runner.mjs");
const modelOk = domain.validateContent();
const preA1 = domain.getStage("Pre-A1");
const preA1Lessons = domain.getLessonsByStage("Pre-A1");
const lessons = preA1Lessons;
const lesson001 = domain.getLesson("pre-a1-001");
const tasks001 = domain.getTasksByLesson("pre-a1-001");
const kps001 = domain.getKnowledgePointsByLesson("pre-a1-001");
const allLessonIds = domain.getAllLessonIds();
const allTasks = domain.domainTasks || [];
const allKps = domain.knowledgePoints || [];
const scoredTasks = allTasks.filter((task) => ["listen_choice", "politeness_choice", "substitution", "scenario_output"].includes(task.type));
const choiceTasks = allTasks.filter((task) => ["listen_choice", "politeness_choice"].includes(task.type));

check(1, fs.existsSync(path.join(ROOT, "js/domain/course-content/course-content-domain.js")), "course-content-domain.js exists");
check(2, fs.existsSync(path.join(ROOT, "js/domain/course-content/pre-a1-content.js")), "pre-a1-content.js exists");
check(3, Number.isInteger(domain.getSchemaVersion()) && domain.getSchemaVersion() > 0, "schemaVersion is a positive integer");
check(4, unique(domain.stages || [], (stage) => stage.id), "Stage ID unique");
check(5, unique(lessons, (lesson) => lesson.id || lesson.lessonId), "Lesson ID globally unique");
check(6, unique(allTasks, (task) => task.id), "Task ID globally unique");
check(7, unique(allKps, (kp) => kp.id), "KnowledgePoint ID globally unique");
check(8, !!preA1, "Pre-A1 stage exists");
check(9, preA1Lessons.length === 5, `Pre-A1 contains exactly five lessons (${preA1Lessons.length})`);
check(10, JSON.stringify(allLessonIds.slice(0, 5)) === JSON.stringify(["pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"]), "Pre-A1 lesson order preserved");
check(11, lessons.every((lesson) => lesson.stageId === "Pre-A1"), "each lesson stageId is valid");
check(12, allTasks.every((task) => !!domain.getLesson(task.lessonId)), "each task lessonId resolves");
check(13, allKps.every((kp) => !!domain.getLesson(kp.lessonId)), "each knowledgePoint lessonId resolves");
check(14, allTasks.every((task) => (task.knowledgePointIds || []).every((kpId) => !!domain.getKnowledgePoint(kpId))), "task knowledgePointIds resolve");
check(15, lessons.every((lesson) => (lesson.taskIds || []).every((taskId) => !!domain.getTask(taskId))), "lesson taskIds resolve");
check(16, lessons.every((lesson) => (lesson.knowledgePointIds || []).every((kpId) => !!domain.getKnowledgePoint(kpId))), "lesson knowledgePointIds resolve");
check(17, allTasks.every((task) => domain.getLesson(task.lessonId)?.taskIds?.includes(task.id)), "no task belongs to two lessons");
check(18, scoredTasks.every((task) => task.correctAnswer || task.evidenceMapping || task.requiresSpeechMock || task.type === "scenario_output"), "scored tasks have answer or scoring/evidence config");
check(19, choiceTasks.every((task) => Array.isArray(task.options) && (task.options.length > 0 || Array.isArray(task.rounds))), "choice task options are not empty");
check(20, choiceTasks.every((task) => !task.correctAnswer || task.options.includes(task.correctAnswer) || Array.isArray(task.rounds)), "correctAnswer exists in options when applicable");
check(21, allTasks.every((task) => task.evidenceMapping && Object.values(task.evidenceMapping).every(Boolean)), "evidenceMapping event types are non-empty");
check(22, allTasks.every((task) => ["listening", "speaking", "substitution", "choice", "light_review"].includes(task.suggestedPracticeType)), "suggestedPracticeType uses legal enum");
check(23, allTasks.filter((task) => task.type === "listen_choice").every((task) => (task.knowledgePointIds || []).some((kpId) => domain.getKnowledgePoint(kpId)?.type === "listening")), "listening task locates listening knowledge point");
check(24, ["listen-choice-1", "listen-choice-2", "listen-choice-3"].every((id) => !!domain.resolveTaskContext(id)?.task?.targetText), "listen-choice-1/2/3 locate concrete targetText");
check(25, tasks001.length === 18, `pre-a1-001 keeps 18 microtasks (${tasks001.length})`);
check(26, lesson001 && lesson001.microTasks && lesson001.microTasks.length === 18, "runtime microTasks remain 18");
check(27, !allLessonIds.some((id) => /^a1-/i.test(id)), "no fake A1 formal lesson content");
check(28, !/(completedLessons|lessonResults|weakChunks|nextReviewAt|abilityGrowth|\bXP\b|\bxp\b|streak|member|activeTab|localStorage)/.test(JSON.stringify({ stages: domain.stages, lessons, allTasks, allKps })), "domain contains no user progress/runtime fields");
check(29, !/document\.|window\.document/.test(domainSrc + contentSrc), "CourseContentDomain does not access DOM");
check(30, !/localStorage|STORE\.|sessionStorage/.test(domainSrc + contentSrc), "CourseContentDomain does not access localStorage");
check(31, typeof domain.getStage === "function", "getStage API exists");
check(32, typeof domain.getLessonsByStage === "function", "getLessonsByStage API exists");
check(33, typeof domain.getLesson === "function", "getLesson API exists");
check(34, typeof domain.getTask === "function", "getTask API exists");
check(35, typeof domain.getTasksByLesson === "function", "getTasksByLesson API exists");
check(36, typeof domain.getKnowledgePoint === "function", "getKnowledgePoint API exists");
check(37, typeof domain.getKnowledgePointsByLesson === "function", "getKnowledgePointsByLesson API exists");
check(38, typeof domain.resolveTaskContext === "function", "resolveTaskContext API exists");
check(39, typeof domain.resolveEvidenceContext === "function", "resolveEvidenceContext API exists");
check(40, typeof domain.getAllLessonIds === "function", "getAllLessonIds API exists");
check(41, typeof domain.validateContent === "function" && modelOk.ok, `validateContent passes (${modelOk.errors.join("; ")})`);
check(42, !!domain.resolveEvidenceContext({ lessonId: "pre-a1-001", taskId: "listen_choice" })?.knowledgePointIds?.length, "resolveEvidenceContext provides knowledgePointIds");
check(43, domain.resolveEvidenceContext({ lessonId: "pre-a1-001", taskId: "listen_choice" })?.suggestedPracticeType === "listening", "listen_choice evidence maps to listening practice");
check(44, kps001.some((kp) => kp.type === "expression" && kp.targetText === "I'd like a coffee, please."), "core expression knowledge point exists");
check(45, kps001.some((kp) => kp.type === "listening" && kp.targetText === "What would you like?"), "listening question knowledge point exists");
check(46, tasks001.every((task, index) => task.order === index + 1), "task order is stable");
check(47, tasks001.map((task) => task.id).includes("completion"), "completion task preserved");
check(48, tasks001.filter((task) => task.requiresSpeechMock).length >= 6, "speech microtasks preserved");
check(49, contentSrc.includes("buildCoffeeOrderMicroTasks"), "domain reuses existing pre-a1-001 microtask builder");
check(50, !contentSrc.includes("currentCefrStage") && !domainSrc.includes("currentCefrStage"), "domain does not own currentCefrStage state");
check(51, indexSrc.includes("js/domain/course-content/pre-a1-content.js"), "index loads pre-a1 content domain");
check(52, indexSrc.includes("js/domain/course-content/course-content-domain.js"), "index loads course content domain");
check(53, indexSrc.indexOf("js/data/pre-a1-001-microtasks.js") < indexSrc.indexOf("js/domain/course-content/pre-a1-content.js"), "microtask builder loads before domain adapter");
check(54, indexSrc.indexOf("js/domain/course-content/course-content-domain.js") < indexSrc.indexOf("js/engines/stage-engine.js"), "domain loads before StageEngine");
check(55, stageSrc.includes("getCourseContentDomain") && stageSrc.includes("getLessonsByStage"), "StageEngine reads CourseContentDomain");
check(56, !stageSrc.includes("FALLBACK_STAGE_LESSONS"), "StageEngine has no independent five-lesson fallback array");
check(57, !/\[\s*\{\s*id:\s*"pre-a1-001"[\s\S]*pre-a1-005[\s\S]*\]/.test(stageSrc), "StageEngine does not keep an independent Pre-A1 lesson array");
check(58, shellSrc.includes("findDomainLessonById") && shellSrc.includes("CourseContentDomain"), "LessonSessionShell reads CourseContentDomain");
check(59, shellSrc.indexOf("findDomainLessonById(lessonId)") < shellSrc.indexOf("findLessonById(courseContent, lessonId)"), "LessonSessionShell prefers domain lesson before legacy content");
check(60, learningStateSrc.includes("resolveEvidenceContext") && learningStateSrc.includes("knowledgePointIds"), "LearningState enriches evidence from domain context");
check(61, learningStateSrc.includes("suggestedPracticeType"), "LearningState records suggestedPracticeType");
check(62, learningStateSrc.includes("knowledgePointId: kps[0]") && learningStateSrc.includes("calibrateWeaknessEvidence"), "listening weakness uses contract-calibrated domain knowledge point when available");
check(63, runtimeSummarySrc.includes("getLessonTaskCount") && runtimeSummarySrc.includes("CourseContentDomain"), "RuntimeProgressSummary reads lesson task count from domain");
check(64, !/const\s+STAGE_LESSONS|var\s+STAGE_LESSONS|let\s+STAGE_LESSONS/.test(runtimeSummarySrc), "RuntimeProgressSummary has no parallel course list");
check(65, !/const\s+STAGE_LESSONS|var\s+STAGE_LESSONS|let\s+STAGE_LESSONS/.test(shellSrc), "LessonSessionShell has no parallel course list");
check(66, verifyAllSrc.includes("scripts/verify-course-content-domain.mjs"), "verify-all includes domain validation");
check(67, !verifyAllSrc.includes("scripts/verify-course-content-domain-runtime-binding.mjs"), "verify-all has no separate runtime-binding script");
check(68, !runnerSrc.includes("scripts/verify-course-content-domain-runtime-binding.mjs"), "runner guard has no separate runtime-binding script");
check(69, runnerSrc.includes("expectedScripts.length === 48"), "runner guard expects the actual 48 registered scripts");
check(70, !/git checkout --(ours|theirs)|\|\| true|process\.exit\(0\);\s*$/m.test(read("scripts/verify-course-content-domain.mjs")), "domain verification has no broad bypass");
check(71, !/var\s+lessons\s*=\s*\[|const\s+lessons\s*=\s*\[|let\s+lessons\s*=\s*\[/.test(legacyDomainSrc), "legacy js/content domain no longer owns independent lesson seed");
check(72, !!domain.resolveEvidenceContext({ lessonId: "pre-a1-001", taskId: "listen_choice" }), "old evidence can resolve from taskId");
check(73, lesson001 && lesson001.title === "咖啡店 1：点一杯咖啡", "pre-a1-001 keeps the full management title");
check(74, lesson001 && lesson001.shortTitle === "点杯咖啡", "pre-a1-001 has shortTitle 点杯咖啡");
check(75, typeof domain.validateLessonShortTitle === "function", "CourseContentDomain exposes shortTitle validation");
const validateShortTitle = typeof domain.validateLessonShortTitle === "function" ? domain.validateLessonShortTitle : () => ({ ok: false });
check(76, validateShortTitle({ lessonId: "ok", shortTitle: "点杯咖啡" }).ok === true, "normal shortTitle validates");
check(77, validateShortTitle({ lessonId: "bad", shortTitle: 123 }).ok === false, "non-string shortTitle fails validation");
check(78, validateShortTitle({ lessonId: "bad", shortTitle: "   " }).ok === false, "blank shortTitle fails validation");
check(79, validateShortTitle({ lessonId: "legacy", title: "Legacy Title" }).ok === true, "missing shortTitle remains optional");
check(80, !/split\([\"']：[\"']\)|replace\([\"']咖啡店\s*1：/.test(shellSrc), "lesson title display does not use colon splitting or hard-coded prefix replacement");

check(81, lesson001 && lesson001.shortDescription === "学会一句点单表达", "pre-a1-001 has shortDescription 学会一句点单表达");
check(82, typeof domain.validateLessonShortDescription === "function", "CourseContentDomain exposes shortDescription validation");
const validateShortDescription = typeof domain.validateLessonShortDescription === "function" ? domain.validateLessonShortDescription : () => ({ ok: false });
check(83, validateShortDescription({ lessonId: "ok", shortDescription: "学会一句点单表达" }).ok === true, "normal shortDescription validates");
check(84, validateShortDescription({ lessonId: "bad", shortDescription: 123 }).ok === false, "non-string shortDescription fails validation");
check(85, validateShortDescription({ lessonId: "bad", shortDescription: "   " }).ok === false, "blank shortDescription fails validation");
check(86, validateShortDescription({ lessonId: "legacy", title: "Legacy Title" }).ok === true, "missing shortDescription remains optional");
check(87, validateShortDescription({ lessonId: "bad", shortDescription: "学会一句自然点单表达" }).ok === false, "overlong shortDescription fails validation");
check(88, validateShortDescription({ lessonId: "bad", shortDescription: "第1课点单" }).ok === false, "management sequence shortDescription fails validation");
check(89, validateShortDescription({ lessonId: "bad", shortDescription: "学会点单。" }).ok === false, "punctuated shortDescription fails validation");
check(90, validateShortDescription({ lessonId: "bad", shortDescription: "学会\n点单" }).ok === false, "multiline shortDescription fails validation");
check(91, domainSrc.includes("Array.from(trimmed).length"), "shortDescription validation counts visible characters");
check(92, !/shortDescription[\s\S]{0,120}\.(slice|substring|substr)\(/.test(domainSrc + contentSrc), "shortDescription is not runtime-truncated in content domain");

for (const line of passed) console.log(line);
for (const line of failed) console.error(line);

if (failed.length) {
  console.error(`Course Content Domain checks failed: ${failed.length}/${passed.length + failed.length}`);
  process.exit(1);
}

console.log(`All course content domain checks passed (${passed.length}/${passed.length})`);
