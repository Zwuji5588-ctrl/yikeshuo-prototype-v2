import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
globalThis.window = globalThis;
async function req(p) {
  const mod = await import(`file:///${path.join(root, p).replace(/\\/g, "/")}`);
  return mod.default || mod;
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

const contracts = await req("js/domain/practice/practice-modality-contracts.js");
const registry = await req("js/domain/practice/practice-resource-registry.js");
const materializer = await req("js/domain/practice/candidate-materializer.js");
const sessionGenerator = await req("js/domain/practice/practice-session-generator.js");
const stateMachine = await req("js/domain/practice/reinforcement-reassessment-state-machine.js");
const schedulerFactory = await req("js/domain/practice/adaptive-reinforcement-scheduler.js");
await req("js/domain/memory/memory-item-identity.js");
await req("js/domain/memory/vocabulary-memory-read-model.js");
const consumerProjection = await req("js/domain/memory/vocabulary-memory-consumer-projection.js");
await req("js/engines/reinforcement-engine.js");
const reinforcementEngine = window.ReinforcementEngine;
await req("js/engines/learning-state.js");
const runtimeAdapterFactory = await req("js/practice/practice-runtime-adapter.js");
const vocabularySlice = await req("js/practice/vocabulary-practice-vertical-slice.js");
const practiceRuntimeWiring = await req("js/practice/practice-runtime-wiring.js");

const listeningResources = registry.getResourcesByModality("listening");
const vocabularyResources = registry.getResourcesByModality("vocabulary");
const grammarResources = registry.getResourcesByModality("grammar");
const vocabCandidate = {
  sourceType: "weak_chunk",
  sourceId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
  targetType: "word",
  targetId: "seed-vocab-001",
  lessonId: "pre-a1-001",
  weakChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
  knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
  purpose: "reinforcement",
  priority: 100,
  reason: "weak_chunk",
  metadata: { weaknessType: "vocabulary", modality: "vocabulary", practiceType: "vocabulary_choice", taskId: "vocabulary-choice-hello-meaning" }
};

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeRawWrong(id = "raw-vocab-wrong-1") {
  return {
    id,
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
}

check("Modality Contracts support listening/vocabulary/grammar", () => {
  assert.deepEqual(contracts.getSupportedPracticeModalities(), ["grammar", "listening", "vocabulary"]);
  assert.equal(contracts.getPracticeModalityContract("grammar").practiceType, "grammar_choice");
});

check("contracts are returned as immutable copies", () => {
  const c = contracts.getPracticeModalityContract("vocabulary");
  c.practiceType = "pollution";
  assert.equal(contracts.getPracticeModalityContract("vocabulary").practiceType, "vocabulary_choice");
});

check("Registry loads listening, vocabulary, and grammar resources", () => {
  assert.equal(listeningResources.length, 3);
  assert.equal(vocabularyResources.length, 3);
  assert.equal(grammarResources.length, 3);
});

check("vocabulary resources are 1 reinforcement and 2 reassessment", () => {
  assert.equal(vocabularyResources.filter((r) => r.purpose === "reinforcement").length, 1);
  assert.equal(vocabularyResources.filter((r) => r.purpose === "reassessment").length, 2);
});

check("vocabulary surfaces are all different and evidence rules match contract", () => {
  assert.equal(new Set(vocabularyResources.map((r) => r.surfaceVariantId)).size, 3);
  vocabularyResources.forEach((r) => {
    assert.equal(r.evidenceRule.correct, "vocabulary_choice_correct");
    assert.equal(r.evidenceRule.wrong, "vocabulary_choice_wrong");
    assert.equal(r.targetId, "seed-vocab-001");
    assert.equal(r.targetKind, "word");
  });
});

check("Materializer creates vocabulary blueprint", () => {
  const result = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  assert.equal(result.materialized, true);
  assert.equal(result.taskBlueprint.practiceType, "vocabulary_choice");
  assert.equal(result.taskBlueprint.targetId, "seed-vocab-001");
});

check("Materializer fails closed on vocabulary targetId mismatch", () => {
  const result = materializer.materializeCandidate({ ...vocabCandidate, targetId: "seed-vocab-999" }, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  assert.equal(result.materialized, false);
});

check("Session Generator evaluates vocabulary correct/wrong evidence", () => {
  const materialization = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  const session = sessionGenerator.createPracticeSession(materialization, { sessionId: "vocab-session-1", generatedAt: "2026-07-14T00:00:01.000Z" }).session;
  const task = session.tasks[0];
  const ok = sessionGenerator.evaluatePracticeTaskResponse(session, task.taskId, { selectedAnswer: task.correctAnswer });
  const wrongOption = task.options.find((o) => o !== task.correctAnswer);
  const bad = sessionGenerator.evaluatePracticeTaskResponse(session, task.taskId, { selectedAnswer: wrongOption });
  assert.equal(ok.evidenceEventType, "vocabulary_choice_correct");
  assert.equal(bad.evidenceEventType, "vocabulary_choice_wrong");
});

check("listening Session regression still evaluates listen_choice", () => {
  const listening = materializer.materializeCandidate({ sourceType: "weak_chunk", targetId: "listen-choice-2", purpose: "reinforcement" }, { purpose: "reinforcement", modality: "listening", practiceType: "listen_choice" });
  assert.equal(listening.materialized, true);
  const session = sessionGenerator.createPracticeSession(listening, { sessionId: "listen-session-1" }).session;
  const task = session.tasks[0];
  assert.equal(sessionGenerator.evaluatePracticeTaskResponse(session, task.taskId, { selectedAnswer: task.correctAnswer }).evidenceEventType, "listen_choice_correct");
});

check("generic State Machine projects vocabulary and resolves only after reassessment", () => {
  const weakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const reinforcement = {
    id: "vocab-reinforce-correct",
    type: "vocabulary_choice_correct",
    timestamp: "2026-07-14T00:01:00.000Z",
    source: "practice_runtime_adapter_v1",
    lessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    taskType: "vocabulary_choice",
    targetText: "hello",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    suggestedPracticeType: "vocabulary",
    result: { selected: "你好", correct: "你好", isCorrect: true, score: 1, outcome: "correct", completed: true },
    metadata: {
      purpose: "reinforcement",
      resourceId: "practice-vocab-pre-a1-001-hello-meaning-reinforce-1",
      surfaceVariantId: "surface-vocab-hello-en-to-zh",
      variantGroupId: "vg-pre-a1-001-vocabulary-hello-meaning",
      materializationId: "mat-vocab-r",
      runtimeSessionId: "runtime-vocab-r",
      runtimeTaskId: "runtime-vocab-r:task:1",
      attemptNumber: 1,
      targetId: "seed-vocab-001"
    }
  };
  const reassessment = deepClone(reinforcement);
  reassessment.id = "vocab-reassess-correct";
  reassessment.timestamp = "2026-07-14T00:02:00.000Z";
  reassessment.metadata = {
    ...reassessment.metadata,
    purpose: "reassessment",
    resourceId: "practice-vocab-pre-a1-001-hello-meaning-reassess-1",
    surfaceVariantId: "surface-vocab-hello-zh-to-en",
    materializationId: "mat-vocab-a",
    runtimeSessionId: "runtime-vocab-a"
  };
  const projected = stateMachine.projectVocabularyWeaknessState({ weakness, evidenceEvents: [makeRawWrong(), reinforcement, reassessment], resolutionHistory: [] });
  assert.equal(projected.status, "resolved");
  const proof = stateMachine.verifyVocabularyResolutionProof({
    weakness,
    projectedState: projected,
    reinforcementEvidenceEvent: reinforcement,
    reassessmentEvidenceEvent: reassessment,
    reinforcementResource: registry.getResourceById(reinforcement.metadata.resourceId),
    reassessmentResource: registry.getResourceById(reassessment.metadata.resourceId)
  });
  assert.equal(proof.verified, true);
});

check("State Machine rejects same surface/resource reassessment", () => {
  const init = stateMachine.createInitialVocabularyWeaknessState({
    weaknessKey: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    lessonId: "pre-a1-001",
    sourceTaskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active"
  }).state;
  const started = stateMachine.transitionWeaknessState(init, { type: "reinforcement_started" }).state;
  const ready = stateMachine.transitionWeaknessState(started, { type: "reinforcement_answered", correct: true, evidenceEventId: "r1", resourceId: "res-a", surfaceVariantId: "surface-a" }).state;
  assert.equal(stateMachine.transitionWeaknessState(ready, { type: "reassessment_started", purpose: "reassessment", reassessmentEligible: true, resourceId: "res-a", surfaceVariantId: "surface-b" }).transitioned, false);
  assert.equal(stateMachine.transitionWeaknessState(ready, { type: "reassessment_started", purpose: "reassessment", reassessmentEligible: true, resourceId: "res-b", surfaceVariantId: "surface-a" }).transitioned, false);
});

check("Scheduler accepts listening and vocabulary with shared budget", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine });
  const listeningWeakness = {
    type: "listening",
    source: "lesson_listen_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "listen-choice-2",
    relatedChunkId: "listening:pre-a1-001:listen-choice-2",
    knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
    status: "active"
  };
  const vocabWeakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const schedule = scheduler.createSchedule({
    weaknesses: [listeningWeakness, vocabWeakness],
    evidenceEvents: [
      { id: "raw-listen", type: "listen_choice_wrong", timestamp: "2026-07-14T00:00:00.000Z", source: "lesson", lessonId: "pre-a1-001", taskId: "listen-choice-2", taskType: "listen_choice", knowledgePointIds: ["kp-pre-a1-001-listening-variants"] },
      makeRawWrong()
    ],
    resolutionHistory: [],
    now: "2026-07-14T00:05:00.000Z",
    timezoneOffsetMinutes: -480
  });
  assert.equal(schedule.summary.activeWeaknessCount, 2);
  assert.equal(schedule.usage.remaining.totalSessions, 5);
  assert.ok(schedule.items.some((item) => item.modality === "vocabulary"));
});

