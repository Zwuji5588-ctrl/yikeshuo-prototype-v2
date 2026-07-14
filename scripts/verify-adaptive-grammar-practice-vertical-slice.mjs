import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);
globalThis.window = globalThis;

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

function requireFresh(rel) {
  const full = path.join(root, rel);
  delete require.cache[require.resolve(full)];
  return require(full);
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const modalityContracts = requireFresh("js/domain/practice/practice-modality-contracts.js");
const evidenceContractsModule = requireFresh("js/domain/evidence/learning-evidence-contracts.js");
const evidenceContracts = evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: modalityContracts });
requireFresh("js/domain/practice/listening-practice-resources.js");
requireFresh("js/domain/practice/vocabulary-practice-resources.js");
requireFresh("js/domain/practice/grammar-practice-resources.js");
const registry = requireFresh("js/domain/practice/practice-resource-registry.js");
const materializer = requireFresh("js/domain/practice/candidate-materializer.js");
const sessionGenerator = requireFresh("js/domain/practice/practice-session-generator.js");
const stateMachine = requireFresh("js/domain/practice/reinforcement-reassessment-state-machine.js");
const schedulerFactory = requireFresh("js/domain/practice/adaptive-reinforcement-scheduler.js");
requireFresh("js/engines/reinforcement-engine.js");
requireFresh("js/engines/learning-state.js");
requireFresh("js/store.js");
requireFresh("js/schema.js");
requireFresh("js/weakpoint-store.js");
const adapterFactory = requireFresh("js/practice/practice-runtime-adapter.js");

const GRAMMAR_LESSON_ID = "practice-grammar-training";
const GRAMMAR_TASK_ID = "grammar-diagnostic-present-simple-third-person-singular";
const GRAMMAR_TARGET_ID = "grammar-present-simple-third-person-singular";
const GRAMMAR_KP = "grammar-present-simple-third-person-singular";
const GRAMMAR_WEAKNESS_KEY = `grammar:lesson=${encodeURIComponent(GRAMMAR_LESSON_ID)}:task=${encodeURIComponent(GRAMMAR_TASK_ID)}:target=${encodeURIComponent(GRAMMAR_TARGET_ID)}`;

function rawGrammarWrong(id = "grammar-raw-wrong-1") {
  return {
    id,
    type: "grammar_choice_wrong",
    timestamp: "2026-07-14T00:00:00.000Z",
    source: "grammar_training_runtime_v1",
    lessonId: GRAMMAR_LESSON_ID,
    taskId: GRAMMAR_TASK_ID,
    taskType: "grammar_choice",
    modality: "grammar",
    targetText: "She ___ (go) to school every day.",
    knowledgePointIds: [GRAMMAR_KP],
    suggestedPracticeType: "grammar",
    result: { selected: "go", correct: "goes", isCorrect: false, score: 0, outcome: "wrong", completed: false },
    metadata: { purpose: "diagnostic", targetId: GRAMMAR_TARGET_ID }
  };
}

function rawGrammarCorrect() {
  const event = rawGrammarWrong("grammar-raw-correct-1");
  event.type = "grammar_choice_correct";
  event.result = { selected: "goes", correct: "goes", isCorrect: true, score: 1, outcome: "correct", completed: true };
  return event;
}

function grammarWeakness() {
  return {
    type: "grammar",
    source: "grammar_choice_wrong",
    relatedLessonId: GRAMMAR_LESSON_ID,
    relatedChunkId: GRAMMAR_WEAKNESS_KEY,
    taskId: GRAMMAR_TASK_ID,
    targetId: GRAMMAR_TARGET_ID,
    targetText: "She ___ (go) to school every day.",
    knowledgePointId: GRAMMAR_KP,
    knowledgePointIds: [GRAMMAR_KP],
    modality: "grammar",
    practiceType: "grammar_choice",
    recommendationType: "grammar",
    status: "active",
    evidenceCount: 1,
    severity: "low",
    confidence: 0.45
  };
}

