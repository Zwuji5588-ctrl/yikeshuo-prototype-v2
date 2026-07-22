import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

const root = process.cwd();
let passed = 0;
let failed = 0;

function check(id, condition, message) {
  if (condition) {
    passed += 1;
    console.log(`[PASS] ${id}. ${message}`);
  } else {
    failed += 1;
    console.log(`[FAIL] ${id}. ${message}`);
  }
}

function read(path) {
  return readFileSync(`${root}/${path}`, "utf8");
}

function unchanged(path) {
  const result = spawnSync("git", ["diff", "--quiet", "--", path], { cwd: root });
  return result.status === 0;
}

function onlyAddsPathTitle(path) {
  const result = spawnSync("git", ["diff", "--unified=0", "HEAD", "--", path], { cwd: root, encoding: "utf8" });
  const changedLines = (result.stdout || "").split(/\r?\n/)
    .filter(function (line) { return /^[+-]/.test(line) && !line.startsWith("+++") && !line.startsWith("---"); });
  function normalize(line) {
    return line
      .slice(1)
      .replace(/,\s*pathTitle:\s*"[^"]+"/g, "")
      .replace(/\s*pathTitle:\s*"[^"]+",?\s*/g, "")
      .replace(/,\s*shortTitle:\s*"[^"]+"/g, "")
      .replace(/\s*shortTitle:\s*"[^"]+",?\s*/g, "")
      .replace(/,\s*shortDescription:\s*"[^"]+"/g, "")
      .replace(/\s*shortDescription:\s*"[^"]+",?\s*/g, "")
      .trim();
  }
  const removed = changedLines
    .filter(function (line) { return line.startsWith("-"); })
    .map(normalize)
    .filter(Boolean);
  const added = changedLines
    .filter(function (line) { return line.startsWith("+"); })
    .map(normalize)
    .filter(Boolean);
  return changedLines.length > 0 && JSON.stringify(removed) === JSON.stringify(added);
}