check("LearningState creates precise vocabulary weakness only for valid raw wrong", () => {
  const before = window.LearningState.getLearningState();
  window.LearningState.saveLearningState({ ...before, weakChunks: [], weaknesses: [], learningEvidenceEvents: [], lessonResults: {} });
  window.LearningState.recordLearningEvidenceEvent(makeRawWrong());
  window.LearningState.recordLearningEvidenceEvent({ ...makeRawWrong("bad-vocab"), metadata: {}, taskType: "vocabulary_choice" });
  const state = window.LearningState.getLearningState();
  assert.ok(state.weakChunks.includes("vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001"));
  assert.equal(state.weaknesses.filter((w) => w.type === "vocabulary").length, 1);
  const weakness = state.weaknesses.find((w) => w.type === "vocabulary");
  assert.equal(weakness.targetId, "seed-vocab-001");
  assert.equal(weakness.modality, "vocabulary");
  assert.equal(weakness.practiceType, "vocabulary_choice");
  window.LearningState.saveLearningState(before);
});

check("ReinforcementEngine generates word candidate from memory projection", () => {
  const vocabularyMemoryProjection = consumerProjection.buildVocabularyMemoryConsumerProjection({
    now: "2026-07-14T00:00:00.000Z",
    memoryItems: {
      "word:seed-vocab-001": {
        itemKey: "word:seed-vocab-001",
        itemType: "word",
        text: "seed-vocab-001",
        status: "focus",
        category: "focus",
        priority: 100,
        lessonId: "pre-a1-001"
      }
    },
    legacyWords: {
      "seed-vocab-001": { text: "seed-vocab-001", meaning: "hello", source: "vocabulary" }
    }
  });
  const schedule = reinforcementEngine.getMemorySchedule({ learningEvidenceEvents: [] }, { now: "2026-07-14T00:00:00.000Z", vocabularyMemoryProjection });
  const candidate = schedule.candidates.find((item) => item.targetType === "word");
  assert.equal(candidate.targetId, "seed-vocab-001");
  assert.deepEqual(candidate.knowledgePointIds, ["word:seed-vocab-001"]);
  assert.equal(candidate.metadata.itemKey, "word:seed-vocab-001");
  assert.equal(candidate.metadata.vocabularyMemoryProjection, true);
});