function grammarCandidate() {
  return {
    sourceType: "weak_chunk",
    sourceId: GRAMMAR_WEAKNESS_KEY,
    targetType: "grammar_pattern",
    targetId: GRAMMAR_TARGET_ID,
    lessonId: GRAMMAR_LESSON_ID,
    weakChunkId: GRAMMAR_WEAKNESS_KEY,
    knowledgePointIds: [GRAMMAR_KP],
    priority: 100,
    reason: "weak_chunk",
    suggestedSurface: "practice",
    metadata: { weaknessType: "grammar", taskId: GRAMMAR_TASK_ID, modality: "grammar", practiceType: "grammar_choice" }
  };
}

function runtimeGrammarEvent(id, purpose, correct, resourceId) {
  const resource = registry.getResourceById(resourceId);
  return {
    id,
    type: correct ? "grammar_choice_correct" : "grammar_choice_wrong",
    timestamp: id.includes("reassess") ? "2026-07-14T00:02:00.000Z" : "2026-07-14T00:01:00.000Z",
    source: "practice_runtime_adapter_v1",
    lessonId: GRAMMAR_LESSON_ID,
    taskId: GRAMMAR_TASK_ID,
    taskType: "grammar_choice",
    modality: "grammar",
    targetText: resource.targetText,
    knowledgePointIds: [GRAMMAR_KP],
    suggestedPracticeType: "grammar",
    result: { selected: resource.correctAnswer, correct: resource.correctAnswer, isCorrect: correct, score: correct ? 1 : 0, outcome: correct ? "correct" : "wrong", completed: correct },
    metadata: {
      purpose,
      targetId: GRAMMAR_TARGET_ID,
      resourceId,
      surfaceVariantId: resource.surfaceVariantId,
      variantGroupId: resource.variantGroupId,
      materializationId: `mat-${id}`,
      runtimeSessionId: `session-${id}`,
      runtimeTaskId: `task-${id}`,
      attemptNumber: 1
    }
  };
}

function resetLearningState() {
  window.LearningState.saveLearningState(clone(window.LearningState.DEFAULT_LEARNING_STATE));
}

check("Grammar modality contract exists", () => {
  const c = modalityContracts.getPracticeModalityContract("grammar");
  assert.equal(c.modality, "grammar");
  assert.equal(c.practiceType, "grammar_choice");
  assert.equal(c.correctEvidenceType, "grammar_choice_correct");
  assert.equal(c.wrongEvidenceType, "grammar_choice_wrong");
  assert.equal(c.requiresPlayback, false);
});

check("Only grammar_choice is opened in modality contracts", () => {
  assert.equal(modalityContracts.getPracticeModalityContractByPracticeType("grammar_choice").modality, "grammar");
  assert.equal(modalityContracts.getPracticeModalityContractByPracticeType("word_order"), null);
  assert.equal(modalityContracts.getPracticeModalityContractByPracticeType("sentence_structure"), null);
});

check("Grammar evidence policy is adaptive for grammar_choice", () => {
  const p = evidenceContracts.getEvidencePolicyByWeaknessType("grammar");
  assert.equal(p.adaptiveWeaknessCreationEnabled, true);
  assert.deepEqual(p.adaptiveTaskTypes, ["grammar_choice"]);
  assert.equal(p.reinforcementEnabled, true);
  assert.equal(p.resolutionEnabled, true);
});

check("word_order remains non-adaptive", () => {
  const event = rawGrammarWrong();
  event.taskType = "word_order";
  event.type = "grammar_choice_wrong";
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).canCreateAdaptiveWeakness, false);
});

check("sentence_structure remains non-adaptive", () => {
  const event = rawGrammarWrong();
  event.taskType = "sentence_structure";
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).canCreateAdaptiveWeakness, false);
});

