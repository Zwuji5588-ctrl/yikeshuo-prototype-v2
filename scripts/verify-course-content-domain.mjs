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
  check(34, unchangedViaGit("app.js"), "app.js unchanged (4 Tab architecture preserved)");
  check(35, unchangedViaGit("index.html"), "index.html unchanged (4 Tab architecture preserved)");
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
  check(42, unchangedViaGit("js/lesson-session/lesson-session-shell.js"), "lesson-session-shell.js unchanged");
  check(43, unchangedViaGit("js/engines/learning-state.js"), "learning-state.js unchanged");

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
      return all.filter((f) => f.startsWith("docs/") && f.endsWith(".md"));
    } catch (e) {
      return [];
    }
  })();
  check(45, docsChanged.length === 0, `no new docs files (found: ${docsChanged.join(", ")})`);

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