check("Legacy vocabulary weakness alone does not generate word candidate", () => {
  const state = {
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
  };
  const schedule = reinforcementEngine.getMemorySchedule(state, { now: "2026-07-14T00:00:00.000Z" });
  assert.equal(schedule.candidates.some((item) => item.targetType === "word"), false);
});

check("Runtime adapter does not expose legacy vocabulary weakness as formal opportunity", () => {
  const evidence = [makeRawWrong()];
  const recorded = [];
  const weakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const fakeState = { weakChunks: [weakness.relatedChunkId], weaknesses: [weakness], learningEvidenceEvents: evidence, weaknessResolutionHistory: [] };
  const learningState = {
    getLearningState: () => deepClone(fakeState),
    getLearningEvidenceEvents: () => deepClone(evidence),
    recordLearningEvidenceEvent: (event) => {
      recorded.push(deepClone(event));
      evidence.push(deepClone(event));
      fakeState.learningEvidenceEvents = evidence;
      return event;
    },
    resolveListeningWeaknessAfterReassessment: () => ({ resolved: false }),
    resolveVocabularyWeaknessAfterReassessment: () => ({ resolved: false }),
    getWeaknessResolutionHistory: () => []
  };
  const adapter = runtimeAdapterFactory.createPracticeRuntimeAdapter({
    learningState,
    reinforcementEngine,
    practiceResourceRegistry: registry,
    candidateMaterializer: materializer,
    practiceSessionGenerator: sessionGenerator,
    reinforcementReassessmentStateMachine: stateMachine,
    adaptiveReinforcementScheduler: schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine }),
    nowProvider: () => "2026-07-14T00:05:00.000Z",
    timezoneOffsetProvider: () => -480,
    sessionIdProvider: () => "runtime-vocab-session-1"
  });
  const opportunity = adapter.inspectVocabularyOpportunity();
  assert.equal(opportunity.available, false);
  assert.equal(adapter.startVocabularyPractice().started, false);
  assert.equal(recorded.length, 0);
});

