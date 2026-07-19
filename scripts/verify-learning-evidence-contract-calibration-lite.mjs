import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const requireCjs = createRequire(import.meta.url);
globalThis.window = globalThis;

async function req(p) {
  const mod = await import(`file:///${path.join(root, p).replace(/\\/g, "/")}?v=${Date.now()}-${Math.random()}`);
  return mod.default || mod;
}

function requireFreshCjs(p) {
  const resolved = requireCjs.resolve(path.join(root, p));
  delete requireCjs.cache[resolved];
  return requireCjs(resolved);
}

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`[PASS] ${passed}. ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${passed + 1}. ${name}`);
    console.error(error && error.stack || error);
    process.exit(1);
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const modalityContracts = await req("js/domain/practice/practice-modality-contracts.js");
const evidenceContractsModule = await req("js/domain/evidence/learning-evidence-contracts.js");
const evidenceContracts = evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: modalityContracts });
await req("js/domain/practice/listening-practice-resources.js");
await req("js/domain/practice/vocabulary-practice-resources.js");
const registry = await req("js/domain/practice/practice-resource-registry.js");
const materializer = await req("js/domain/practice/candidate-materializer.js");
const sessionGenerator = await req("js/domain/practice/practice-session-generator.js");
const stateMachine = await req("js/domain/practice/reinforcement-reassessment-state-machine.js");
const schedulerFactory = await req("js/domain/practice/adaptive-reinforcement-scheduler.js");
await req("js/engines/assessment-engine.js");
await req("js/engines/reinforcement-engine.js");
await req("js/engines/learning-state.js");
const runtimeAdapterFactory = await req("js/practice/practice-runtime-adapter.js");

const listeningWrong = {
  id: "listen-raw-1",
  type: "listen_choice_wrong",
  timestamp: "2026-07-14T00:00:00.000Z",
  source: "lesson_session_shell",
  lessonId: "pre-a1-001",
  taskId: "listen-choice-2",
  taskType: "listen_choice",
  targetText: "I'd like a coffee, please.",
  knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
  suggestedPracticeType: "listening",
  result: { selected: "I'd like an iced coffee, please.", correct: "I'd like a coffee, please.", isCorrect: false, score: 0, outcome: "wrong", completed: false },
  metadata: { purpose: "diagnostic" }
};

const vocabularyWrong = {
  id: "vocab-raw-1",
  type: "vocabulary_choice_wrong",
  timestamp: "2026-07-14T00:00:00.000Z",
  source: "word_training_runtime_v1",
  lessonId: "pre-a1-001",
  taskId: "vocabulary-choice-hello-meaning",
  taskType: "vocabulary_choice",
  targetText: "hello",
  knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
  suggestedPracticeType: "vocabulary",
  result: { selected: "再见", correct: "你好", isCorrect: false, score: 0, outcome: "wrong", completed: false },
  metadata: { targetId: "seed-vocab-001", purpose: "diagnostic" }
};

function makeRuntimeEvent(base, id, purpose, correct = true, overrides = {}) {
  const contract = modalityContracts.getPracticeModalityContractByPracticeType(base.taskType);
  return Object.assign({
    id,
    type: correct ? contract.correctEvidenceType : contract.wrongEvidenceType,
    timestamp: id.includes("ra") ? "2026-07-14T00:02:00.000Z" : "2026-07-14T00:01:00.000Z",
    source: "practice_runtime_adapter_v1",
    lessonId: base.lessonId,
    taskId: base.taskId,
    taskType: base.taskType,
    targetText: base.targetText,
    knowledgePointIds: base.knowledgePointIds,
    suggestedPracticeType: contract.suggestedPracticeType,
    result: { selected: correct ? (base.result.correct) : base.result.selected, correct: base.result.correct, isCorrect: correct, score: correct ? 1 : 0, outcome: correct ? "correct" : "wrong", completed: correct },
    metadata: {
      purpose,
      targetId: base.metadata.targetId || null,
      resourceId: purpose === "reinforcement" ? "practice-vocab-pre-a1-001-hello-meaning-reinforce-1" : "practice-vocab-pre-a1-001-hello-meaning-reassess-1",
      surfaceVariantId: purpose === "reinforcement" ? "surface-vocab-hello-en-to-zh" : "surface-vocab-hello-zh-to-en",
      variantGroupId: "vg-pre-a1-001-vocabulary-hello-meaning",
      materializationId: `m-${id}`,
      runtimeSessionId: `s-${id}`,
      runtimeTaskId: `t-${id}`,
      attemptNumber: 1
    }
  }, overrides);
}