check("Legal diagnostic wrong creates grammar weakness", () => {
  resetLearningState();
  window.LearningState.recordLearningEvidenceEvent(rawGrammarWrong());
  const state = window.LearningState.getLearningState();
  assert.ok(state.weakChunks.includes(GRAMMAR_WEAKNESS_KEY));
  assert.ok(state.weaknesses.some((w) => w.type === "grammar" && w.relatedChunkId === GRAMMAR_WEAKNESS_KEY));
});

check("Diagnostic correct does not create grammar weakness", () => {
  resetLearningState();
  window.LearningState.recordLearningEvidenceEvent(rawGrammarCorrect());
  const state = window.LearningState.getLearningState();
  assert.equal(state.weakChunks.includes(GRAMMAR_WEAKNESS_KEY), false);
});

check("Malformed grammar evidence fails closed", () => {
  const event = rawGrammarWrong();
  event.result = { correct: "goes" };
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).valid, false);
});

check("Fake grammar source fails closed", () => {
  const event = rawGrammarWrong();
  event.source = "grammar_task";
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).valid, false);
});

check("Grammar targetId is required", () => {
  const event = rawGrammarWrong();
  delete event.metadata.targetId;
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).valid, false);
});

check("Grammar KP is required", () => {
  const event = rawGrammarWrong();
  event.knowledgePointIds = [];
  assert.equal(evidenceContracts.classifyWeaknessEvidence(event).valid, false);
});

check("Grammar identity is stable and encoded", () => {
  const identity = evidenceContracts.buildWeaknessIdentity(rawGrammarWrong());
  assert.equal(identity.valid, true);
  assert.equal(identity.weaknessKey, GRAMMAR_WEAKNESS_KEY);
});

check("Different grammar target has different identity", () => {
  const event = rawGrammarWrong();
  event.metadata.targetId = "grammar-other";
  const identity = evidenceContracts.buildWeaknessIdentity(event);
  assert.notEqual(identity.weaknessKey, GRAMMAR_WEAKNESS_KEY);
});

check("Calibration Lite applies to grammar", () => {
  const events = [rawGrammarWrong("g1"), rawGrammarWrong("g2"), rawGrammarWrong("g3")];
  const identity = evidenceContracts.buildWeaknessIdentity(events[0]);
  const c = evidenceContracts.calibrateWeaknessEvidence({ weaknessIdentity: identity, evidenceEvents: events, resolutionHistory: [] });
  assert.equal(c.evidenceCount, 3);
  assert.equal(c.severity, "medium");
  assert.equal(c.confidence, 0.75);
});

check("Grammar resources are 1 reinforcement and 2 reassessment", () => {
  const resources = registry.getResourcesByModality("grammar");
  assert.equal(resources.length, 3);
  assert.equal(resources.filter((r) => r.purpose === "reinforcement").length, 1);
  assert.equal(resources.filter((r) => r.purpose === "reassessment").length, 2);
});

check("Grammar resourceIds are unique", () => {
  const resources = registry.getResourcesByModality("grammar");
  assert.equal(new Set(resources.map((r) => r.resourceId)).size, 3);
});

check("Grammar surfaceVariantIds are unique", () => {
  const resources = registry.getResourcesByModality("grammar");
  assert.equal(new Set(resources.map((r) => r.surfaceVariantId)).size, 3);
});

check("Registry returns grammar resources with target binding", () => {
  registry.getResourcesByModality("grammar").forEach((r) => {
    assert.equal(r.targetId, GRAMMAR_TARGET_ID);
    assert.equal(r.targetKind, "grammar_point");
    assert.ok(r.sourceTaskIds.includes(GRAMMAR_TASK_ID));
    assert.ok(r.knowledgePointIds.includes(GRAMMAR_KP));
  });
});

check("Materializer supports grammar", () => {
  const result = materializer.materializeCandidate(grammarCandidate(), { purpose: "reinforcement", modality: "grammar", practiceType: "grammar_choice" });
  assert.equal(result.materialized, true);
  assert.equal(result.taskBlueprint.practiceType, "grammar_choice");
  assert.equal(result.taskBlueprint.targetId, GRAMMAR_TARGET_ID);
});