check("Vocabulary vertical slice module exposes API", () => {
  assert.equal(typeof vocabularySlice.createVocabularyPracticeVerticalSlice, "function");
  assert.equal(typeof vocabularySlice.createRawVocabularyEvidence, "function");
});

check("No new Engine or Flutter files were created", () => {
  assert.equal(fs.existsSync(path.join(root, "js/engines/vocabulary-engine.js")), false);
  assert.equal(fs.existsSync(path.join(root, "js/engines/scheduler-engine.js")), false);
  assert.equal(fs.existsSync(path.join(root, "flutter_app")), false);
});

check("Vocabulary resource target IDs are all seed-vocab-001", () => {
  assert.ok(vocabularyResources.every((r) => r.targetId === "seed-vocab-001"));
});

check("Vocabulary reassessment resources are eligible", () => {
  assert.ok(vocabularyResources.filter((r) => r.purpose === "reassessment").every((r) => r.reassessmentEligible === true));
});

check("Vocabulary reinforcement is not reassessmentEligible", () => {
  assert.equal(vocabularyResources.find((r) => r.purpose === "reinforcement").reassessmentEligible, false);
});

check("Registry still rejects unsupported modalities", () => {
  assert.equal(registry.getResourcesByModality("speaking").length, 0);
});

check("Registry resource IDs are globally unique", () => {
  const all = registry.getAllResources();
  assert.equal(new Set(all.map((r) => r.resourceId)).size, all.length);
});

check("MaterializationId is stable for vocabulary", () => {
  const a = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  const b = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  assert.equal(a.materializationId, b.materializationId);
});

check("Vocabulary blueprint contains targetKind word", () => {
  const result = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  assert.equal(result.taskBlueprint.targetKind, "word");
});

check("Vocabulary reassessment materializes different purpose", () => {
  const result = materializer.materializeCandidate({ ...vocabCandidate, purpose: "reassessment" }, { purpose: "reassessment", modality: "vocabulary", practiceType: "vocabulary_choice" });
  assert.equal(result.materialized, true);
  assert.equal(result.taskBlueprint.purpose, "reassessment");
  assert.equal(result.taskBlueprint.reassessmentEligible, true);
});

check("Session task carries vocabulary target fields", () => {
  const result = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  const session = sessionGenerator.createPracticeSession(result, { sessionId: "vocab-target-session" }).session;
  assert.equal(session.tasks[0].targetId, "seed-vocab-001");
  assert.equal(session.tasks[0].targetKind, "word");
});