function makeListeningRuntimeEvent(id, purpose, correct = true, overrides = {}) {
  return Object.assign({
    id,
    type: correct ? "listen_choice_correct" : "listen_choice_wrong",
    timestamp: id.includes("ra") ? "2026-07-14T00:02:00.000Z" : "2026-07-14T00:01:00.000Z",
    source: "practice_runtime_adapter_v1",
    lessonId: listeningWrong.lessonId,
    taskId: listeningWrong.taskId,
    taskType: "listen_choice",
    targetText: listeningWrong.targetText,
    knowledgePointIds: listeningWrong.knowledgePointIds,
    suggestedPracticeType: "listening",
    result: { selected: correct ? listeningWrong.result.correct : listeningWrong.result.selected, correct: listeningWrong.result.correct, isCorrect: correct, score: correct ? 1 : 0, outcome: correct ? "correct" : "wrong", completed: correct },
    metadata: {
      purpose,
      resourceId: purpose === "reinforcement" ? "practice-listen-pre-a1-001-coffee-order-reinforce-1" : "practice-listen-pre-a1-001-coffee-order-reassess-1",
      surfaceVariantId: purpose === "reinforcement" ? "surface-coffee-order-basic-audio" : "surface-coffee-order-slow-contrast",
      variantGroupId: "vg-pre-a1-001-listen-coffee-order",
      materializationId: `m-${id}`,
      runtimeSessionId: `s-${id}`,
      runtimeTaskId: `t-${id}`,
      attemptNumber: 1
    }
  }, overrides);
}

function resetLs() {
  window.LearningState.saveLearningState(window.LearningState.DEFAULT_LEARNING_STATE);
}