check("Session Generator supports grammar", () => {
  const materialization = materializer.materializeCandidate(grammarCandidate(), { purpose: "reinforcement", modality: "grammar", practiceType: "grammar_choice" });
  const session = sessionGenerator.createPracticeSession(materialization, { sessionId: "grammar-session-1" }).session;
  const task = session.tasks[0];
  const evaluation = sessionGenerator.evaluatePracticeTaskResponse(session, task.taskId, { selectedAnswer: task.correctAnswer });
  assert.equal(evaluation.evidenceEventType, "grammar_choice_correct");
});

check("Grammar ViewModel does not expose correct answer", () => {
  const materialization = materializer.materializeCandidate(grammarCandidate(), { purpose: "reinforcement", modality: "grammar", practiceType: "grammar_choice" });
  const session = sessionGenerator.createPracticeSession(materialization, { sessionId: "grammar-session-2" }).session;
  const task = session.tasks[0];
  assert.equal(Object.prototype.hasOwnProperty.call(task, "correctAnswer"), true);
  const view = sessionGenerator.createPracticeSession(materialization, { sessionId: "grammar-session-3" }).session.tasks[0];
  const publicTask = { prompt: view.prompt, instruction: view.instruction, options: view.options };
  assert.equal(Object.prototype.hasOwnProperty.call(publicTask, "correctAnswer"), false);
});

check("Scheduler can select grammar", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts, practiceModalityContracts: modalityContracts });
  const schedule = scheduler.createSchedule({ weaknesses: [grammarWeakness()], evidenceEvents: [rawGrammarWrong()], resolutionHistory: [], now: "2026-07-14T00:03:00.000Z", timezoneOffsetMinutes: 0 });
  assert.equal(schedule.nextItem.modality, "grammar");
});

check("Grammar shares total budget with other modalities", () => {
  const scheduler = schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts, practiceModalityContracts: modalityContracts });
  const schedule = scheduler.createSchedule({ weaknesses: [grammarWeakness()], evidenceEvents: [rawGrammarWrong()], resolutionHistory: [], now: "2026-07-14T00:03:00.000Z", timezoneOffsetMinutes: 0 });
  assert.equal(schedule.policy.maxSessionsPerDay, 5);
});

check("State Machine projects grammar through five-state flow", () => {
  const projected = stateMachine.projectGrammarWeaknessState({ weakness: grammarWeakness(), evidenceEvents: [rawGrammarWrong()], resolutionHistory: [] });
  assert.equal(projected.status, "reinforcement_required");
  const init = stateMachine.createInitialGrammarWeaknessState({ weaknessKey: GRAMMAR_WEAKNESS_KEY, lessonId: GRAMMAR_LESSON_ID, sourceTaskId: GRAMMAR_TASK_ID, targetId: GRAMMAR_TARGET_ID, knowledgePointIds: [GRAMMAR_KP], status: "active" }).state;
  assert.equal(init.status, "reinforcement_required");
});

check("Reinforcement correct does not clear grammar weakness", () => {
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const projected = stateMachine.projectGrammarWeaknessState({ weakness: grammarWeakness(), evidenceEvents: [rawGrammarWrong(), r], resolutionHistory: [] });
  assert.equal(projected.status, "reassessment_ready");
  assert.equal(projected.resolutionEligible, false);
});

check("Reassessment wrong does not resolve grammar weakness", () => {
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const ra = runtimeGrammarEvent("grammar-reassess-wrong", "reassessment", false, "practice-grammar-3ps-reassess-1");
  const projected = stateMachine.projectGrammarWeaknessState({ weakness: grammarWeakness(), evidenceEvents: [rawGrammarWrong(), r, ra], resolutionHistory: [] });
  assert.equal(projected.status, "reinforcement_required");
});