check("Vocabulary answer not in options fails", () => {
  const result = materializer.materializeCandidate(vocabCandidate, { purpose: "reinforcement", modality: "vocabulary", practiceType: "vocabulary_choice" });
  const session = sessionGenerator.createPracticeSession(result, { sessionId: "vocab-bad-answer" }).session;
  assert.equal(sessionGenerator.evaluatePracticeTaskResponse(session, session.taskIds[0], { selectedAnswer: "not-an-option" }).reason, "answer_not_in_options");
});

check("Listening wrappers remain exported", () => {
  assert.equal(typeof stateMachine.projectListeningWeaknessState, "function");
  assert.equal(typeof stateMachine.verifyListeningResolutionProof, "function");
});

check("Vocabulary wrappers are exported", () => {
  assert.equal(typeof stateMachine.projectVocabularyWeaknessState, "function");
  assert.equal(typeof stateMachine.verifyVocabularyResolutionProof, "function");
});

check("Generic State Machine validates vocabulary weakness key", () => {
  const result = stateMachine.validateVocabularyWeaknessContext({
    weaknessKey: "vocabulary:bad",
    lessonId: "pre-a1-001",
    sourceTaskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active"
  });
  assert.equal(result.valid, false);
});

check("Forged vocabulary proof is rejected", () => {
  const weakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const bad = makeRawWrong("forged-wrong");
  bad.source = "practice_runtime_adapter_v1";
  bad.metadata = {
    purpose: "reassessment",
    resourceId: "practice-vocab-pre-a1-001-hello-meaning-reassess-1",
    surfaceVariantId: "surface-vocab-hello-zh-to-en",
    variantGroupId: "vg-pre-a1-001-vocabulary-hello-meaning",
    materializationId: "mat",
    runtimeSessionId: "s",
    runtimeTaskId: "t",
    attemptNumber: 1,
    targetId: "seed-vocab-001"
  };
  assert.notEqual(stateMachine.verifyVocabularyResolutionProof({ weakness, reinforcementEvidenceEvent: bad, reassessmentEvidenceEvent: bad, reinforcementResource: vocabularyResources[0], reassessmentResource: vocabularyResources[1] }).verified, true);
});

check("Scheduler item exposes modality and targetId", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine });
  const weakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const schedule = scheduler.createSchedule({ weaknesses: [weakness], evidenceEvents: [makeRawWrong()], resolutionHistory: [], now: "2026-07-14T00:01:00.000Z", timezoneOffsetMinutes: -480 });
  assert.equal(schedule.items[0].modality, "vocabulary");
  assert.equal(schedule.items[0].targetId, "seed-vocab-001");
});

check("Scheduler still ranks reassessment before reinforcement", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine });
  const raw = makeRawWrong();
  const weakness = {
    type: "vocabulary",
    source: "vocabulary_choice_wrong",
    relatedLessonId: "pre-a1-001",
    taskId: "vocabulary-choice-hello-meaning",
    targetId: "seed-vocab-001",
    relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    knowledgePointIds: ["kp-pre-a1-001-vocabulary-hello-meaning"],
    status: "active",
    modality: "vocabulary",
    practiceType: "vocabulary_choice"
  };
  const reinforced = {
    ...raw,
    id: "runtime-vocab-correct-rank",
    type: "vocabulary_choice_correct",
    source: "practice_runtime_adapter_v1",
    timestamp: "2026-07-14T00:01:00.000Z",
    result: { selected: "你好", correct: "你好", isCorrect: true, score: 1, outcome: "correct", completed: true },
    metadata: { purpose: "reinforcement", runtimeSessionId: "rank-r", resourceId: "practice-vocab-pre-a1-001-hello-meaning-reinforce-1", surfaceVariantId: "surface-vocab-hello-en-to-zh", variantGroupId: "vg-pre-a1-001-vocabulary-hello-meaning", materializationId: "rank-m", runtimeTaskId: "rank-t", attemptNumber: 1, targetId: "seed-vocab-001" }
  };
  const schedule = scheduler.createSchedule({ weaknesses: [weakness], evidenceEvents: [raw, reinforced], resolutionHistory: [], now: "2026-07-14T00:02:00.000Z", timezoneOffsetMinutes: -480 });
  assert.equal(schedule.nextItem.purpose, "reassessment");
});