check("module exports and validates", () => {
  assert.equal(typeof evidenceContractsModule.createLearningEvidenceContracts, "function");
  assert.equal(evidenceContracts.isAvailable(), true);
  assert.equal(evidenceContracts.validateLearningEvidenceContracts().valid, true);
});
check("policy copies are immutable from caller", () => {
  const p = evidenceContracts.getEvidencePolicyByWeaknessType("listening");
  p.modality = "polluted";
  assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("listening").modality, "listening");
});
check("listening policy is contract-backed", () => {
  const p = evidenceContracts.getEvidencePolicyByWeaknessType("listening");
  assert.equal(p.wrongEvidenceType, "listen_choice_wrong");
  assert.equal(p.correctEvidenceType, "listen_choice_correct");
  assert.equal(p.adaptiveWeaknessCreationEnabled, true);
});
check("vocabulary policy only adapts vocabulary_choice", () => {
  const p = evidenceContracts.getEvidencePolicyByWeaknessType("vocabulary");
  assert.deepEqual(p.adaptiveTaskTypes, ["vocabulary_choice"]);
  assert.ok(p.recognizedTaskTypes.includes("word_meaning"));
});
check("grammar policy adapts grammar_choice only", () => {
  const p = evidenceContracts.getEvidencePolicyByTaskType("grammar_choice");
  assert.equal(p.weaknessType, "grammar");
  assert.equal(p.adaptiveWeaknessCreationEnabled, true);
  assert.equal(p.reinforcementEnabled, true);
  assert.deepEqual(p.adaptiveTaskTypes, ["grammar_choice"]);
});
check("expression policy keeps assessment attribution only", () => {
  const p = evidenceContracts.getEvidencePolicyByWeaknessType("expression");
  assert.equal(p.assessmentAttributionEnabled, true);
  assert.equal(p.adaptiveWeaknessCreationEnabled, false);
});
check("pronunciation mock is rejected", () => {
  const c = evidenceContracts.classifyWeaknessEvidence({ type: "speech_completed", source: "speech_mock", taskType: "pronunciation", modality: "pronunciation", scorable: true, result: { score: 0.4 } });
  assert.equal(c.valid, false);
  assert.equal(c.canCreateAdaptiveWeakness, false);
});
check("unknown types fail closed", () => {
  assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("unknown"), null);
  assert.equal(evidenceContracts.getEvidencePolicyByTaskType("unknown"), null);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ type: "x" }).valid, false);
});
check("result.correct string is not a boolean correctness marker", () => {
  const c = evidenceContracts.classifyWeaknessEvidence(vocabularyWrong);
  assert.equal(c.valid, true);
  assert.equal(c.isCorrect, false);
  assert.equal(c.outcome, "wrong");
});
check("listening wrong and correct classify", () => {
  assert.equal(evidenceContracts.classifyWeaknessEvidence(listeningWrong).canCreateAdaptiveWeakness, true);
  const correct = { ...listeningWrong, id: "lc", type: "listen_choice_correct", result: { selected: "x", correct: "x", isCorrect: true, score: 1, outcome: "correct", completed: true } };
  assert.equal(evidenceContracts.classifyWeaknessEvidence(correct).valid, true);
  assert.equal(evidenceContracts.classifyWeaknessEvidence(correct).canCreateAdaptiveWeakness, false);
});
check("vocabulary targetId, KP, source, timestamp and purpose are enforced", () => {
  assert.equal(evidenceContracts.classifyWeaknessEvidence(vocabularyWrong).canCreateAdaptiveWeakness, true);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, metadata: {} }).valid, false);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, knowledgePointIds: [] }).valid, false);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, timestamp: "bad" }).valid, false);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, source: "other" }).valid, false);
  assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, metadata: { ...vocabularyWrong.metadata, purpose: "other" } }).valid, false);
});
check("runtime source must match reinforcement/reassessment purpose", () => {
  const bad = makeRuntimeEvent(vocabularyWrong, "rf-bad", "reinforcement", true, { source: "word_training_runtime_v1" });
  assert.equal(evidenceContracts.classifyWeaknessEvidence(bad).valid, false);
  assert.equal(evidenceContracts.classifyWeaknessEvidence(makeRuntimeEvent(vocabularyWrong, "rf-ok", "reinforcement", true)).canUseForReinforcement, true);
});
check("identity is stable and encoded", () => {
  assert.equal(evidenceContracts.buildWeaknessIdentity(listeningWrong).weaknessKey, "listening:pre-a1-001:listen-choice-2");
  assert.equal(evidenceContracts.buildWeaknessIdentity(vocabularyWrong).weaknessKey, "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001");
  const other = evidenceContracts.buildWeaknessIdentity({ ...vocabularyWrong, metadata: { ...vocabularyWrong.metadata, targetId: "seed:vocab" } }).weaknessKey;
  assert.ok(other.includes("seed%3Avocab"));
});
check("calibration thresholds are conservative", () => {
  for (let count = 1; count <= 5; count += 1) {
    const events = Array.from({ length: count }, (_, i) => ({ ...vocabularyWrong, id: `vw-${i}`, timestamp: `2026-07-14T00:0${i}:00.000Z` }));
    const result = evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: evidenceContracts.buildWeaknessIdentity(vocabularyWrong), evidenceEvents: events, resolutionHistory: [] });
    assert.equal(result.evidenceCount, count);
    assert.equal(result.severity, count >= 5 ? "high" : count >= 3 ? "medium" : "low");
    assert.equal(result.confidence, [0, 0.45, 0.60, 0.75, 0.90, 0.95][count]);
  }
});
check("calibration ignores duplicate, correct, mock and other target", () => {
  const identity = evidenceContracts.buildWeaknessIdentity(vocabularyWrong);
  const correct = { ...vocabularyWrong, id: "correct", type: "vocabulary_choice_correct", result: { selected: "你好", correct: "你好", isCorrect: true, score: 1, outcome: "correct", completed: true } };
  const other = { ...vocabularyWrong, id: "other", metadata: { ...vocabularyWrong.metadata, targetId: "other-target" } };
  const result = evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: identity, evidenceEvents: [vocabularyWrong, { ...vocabularyWrong }, correct, { ...vocabularyWrong, id: "mock", source: "speech_mock" }, other], resolutionHistory: [] });
  assert.equal(result.evidenceCount, 1);
});
check("resolution cuts calibration cycle", () => {
  const identity = evidenceContracts.buildWeaknessIdentity(vocabularyWrong);
  const before = { ...vocabularyWrong, id: "before", timestamp: "2026-07-14T00:00:00.000Z" };
  const after = { ...vocabularyWrong, id: "after", timestamp: "2026-07-14T00:10:00.000Z" };
  const result = evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: identity, evidenceEvents: [before, after], resolutionHistory: [{ weaknessKey: identity.weaknessKey, resolvedAt: "2026-07-14T00:05:00.000Z" }] });
  assert.equal(result.evidenceCount, 1);
  assert.deepEqual(result.eventIds, ["after"]);
});
check("reassessment wrong counts, reinforcement correct does not reset", () => {
  const identity = evidenceContracts.buildWeaknessIdentity(vocabularyWrong);
  const rw = makeRuntimeEvent(vocabularyWrong, "ra-wrong", "reassessment", false);
  const rc = makeRuntimeEvent(vocabularyWrong, "rf-correct", "reinforcement", true);
  const result = evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: identity, evidenceEvents: [vocabularyWrong, rc, rw], resolutionHistory: [] });
  assert.equal(result.evidenceCount, 2);
});