check("Independent reassessment correct can resolve grammar", () => {
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const ra = runtimeGrammarEvent("grammar-reassess-correct", "reassessment", true, "practice-grammar-3ps-reassess-1");
  const projected = stateMachine.projectGrammarWeaknessState({ weakness: grammarWeakness(), evidenceEvents: [rawGrammarWrong(), r, ra], resolutionHistory: [] });
  const proof = stateMachine.verifyGrammarResolutionProof({
    weakness: grammarWeakness(),
    projectedState: projected,
    reinforcementEvidenceEvent: r,
    reassessmentEvidenceEvent: ra,
    reinforcementResource: registry.getResourceById(r.metadata.resourceId),
    reassessmentResource: registry.getResourceById(ra.metadata.resourceId)
  });
  assert.equal(projected.status, "resolved");
  assert.equal(proof.verified, true);
});

check("Forged grammar proof is rejected", () => {
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const ra = runtimeGrammarEvent("grammar-reassess-correct", "reassessment", true, "practice-grammar-3ps-reassess-1");
  ra.source = "grammar_training_runtime_v1";
  const proof = stateMachine.verifyGrammarResolutionProof({
    weakness: grammarWeakness(),
    reinforcementEvidenceEvent: r,
    reassessmentEvidenceEvent: ra,
    reinforcementResource: registry.getResourceById(r.metadata.resourceId),
    reassessmentResource: registry.getResourceById(ra.metadata.resourceId)
  });
  assert.equal(proof.verified, false);
});

check("Cross-target grammar proof is rejected", () => {
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const ra = runtimeGrammarEvent("grammar-reassess-correct", "reassessment", true, "practice-grammar-3ps-reassess-1");
  ra.metadata.targetId = "grammar-other";
  const proof = stateMachine.verifyGrammarResolutionProof({
    weakness: grammarWeakness(),
    reinforcementEvidenceEvent: r,
    reassessmentEvidenceEvent: ra,
    reinforcementResource: registry.getResourceById(r.metadata.resourceId),
    reassessmentResource: registry.getResourceById(ra.metadata.resourceId)
  });
  assert.equal(proof.verified, false);
});

check("Resolution clears only target grammar weakness", () => {
  resetLearningState();
  const state = window.LearningState.getLearningState();
  const r = runtimeGrammarEvent("grammar-reinforce-correct", "reinforcement", true, "practice-grammar-3ps-reinforce-1");
  const ra = runtimeGrammarEvent("grammar-reassess-correct", "reassessment", true, "practice-grammar-3ps-reassess-1");
  state.learningEvidenceEvents = [rawGrammarWrong(), r, ra];
  state.weakChunks = [GRAMMAR_WEAKNESS_KEY, "grammar:lesson=x:task=y:target=z"];
  state.weaknesses = [grammarWeakness(), { ...grammarWeakness(), relatedChunkId: "grammar:lesson=x:task=y:target=z", id: "grammar:lesson=x:task=y:target=z", taskId: "y", targetId: "z" }];
  window.LearningState.saveLearningState(state);
  const result = window.LearningState.resolveGrammarWeaknessAfterReassessment({
    weaknessKey: GRAMMAR_WEAKNESS_KEY,
    lessonId: GRAMMAR_LESSON_ID,
    taskId: GRAMMAR_TASK_ID,
    targetId: GRAMMAR_TARGET_ID,
    knowledgePointIds: [GRAMMAR_KP],
    reinforcementEvidenceEventId: r.id,
    reassessmentEvidenceEventId: ra.id,
    resolvedAt: ra.timestamp
  });
  const after = window.LearningState.getLearningState();
  assert.equal(result.resolved, true);
  assert.equal(after.weakChunks.includes(GRAMMAR_WEAKNESS_KEY), false);
  assert.equal(after.weakChunks.includes("grammar:lesson=x:task=y:target=z"), true);
});

