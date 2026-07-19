/* ── Evidence Attribution Guard v1 ──
 * 验证 AssessmentEngine 的 weakness 归因必须由直接、可评分、可追溯的学习证据支持。
 * 文本缺词不能自动推断 pronunciation / vocabulary / grammar。
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

let passed = 0;
let failed = 0;
function check(num, ok, msg) {
  if (ok) {
    console.log(`[PASS] ${num}. ${msg}`);
    passed++;
  } else {
    console.log(`[FAIL] ${num}. ${msg}`);
    failed++;
    process.exitCode = 1;
  }
}

function loadAssessmentEngine() {
  const src = fs.readFileSync(path.join(ROOT, "js/engines/assessment-engine.js"), "utf8");
  const PracticeModalityContracts = require("../js/domain/practice/practice-modality-contracts.js");
  const LearningEvidenceContractsModule = require("../js/domain/evidence/learning-evidence-contracts.js");
  const window = {
    PracticeModalityContracts,
    LearningEvidenceContracts: LearningEvidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: PracticeModalityContracts })
  };
  const MvpLearningData = { names: ["Zhang", "Li", "Wang"] };
  // eslint-disable-next-line no-new-func
  const fn = new Function("window", "MvpLearningData", src);
  fn(window, MvpLearningData);
  return window.AssessmentEngine;
}

function findWeaknessByType(weaknesses, type) {
  return (weaknesses || []).find((w) => w.type === type);
}

function run() {
  const AssessmentEngine = loadAssessmentEngine();
  check(0, Boolean(AssessmentEngine), "AssessmentEngine loaded");

  // 公开 API 保留
  check(0.1, typeof AssessmentEngine.evaluate === "function", "evaluate is function");
  check(0.2, typeof AssessmentEngine.evaluateRaw === "function", "evaluateRaw is function");
  check(0.3, typeof AssessmentEngine.buildStructuredFields === "function", "buildStructuredFields is function");
  check(0.4, typeof AssessmentEngine.buildFeedback === "function", "buildFeedback is function");
  check(0.5, typeof AssessmentEngine.buildWeaknesses === "function", "buildWeaknesses is function");
  check(0.6, typeof AssessmentEngine.normalizeEvidenceContext === "function", "normalizeEvidenceContext is function");
  check(0.7, typeof AssessmentEngine.hasDirectEvidenceForWeakness === "function", "hasDirectEvidenceForWeakness is function");
  check(0.8, typeof AssessmentEngine.buildEvidenceAttribution === "function", "buildEvidenceAttribution is function");

  // 1. pre-a1-001 输入 "Hello" → status=partial, 只有 expression weakness
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-001", userInputText: "Hello" });
    check(1, result.status === "partial", "1. pre-a1-001 'Hello' status=partial", () => result.status);
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(1.1, Boolean(expr), "1.1 pre-a1-001 has expression weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(1.2, !findWeaknessByType(result.weaknesses, "pronunciation"), "1.2 pre-a1-001 no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(1.3, !findWeaknessByType(result.weaknesses, "vocabulary"), "1.3 pre-a1-001 no vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(1.4, !findWeaknessByType(result.weaknesses, "grammar"), "1.4 pre-a1-001 no grammar weakness", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 2. pre-a1-002 输入 "nice" → 只有 expression weakness
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-002", userInputText: "nice" });
    check(2, result.status === "partial", "2. pre-a1-002 'nice' status=partial", () => result.status);
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(2.1, Boolean(expr), "2.1 pre-a1-002 has expression weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(2.2, !findWeaknessByType(result.weaknesses, "pronunciation"), "2.2 pre-a1-002 no pronunciation weakness (no nice pronunciation inferred)", () => (result.weaknesses || []).map((w) => w.type));
    check(2.3, !findWeaknessByType(result.weaknesses, "vocabulary"), "2.3 pre-a1-002 no vocabulary weakness (no nice vocabulary inferred)", () => (result.weaknesses || []).map((w) => w.type));
    check(2.4, !findWeaknessByType(result.weaknesses, "grammar"), "2.4 pre-a1-002 no grammar weakness", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 3. pre-a1-003 输入 "like" → 只有 expression weakness
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-003", userInputText: "like" });
    check(3, result.status === "partial", "3. pre-a1-003 'like' status=partial", () => result.status);
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(3.1, Boolean(expr), "3.1 pre-a1-003 has expression weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(3.2, !findWeaknessByType(result.weaknesses, "pronunciation"), "3.2 pre-a1-003 no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(3.3, !findWeaknessByType(result.weaknesses, "vocabulary"), "3.3 pre-a1-003 no vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 4. pre-a1-004 输入 "want" → 只有 expression weakness, 不生成 grammar weakness
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-004", userInputText: "want" });
    check(4, result.status === "partial", "4. pre-a1-004 'want' status=partial", () => result.status);
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(4.1, Boolean(expr), "4.1 pre-a1-004 has expression weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(4.2, !findWeaknessByType(result.weaknesses, "grammar"), "4.2 pre-a1-004 no grammar weakness (text cannot infer grammar)", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 5. pre-a1-005 输入 "thank" → 只有 expression weakness
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "thank" });
    check(5, result.status === "partial", "5. pre-a1-005 'thank' status=partial", () => result.status);
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(5.1, Boolean(expr), "5.1 pre-a1-005 has expression weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(5.2, !findWeaknessByType(result.weaknesses, "pronunciation"), "5.2 pre-a1-005 no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(5.3, !findWeaknessByType(result.weaknesses, "vocabulary"), "5.3 pre-a1-005 no vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 6. 空文本或 skipped → 允许 expression weakness, 不得生成其他无证据类型
  {
    const resultEmpty = AssessmentEngine.evaluate({ lessonId: "pre-a1-001", userInputText: "" });
    check(6, resultEmpty.status === "failed", "6. empty text status=failed", () => resultEmpty.status);
    const exprEmpty = findWeaknessByType(resultEmpty.weaknesses, "expression");
    check(6.1, Boolean(exprEmpty), "6.1 empty text has expression weakness", () => (resultEmpty.weaknesses || []).map((w) => w.type));
    check(6.2, !findWeaknessByType(resultEmpty.weaknesses, "pronunciation"), "6.2 empty text no pronunciation weakness", () => (resultEmpty.weaknesses || []).map((w) => w.type));
    check(6.3, !findWeaknessByType(resultEmpty.weaknesses, "vocabulary"), "6.3 empty text no vocabulary weakness", () => (resultEmpty.weaknesses || []).map((w) => w.type));
    check(6.4, !findWeaknessByType(resultEmpty.weaknesses, "grammar"), "6.4 empty text no grammar weakness", () => (resultEmpty.weaknesses || []).map((w) => w.type));

    const resultSkipped = AssessmentEngine.evaluate({ lessonId: "pre-a1-002", skipped: true });
    check(6.5, resultSkipped.status === "failed", "6.5 skipped status=failed", () => resultSkipped.status);
    const exprSkipped = findWeaknessByType(resultSkipped.weaknesses, "expression");
    check(6.6, Boolean(exprSkipped), "6.6 skipped has expression weakness", () => (resultSkipped.weaknesses || []).map((w) => w.type));
    check(6.7, !findWeaknessByType(resultSkipped.weaknesses, "pronunciation"), "6.7 skipped no pronunciation weakness", () => (resultSkipped.weaknesses || []).map((w) => w.type));
    check(6.8, !findWeaknessByType(resultSkipped.weaknesses, "vocabulary"), "6.8 skipped no vocabulary weakness", () => (resultSkipped.weaknesses || []).map((w) => w.type));
  }

  // 7. speech mock evidence → 不得包含 pronunciation weakness
  {
    const result = AssessmentEngine.evaluate({
      lessonId: "pre-a1-005",
      userInputText: "thank",
      evidenceContext: {
        modality: "speaking",
        scorable: false,
        score: null,
        evidenceSource: "speech_mock"
      }
    });
    check(7, Array.isArray(result.weaknesses), "7. speech mock returns weaknesses array", () => result.weaknesses);
    check(7.1, !findWeaknessByType(result.weaknesses, "pronunciation"), "7.1 speech mock no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    // speech mock 仍允许 expression（因为文本表达存在）
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(7.2, Boolean(expr), "7.2 speech mock still has expression weakness (text evidence exists)", () => (result.weaknesses || []).map((w) => w.type));

    // 直接调用 hasDirectEvidenceForWeakness 验证
    const ctx = AssessmentEngine.normalizeEvidenceContext({
      evidenceContext: { modality: "speaking", scorable: false, score: null, evidenceSource: "speech_mock" }
    });
    check(7.3, ctx.evidenceSource === "speech_mock", "7.3 normalizeEvidenceContext detects speech_mock", () => ctx.evidenceSource);
    check(7.4, AssessmentEngine.hasDirectEvidenceForWeakness("pronunciation", ctx) === false, "7.4 hasDirectEvidenceForWeakness(pronunciation, speech_mock) = false");
  }

  // 8. 显式可评分 pronunciation evidence 才允许 pronunciation weakness
  {
    const result = AssessmentEngine.evaluate({
      lessonId: "pre-a1-005",
      userInputText: "thank",
      evidenceContext: {
        taskId: "task_pron_001",
        taskType: "pronunciation",
        modality: "pronunciation",
        scorable: true,
        score: 45,
        evidenceSource: "pronunciation_assessment",
        evidenceEventIds: ["evt_pron_001"],
        knowledgePointIds: ["kp_th"],
        targetText: "Thank you."
      }
    });
    const pron = findWeaknessByType(result.weaknesses, "pronunciation");
    check(8, Boolean(pron), "8. scorable pronunciation evidence generates pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(8.1, pron?.id === "phonetics_th", "8.1 pronunciation id phonetics_th", () => pron?.id);
    check(8.2, pron?.source === "pronunciation_assessment", "8.2 pronunciation source pronunciation_assessment", () => pron?.source);
    check(8.3, pron?.evidenceSource === "pronunciation_assessment", "8.3 pronunciation evidenceSource", () => pron?.evidenceSource);
    check(8.4, pron?.confidence === "high", "8.4 pronunciation confidence high", () => pron?.confidence);
    check(8.5, pron?.scorable === true, "8.5 pronunciation scorable true", () => pron?.scorable);
    check(8.6, Array.isArray(pron?.evidenceEventIds) && pron.evidenceEventIds.includes("evt_pron_001"), "8.6 pronunciation has evidenceEventIds", () => pron?.evidenceEventIds);

    // 缺少 evidenceEventIds 的 pronunciation evidence 不允许
    const resultNoEvents = AssessmentEngine.evaluate({
      lessonId: "pre-a1-005",
      userInputText: "thank",
      evidenceContext: {
        modality: "pronunciation",
        scorable: true,
        score: 45,
        evidenceSource: "pronunciation_assessment",
        evidenceEventIds: []
      }
    });
    check(8.7, !findWeaknessByType(resultNoEvents.weaknesses, "pronunciation"), "8.7 pronunciation without evidenceEventIds not allowed", () => (resultNoEvents.weaknesses || []).map((w) => w.type));
  }

  // 9. 显式 vocabulary evidence 才允许 vocabulary weakness
  {
    const result = AssessmentEngine.evaluate({
      lessonId: "pre-a1-005",
      userInputText: "thank",
      evidenceContext: {
        taskId: "task_vocab_001",
        taskType: "vocabulary_choice",
        modality: "vocabulary",
        scorable: true,
        score: 30,
        evidenceSource: "vocabulary_task",
        evidenceEventIds: ["evt_vocab_001"]
      }
    });
    const vocab = findWeaknessByType(result.weaknesses, "vocabulary");
    check(9, Boolean(vocab), "9. explicit vocabulary evidence generates vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(9.1, vocab?.id === "word_thank", "9.1 vocabulary id word_thank", () => vocab?.id);
    check(9.2, vocab?.source === "vocabulary_task", "9.2 vocabulary source vocabulary_task", () => vocab?.source);
    check(9.3, vocab?.confidence === "high", "9.3 vocabulary confidence high", () => vocab?.confidence);

    // taskType 不是 vocabulary 类型时不允许
    const resultWrongType = AssessmentEngine.evaluate({
      lessonId: "pre-a1-005",
      userInputText: "thank",
      evidenceContext: {
        taskType: "scene_output",
        modality: "text",
        scorable: false,
        evidenceSource: "course_output"
      }
    });
    check(9.4, !findWeaknessByType(resultWrongType.weaknesses, "vocabulary"), "9.4 scene_output does not generate vocabulary weakness", () => (resultWrongType.weaknesses || []).map((w) => w.type));
  }

  // 10. 显式 grammar evidence 才允许 grammar weakness
  {
    const result = AssessmentEngine.evaluate({
      lessonId: "pre-a1-004",
      userInputText: "want",
      evidenceContext: {
        taskId: "task_gram_001",
        taskType: "grammar_choice",
        modality: "grammar",
        scorable: true,
        score: 35,
        evidenceSource: "grammar_task",
        evidenceEventIds: ["evt_gram_001"]
      }
    });
    const gram = findWeaknessByType(result.weaknesses, "grammar");
    check(10, !Boolean(gram), "10. explicit grammar evidence is recognized but does not generate grammar weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(10.1, AssessmentEngine.hasDirectEvidenceForWeakness("grammar", AssessmentEngine.normalizeEvidenceContext({
      evidenceContext: { taskType: "grammar_choice", modality: "grammar", scorable: true, score: 40, evidenceSource: "grammar_task", evidenceEventIds: ["evt_grammar_001"] }
    })) === false, "10.1 grammar assessment attribution remains disabled");
    check(10.2, !findWeaknessByType(result.weaknesses, "grammar"), "10.2 grammar stays unconnected to AssessmentEngine weakness creation", () => (result.weaknesses || []).map((w) => w.type));
    check(10.3, !findWeaknessByType(result.weaknesses, "grammar"), "10.3 grammar confidence is not assigned before vertical slice", () => gram?.confidence);
  }

  // 11. listen_choice_wrong → AssessmentEngine 不生成 listening/pronunciation/vocabulary/grammar weakness
  {
    const result = AssessmentEngine.evaluate({
      lessonId: "pre-a1-001",
      userInputText: "Hello",
      evidenceContext: {
        taskType: "listen_choice",
        modality: "listening",
        scorable: true,
        score: 40,
        evidenceSource: "listen_choice",
        evidenceEventIds: ["evt_listen_001"]
      }
    });
    check(11, !findWeaknessByType(result.weaknesses, "listening"), "11. AssessmentEngine does not generate listening weakness (handled by LearningState)", () => (result.weaknesses || []).map((w) => w.type));
    check(11.1, !findWeaknessByType(result.weaknesses, "pronunciation"), "11.1 listen_choice no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(11.2, !findWeaknessByType(result.weaknesses, "vocabulary"), "11.2 listen_choice no vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(11.3, !findWeaknessByType(result.weaknesses, "grammar"), "11.3 listen_choice no grammar weakness", () => (result.weaknesses || []).map((w) => w.type));
    // expression 仍可生成（文本表达同时存在）
    const expr = findWeaknessByType(result.weaknesses, "expression");
    check(11.4, Boolean(expr), "11.4 listen_choice still allows expression weakness (text evidence)", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 12. passed/mastered → weaknesses 仍为空
  {
    const resultPassed = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "Thank you." });
    check(12, Array.isArray(resultPassed.weaknesses) && resultPassed.weaknesses.length === 0, "12. passed → weaknesses empty", () => resultPassed.weaknesses);

    const emptyMastered = AssessmentEngine.buildWeaknesses({ lessonId: "pre-a1-005", status: "mastered", weakChunks: ["chunk_thank_you"] });
    check(12.1, Array.isArray(emptyMastered) && emptyMastered.length === 0, "12.1 buildWeaknesses mastered → []", () => emptyMastered);
  }

  // 13. 旧调用 AssessmentEngine.evaluate(input) 未传 evidenceContext 时不崩溃
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-001", userInputText: "Hello" });
    check(13, typeof result === "object" && result !== null, "13. old call without evidenceContext does not crash");
    check(13.1, Array.isArray(result.weaknesses), "13.1 old call returns weaknesses array", () => result.weaknesses);
    check(13.2, !findWeaknessByType(result.weaknesses, "pronunciation"), "13.2 old call no pronunciation weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(13.3, !findWeaknessByType(result.weaknesses, "vocabulary"), "13.3 old call no vocabulary weakness", () => (result.weaknesses || []).map((w) => w.type));
    check(13.4, !findWeaknessByType(result.weaknesses, "grammar"), "13.4 old call no grammar weakness", () => (result.weaknesses || []).map((w) => w.type));
  }

  // 14. CourseEngine 五课原有 passed / partial / failed 状态不回退
  {
    const r1 = AssessmentEngine.evaluate({ lessonId: "pre-a1-001", userInputText: "Hello, I'm Zhang." });
    check(14, r1.status === "passed", "14. pre-a1-001 full input → passed", () => r1.status);
    const r2 = AssessmentEngine.evaluate({ lessonId: "pre-a1-002", userInputText: "Nice to meet you." });
    check(14.1, r2.status === "passed", "14.1 pre-a1-002 full input → passed", () => r2.status);
    const r3 = AssessmentEngine.evaluate({ lessonId: "pre-a1-003", userInputText: "I like coffee." });
    check(14.2, r3.status === "passed", "14.2 pre-a1-003 full input → passed", () => r3.status);
    const r4 = AssessmentEngine.evaluate({ lessonId: "pre-a1-004", userInputText: "I want coffee." });
    check(14.3, r4.status === "passed", "14.3 pre-a1-004 full input → passed", () => r4.status);
    const r5 = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "Thank you." });
    check(14.4, r5.status === "passed", "14.4 pre-a1-005 full input → passed", () => r5.status);

    // partial 状态不回退
    const p2 = AssessmentEngine.evaluate({ lessonId: "pre-a1-002", userInputText: "nice" });
    check(14.5, p2.status === "partial", "14.5 pre-a1-002 'nice' → partial", () => p2.status);
    const p4 = AssessmentEngine.evaluate({ lessonId: "pre-a1-004", userInputText: "want" });
    check(14.6, p4.status === "partial", "14.6 pre-a1-004 'want' → partial", () => p4.status);

    // failed 状态不回退
    const f1 = AssessmentEngine.evaluate({ lessonId: "pre-a1-001", userInputText: "" });
    check(14.7, f1.status === "failed", "14.7 pre-a1-001 empty → failed", () => f1.status);
  }

  // 15. 原有 rescuePackId、nextLessonId、weakChunks 不变化
  {
    const result = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "thank" });
    check(15, result.weakChunks.includes("chunk_thank_you"), "15. weakChunks unchanged (chunk_thank_you)", () => result.weakChunks);
    check(15.1, result.targetPracticeId === "rescue_pack_pre_a1_005_thank_you", "15.1 rescuePackId unchanged", () => result.targetPracticeId);
    check(15.2, result.nextAction === "go_rescue_pack", "15.2 nextAction go_rescue_pack", () => result.nextAction);
    check(15.3, result.targetLessonId === null, "15.3 targetLessonId null for partial", () => result.targetLessonId);

    const passed = AssessmentEngine.evaluate({ lessonId: "pre-a1-005", userInputText: "Thank you." });
    check(15.4, passed.targetLessonId === "pre-a1-006", "15.4 nextLessonId pre-a1-006 for passed", () => passed.targetLessonId);
    check(15.5, passed.nextAction === "go_next_lesson", "15.5 nextAction go_next_lesson for passed", () => passed.nextAction);
  }

  // 16. Stage Readiness Policy v2 不回退（通过 API 检查）
  {
    const stageSrc = fs.readFileSync(path.join(ROOT, "js/engines/stage-engine.js"), "utf8");
    check(16, stageSrc.includes("getStageChallengeReadiness"), "16. StageEngine preserves getStageChallengeReadiness");
    check(16.1, stageSrc.includes("classifyWeaknessBlocking"), "16.1 StageEngine preserves classifyWeaknessBlocking");
    check(16.2, stageSrc.includes("hasCriticalWeakness"), "16.2 StageEngine preserves hasCriticalWeakness");
    check(16.3, stageSrc.includes("challengeEligible") && stageSrc.includes("challengeRecommended"), "16.3 StageEngine preserves two-layer readiness");
  }

  // 17. 4 Tab、Pre-A1 五课、18 微任务不变化
  {
    const index = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    check(17, index.includes('data-target="home"') && index.includes('data-target="practice"') && index.includes('data-target="reading"') && index.includes('data-target="profile"'), "17. 4-tab structure preserved");

    const preA1Content = fs.readFileSync(path.join(ROOT, "js/domain/course-content/pre-a1-content.js"), "utf8");
    check(17.1, preA1Content.includes("pre-a1-001") && preA1Content.includes("pre-a1-002") && preA1Content.includes("pre-a1-003") && preA1Content.includes("pre-a1-004") && preA1Content.includes("pre-a1-005"), "17.1 Pre-A1 five lessons preserved");

    const microtaskSrc = fs.readFileSync(path.join(ROOT, "js/data/pre-a1-001-microtasks.js"), "utf8");
    const microtaskCount = (microtaskSrc.match(/makeTask\(\{\s*id:/g) || []).length;
    check(17.2, microtaskCount >= 18, "17.2 18 microtasks preserved", () => microtaskCount);
  }

  console.log(`\nPassed: ${passed}, Failed: ${failed}`);
  if (process.exitCode === 0) {
    console.log("All evidence attribution guard checks passed");
  }
}

run();