check("LearningState uses unified calibration for listening/vocabulary", () => {
  resetLs();
  window.LearningState.recordLearningEvidenceEvent(listeningWrong);
  window.LearningState.recordLearningEvidenceEvent({ ...listeningWrong, id: "listen-raw-2", timestamp: "2026-07-14T00:01:00.000Z" });
  window.LearningState.recordLearningEvidenceEvent(vocabularyWrong);
  const state = window.LearningState.getLearningState();
  const lw = state.weaknesses.find((w) => w.type === "listening");
  const vw = state.weaknesses.find((w) => w.type === "vocabulary");
  assert.equal(lw.evidenceCount, 2);
  assert.equal(lw.confidence, 0.60);
  assert.equal(vw.evidenceCount, 1);
  assert.equal(vw.targetId, "seed-vocab-001");
});
check("ordinary event records without weakness mutation", () => {
  resetLs();
  window.LearningState.recordLearningEvidenceEvent({ id: "ordinary", type: "task_completed", timestamp: "2026-07-14T00:00:00.000Z", source: "x" });
  const state = window.LearningState.getLearningState();
  assert.equal(state.learningEvidenceEvents.length, 1);
  assert.equal(state.weaknesses.length, 0);
});
check("contract unavailable and throwing fail closed in LearningState", () => {
  const real = window.LearningEvidenceContracts;
  window.LearningEvidenceContracts = null;
  resetLs();
  window.LearningState.recordLearningEvidenceEvent(listeningWrong);
  window.LearningState.recordLearningEvidenceEvent(vocabularyWrong);
  assert.equal(window.LearningState.getLearningState().weaknesses.length, 0);
  window.LearningEvidenceContracts = { classifyWeaknessEvidence() { throw new Error("contract failure"); } };
  window.LearningState.recordLearningEvidenceEvent({ ...listeningWrong, id: "throwing" });
  assert.equal(window.LearningState.getLearningState().weaknesses.length, 0);
  window.LearningEvidenceContracts = real;
});
check("State Machine contract unavailable fail closed", () => {
  const unavailable = evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: null });
  const projection = stateMachine.projectWeaknessState({ weakness: { type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", modality: "listening", practiceType: "listen_choice" }, evidenceEvents: [listeningWrong], learningEvidenceContracts: unavailable });
  assert.notEqual(projection.status, "resolved");
  assert.equal(projection.resolutionEligible, false);
});
check("State Machine rejects invalid listening runtime evidence through central contract", () => {
  const weakness = { type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", modality: "listening", practiceType: "listen_choice" };
  const fakeSource = makeListeningRuntimeEvent("rf-listen-fake-source", "reinforcement", true, { source: "lesson_session_shell" });
  const sourcePurposeMismatch = makeListeningRuntimeEvent("rf-listen-source-purpose", "reinforcement", true, { source: "lesson_session" });
  const malformedOutcome = makeListeningRuntimeEvent("rf-listen-bad-outcome", "reinforcement", true, { result: { selected: listeningWrong.result.correct, correct: listeningWrong.result.correct, isCorrect: true, score: 1, outcome: "wrong", completed: true } });
  [fakeSource, sourcePurposeMismatch, malformedOutcome].forEach((event) => {
    const projected = stateMachine.projectListeningWeaknessState({ weakness, evidenceEvents: [listeningWrong, event], resolutionHistory: [] });
    assert.notEqual(projected.status, "reassessment_ready");
    assert.equal(projected.reinforcementEvidenceEventId, null);
  });
});
check("State Machine rejects invalid vocabulary runtime evidence through central contract", () => {
  const weakness = { type: "vocabulary", source: "vocabulary_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: evidenceContracts.buildWeaknessIdentity(vocabularyWrong).weaknessKey, taskId: vocabularyWrong.taskId, targetId: vocabularyWrong.metadata.targetId, knowledgePointIds: vocabularyWrong.knowledgePointIds, status: "active", modality: "vocabulary", practiceType: "vocabulary_choice" };
  const fakeSource = makeRuntimeEvent(vocabularyWrong, "rf-vocab-fake-source", "reinforcement", true, { source: "word_training_runtime_v1" });
  const sourcePurposeMismatch = makeRuntimeEvent(vocabularyWrong, "rf-vocab-source-purpose", "reinforcement", true, { source: "word_training_runtime_v1" });
  [fakeSource, sourcePurposeMismatch].forEach((event) => {
    const projected = stateMachine.projectWeaknessState({ weakness, evidenceEvents: [vocabularyWrong, event], resolutionHistory: [] });
    assert.notEqual(projected.status, "reassessment_ready");
    assert.equal(projected.reinforcementEvidenceEventId, null);
  });
});
check("State Machine proof validation rejects forged listening and vocabulary proof through central contract", () => {
  const listenState = stateMachine.createInitialListeningWeaknessState({ weaknessKey: "listening:pre-a1-001:listen-choice-2", lessonId: "pre-a1-001", sourceTaskId: "listen-choice-2", knowledgePointIds: listeningWrong.knowledgePointIds, status: "active", modality: "listening", practiceType: "listen_choice" }).state;
  const listenRf = makeListeningRuntimeEvent("rf-listen-proof", "reinforcement", true);
  const listenRa = makeListeningRuntimeEvent("ra-listen-proof", "reassessment", true);
  const badListen = stateMachine.verifyListeningResolutionProof({ weakness: listenState, weaknessKey: listenState.weaknessKey, lessonId: listenState.lessonId, taskId: listenState.sourceTaskId, knowledgePointIds: listenState.knowledgePointIds, reinforcementEvidenceEvent: { ...listenRf, source: "lesson_session_shell" }, reassessmentEvidenceEvent: listenRa, reinforcementResource: registry.getResourceById(listenRf.metadata.resourceId), reassessmentResource: registry.getResourceById(listenRa.metadata.resourceId), projectedState: { status: "resolved", resolutionEligible: true, reinforcementEvidenceEventId: listenRf.id, reassessmentEvidenceEventId: listenRa.id } });
  assert.notEqual(badListen.verified, true);

  const rf = makeRuntimeEvent(vocabularyWrong, "rf-vocab-proof", "reinforcement", true);
  const ra = makeRuntimeEvent(vocabularyWrong, "ra-vocab-proof", "reassessment", true);
  const badVocab = stateMachine.verifyWeaknessResolutionProof({ modality: "vocabulary", weakness: { type: "vocabulary", source: "vocabulary_choice_wrong", relatedLessonId: vocabularyWrong.lessonId, relatedChunkId: evidenceContracts.buildWeaknessIdentity(vocabularyWrong).weaknessKey, taskId: vocabularyWrong.taskId, targetId: vocabularyWrong.metadata.targetId, knowledgePointIds: vocabularyWrong.knowledgePointIds, status: "active", modality: "vocabulary", practiceType: "vocabulary_choice" }, weaknessKey: evidenceContracts.buildWeaknessIdentity(vocabularyWrong).weaknessKey, lessonId: vocabularyWrong.lessonId, taskId: vocabularyWrong.taskId, targetId: vocabularyWrong.metadata.targetId, knowledgePointIds: vocabularyWrong.knowledgePointIds, reinforcementEvidenceEvent: { ...rf, source: "word_training_runtime_v1" }, reassessmentEvidenceEvent: ra, reinforcementResource: registry.getResourceById(rf.metadata.resourceId), reassessmentResource: registry.getResourceById(ra.metadata.resourceId), projectedState: { status: "resolved", resolutionEligible: true, reinforcementEvidenceEventId: rf.id, reassessmentEvidenceEventId: ra.id } });
  assert.notEqual(badVocab.verified, true);
});
check("State Machine obeys injected contract rejection", () => {
  const real = window.LearningEvidenceContracts;
  window.LearningEvidenceContracts = {
    createLearningEvidenceContracts() {
      return {
        isAvailable: () => true,
        getEvidencePolicyByWeaknessType: (weaknessType) => evidenceContracts.getEvidencePolicyByWeaknessType(weaknessType),
        classifyWeaknessEvidence: () => ({ recognized: true, valid: false, canCreateAdaptiveWeakness: false, canUseForReinforcement: false, canUseForReassessment: false, canUseForResolution: false, isCorrect: null, outcome: null, knowledgePointIds: [] }),
        buildWeaknessIdentity: () => ({ valid: false, weaknessKey: null, reason: "rejected_by_test_contract" }),
        validateResolutionEvidence: () => ({ valid: false, reason: "rejected_by_test_contract" })
      };
    }
  };
  const injectedStateMachine = requireFreshCjs("js/domain/practice/reinforcement-reassessment-state-machine.js");
  window.LearningEvidenceContracts = real;
  window.ReinforcementReassessmentStateMachine = stateMachine;
  const weakness = { type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", modality: "listening", practiceType: "listen_choice" };
  const projected = injectedStateMachine.projectListeningWeaknessState({ weakness, evidenceEvents: [listeningWrong, makeListeningRuntimeEvent("rf-injected-reject", "reinforcement", true)], resolutionHistory: [] });
  assert.notEqual(projected.status, "reassessment_ready");
});
check("Scheduler contract unavailable returns empty schedule", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: null }) });
  const schedule = scheduler.createSchedule({ weaknesses: [{ type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-2", taskId: "listen-choice-2", knowledgePointIds: ["kp-pre-a1-001-listening-variants"], status: "active", modality: "listening", practiceType: "listen_choice" }], evidenceEvents: [listeningWrong], resolutionHistory: [], now: "2026-07-14T00:02:00.000Z", timezoneOffsetMinutes: 0 });
  assert.equal(schedule.items.length, 0);
  assert.ok(schedule.diagnostics.some((d) => d.reason === "evidence_contract_unavailable"));
});
check("Runtime Adapter contract unavailable fails closed", () => {
  const learningState = { getLearningState: () => ({ weaknesses: [], learningEvidenceEvents: [], weaknessResolutionHistory: [] }), getLearningEvidenceEvents: () => [], recordLearningEvidenceEvent() { throw new Error("should not write"); }, resolveListeningWeaknessAfterReassessment() {}, resolveVocabularyWeaknessAfterReassessment() {}, getWeaknessResolutionHistory: () => [] };
  const adapter = runtimeAdapterFactory.createPracticeRuntimeAdapter({
    learningState,
    reinforcementEngine: { getMemorySchedule: () => ({ candidates: [] }) },
    practiceResourceRegistry: registry,
    candidateMaterializer: materializer,
    practiceSessionGenerator: sessionGenerator,
    reinforcementReassessmentStateMachine: stateMachine,
    adaptiveReinforcementScheduler: schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts }),
    learningEvidenceContracts: evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: null }),
    nowProvider: () => "2026-07-14T00:00:00.000Z",
    sessionIdProvider: () => "session-1",
    timezoneOffsetProvider: () => 0
  });
  assert.equal(adapter.inspectListeningOpportunity().available, false);
  assert.equal(adapter.startListeningPractice().started, false);
});
check("forged resolution is rejected and legal independent proof can recover", () => {
  const rf = makeRuntimeEvent(vocabularyWrong, "rf-good", "reinforcement", true);
  const ra = makeRuntimeEvent(vocabularyWrong, "ra-good", "reassessment", true);
  const identity = evidenceContracts.buildWeaknessIdentity(vocabularyWrong);
  const invalid = evidenceContracts.validateResolutionEvidence({ weaknessIdentity: identity, reinforcementEvidenceEvent: { ...rf, type: "vocabulary_choice_wrong" }, reassessmentEvidenceEvent: ra, reinforcementResource: registry.getResourceById(rf.metadata.resourceId), reassessmentResource: registry.getResourceById(ra.metadata.resourceId) });
  assert.equal(invalid.valid, false);
  const mismatchedAnswer = evidenceContracts.validateResolutionEvidence({ weaknessIdentity: identity, reinforcementEvidenceEvent: { ...rf, result: { ...rf.result, selected: "再见" } }, reassessmentEvidenceEvent: ra, reinforcementResource: registry.getResourceById(rf.metadata.resourceId), reassessmentResource: registry.getResourceById(ra.metadata.resourceId) });
  assert.equal(mismatchedAnswer.valid, false);
  const valid = evidenceContracts.validateResolutionEvidence({ weaknessIdentity: identity, reinforcementEvidenceEvent: rf, reassessmentEvidenceEvent: ra, reinforcementResource: registry.getResourceById(rf.metadata.resourceId), reassessmentResource: registry.getResourceById(ra.metadata.resourceId) });
  assert.equal(valid.valid, true);
});
check("LearningState legal reassessment clears only target weakness", () => {
  resetLs();
  window.LearningState.recordLearningEvidenceEvent(vocabularyWrong);
  const rf = makeRuntimeEvent(vocabularyWrong, "rf-ls-good", "reinforcement", true);
  const ra = makeRuntimeEvent(vocabularyWrong, "ra-ls-good", "reassessment", true);
  window.LearningState.recordLearningEvidenceEvent(rf);
  window.LearningState.recordLearningEvidenceEvent(ra);
  const proof = { weaknessKey: evidenceContracts.buildWeaknessIdentity(vocabularyWrong).weaknessKey, modality: "vocabulary", lessonId: vocabularyWrong.lessonId, taskId: vocabularyWrong.taskId, targetId: vocabularyWrong.metadata.targetId, knowledgePointIds: vocabularyWrong.knowledgePointIds, reinforcementEvidenceEventId: rf.id, reassessmentEvidenceEventId: ra.id, resolvedAt: ra.timestamp };
  const result = window.LearningState.resolveVocabularyWeaknessAfterReassessment(proof);
  assert.equal(result.resolved, true);
  assert.equal(window.LearningState.getLearningState().weaknesses.some((w) => w.relatedChunkId === proof.weaknessKey), false);
});
check("Grammar grammar_choice creates adaptive weakness and enters scheduler", () => {
  const grammar = { id: "g1", type: "grammar_choice_wrong", timestamp: "2026-07-14T00:00:00.000Z", source: "grammar_training_runtime_v1", lessonId: "practice-grammar-training", taskId: "grammar-diagnostic-present-simple-third-person-singular", taskType: "grammar_choice", modality: "grammar", suggestedPracticeType: "grammar", knowledgePointIds: ["grammar-present-simple-third-person-singular"], result: { selected: "go", correct: "goes", isCorrect: false, outcome: "wrong" }, metadata: { purpose: "diagnostic", targetId: "grammar-present-simple-third-person-singular" } };
  const classified = evidenceContracts.classifyWeaknessEvidence(grammar);
  assert.equal(classified.recognized, true);
  assert.equal(classified.canCreateAdaptiveWeakness, true);
  resetLs();
  window.LearningState.recordLearningEvidenceEvent(grammar);
  const state = window.LearningState.getLearningState();
  assert.equal(state.weaknesses.some((w) => w.type === "grammar"), true);
  const schedule = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts }).createSchedule({ weaknesses: state.weaknesses, evidenceEvents: [grammar], resolutionHistory: [], now: "2026-07-14T00:01:00.000Z", timezoneOffsetMinutes: 0 });
  assert.equal(schedule.items.some((item) => item.modality === "grammar"), true);
});