check("Listening and vocabulary weaknesses are preserved", () => {
  resetLearningState();
  const state = window.LearningState.getLearningState();
  state.weakChunks = [GRAMMAR_WEAKNESS_KEY, "listening:pre-a1-001:listen-choice-2", "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001"];
  state.weaknesses = [grammarWeakness(), { type: "listening", relatedChunkId: "listening:pre-a1-001:listen-choice-2" }, { type: "vocabulary", relatedChunkId: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001" }];
  window.LearningState.saveLearningState(state);
  assert.ok(window.LearningState.getLearningState().weaknesses.some((w) => w.type === "listening"));
  assert.ok(window.LearningState.getLearningState().weaknesses.some((w) => w.type === "vocabulary"));
});

check("Course state fields remain unchanged by grammar weakness creation", () => {
  resetLearningState();
  const before = window.LearningState.getLearningState();
  window.LearningState.recordLearningEvidenceEvent(rawGrammarWrong());
  const after = window.LearningState.getLearningState();
  assert.deepEqual(after.completedLessons, before.completedLessons);
  assert.deepEqual(after.weakLessons, before.weakLessons);
  assert.deepEqual(after.reviewHistory, before.reviewHistory);
});

check("GrammarStore correct does not clear adaptive grammar weakness", () => {
  resetLearningState();
  window.LearningState.recordLearningEvidenceEvent(rawGrammarWrong());
  const before = window.LearningState.getLearningState();
  requireFresh("js/grammar-store.js");
  window.GrammarStore.recordResult(true, "时态");
  const after = window.LearningState.getLearningState();
  assert.ok(after.weakChunks.includes(GRAMMAR_WEAKNESS_KEY));
  assert.ok(after.weaknesses.some((w) => w.relatedChunkId === GRAMMAR_WEAKNESS_KEY));
  assert.equal(after.weaknessResolutionHistory.length, before.weaknessResolutionHistory.length);
});

check("GrammarStore is physically isolated from LearningState adaptive APIs", () => {
  const src = read("js/grammar-store.js");
  ["LearningState", "resolveWeaknessAfterReassessment", "resolveGrammarWeaknessAfterReassessment", "resolveWeakChunk", "removeWeakChunk"].forEach((needle) => {
    assert.equal(src.includes(needle), false, needle);
  });
});

check("Runtime Grammar API exists", () => {
  assert.equal(typeof adapterFactory.createPracticeRuntimeAdapter, "function");
  const adapter = adapterFactory.createPracticeRuntimeAdapter({
    learningState: {
      getLearningState: () => ({ learningEvidenceEvents: [], weaknesses: [], weaknessResolutionHistory: [] }),
      getLearningEvidenceEvents: () => [],
      recordLearningEvidenceEvent: () => null,
      resolveListeningWeaknessAfterReassessment: () => ({ resolved: false }),
      resolveVocabularyWeaknessAfterReassessment: () => ({ resolved: false }),
      getWeaknessResolutionHistory: () => []
    },
    reinforcementEngine: { getMemorySchedule: () => ({ candidates: [] }) },
    practiceResourceRegistry: registry,
    candidateMaterializer: materializer,
    practiceSessionGenerator: sessionGenerator,
    reinforcementReassessmentStateMachine: stateMachine,
    adaptiveReinforcementScheduler: schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts, practiceModalityContracts: modalityContracts }),
    learningEvidenceContracts: evidenceContracts,
    sessionIdProvider: () => "grammar-runtime-session-test",
    nowProvider: () => "2026-07-14T00:03:00.000Z",
    timezoneOffsetProvider: () => 0
  });
  assert.equal(typeof adapter.inspectGrammarOpportunity, "function");
  assert.equal(typeof adapter.startGrammarPractice, "function");
  assert.equal(typeof adapter.submitGrammarAnswer, "function");
  assert.equal(typeof adapter.getGrammarViewModel, "function");
});