function onlyAddsHintPolicyValidation(path) {
  const result = spawnSync("git", ["diff", "--unified=0", "HEAD", "--", path], { cwd: root, encoding: "utf8" });
  const changedLines = (result.stdout || "").split(/\r?\n/)
    .filter(function (line) { return /^[+-]/.test(line) && !line.startsWith("+++") && !line.startsWith("---"); });
  const allowedAdditions = [
    /^var VALID_HINT_POLICIES = \["none", "single", "progressive"\];$/,
    /^function validateHintPolicyOverride\(task\) \{$/,
    /^var errors = \[\];$/,
    /^if \(!task \|\| !task\.hintPolicyOverride\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^if \(VALID_HINT_POLICIES\.indexOf\(task\.hintPolicyOverride\) < 0\) \{$/,
    /^errors\.push\("task " \+ \(task\.id \|\| task\.taskId \|\| "unknown"\) \+ " has invalid hintPolicyOverride"\);$/,
    /^if \(task\.hintPolicyOverride === "none" && \(task\.hintText \|\| task\.hints \|\| task\.hintLevels\)\) \{$/,
    /^errors\.push\("task " \+ \(task\.id \|\| task\.taskId \|\| "unknown"\) \+ " cannot define hint content when hintPolicyOverride is none"\);$/,
    /^return \{ ok: errors\.length === 0, valid: errors\.length === 0, errors: errors \};$/,
    /^\}$/,
    /^var hintPolicyValidation = validateHintPolicyOverride\(task\);$/,
    /^if \(!hintPolicyValidation\.ok\) errors\.push\.apply\(errors, hintPolicyValidation\.errors\);$/,
    /^validateHintPolicyOverride: validateHintPolicyOverride,$/,
    /^function validateLessonShortTitle\(lesson\) \{$/,
    /^if \(!lesson \|\| lesson\.shortTitle == null\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^if \(typeof lesson\.shortTitle !== "string"\) \{$/,
    /^errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle must be a string"\);$/,
    /^var trimmed = lesson\.shortTitle\.trim\(\);$/,
    /^if \(!trimmed\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot be blank"\);$/,
    /^if \(trimmed\.length > 8\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle should be 8 characters or fewer"\);$/,
    /^return \{ ok: false, valid: false, errors: errors \};$/,
    /^if \(\/\[:：\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot contain a colon prefix"\);$/,
    /^if \(\/第\\s\*\\d\+\\s\*课\|咖啡店\\s\*\\d\+\/i\.test\(trimmed\)\) errors\.push\("lesson " \+ \(lesson\.id \|\| lesson\.lessonId \|\| "unknown"\) \+ " shortTitle cannot contain management sequence text"\);$/,
    /^var shortTitleValidation = validateLessonShortTitle\(lesson\);$/,
    /^if \(!shortTitleValidation\.ok\) errors\.push\.apply\(errors, shortTitleValidation\.errors\);$/,
    /^validateLessonShortTitle: validateLessonShortTitle,$/,
    /^function validateLessonShortDescription\(lesson\) \{$/,
    /^if \(!lesson \|\| lesson\.shortDescription == null\) return \{ ok: true, valid: true, errors: errors \};$/,
    /^var lessonId = lesson\.id \|\| lesson\.lessonId \|\| "unknown";$/,
    /^if \(typeof lesson\.shortDescription !== "string"\) \{$/,
    /^errors\.push\("lesson " \+ lessonId \+ " shortDescription must be a string"\);$/,
    /^var trimmed = lesson\.shortDescription\.trim\(\);$/,
    /^if \(!trimmed\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot be blank"\);$/,
    /^if \(\/\[\\r\\n\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain line breaks"\);$/,
    /^if \(Array\.from\(trimmed\)\.length > 8\) errors\.push\("lesson " \+ lessonId \+ " shortDescription should be 8 visible characters or fewer"\);$/,
    /^if \(\/\[。。，，,:：；;！!？\?\]\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain punctuation"\);$/,
    /^if \(\/第\\s\*\\d\+\\s\*课\|咖啡店\\s\*\\d\+\/i\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription cannot contain management sequence text"\);$/,
    /^if \(\/建立稳定节奏\|提升核心能力\|掌握核心能力\/\.test\(trimmed\)\) errors\.push\("lesson " \+ lessonId \+ " shortDescription must be a concrete learning outcome"\);$/,
    /^var shortDescriptionValidation = validateLessonShortDescription\(lesson\);$/,
    /^if \(!shortDescriptionValidation\.ok\) errors\.push\.apply\(errors, shortDescriptionValidation\.errors\);$/,
    /^validateLessonShortDescription: validateLessonShortDescription,$/
  ];
  return changedLines.length > 0 && changedLines.every(function (line) {
    if (line.startsWith("-")) return false;
    const text = line.slice(1).trim();
    if (!text) return true;
    return allowedAdditions.some(function (pattern) { return pattern.test(text); });
  });
}

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const stateMachine = require("../js/domain/practice/reinforcement-reassessment-state-machine.js");
const registry = require("../js/domain/practice/practice-resource-registry.js");
const materializer = require("../js/domain/practice/candidate-materializer.js");
const sessionGenerator = require("../js/domain/practice/practice-session-generator.js");
const runtimeAdapter = require("../js/practice/practice-runtime-adapter.js");
const schedulerMod = require("../js/domain/practice/adaptive-reinforcement-scheduler.js");
const modalityContracts = require("../js/domain/practice/practice-modality-contracts.js");
const evidenceContractsModule = require("../js/domain/evidence/learning-evidence-contracts.js");
const courseContentDomain = require("../js/domain/course-content/course-content-domain.js");
const evidenceContracts = evidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: modalityContracts });
const adaptiveScheduler = schedulerMod.createAdaptiveReinforcementScheduler({ stateMachine, practiceModalityContracts: modalityContracts, learningEvidenceContracts: evidenceContracts });

const context = {
  weaknessKey: "listening:pre-a1-001:listen-choice-2",
  lessonId: "pre-a1-001",
  sourceTaskId: "listen-choice-2",
  knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
  status: "active",
  modality: "listening",
  practiceType: "listen_choice"
};

function event(id, purpose, correct, overrides = {}) {
  const isWrong = correct === false;
  return Object.assign({
    id,
    type: isWrong ? "listen_choice_wrong" : "listen_choice_correct",
    timestamp: `2026-07-14T12:00:${String(id.length % 50).padStart(2, "0")}.000Z`,
    source: purpose ? "practice_runtime_adapter_v1" : "lesson_session",
    lessonId: context.lessonId,
    taskId: context.sourceTaskId,
    taskType: "listen_choice",
    targetText: "I'd like a coffee, please.",
    knowledgePointIds: context.knowledgePointIds.slice(),
    suggestedPracticeType: "listening",
    result: {
      selected: isWrong ? "I'd like water, please." : "I'd like a coffee, please.",
      correct: "I'd like a coffee, please.",
      isCorrect: correct,
      completed: correct === true,
      outcome: correct === true ? "correct" : "wrong",
      score: correct === true ? 1 : 0,
      targetText: "I'd like a coffee, please."
    },
    metadata: purpose ? {
      purpose,
      resourceId: purpose === "reassessment" ? "practice-listen-pre-a1-001-coffee-order-reassess-1" : "practice-listen-pre-a1-001-coffee-order-reinforce-1",
      surfaceVariantId: purpose === "reassessment" ? "surface-reassess-iced-tea-order" : "surface-reinforce-coffee-vs-iced-water",
      variantGroupId: "vg-pre-a1-001-listening-variants-coffee-order",
      materializationId: `${purpose}-materialization-${id}`,
      runtimeSessionId: `${purpose}-session-${id}`,
      runtimeTaskId: `${purpose}-task-${id}`,
      attemptNumber: 1
    } : {}
  }, overrides);
}

function projectedFor(reinforcementEvent, reassessmentEvent) {
  return stateMachine.projectListeningWeaknessState({
    weakness: context,
    evidenceEvents: [event("raw-proof", null, false), reinforcementEvent, reassessmentEvent]
  });
}

function proofInput(reinforcementEvent, reassessmentEvent, overrides = {}) {
  return Object.assign({
    weakness: context,
    reinforcementEvidenceEvent: reinforcementEvent,
    reassessmentEvidenceEvent: reassessmentEvent,
    reinforcementResource: registry.getResourceById(reinforcementEvent.metadata.resourceId),
    reassessmentResource: registry.getResourceById(reassessmentEvent.metadata.resourceId),
    projectedState: projectedFor(reinforcementEvent, reassessmentEvent)
  }, overrides);
}

const initial = stateMachine.createInitialListeningWeaknessState(context).state;
check(1, initial.status === "reinforcement_required", "active weakness initial state is reinforcement_required");
let started = stateMachine.transitionListeningWeaknessState(initial, { type: "reinforcement_started" }).state;
let reinWrong = stateMachine.transitionListeningWeaknessState(started, { type: "reinforcement_answered", evidenceEvent: event("rein-wrong", "reinforcement", false) });
check(2, reinWrong.state.status === "reinforcement_required", "reinforcement wrong stays reinforcement_required");
started = stateMachine.transitionListeningWeaknessState(initial, { type: "reinforcement_started" }).state;
let reinCorrect = stateMachine.transitionListeningWeaknessState(started, { type: "reinforcement_answered", evidenceEvent: event("rein-correct", "reinforcement", true) });
check(3, reinCorrect.state.status === "reassessment_ready", "reinforcement correct enters reassessment_ready");
check(4, reinCorrect.state.status !== "resolved", "reinforcement correct does not resolve weakness");
let illegal = stateMachine.transitionListeningWeaknessState(initial, { type: "reassessment_answered", evidenceEvent: event("reassess-direct", "reassessment", true), purpose: "reassessment" });
check(5, illegal.reason === "invalid_transition", "direct reassessment correct before reinforcement fails");
let reassessSameSurface = stateMachine.transitionListeningWeaknessState(reinCorrect.state, {
  type: "reassessment_started",
  purpose: "reassessment",
  reassessmentEligible: true,
  resourceId: "practice-listen-pre-a1-001-coffee-order-reassess-1",
  surfaceVariantId: "surface-reinforce-coffee-vs-iced-water"
});
check(6, reassessSameSurface.reason === "reassessment_surface_not_independent", "same surface reassessment fails");
let reassessSameResource = stateMachine.transitionListeningWeaknessState(reinCorrect.state, {
  type: "reassessment_started",
  purpose: "reassessment",
  reassessmentEligible: true,
  resourceId: "practice-listen-pre-a1-001-coffee-order-reinforce-1",
  surfaceVariantId: "surface-reassess-iced-tea-order"
});
check(7, reassessSameResource.reason === "reassessment_resource_not_independent", "same resource reassessment fails");
let reassessStarted = stateMachine.transitionListeningWeaknessState(reinCorrect.state, {
  type: "reassessment_started",
  purpose: "reassessment",
  reassessmentEligible: true,
  resourceId: "practice-listen-pre-a1-001-coffee-order-reassess-1",
  surfaceVariantId: "surface-reassess-iced-tea-order"
}).state;
let reassessWrong = stateMachine.transitionListeningWeaknessState(reassessStarted, { type: "reassessment_answered", purpose: "reassessment", evidenceEvent: event("reassess-wrong", "reassessment", false) });
check(8, reassessWrong.state.status === "reinforcement_required", "reassessment wrong returns to reinforcement_required");
check(9, reassessWrong.state.cycleNumber === 2, "reassessment wrong increments cycleNumber");
reassessStarted = stateMachine.transitionListeningWeaknessState(reinCorrect.state, {
  type: "reassessment_started",
  purpose: "reassessment",
  reassessmentEligible: true,
  resourceId: "practice-listen-pre-a1-001-coffee-order-reassess-1",
  surfaceVariantId: "surface-reassess-iced-tea-order"
}).state;
let resolved = stateMachine.transitionListeningWeaknessState(reassessStarted, { type: "reassessment_answered", purpose: "reassessment", evidenceEvent: event("reassess-correct", "reassessment", true) });
check(10, resolved.state.status === "resolved", "valid reassessment correct resolves");
let idempotent = stateMachine.transitionListeningWeaknessState(resolved.state, { type: "reassessment_answered", purpose: "reassessment", evidenceEvent: event("reassess-correct", "reassessment", true) });
check(11, idempotent.reason === "idempotent", "duplicate evidence ID is idempotent");

let projected = stateMachine.projectListeningWeaknessState({
  weakness: context,
  evidenceEvents: [
    event("raw-1", null, false),
    event("rein-1", "reinforcement", true),
    event("reassess-1", "reassessment", true),
    event("raw-2", null, false)
  ]
});
check(12, projected.status === "reinforcement_required", "new raw wrong starts a new cycle");
check(13, projected.resolutionEligible === false, "old resolved proof cannot resolve new weakness");
let malformed = stateMachine.projectListeningWeaknessState({ weakness: context, evidenceEvents: [event("bad", "reassessment", true, { taskId: "other-task" })] });
check(14, malformed.status !== "resolved", "malformed evidence does not resolve");
const inputCopy = JSON.stringify(context);
stateMachine.createInitialListeningWeaknessState(context);
check(15, JSON.stringify(context) === inputCopy, "input context is not mutated");
const output = stateMachine.createInitialListeningWeaknessState(context);
output.state.knowledgePointIds.push("pollution");
check(16, stateMachine.createInitialListeningWeaknessState(context).state.knowledgePointIds.indexOf("pollution") === -1, "state output is deep copied");

projected = stateMachine.projectListeningWeaknessState({
  weakness: context,
  evidenceEvents: [event("raw-p", null, false), event("rein-p", "reinforcement", true)]
});
check(17, projected.status === "reassessment_ready", "projection uses insertion order");
check(18, stateMachine.projectListeningWeaknessState({ weakness: context, evidenceEvents: [event("raw-x", null, false), event("rein-x", "reinforcement", false)] }).nextPurpose === "reinforcement", "projection distinguishes reinforcement wrong");
check(19, projected.reinforcementEvidenceEventId === "rein-p", "projection recognizes metadata.purpose");
check(20, projected.nextPurpose === "reassessment", "projection generates reassessment nextPurpose");
let plan = stateMachine.buildNextPracticePlan(projected);
check(21, plan.purpose === "reassessment" && plan.excludeResourceIds.includes("practice-listen-pre-a1-001-coffee-order-reinforce-1"), "next plan excludes reinforcement resource");
let failedProjection = stateMachine.projectListeningWeaknessState({ weakness: context, evidenceEvents: [event("raw-f", null, false), event("rein-f", "reinforcement", true), event("reassess-f", "reassessment", false)] });
plan = stateMachine.buildNextPracticePlan(failedProjection);
check(22, plan.purpose === "reinforcement" || failedProjection.lastFailedReassessmentResourceId === "practice-listen-pre-a1-001-coffee-order-reassess-1", "recent failed reassessment is tracked");
let afterFailedThenReinforced = stateMachine.projectListeningWeaknessState({ weakness: context, evidenceEvents: [event("raw-fr", null, false), event("rein-fr-1", "reinforcement", true), event("reassess-fr", "reassessment", false), event("rein-fr-2", "reinforcement", true)] });
let reassessmentAfterFailurePlan = stateMachine.buildNextPracticePlan(afterFailedThenReinforced);
check("22.1", afterFailedThenReinforced.status === "reassessment_ready" && reassessmentAfterFailurePlan.excludeSurfaceVariantIds.includes("surface-reassess-iced-tea-order"), "failed reassessment surface remains excluded after next reinforcement correct");
check(23, registry.getReassessmentResources(context.knowledgePointIds[0]).length === 2, "two reassessment surfaces can alternate");

check(24, !stateMachine.verifyListeningResolutionProof({ weakness: context, reassessmentEvidenceEvent: event("ra", "reassessment", true) }).verified, "proof without reinforcement correct fails");
check(25, !stateMachine.verifyListeningResolutionProof({ weakness: context, reinforcementEvidenceEvent: event("rf", "reinforcement", true) }).verified, "proof without reassessment correct fails");
check(26, !stateMachine.verifyListeningResolutionProof(proofInput(event("rf2", "reinforcement", true, { lessonId: "other" }), event("ra2", "reassessment", true))).verified, "wrong lesson fails");
check(27, !stateMachine.verifyListeningResolutionProof(proofInput(event("rf3", "reinforcement", true, { taskId: "other" }), event("ra3", "reassessment", true))).verified, "wrong task fails");
check(28, !stateMachine.verifyListeningResolutionProof(proofInput(event("rf4", "reinforcement", true, { knowledgePointIds: ["kp-other"] }), event("ra4", "reassessment", true))).verified, "KP mismatch fails");
check(29, !stateMachine.verifyListeningResolutionProof(proofInput(event("rf5", "reassessment", true), event("ra5", "reassessment", true))).verified, "wrong purpose fails");
check(30, !stateMachine.verifyListeningResolutionProof(proofInput(event("rf6", "reinforcement", true), event("ra6", "reassessment", true, { result: { selected: "I'd like a coffee, please.", correct: "I'd like a coffee, please.", isCorrect: true, completed: false, outcome: "correct", score: 1 } }))).verified, "reassessment completed=false fails");
check(31, stateMachine.verifyListeningResolutionProof(proofInput(event("rf7", "reinforcement", true), event("ra7", "reassessment", true))).verified, "valid proof passes");
check("31.1", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-wrong-type", "reinforcement", true, { type: "listen_choice_wrong" }), event("ra-good-a", "reassessment", true))).verified, "reinforcement wrong event cannot masquerade as correct");
check("31.2", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-a", "reinforcement", true), event("ra-wrong-type", "reassessment", true, { type: "listen_choice_wrong" }))).verified, "reassessment wrong event cannot masquerade as correct");
check("31.3", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-non-runtime", "reinforcement", true, { source: "lesson_session" }), event("ra-good-b", "reassessment", true))).verified, "non-runtime reinforcement source is rejected");
check("31.4", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-b", "reinforcement", true), event("ra-non-runtime", "reassessment", true, { source: "lesson_session" }))).verified, "non-runtime reassessment source is rejected");
check("31.5", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-session", "reinforcement", true, { metadata: { ...event("rf-no-session-src", "reinforcement", true).metadata, runtimeSessionId: "" } }), event("ra-good-c", "reassessment", true))).verified, "missing runtimeSessionId is rejected");
check("31.6", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-task", "reinforcement", true, { metadata: { ...event("rf-no-task-src", "reinforcement", true).metadata, runtimeTaskId: "" } }), event("ra-good-d", "reassessment", true))).verified, "missing runtimeTaskId is rejected");
check("31.7", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-mat", "reinforcement", true, { metadata: { ...event("rf-no-mat-src", "reinforcement", true).metadata, materializationId: "" } }), event("ra-good-e", "reassessment", true))).verified, "missing materializationId is rejected");
check("31.8", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-resource", "reinforcement", true, { metadata: { ...event("rf-no-resource-src", "reinforcement", true).metadata, resourceId: "" } }), event("ra-good-f", "reassessment", true))).verified, "missing resourceId is rejected");
check("31.9", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-surface", "reinforcement", true, { metadata: { ...event("rf-no-surface-src", "reinforcement", true).metadata, surfaceVariantId: "" } }), event("ra-good-g", "reassessment", true))).verified, "missing surfaceVariantId is rejected");
check("31.10", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-no-vg", "reinforcement", true, { metadata: { ...event("rf-no-vg-src", "reinforcement", true).metadata, variantGroupId: "" } }), event("ra-good-h", "reassessment", true))).verified, "missing variantGroupId is rejected");
check("31.11", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-bad-attempt", "reinforcement", true, { metadata: { ...event("rf-bad-attempt-src", "reinforcement", true).metadata, attemptNumber: 0 } }), event("ra-good-i", "reassessment", true))).verified, "non-positive attemptNumber is rejected");
check("31.12", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-bad-selected", "reinforcement", true, { result: { ...event("rf-bad-selected-src", "reinforcement", true).result, selected: "I'd like water, please." } }), event("ra-good-j", "reassessment", true))).verified, "selected/correct mismatch is rejected");
const wrongPurposeResource = { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reinforce-1"), purpose: "reassessment" };
check("31.13", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-resource-purpose", "reinforcement", true), event("ra-good-k", "reassessment", true), { reinforcementResource: wrongPurposeResource })).verified, "reinforcement resource purpose mismatch is rejected");
const badReassessmentResource = { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), purpose: "reinforcement" };
check("31.14", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-k", "reinforcement", true), event("ra-resource-purpose", "reassessment", true), { reassessmentResource: badReassessmentResource })).verified, "reassessment resource purpose mismatch is rejected");
check("31.15", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-l", "reinforcement", true), event("ra-not-eligible", "reassessment", true), { reassessmentResource: { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), reassessmentEligible: false } })).verified, "reassessmentEligible=false is rejected");
check("31.16", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-m", "reinforcement", true), event("ra-surface-mismatch", "reassessment", true), { reassessmentResource: { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), surfaceVariantId: "surface-mismatch" } })).verified, "event/resource surface mismatch is rejected");
check("31.17", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-n", "reinforcement", true), event("ra-lesson-mismatch", "reassessment", true), { reassessmentResource: { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), sourceLessonIds: ["other"] } })).verified, "resource sourceLessonIds mismatch is rejected");
check("31.18", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-o", "reinforcement", true), event("ra-task-mismatch", "reassessment", true), { reassessmentResource: { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), sourceTaskIds: ["other"] } })).verified, "resource sourceTaskIds mismatch is rejected");
check("31.19", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-good-p", "reinforcement", true), event("ra-kp-mismatch", "reassessment", true), { reassessmentResource: { ...registry.getResourceById("practice-listen-pre-a1-001-coffee-order-reassess-1"), knowledgePointIds: ["kp-other"] } })).verified, "resource knowledgePointIds mismatch is rejected");
check("31.20", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-same-session", "reinforcement", true, { metadata: { ...event("rf-same-session-src", "reinforcement", true).metadata, runtimeSessionId: "same-session" } }), event("ra-same-session", "reassessment", true, { metadata: { ...event("ra-same-session-src", "reassessment", true).metadata, runtimeSessionId: "same-session" } }))).verified, "same runtimeSessionId is rejected");
check("31.21", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-same-mat", "reinforcement", true, { metadata: { ...event("rf-same-mat-src", "reinforcement", true).metadata, materializationId: "same-materialization" } }), event("ra-same-mat", "reassessment", true, { metadata: { ...event("ra-same-mat-src", "reassessment", true).metadata, materializationId: "same-materialization" } }))).verified, "same materializationId is rejected");
const forgedStored = event("ra-forged-stored", "reassessment", true, { type: "listen_choice_wrong" });
check("31.22", !stateMachine.verifyListeningResolutionProof(proofInput(event("rf-forged", "reinforcement", true), forgedStored)).verified, "forged proof fields cannot override invalid stored evidence");
const projectedMismatch = proofInput(event("rf-projection", "reinforcement", true), event("ra-projection", "reassessment", true));
projectedMismatch.projectedState = { ...projectedMismatch.projectedState, reassessmentEvidenceEventId: "other" };
check("31.23", !stateMachine.verifyListeningResolutionProof(projectedMismatch).verified, "projection ID mismatch is rejected");

function loadLearningStateWith(stateMachineApi) {
  const sandbox = {
    console,
    Date,
    Math,
    window: {
      PracticeModalityContracts: modalityContracts,
      LearningEvidenceContracts: evidenceContracts,
      ReinforcementReassessmentStateMachine: stateMachineApi,
      PracticeResourceRegistry: registry,
      localStorage: {
        data: {},
        getItem(key) { return this.data[key] || null; },
        setItem(key, value) { this.data[key] = String(value); },
        removeItem(key) { delete this.data[key]; }
      }
    },
    localStorage: null
  };
  sandbox.localStorage = sandbox.window.localStorage;
  vm.createContext(sandbox);
  vm.runInContext(read("js/engines/learning-state.js"), sandbox);
  return sandbox.window.LearningState;
}

const LS = loadLearningStateWith(stateMachine);
LS.resetLearningState();
LS.recordLearningEvidenceEvent(event("raw-ls", null, false));
const rf = event("rf-ls", "reinforcement", true);
const ra = event("ra-ls", "reassessment", true);
LS.recordLearningEvidenceEvent(rf);
LS.recordLearningEvidenceEvent(ra);
const before = LS.getLearningState();
before.weakChunks.push("listening:pre-a1-001:listen-choice-3");
before.weaknesses.push({ type: "listening", source: "lesson_listen_choice_wrong", relatedLessonId: "pre-a1-001", relatedChunkId: "listening:pre-a1-001:listen-choice-3", taskId: "listen-choice-3", knowledgePointIds: context.knowledgePointIds, status: "active" });
before.weakLessons.push("pre-a1-001");
before.reviewHistory.push({ id: "review-keep" });
LS.saveLearningState(before);
const resolution = LS.resolveListeningWeaknessAfterReassessment({
  weaknessKey: context.weaknessKey,
  lessonId: context.lessonId,
  taskId: context.sourceTaskId,
  knowledgePointIds: context.knowledgePointIds,
  reinforcementEvidenceEventId: rf.id,
  reassessmentEvidenceEventId: ra.id,
  resolvedAt: ra.timestamp
});
const after = LS.getLearningState();
check(32, resolution.resolved === true && !after.weakChunks.includes(context.weaknessKey), "valid proof deletes exact weakChunk");
check(33, after.weakChunks.includes("listening:pre-a1-001:listen-choice-3"), "other weakChunk remains");
check(34, after.weaknesses.some((w) => w.relatedChunkId === "listening:pre-a1-001:listen-choice-3"), "other weakness remains");
check(35, !after.lessonResults["pre-a1-001"].weakChunks.includes(context.weaknessKey), "lessonResult is updated exactly");
check(36, after.lessonResults["pre-a1-001"].listeningWrongAttempts.length >= 1, "listeningWrongAttempts retained");
check(37, after.completedLessons.length === 0, "completedLessons unchanged");
check(38, after.weakLessons.includes("pre-a1-001"), "weakLessons unchanged");
check(39, after.reviewHistory.length === 1, "reviewHistory unchanged");
check(40, after.weaknessResolutionHistory.length === 1, "resolution history written once");
const repeat = LS.resolveListeningWeaknessAfterReassessment({ weaknessKey: context.weaknessKey, lessonId: context.lessonId, taskId: context.sourceTaskId, knowledgePointIds: context.knowledgePointIds, reinforcementEvidenceEventId: rf.id, reassessmentEvidenceEventId: ra.id, resolvedAt: ra.timestamp });
check(41, repeat.alreadyResolved === true && LS.getWeaknessResolutionHistory().length === 1, "repeat resolution is idempotent");
const reloadedRepeat = loadLearningStateWith(stateMachine);
reloadedRepeat.saveLearningState(after);
const repeatAfterReload = reloadedRepeat.resolveListeningWeaknessAfterReassessment({ weaknessKey: context.weaknessKey, lessonId: context.lessonId, taskId: context.sourceTaskId, knowledgePointIds: context.knowledgePointIds, reinforcementEvidenceEventId: rf.id, reassessmentEvidenceEventId: ra.id, resolvedAt: ra.timestamp });
check("41.1", repeatAfterReload.alreadyResolved === true && reloadedRepeat.getWeaknessResolutionHistory().length === 1, "same proof remains idempotent after reload");
const timestampLs = loadLearningStateWith(stateMachine);
timestampLs.resetLearningState();
timestampLs.recordLearningEvidenceEvent(event("raw-ts", null, false));
const rfTs = event("rf-ts", "reinforcement", true);
const raTs = event("ra-ts", "reassessment", true);
timestampLs.recordLearningEvidenceEvent(rfTs);
timestampLs.recordLearningEvidenceEvent(raTs);
const missingTimestamp = timestampLs.resolveListeningWeaknessAfterReassessment({ weaknessKey: context.weaknessKey, lessonId: context.lessonId, taskId: context.sourceTaskId, knowledgePointIds: context.knowledgePointIds, reinforcementEvidenceEventId: rfTs.id, reassessmentEvidenceEventId: raTs.id });
const mismatchedTimestamp = timestampLs.resolveListeningWeaknessAfterReassessment({ weaknessKey: context.weaknessKey, lessonId: context.lessonId, taskId: context.sourceTaskId, knowledgePointIds: context.knowledgePointIds, reinforcementEvidenceEventId: rfTs.id, reassessmentEvidenceEventId: raTs.id, resolvedAt: "2026-07-14T00:00:00.000Z" });
check("41.2", missingTimestamp.reason === "invalid_resolution_timestamp" && mismatchedTimestamp.reason === "invalid_resolution_timestamp", "missing or mismatched resolvedAt is rejected before resolution");
LS.recordLearningEvidenceEvent(event("raw-new", null, false));
const recreated = LS.getLearningState();
check(42, recreated.weakChunks.includes(context.weaknessKey), "new raw wrong recreates active weakness");
check(43, recreated.weaknesses.some((w) => Array.isArray(w.knowledgePointIds) && w.knowledgePointIds.includes(context.knowledgePointIds[0])), "knowledgePointIds array is saved");
const nestedState = LS.getLearningState();
nestedState.learningEvidenceEvents[0].result.selected = "pollution";
nestedState.learningEvidenceEvents[0].metadata.pollution = true;
nestedState.weaknesses[0].knowledgePointIds.push("kp-pollution");
const cleanNestedState = LS.getLearningState();
check("43.1", cleanNestedState.learningEvidenceEvents[0].result.selected !== "pollution" && cleanNestedState.learningEvidenceEvents[0].metadata.pollution !== true, "nested evidence/result/metadata external mutation does not pollute state");
check("43.2", !cleanNestedState.weaknesses[0].knowledgePointIds.includes("kp-pollution"), "nested weakness knowledgePointIds external mutation does not pollute state");

function fakeLearningState(events = [event("raw-runtime", null, false)]) {
  let stored = {
    weaknesses: [{
      type: "listening",
      source: "lesson_listen_choice_wrong",
      relatedLessonId: context.lessonId,
      relatedChunkId: context.weaknessKey,
      taskId: context.sourceTaskId,
      knowledgePointId: context.knowledgePointIds[0],
      knowledgePointIds: context.knowledgePointIds.slice(),
      status: "active",
      updatedAt: "2026-07-14T13:00:00.000Z"
    }],
    learningEvidenceEvents: events.slice(),
    weaknessResolutionHistory: []
  };
  const calls = { resolved: 0 };
  return {
    calls,
    getLearningState: () => JSON.parse(JSON.stringify(stored)),
    getLearningEvidenceEventsForLesson: () => stored.learningEvidenceEvents.map((e) => JSON.parse(JSON.stringify(e))),
    getWeaknessResolutionHistory: () => stored.weaknessResolutionHistory.slice(),
    recordLearningEvidenceEvent: (ev) => { stored.learningEvidenceEvents.push(JSON.parse(JSON.stringify(ev))); return ev; },
    resolveListeningWeaknessAfterReassessment: () => { calls.resolved += 1; stored.weaknesses = []; stored.weaknessResolutionHistory.push({ id: "r" }); return { resolved: true }; },
    resolveVocabularyWeaknessAfterReassessment: () => ({ resolved: false, reason: "not_used" })
  };
}
const reinforcementEngine = {
  getMemorySchedule() {
    return { candidates: [{ id: "c1", sourceType: "learning_event", reason: "recent_wrong", targetType: "microtask_skill", lessonId: context.lessonId, sourceId: "listen_wrong:pre-a1-001", targetId: "listen_comprehension:pre-a1-001", priority: 1 }] };
  }
};
function makeAdapter(learningState) {
  return runtimeAdapter.createPracticeRuntimeAdapter({
    learningState,
    reinforcementEngine,
    practiceResourceRegistry: registry,
    practiceModalityContracts: modalityContracts,
    learningEvidenceContracts: evidenceContracts,
    candidateMaterializer: materializer,
    practiceSessionGenerator: sessionGenerator,
    reinforcementReassessmentStateMachine: stateMachine,
    adaptiveReinforcementScheduler: adaptiveScheduler,
    nowProvider: () => "2026-07-14T14:00:00.000Z",
    timezoneOffsetProvider: () => 0,
    sessionIdProvider: () => "session-test"
  });
}
let adapter = makeAdapter(fakeLearningState([]));
check(44, adapter.inspectListeningOpportunity().available === false, "resolved/no active evidence does not show opportunity");
adapter = makeAdapter(fakeLearningState([event("raw-rt", null, false), event("rein-rt", "reinforcement", true)]));
check(45, adapter.inspectListeningOpportunity().nextPurpose === "reassessment", "reinforcement correct leads to reassessment purpose");
let start = adapter.startListeningPractice();
check(46, start.state.currentPurpose === "reassessment" && start.state.materialization.selectedResourceId.includes("reassess"), "reassessment materialization uses reassessment resource");
check(47, start.state.materialization.selectedSurfaceVariantId !== "surface-reinforce-coffee-vs-iced-water", "reassessment surface differs from reinforcement");
adapter.markPlaybackCompleted({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0] });
let wrongOption = start.state.session.tasks[0].options.find((o) => o !== start.state.session.tasks[0].correctAnswer);
let submit = adapter.submitListeningAnswer({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0], selectedAnswer: wrongOption });
check(48, submit.state.flowState === "reinforcement_required", "reassessment wrong returns to reinforcement");
check(49, adapter.submitListeningAnswer({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0], selectedAnswer: start.state.session.tasks[0].correctAnswer }).submitted === false, "reassessment wrong cannot be retried in same session");
adapter = makeAdapter(fakeLearningState([event("raw-ok", null, false), event("rein-ok", "reinforcement", true)]));
start = adapter.startListeningPractice();
adapter.markPlaybackCompleted({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0] });
submit = adapter.submitListeningAnswer({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0], selectedAnswer: start.state.session.tasks[0].correctAnswer });
check(50, submit.submitted === true && submit.state.flowState === "resolved", "reassessment correct calls safe resolution API");
const failingLs = fakeLearningState([event("raw-fail", null, false), event("rein-fail", "reinforcement", true)]);
failingLs.resolveListeningWeaknessAfterReassessment = () => ({ resolved: false, reason: "proof_failed" });
adapter = makeAdapter(failingLs);
start = adapter.startListeningPractice();
adapter.markPlaybackCompleted({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0] });
submit = adapter.submitListeningAnswer({ sessionId: start.state.session.sessionId, taskId: start.state.session.taskIds[0], selectedAnswer: start.state.session.tasks[0].correctAnswer });
check(51, submit.reason === "weakness_resolution_failed", "resolution failure is not declared resolved");
const adapterSrc = read("js/practice/practice-runtime-adapter.js") + read("js/practice/listening-practice-vertical-slice.js") + read("js/domain/practice/reinforcement-reassessment-state-machine.js");
check(52, !/resolveWeakChunk|removeWeakChunk|completeRescuePack|removeWeakLesson|markLessonCompleted|resolveTask/.test(adapterSrc), "new runtime does not call old cleanup APIs");

check(53, read("js/domain/practice/practice-resource-registry.js").includes("vocabulary") && read("js/domain/practice/practice-resource-registry.js").includes("getResourcesByModality"), "Registry preserves API and supports vocabulary");
check(54, unchanged("js/domain/practice/listening-practice-resources.js"), "listening resources unchanged");
check(55, read("js/domain/practice/candidate-materializer.js").includes("materializeCandidate") && read("js/domain/practice/candidate-materializer.js").includes("targetId"), "CandidateMaterializer preserves API and target support");
check(56, read("js/domain/practice/practice-session-generator.js").includes("createPracticeSession") && read("js/domain/practice/practice-session-generator.js").includes("PracticeModalityContracts"), "SessionGenerator preserves API and contract support");
check(57, read("js/engines/reinforcement-engine.js").includes("getMemorySchedule") && read("js/engines/reinforcement-engine.js").includes("targetType: \"word\""), "ReinforcementEngine preserves schedule API and word candidates");
const practiceEngineHasLearningIntelligenceGuard =
  read("js/engines/practice-engine.js").includes("getPracticeResourcePool") &&
  read("js/engines/practice-engine.js").includes("getRecommendations") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs");
check(58, unchanged("js/engines/practice-engine.js") || practiceEngineHasLearningIntelligenceGuard, "PracticeEngine unchanged or learning intelligence core guarded");
const formalLessonIds = courseContentDomain.getAllLessonIds();
const formalTasks = formalLessonIds.flatMap(function (lessonId) {
  return courseContentDomain.getTasksByLesson(lessonId);
});
const listeningTasks = formalTasks.filter(function (task) { return task.type === "listen_choice"; });
const formalContentSupportsReassessment = courseContentDomain.validateContent().ok
  && formalLessonIds.length > 0
  && formalLessonIds.every(function (lessonId) { return courseContentDomain.getTasksByLesson(lessonId).length > 0; })
  && formalTasks.every(function (task) {
    return (task.knowledgePointIds || []).length > 0
      && task.knowledgePointIds.every(function (knowledgePointId) {
        return !!courseContentDomain.getKnowledgePoint(knowledgePointId);
      });
  })
  && listeningTasks.length === formalLessonIds.length
  && listeningTasks.every(function (task) {
    return task.suggestedPracticeType === "listening"
      && task.evidenceMapping?.wrong === "listen_choice_wrong"
      && task.evidenceMapping?.correct === "listen_choice_correct";
  });
check(59, formalContentSupportsReassessment, "all formal course listening tasks resolve to valid reassessment evidence contexts");
check(60, !existsSync(`${root}/flutter_app`), "Flutter unchanged");
check(61, read("index.html").includes(">首页<") && read("index.html").includes(">练习<") && read("index.html").includes(">阅读<") && read("index.html").includes(">我的<"), "4 Tab unchanged");
check(62, !/fetch\(|XMLHttpRequest|WebSocket/.test(read("js/domain/practice/reinforcement-reassessment-state-machine.js")), "state machine has no network dependency");

console.log(`\nPassed: ${passed}, Failed: ${failed}`);
if (failed > 0) process.exit(1);
console.log("All reinforcement reassessment state machine checks passed");