["js/domain/practice/adaptive-reinforcement-scheduler.js", "js/domain/practice/reinforcement-reassessment-state-machine.js", "js/practice/practice-runtime-adapter.js"].forEach((file) => {
  check(`inline listening fallback removed from ${file}`, () => {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.equal(/modality === "listening"\s*\?\s*\{/.test(source), false);
    assert.equal(/practiceType === "listen_choice"\s*\?\s*/.test(source), false);
    assert.equal(/correctEvidenceType:\s*"listen_choice_correct"[\s\S]{0,120}wrongEvidenceType:\s*"listen_choice_wrong"/.test(source), false);
  });
});
check("no new curriculum plan or live lesson insertion path", () => {
  const diff = fs.existsSync(path.join(root, ".git")) ? "" : "";
  const files = ["js/domain/evidence/learning-evidence-contracts.js", "js/domain/practice/reinforcement-reassessment-state-machine.js", "js/domain/practice/adaptive-reinforcement-scheduler.js", "js/practice/practice-runtime-adapter.js"];
  const joined = files.filter((f) => fs.existsSync(path.join(root, f))).map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
  assert.equal(joined.includes("getCurriculumAwareReinforcementPlan"), false);
  ["insertions", "positionHint", "after_related_task", "insertedIntoLiveLesson", "mutatesLiveLesson", "in_lesson", "live_lesson", "insert_after_task"].forEach((token) => assert.equal(joined.includes(token), false));
});
check("4 tabs and no new Engine/Flutter file mutation guard", () => {
  const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.equal((index.match(/class="tab(?: active)?"/g) || []).length, 4);
  ["首页", "练习", "阅读", "我的"].forEach((label) => assert.ok(index.includes(`aria-label="${label}"`)));
  assert.equal(fs.existsSync(path.join(root, "js/engines/evidence-engine.js")), false);
  assert.equal(fs.existsSync(path.join(root, "js/engines/weakness-engine.js")), false);
});

[
  ["Listening policy correct event", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("listening").correctEvidenceType, "listen_choice_correct")],
  ["Listening policy wrong event", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("listening").wrongEvidenceType, "listen_choice_wrong")],
  ["Listening policy source allowlist", () => assert.ok(evidenceContracts.getEvidencePolicyByWeaknessType("listening").diagnosticSourceAllowlist.includes("lesson_session_shell"))],
  ["Vocabulary policy correct event", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("vocabulary").correctEvidenceType, "vocabulary_choice_correct")],
  ["Vocabulary policy wrong event", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("vocabulary").wrongEvidenceType, "vocabulary_choice_wrong")],
  ["Vocabulary policy source allowlist", () => assert.ok(evidenceContracts.getEvidencePolicyByWeaknessType("vocabulary").diagnosticSourceAllowlist.includes("word_training_runtime_v1"))],
  ["Vocabulary word_meaning recognized only", () => assert.equal(evidenceContracts.getEvidencePolicyByTaskType("word_meaning").adaptiveTaskTypes.length, 1)],
  ["Vocabulary spelling recognized only", () => assert.equal(evidenceContracts.getEvidencePolicyByTaskType("spelling").weaknessType, "vocabulary")],
  ["Vocabulary recall recognized only", () => assert.equal(evidenceContracts.getEvidencePolicyByTaskType("vocabulary_recall").weaknessType, "vocabulary")],
  ["Grammar word_order recognized", () => assert.equal(evidenceContracts.getEvidencePolicyByTaskType("word_order").weaknessType, "grammar")],
  ["Grammar sentence_structure recognized", () => assert.equal(evidenceContracts.getEvidencePolicyByTaskType("sentence_structure").weaknessType, "grammar")],
  ["Grammar adaptive task list is grammar_choice", () => assert.deepEqual(evidenceContracts.getEvidencePolicyByWeaknessType("grammar").adaptiveTaskTypes, ["grammar_choice"])],
  ["Expression not adaptive", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("expression").reinforcementEnabled, false)],
  ["Pronunciation not adaptive", () => assert.equal(evidenceContracts.getEvidencePolicyByWeaknessType("pronunciation").reassessmentEnabled, false)],
  ["Malformed null event rejected", () => assert.equal(evidenceContracts.classifyWeaknessEvidence(null).valid, false)],
  ["Malformed array event rejected", () => assert.equal(evidenceContracts.classifyWeaknessEvidence([]).valid, false)],
  ["Listening missing KP rejected", () => assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...listeningWrong, knowledgePointIds: [] }).valid, false)],
  ["Listening bad source rejected", () => assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...listeningWrong, source: "other" }).valid, false)],
  ["Listening bad timestamp rejected", () => assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...listeningWrong, timestamp: "bad" }).valid, false)],
  ["Listening correct cannot create weakness", () => assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...listeningWrong, type: "listen_choice_correct", result: { selected: "x", correct: "x", isCorrect: true, score: 1, outcome: "correct", completed: true } }).canCreateAdaptiveWeakness, false)],
  ["Vocabulary correct cannot create weakness", () => assert.equal(evidenceContracts.classifyWeaknessEvidence({ ...vocabularyWrong, type: "vocabulary_choice_correct", result: { selected: "你好", correct: "你好", isCorrect: true, score: 1, outcome: "correct", completed: true } }).canCreateAdaptiveWeakness, false)],
  ["Vocabulary diagnostic cannot use for reinforcement", () => assert.equal(evidenceContracts.classifyWeaknessEvidence(vocabularyWrong).canUseForReinforcement, false)],
  ["Runtime reinforcement cannot create adaptive weakness", () => assert.equal(evidenceContracts.classifyWeaknessEvidence(makeRuntimeEvent(vocabularyWrong, "rf-extra", "reinforcement", true)).canCreateAdaptiveWeakness, false)],
  ["Runtime reassessment can use for resolution when correct", () => assert.equal(evidenceContracts.classifyWeaknessEvidence(makeRuntimeEvent(vocabularyWrong, "ra-extra", "reassessment", true)).canUseForResolution, true)],
  ["Runtime reassessment wrong cannot use for resolution", () => assert.equal(evidenceContracts.classifyWeaknessEvidence(makeRuntimeEvent(vocabularyWrong, "ra-wrong-extra", "reassessment", false)).canUseForResolution, false)],
  ["Listening identity lesson stable", () => assert.equal(evidenceContracts.buildWeaknessIdentity(listeningWrong).lessonId, "pre-a1-001")],
  ["Vocabulary identity target stable", () => assert.equal(evidenceContracts.buildWeaknessIdentity(vocabularyWrong).targetId, "seed-vocab-001")],
  ["Calibration zero returns zero confidence", () => assert.equal(evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: evidenceContracts.buildWeaknessIdentity(vocabularyWrong), evidenceEvents: [], resolutionHistory: [] }).confidence, 0)],
  ["Calibration latestWrongAt set", () => assert.equal(evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: evidenceContracts.buildWeaknessIdentity(vocabularyWrong), evidenceEvents: [vocabularyWrong], resolutionHistory: [] }).latestWrongAt, vocabularyWrong.timestamp)],
  ["LearningState event stored when contract unavailable", () => {
    const real = window.LearningEvidenceContracts;
    window.LearningEvidenceContracts = null;
    resetLs();
    window.LearningState.recordLearningEvidenceEvent(vocabularyWrong);
    assert.equal(window.LearningState.getLearningState().learningEvidenceEvents.length, 1);
    window.LearningEvidenceContracts = real;
  }],
  ["AssessmentEngine grammar does not build weakness", () => {
    const result = window.AssessmentEngine.buildWeaknesses({ lessonId: "pre-a1-004", status: "failed", weakChunks: ["chunk_i_want"], evidenceContext: { taskType: "grammar_choice", modality: "grammar", scorable: true, evidenceSource: "grammar_task", knowledgePointIds: ["kp-g"] } });
    assert.equal(result.some((w) => w.type === "grammar"), false);
  }],
  ["Registry has grammar resources", () => assert.equal(registry.getResourcesByModality("grammar").length, 3)],
  ["Grammar vertical slice file exists", () => assert.equal(fs.existsSync(path.join(root, "js/practice/grammar-practice-vertical-slice.js")), true)],
  ["index has grammar adaptive host", () => assert.equal(fs.readFileSync(path.join(root, "index.html"), "utf8").includes("adaptiveGrammarPracticeHost"), true)]
].forEach(([name, fn]) => check(name, fn));

assert.ok(passed >= 64, `expected at least 64 checks, got ${passed}`);
console.log(`Learning Evidence Contract & Calibration Lite verification passed: ${passed}/${passed}`);