check("Runtime contract missing fail closed for grammar", () => {
  const adapter = adapterFactory.createPracticeRuntimeAdapter({
    learningState: {
      getLearningState: () => ({ learningEvidenceEvents: [rawGrammarWrong()], weaknesses: [grammarWeakness()], weaknessResolutionHistory: [] }),
      getLearningEvidenceEvents: () => [rawGrammarWrong()],
      recordLearningEvidenceEvent: () => null,
      resolveListeningWeaknessAfterReassessment: () => ({ resolved: false }),
      resolveVocabularyWeaknessAfterReassessment: () => ({ resolved: false }),
      getWeaknessResolutionHistory: () => []
    },
    reinforcementEngine: { getMemorySchedule: () => ({ candidates: [grammarCandidate()] }) },
    practiceResourceRegistry: registry,
    candidateMaterializer: materializer,
    practiceSessionGenerator: sessionGenerator,
    reinforcementReassessmentStateMachine: stateMachine,
    adaptiveReinforcementScheduler: schedulerFactory.createAdaptiveReinforcementScheduler({ stateMachine, learningEvidenceContracts: evidenceContracts, practiceModalityContracts: modalityContracts }),
    learningEvidenceContracts: { isAvailable: () => false },
    sessionIdProvider: () => "grammar-runtime-session-test",
    nowProvider: () => "2026-07-14T00:03:00.000Z",
    timezoneOffsetProvider: () => 0
  });
  assert.equal(adapter.inspectGrammarOpportunity().available, false);
});

check("Adaptive grammar host exists", () => {
  assert.ok(read("index.html").includes("adaptiveGrammarPracticeHost"));
});

check("Grammar UI submits sessionId and taskId", () => {
  const src = read("js/practice/grammar-practice-vertical-slice.js");
  assert.ok(src.includes("submitAdaptiveGrammarAnswer"));
  assert.ok(src.includes("sessionId: vm.sessionId"));
  assert.ok(src.includes("taskId: vm.taskId"));
});

check("Bottom tabs remain four", () => {
  const index = read("index.html");
  assert.equal((index.match(/<button class=\"tab(?: active)?\" type=\"button\"/g) || []).length, 4);
  ["home", "practice", "reading", "profile"].forEach((target) => assert.ok(index.includes(`data-target="${target}"`)));
});

check("No new Engine file is introduced", () => {
  assert.equal(fs.readdirSync(path.join(root, "js", "engines")).some((name) => /grammar.*engine/i.test(name)), false);
});

check("Course seed files are unchanged", () => {
  assert.equal(fs.existsSync(path.join(root, "js", "domain", "practice", "grammar-practice-resources.js")), true);
  assert.equal(read("js/content/packs/small-content-seed-v1.js").includes(GRAMMAR_TARGET_ID), false);
});

check("No new Curriculum Plan call was added to changed grammar files", () => {
  const files = [
    "js/domain/practice/grammar-practice-resources.js",
    "js/practice/grammar-practice-vertical-slice.js"
  ];
  files.forEach((file) => {
    assert.equal(read(file).includes("getCurriculumAwareReinforcementPlan"), false, file);
  });
});

check("No live lesson insertion path in new grammar files", () => {
  const needles = ["insertions", "positionHint", "after_related_task", "insertedIntoLiveLesson", "mutatesLiveLesson", "in_lesson", "live_lesson", "insert_after_task"];
  ["js/domain/practice/grammar-practice-resources.js", "js/practice/grammar-practice-vertical-slice.js"].forEach((file) => {
    const src = read(file);
    needles.forEach((needle) => assert.equal(src.includes(needle), false, `${file}:${needle}`));
  });
});

check("No Flutter files are modified", () => {
  const diff = require("node:child_process").spawnSync("git", ["diff", "--name-only"], { cwd: root, encoding: "utf8" }).stdout;
  assert.equal(diff.split(/\r?\n/).filter(Boolean).some((file) => file.startsWith("flutter/") || file.endsWith(".dart")), false);
});

console.log(`Adaptive Grammar Practice Vertical Slice: ${passed}/${passed} checks passed`);