check("LearningState malformed vocabulary evidence does not create weakness", () => {
  const before = window.LearningState.getLearningState();
  window.LearningState.saveLearningState({ ...before, weakChunks: [], weaknesses: [], learningEvidenceEvents: [], lessonResults: {} });
  window.LearningState.recordLearningEvidenceEvent({ ...makeRawWrong("malformed"), metadata: {}, knowledgePointIds: [] });
  assert.equal(window.LearningState.getLearningState().weaknesses.length, 0);
  window.LearningState.saveLearningState(before);
});

check("LearningState vocabulary correct does not create weakness", () => {
  const before = window.LearningState.getLearningState();
  window.LearningState.saveLearningState({ ...before, weakChunks: [], weaknesses: [], learningEvidenceEvents: [], lessonResults: {} });
  window.LearningState.recordLearningEvidenceEvent({ ...makeRawWrong("correct-no-weakness"), type: "vocabulary_choice_correct", result: { selected: "你好", correct: "你好", isCorrect: true, score: 1, outcome: "correct", completed: true } });
  assert.equal(window.LearningState.getLearningState().weaknesses.length, 0);
  window.LearningState.saveLearningState(before);
});

check("Runtime vocabulary ViewModel hides correctAnswer", () => {
  const source = fs.readFileSync(path.join(root, "js/practice/vocabulary-practice-vertical-slice.js"), "utf8");
  assert.equal(source.includes("correctAnswer"), false);
});

check("Vocabulary UI uses LearningState public evidence API", () => {
  const source = fs.readFileSync(path.join(root, "js/practice/vocabulary-practice-vertical-slice.js"), "utf8");
  assert.ok(source.includes("recordLearningEvidenceEvent"));
});

check("Vocabulary raw evidence uses the real hello meaning", () => {
  let event = null;
  const fakeRoot = {
    LearningState: {
      recordLearningEvidenceEvent(value) {
        event = value;
        return value;
      }
    }
  };
  vocabularySlice.createRawVocabularyEvidence(fakeRoot, "再见");
  assert.equal(event.type, "vocabulary_choice_wrong");
  assert.equal(event.result.correct, "你好");
  assert.equal(event.metadata.targetId, "seed-vocab-001");
});

check("index keeps four bottom tabs", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  ["首页", "练习", "阅读", "我的"].forEach((label) => assert.ok(html.includes(`aria-label="${label}"`)));
  assert.equal((html.match(/<button class=\"tab/g) || []).length, 4);
});

check("index loads vocabulary resources before registry", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.indexOf("vocabulary-practice-resources.js") < html.indexOf("practice-resource-registry.js"));
});

check("index loads modality contracts before registry", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.indexOf("practice-modality-contracts.js") < html.indexOf("practice-resource-registry.js"));
});

check("PracticeRuntimeWiring exposes vocabulary forwarding API", () => {
  assert.equal(typeof practiceRuntimeWiring.getAdaptiveVocabularyOpportunity, "function");
  assert.equal(typeof practiceRuntimeWiring.startAdaptiveVocabularyPractice, "function");
});

check("Candidate Materializer still maps weak_chunk to reinforcement", () => {
  const result = materializer.resolveCandidatePurpose({ sourceType: "weak_chunk" }, {});
  assert.equal(result.purpose, "reinforcement");
});

check("Unknown modality contract fails closed", () => {
  assert.equal(contracts.getPracticeModalityContract("speaking"), null);
  assert.equal(contracts.getPracticeModalityContractByPracticeType("speaking_choice"), null);
});

check("No duplicated vocabulary scheduler/state machine/materializer files", () => {
  assert.equal(fs.existsSync(path.join(root, "js/domain/practice/vocabulary-scheduler.js")), false);
  assert.equal(fs.existsSync(path.join(root, "js/domain/practice/vocabulary-state-machine.js")), false);
  assert.equal(fs.existsSync(path.join(root, "js/domain/practice/vocabulary-materializer.js")), false);
});

console.log(`\nPassed: ${passed}`);
console.log("All expand adaptive practice modalities v1 checks passed");
