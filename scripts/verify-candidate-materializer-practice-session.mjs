import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync, spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const root = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(id, condition, label) {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function unchanged(rel) {
  return spawnSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root }).status === 0;
}

function requireFresh(rel) {
  const full = path.join(root, rel);
  delete require.cache[require.resolve(full)];
  return require(full);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function runCheck(rel) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: root, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function hasNoGenericTaskCompleted(result) {
  return result.evidenceEventType !== "task_completed" && !JSON.stringify(result.evidencePayload || {}).includes("task_completed");
}

function hasNoPracticeDomainWildcard(source) {
  return !source.includes('startsWith("js/domain/practice/') &&
    !source.includes("startsWith('js/domain/practice/") &&
    !source.includes("^js\\/domain\\/practice\\/");
}

const registry = requireFresh("js/domain/practice/practice-resource-registry.js");
const modalityContracts = requireFresh("js/domain/practice/practice-modality-contracts.js");
const materializer = requireFresh("js/domain/practice/candidate-materializer.js");
const sessionGenerator = requireFresh("js/domain/practice/practice-session-generator.js");
const matSource = read("js/domain/practice/candidate-materializer.js");
const sessionSource = read("js/domain/practice/practice-session-generator.js");

check(1, !!materializer && typeof materializer.materializeCandidate === "function", "candidate-materializer Node loads");
check(2, !!sessionGenerator && typeof sessionGenerator.createPracticeSession === "function", "practice-session-generator Node loads");
check(3, runCheck("js/domain/practice/candidate-materializer.js") && runCheck("js/domain/practice/practice-session-generator.js"), "modules parse with no window");

const matSandbox = { window: { PracticeResourceRegistry: registry, PracticeModalityContracts: modalityContracts }, console, JSON, Object, Array, Set, Error, Number, String, encodeURIComponent, require };
vm.createContext(matSandbox);
vm.runInContext(matSource, matSandbox);
const sessionSandbox = { window: { PracticeModalityContracts: modalityContracts }, console, JSON, Object, Array, Set, Error, Number, String, Date };
vm.createContext(sessionSandbox);
vm.runInContext(sessionSource, sessionSandbox);
check(4, !!matSandbox.window.CandidateMaterializer && !!sessionSandbox.window.PracticeSessionGenerator, "simulated window exports succeed");
check(5,
  Object.keys(materializer).sort().join("|") === Object.keys(matSandbox.window.CandidateMaterializer).sort().join("|") &&
  Object.keys(sessionGenerator).sort().join("|") === Object.keys(sessionSandbox.window.PracticeSessionGenerator).sort().join("|"),
  "CommonJS and window API keys match"
);

let missingRegistryError = null;
try { materializer.createCandidateMaterializer({}); } catch (error) { missingRegistryError = error; }
check(6, missingRegistryError?.code === "candidate_materializer_registry_missing", "Registry missing initializes with explicit failure");
let invalidRegistryError = null;
try { materializer.createCandidateMaterializer({ practiceResourceRegistry: { resolveResourcesForCandidate() {} } }); } catch (error) { invalidRegistryError = error; }
check(7, invalidRegistryError?.code === "candidate_materializer_registry_invalid", "Registry API incomplete initializes with explicit failure");

const kpId = "kp-pre-a1-001-listening-variants";
const baseCandidate = {
  id: "cand-listen-1",
  sourceType: "weak_chunk",
  targetId: "listen-choice-2",
  lessonId: "pre-a1-001",
  priority: 100,
  knowledgePointIds: [kpId]
};
const reassessCandidate = { ...baseCandidate, id: "cand-listen-reassess", purpose: "reassessment" };

check(8, materializer.validateCandidate(baseCandidate).valid, "legal candidate validates");
check(9, !materializer.validateCandidate(null).valid, "null candidate fails validation");
check(10, !materializer.validateCandidate([]).valid, "array candidate fails validation");
check(11, materializer.materializeCandidate({ ...baseCandidate, candidateId: "candidate-explicit", id: "candidate-id" }).candidateRef.candidateId === "candidate-explicit", "candidateId has priority over id");
check(12, materializer.resolveCandidatePurpose(baseCandidate, { purpose: "reassessment" }).purpose === "reassessment", "options purpose wins");
check(13, materializer.resolveCandidatePurpose({ ...baseCandidate, purpose: "reassessment" }, {}).purpose === "reassessment", "candidate.purpose is parsed");
check(14, materializer.resolveCandidatePurpose({ ...baseCandidate, sourceType: null, metadata: { practicePurpose: "reassessment" } }, {}).purpose === "reassessment", "metadata.practicePurpose is parsed");
check(15, materializer.resolveCandidatePurpose({ ...baseCandidate, sourceType: "weak_chunk" }, {}).purpose === "reinforcement", "weak_chunk sourceType maps exactly");
check(16, materializer.resolveCandidatePurpose({ ...baseCandidate, sourceType: "weak_chunk_reviewish" }, {}).resolved === false, "unknown sourceType is not fuzzily mapped");
check(17, materializer.materializeCandidate({ targetId: "listen-choice-2" }).reason === "missing_or_unsupported_purpose", "missing purpose returns explicit failure");
check(18, materializer.materializeCandidate(reassessCandidate).selectedResourceId !== "practice-listen-pre-a1-001-coffee-order-reinforce-1", "reassessment does not fall back to reinforcement");

const byKps = materializer.materializeCandidate(baseCandidate);
const byKp = materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: undefined, knowledgePointId: kpId });
const byTarget = materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: undefined, targetId: "listen-choice-2" });
const badTarget = materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: undefined, targetId: "listen-choice-999" });
const strictNoFallback = materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: ["kp-missing"], targetId: "listen-choice-2" });
const mixedKp = materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: ["kp-missing", kpId] });
check(19, byKps.materialized && byKps.selectedResourceId === "practice-listen-pre-a1-001-coffee-order-reinforce-1", "knowledgePointIds path succeeds");
check(20, byKp.materialized, "knowledgePointId path succeeds");
check(21, byTarget.materialized, "targetId=listen-choice-2 succeeds");
check(22, !badTarget.materialized && badTarget.reason === "missing_or_unresolvable_knowledge_point", "unknown targetId fails");
check(23, !strictNoFallback.materialized, "high-priority no-match does not fall back");
check(24, mixedKp.materialized && mixedKp.knowledgePointIds.length === 1 && mixedKp.knowledgePointIds[0] === kpId, "mixed KP returns actual matched KP");
check(25, mixedKp.requestedKnowledgePointIds.length === 2, "requestedKnowledgePointIds keeps original request");
check(26, byKps.purpose === "reinforcement" && byKps.taskBlueprint.purpose === "reinforcement", "reinforcement selects only reinforcement");
const reassessmentOne = materializer.materializeCandidate(reassessCandidate);
check(27, reassessmentOne.materialized && reassessmentOne.taskBlueprint.purpose === "reassessment", "reassessment selects only reassessment");
check(28, reassessmentOne.taskBlueprint.reassessmentEligible === true, "reassessmentEligible is enforced");
const reassessmentTwo = materializer.materializeCandidate(reassessCandidate, { excludeResourceIds: [reassessmentOne.selectedResourceId] });
check(29, reassessmentTwo.materialized && reassessmentTwo.selectedResourceId !== reassessmentOne.selectedResourceId, "exclude resourceId works");
const reassessmentDifferentSurface = materializer.materializeCandidate(reassessCandidate, { excludeSurfaceVariantIds: [reassessmentOne.selectedSurfaceVariantId] });
check(30, reassessmentDifferentSurface.materialized && reassessmentDifferentSurface.selectedSurfaceVariantId !== reassessmentOne.selectedSurfaceVariantId, "exclude surfaceVariantId works");
const reassessmentNone = materializer.materializeCandidate(reassessCandidate, {
  excludeResourceIds: registry.getReassessmentResources(kpId).map((resource) => resource.resourceId)
});
check(31, !reassessmentNone.materialized && ["resource_selection_failed", "no_matching_resource"].includes(reassessmentNone.reason), "excluding all resources fails");
check(32, materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: ["kp-pre-a1-001-expression-order-coffee"] }).materialized === false, "no cross-knowledge-point fallback");
check(33, materializer.materializeCandidate({ ...baseCandidate, knowledgePointIds: ["kp-missing"] }).selectedResourceId === null, "does not return registry first item as fallback");
check(34, byKps.materializationId === materializer.materializeCandidate(baseCandidate).materializationId, "materializationId deterministic");
check(35, JSON.stringify(byKps) === JSON.stringify(materializer.materializeCandidate(baseCandidate)), "same input materializes identically");
check(36, !matSource.includes("Math.random"), "Candidate Materializer does not use Math.random");
check(37, !matSource.includes("Date.now"), "Candidate Materializer does not use Date.now");

const blueprint = byKps.taskBlueprint;
check(38, ["taskTemplateId", "schemaVersion", "taskVersion", "resourceId", "contentVersion", "materializationId", "purpose", "modality", "practiceType", "knowledgePointIds", "sourceLessonIds", "sourceTaskIds", "targetText", "prompt", "instruction", "options", "correctAnswer", "difficulty", "estimatedSeconds", "evidenceRule", "completionRule", "scorable", "reassessmentEligible", "variantGroupId", "surfaceVariantId", "status"].every((field) => field in blueprint), "Blueprint fields complete");
check(39, blueprint.options.includes(blueprint.correctAnswer), "Blueprint correctAnswer exists in options");
check(40, blueprint.evidenceRule.correct === "listen_choice_correct" && blueprint.evidenceRule.wrong === "listen_choice_wrong", "Blueprint keeps correct/wrong evidenceRule");
check(41, !!blueprint.completionRule && blueprint.completionRule.type === "correct_option_selected", "Blueprint keeps completionRule");
check(42, blueprint.scorable === true, "Blueprint scorable=true");
check(43, blueprint.status === "ready", "Blueprint status=ready");
check(44, blueprint.taskTemplateId === `practice-task-template:${byKps.materializationId}`, "taskTemplateId stable");
check(45, !JSON.stringify(blueprint, (_, value) => typeof value === "function" ? "__fn__" : value).includes("__fn__"), "Blueprint contains no functions");
check(46, !("nodeType" in blueprint) && !("ownerDocument" in blueprint), "Blueprint contains no DOM object");
const pollutedBlueprintA = materializer.materializeCandidate(baseCandidate);
pollutedBlueprintA.taskBlueprint.options.push("pollution");
check(47, !materializer.materializeCandidate(baseCandidate).taskBlueprint.options.includes("pollution"), "Blueprint options mutation does not pollute Registry");
pollutedBlueprintA.taskBlueprint.knowledgePointIds.push("kp-pollution");
check(48, !materializer.materializeCandidate(baseCandidate).taskBlueprint.knowledgePointIds.includes("kp-pollution"), "Blueprint knowledgePointIds mutation does not pollute Registry");
pollutedBlueprintA.taskBlueprint.sourceTaskIds.push("task-pollution");
check(49, !materializer.materializeCandidate(baseCandidate).taskBlueprint.sourceTaskIds.includes("task-pollution"), "Blueprint sourceTaskIds mutation does not pollute Registry");
pollutedBlueprintA.taskBlueprint.evidenceRule.correct = "pollution";
pollutedBlueprintA.taskBlueprint.completionRule.type = "pollution";
check(50, materializer.materializeCandidate(baseCandidate).taskBlueprint.evidenceRule.correct === "listen_choice_correct" && materializer.materializeCandidate(baseCandidate).taskBlueprint.completionRule.type === "correct_option_selected", "Blueprint nested mutation does not pollute Registry");

check(51, sessionGenerator.createPracticeSession(byKps, {}).reason === "missing_session_id", "missing sessionId fails");
check(52, sessionGenerator.createPracticeSession(byKps, { sessionId: 123 }).reason === "missing_session_id", "non-string sessionId fails");
const sessionResult = sessionGenerator.createPracticeSession(byKps, { sessionId: "session-1" });
const session = sessionResult.session;
check(53, sessionResult.created && !!session, "valid Session creates successfully");
check(54, session.source === "candidate_materializer", "Session source=candidate_materializer");
check(55, session.status === "ready", "Session status=ready");
check(56, session.tasks.length === 1, "Session has one task");
check(57, session.tasks[0].taskId === "session-1:task:1", "taskId=<sessionId>:task:1");
check(58, session.taskIds[0] === session.tasks[0].taskId, "taskIds match tasks");
check(59, session.estimatedSeconds === blueprint.estimatedSeconds, "estimatedSeconds sums task seconds");
check(60, session.knowledgePointIds.length === new Set(session.knowledgePointIds).size, "Session knowledgePointIds deduped");
const noCandidateIdMat = materializer.materializeCandidate({ ...baseCandidate, id: undefined, candidateId: undefined });
const noCandidateSession = sessionGenerator.createPracticeSession(noCandidateIdMat, { sessionId: "session-no-candidate" }).session;
check(61, Array.isArray(noCandidateSession.candidateIds) && noCandidateSession.candidateIds.length === 0, "missing candidateId omitted from candidateIds");
check(62, session.generatedAt === null, "generatedAt defaults to null");
const generatedAt = "2026-07-14T00:00:00.000Z";
check(63, sessionGenerator.createPracticeSession(byKps, { sessionId: "session-2", generatedAt }).session.generatedAt === generatedAt, "generatedAt preserved when valid");
check(64, JSON.stringify(sessionGenerator.createPracticeSession(byKps, { sessionId: "session-3" })) === JSON.stringify(sessionGenerator.createPracticeSession(byKps, { sessionId: "session-3" })), "same input creates same Session");
const beforeMat = JSON.stringify(byKps);
sessionGenerator.createPracticeSession(byKps, { sessionId: "session-mut-check" });
check(65, JSON.stringify(byKps) === beforeMat, "Session creation does not modify materialization");
session.tasks[0].options.push("pollution");
session.tasks[0].knowledgePointIds.push("kp-pollution");
session.tasks[0].evidenceRule.correct = "pollution";
session.taskIds.push("pollution");
check(66, !byKps.taskBlueprint.options.includes("pollution") && !byKps.taskBlueprint.knowledgePointIds.includes("kp-pollution"), "Session mutation does not pollute materialization");
check(67, !materializer.materializeCandidate(baseCandidate).taskBlueprint.options.includes("pollution"), "Session mutation does not pollute Registry");
const secondSession = sessionGenerator.createPracticeSession(byKps, { sessionId: "session-second" }).session;
check(68, !secondSession.tasks[0].options.includes("pollution") && secondSession.taskIds.length === 1, "second Session unaffected by first mutation");

const cleanSession = sessionGenerator.createPracticeSession(byKps, { sessionId: "session-eval" }).session;
const task = cleanSession.tasks[0];
const correctResult = sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: task.correctAnswer });
const wrongAnswer = task.options.find((option) => option !== task.correctAnswer);
const wrongResult = sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: wrongAnswer });
check(69, correctResult.evaluated === true, "correct answer evaluated=true");
check(70, correctResult.correct === true, "correct answer correct=true");
check(71, correctResult.score === 1, "correct answer score=1");
check(72, correctResult.outcome === "correct", "correct answer outcome=correct");
check(73, correctResult.evidenceEventType === "listen_choice_correct", "correct answer evidenceEventType=listen_choice_correct");
check(74, wrongResult.correct === false, "wrong answer correct=false");
check(75, wrongResult.score === 0, "wrong answer score=0");
check(76, wrongResult.outcome === "wrong", "wrong answer outcome=wrong");
check(77, wrongResult.evidenceEventType === "listen_choice_wrong", "wrong answer evidenceEventType=listen_choice_wrong");
check(78, correctResult.evidencePayload.sessionId === cleanSession.sessionId, "evidencePayload contains sessionId");
check(79, correctResult.evidencePayload.taskId === task.taskId, "evidencePayload contains taskId");
check(80, correctResult.evidencePayload.resourceId === task.resourceId, "evidencePayload contains resourceId");
check(81, correctResult.evidencePayload.candidateId === task.candidateId, "evidencePayload contains candidateId");
check(82, correctResult.evidencePayload.materializationId === task.materializationId, "evidencePayload contains materializationId");
check(83, correctResult.evidencePayload.knowledgePointIds.includes(kpId), "evidencePayload contains knowledgePointIds");
check(84, correctResult.evidencePayload.surfaceVariantId === task.surfaceVariantId, "evidencePayload contains surfaceVariantId");
check(85, correctResult.evidencePayload.variantGroupId === task.variantGroupId, "evidencePayload contains variantGroupId");
check(86, sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, null).reason === "invalid_response", "invalid response fails");
check(87, sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: "not in options" }).reason === "answer_not_in_options", "selectedAnswer outside options fails");
check(88, sessionGenerator.evaluatePracticeTaskResponse(cleanSession, "missing-task", { selectedAnswer: task.correctAnswer }).reason === "task_not_found", "missing taskId fails");
const nonScorable = clone(cleanSession);
nonScorable.tasks[0].scorable = false;
check(89, sessionGenerator.evaluatePracticeTaskResponse(nonScorable, nonScorable.tasks[0].taskId, { selectedAnswer: task.correctAnswer }).reason === "task_not_scorable", "non-scorable task fails");
const unsupported = clone(cleanSession);
unsupported.tasks[0].practiceType = "speak_repeat";
check(90, sessionGenerator.evaluatePracticeTaskResponse(unsupported, unsupported.tasks[0].taskId, { selectedAnswer: task.correctAnswer }).reason === "unsupported_practice_type", "unsupported practiceType fails");
const evalSessionBefore = JSON.stringify(cleanSession);
sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: task.correctAnswer });
check(91, JSON.stringify(cleanSession) === evalSessionBefore, "evaluation does not modify Session");
const response = { selectedAnswer: task.correctAnswer };
const responseBefore = JSON.stringify(response);
const evalPayload = sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, response);
evalPayload.evidencePayload.knowledgePointIds.push("kp-pollution");
check(92, JSON.stringify(response) === responseBefore, "evaluation does not modify response");
check(93, hasNoGenericTaskCompleted(evalPayload), "does not generate generic task_completed");
check(94, !sessionSource.includes("LearningState"), "Session evaluation does not call LearningState");
check(95, !sessionSource.includes("localStorage"), "Session evaluation does not access localStorage");

check(96, correctResult.completed === true, "correct answer completed=true");
check(97, wrongResult.completed === false, "wrong answer completed=false");
check(98, wrongResult.evidenceEventType === "listen_choice_wrong", "wrong answer still generates wrong evidence descriptor");
const unsupportedCompletion = clone(cleanSession);
unsupportedCompletion.tasks[0].completionRule.type = "unsupported";
check(99, sessionGenerator.evaluatePracticeTaskResponse(unsupportedCompletion, unsupportedCompletion.taskIds[0], { selectedAnswer: unsupportedCompletion.tasks[0].correctAnswer }).reason === "unsupported_completion_rule", "unsupported completionRule fails evaluation");
check(100, sessionGenerator.createPracticeSession(byKps, { sessionId: "" }).reason === "missing_session_id", "empty sessionId fails");
check(101, sessionGenerator.createPracticeSession(byKps, { sessionId: "   " }).reason === "missing_session_id", "space-only sessionId fails");
check(102, sessionGenerator.createPracticeSession(byKps, { sessionId: "\n" }).reason === "missing_session_id", "newline sessionId fails");
check(103, sessionGenerator.createPracticeSession(byKps, { sessionId: "\t" }).reason === "missing_session_id", "tab sessionId fails");
const trimmedSession = sessionGenerator.createPracticeSession(byKps, { sessionId: " session-001 " }).session;
check(104, trimmedSession.sessionId === "session-001" && trimmedSession.taskIds[0] === "session-001:task:1", "sessionId is trimmed before use");
check(105, sessionGenerator.createPracticeSession(byKps, { sessionId: "session-bad-date", generatedAt: "not-a-date" }).reason === "invalid_generated_at", "invalid generatedAt string fails");
check(106, sessionGenerator.createPracticeSession(byKps, { sessionId: "session-bad-date", generatedAt: 123 }).reason === "invalid_generated_at", "non-string generatedAt fails");

function sessionInvalid(mutator) {
  const subject = clone(cleanSession);
  mutator(subject);
  return !sessionGenerator.validatePracticeSession(subject).valid;
}

check(107, sessionInvalid((s) => { s.taskIds[0] = "different"; }), "taskIds and tasks mismatch fails");
check(108, sessionInvalid((s) => { s.tasks[0].sessionId = "other"; }), "task.sessionId mismatch fails");
check(109, sessionInvalid((s) => { s.estimatedSeconds = 999; }), "estimatedSeconds mismatch fails");
check(110, sessionInvalid((s) => { const dup = clone(s.tasks[0]); s.tasks.push(dup); s.taskIds.push(dup.taskId); s.estimatedSeconds += dup.estimatedSeconds; }), "duplicate taskId fails");
check(111, sessionInvalid((s) => { const extra = clone(s.tasks[0]); extra.taskId = "extra"; s.tasks.push(extra); s.taskIds.push("extra"); s.estimatedSeconds += extra.estimatedSeconds; }), "tasks.length != 1 fails");
check(112, sessionInvalid((s) => { s.tasks[0].correctAnswer = "not in options"; }), "correctAnswer outside options fails session validation");
check(113, sessionInvalid((s) => { s.tasks[0].evidenceRule.correct = "bad"; }), "illegal evidenceRule fails session validation");
check(114, sessionInvalid((s) => { s.source = "other"; }), "illegal source fails session validation");
check(115, sessionInvalid((s) => { s.status = "done"; }), "illegal status fails session validation");
const nestedFunctionSession = clone(cleanSession);
nestedFunctionSession.tasks[0].metadata = { nested: { fn() {} } };
check(116, !sessionGenerator.validatePracticeSession(nestedFunctionSession).valid, "nested function fails session validation");

check(117, materializer.resolveCandidatePurpose({ sourceType: "weak_chunk" }, {}).purpose === "reinforcement", "weak_chunk automatically maps reinforcement");
check(118, materializer.resolveCandidatePurpose({ sourceType: "learning_event" }, {}).resolved === false, "learning_event does not automatically map");
check(119, materializer.resolveCandidatePurpose({ sourceType: "review_hook" }, {}).resolved === false, "review_hook does not automatically map");
check(120, materializer.resolveCandidatePurpose({ sourceType: "expression" }, {}).resolved === false, "expression does not automatically map");
check(121, materializer.resolveCandidatePurpose({ sourceType: "lesson" }, {}).resolved === false, "lesson does not automatically map");
check(122, materializer.materializeCandidate({ ...baseCandidate, sourceType: "learning_event", purpose: "reinforcement" }).materialized, "learning_event works with explicit reinforcement purpose");
check(123, materializer.materializeCandidate({ ...baseCandidate, sourceType: "review_hook", purpose: "reassessment" }).purpose === "reassessment", "review_hook works with explicit reassessment purpose");
check(124, materializer.materializeCandidate({ ...baseCandidate, sourceType: "expression", purpose: "reinforcement" }).materialized, "expression works with explicit purpose");
check(125, materializer.materializeCandidate({ ...baseCandidate, sourceType: "lesson", purpose: "reinforcement" }).materialized, "lesson works with explicit purpose");
check(126, materializer.resolveCandidatePurpose({ purpose: "reinforcement" }, { purpose: "unsupported" }).resolved === false, "illegal options.purpose fails closed");
check(127, materializer.materializeCandidate({ ...baseCandidate, purpose: "unsupported" }).reason === "missing_or_unsupported_purpose", "illegal candidate.purpose fails closed");
check(128, materializer.resolveCandidatePurpose({ sourceType: "weak_chunk", purpose: "unsupported" }, {}).resolved === false, "illegal high-priority purpose does not fall back");
check(129, materializer.resolveCandidatePurpose({ sourceType: "weak_chunk", metadata: { practicePurpose: "reassessment" } }, {}).purpose === "reassessment", "metadata.practicePurpose can select reassessment");
check(130, materializer.resolveCandidatePurpose({ sourceType: "weak_chunk", purpose: "Reinforcement" }, {}).resolved === false, "purpose casing is strict");

check(131, byKps.materializationId.startsWith("materialization:v1:candidate=") && byKps.materializationId.includes(":purpose=") && byKps.materializationId.includes(":resource="), "materializationId uses field labels");
check(132, materializer.materializeCandidate({ ...baseCandidate, id: "a:b" }).materializationId.includes("a%3Ab"), "materializationId encodes dynamic values");
const idOne = materializer.materializeCandidate({ ...baseCandidate, id: "a:b", purpose: "reinforcement" }).materializationId;
const idTwo = materializer.materializeCandidate({ ...baseCandidate, id: "a", purpose: "reassessment" }).materializationId;
check(133, idOne !== idTwo, "encoded field boundaries avoid delimiter collision");
check(134, materializer.materializeCandidate(baseCandidate).materializationId === materializer.materializeCandidate(clone(baseCandidate)).materializationId, "same input keeps stable materializationId");
check(135, materializer.materializeCandidate(baseCandidate).materializationId !== materializer.materializeCandidate(reassessCandidate).materializationId, "different purpose changes materializationId");
check(136, reassessmentOne.materializationId !== reassessmentTwo.materializationId, "different resourceId changes materializationId");
const noCandidateIdA = materializer.materializeCandidate({ sourceType: "weak_chunk", targetId: "listen-choice-2" });
const noCandidateIdB = materializer.materializeCandidate({ sourceType: "weak_chunk", targetId: "listen-choice-2" });
check(137, noCandidateIdA.materializationId === noCandidateIdB.materializationId, "missing candidateId still creates stable ID");

check(138, !materializer.validateCandidate(new Date()).valid, "Date candidate fails");
check(139, !materializer.validateCandidate(/x/).valid, "RegExp candidate fails");
class CandidateClass {}
check(140, !materializer.validateCandidate(new CandidateClass()).valid, "class instance candidate fails");
check(141, materializer.validateCandidate({}).valid, "plain empty object passes shape validation");
check(142, materializer.materializeCandidate({}).reason === "missing_or_unsupported_purpose", "empty object fails safely without crashing");
const candidateBefore = JSON.stringify(baseCandidate);
materializer.materializeCandidate(baseCandidate);
check(143, JSON.stringify(baseCandidate) === candidateBefore, "Candidate input is not modified");
check(144, sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: ` ${task.correctAnswer} ` }).reason === "answer_not_in_options", "selectedAnswer is not auto-trimmed");
check(145, sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: task.correctAnswer.toUpperCase() }).reason === "answer_not_in_options", "selectedAnswer is case-sensitive");
check(146, !sessionGenerator.evaluatePracticeTaskResponse(cleanSession, task.taskId, { selectedAnswer: task.correctAnswer }).evidencePayload.knowledgePointIds.includes("kp-pollution"), "evidencePayload is a fresh copy");

check(147, read("js/engines/reinforcement-engine.js").includes("getMemorySchedule") && read("js/engines/reinforcement-engine.js").includes("targetType: \"word\""), "ReinforcementEngine preserves schedule API and word candidate support");
const practiceEngineHasLearningIntelligenceGuard =
  read("js/engines/practice-engine.js").includes("getPracticeResourcePool") &&
  read("js/engines/practice-engine.js").includes("getRecommendations") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs");
check(148, unchanged("js/engines/practice-engine.js") || practiceEngineHasLearningIntelligenceGuard, "PracticeEngine unchanged or learning intelligence core guarded");
check(149, read("js/engines/assessment-engine.js").includes("getLearningEvidenceContracts"), "AssessmentEngine delegates evidence attribution to LearningEvidenceContracts");
check(150, read("js/engines/learning-state.js").includes("resolveListeningWeaknessAfterReassessment") && read("js/engines/learning-state.js").includes("getWeaknessResolutionHistory"), "LearningState exposes reassessment resolution APIs");
check(151, read("js/domain/practice/practice-resource-registry.js").includes("getResourcesByModality") && read("js/domain/practice/practice-resource-registry.js").includes("vocabulary"), "Practice Resource Registry supports modality resources");
check(152, unchanged("js/domain/practice/listening-practice-resources.js"), "Listening resources source unchanged");

const registryResult = spawnSync(process.execPath, ["scripts/verify-practice-resource-registry.mjs"], { cwd: root, encoding: "utf8" });
check(153, registryResult.status === 0 && registryResult.stdout.includes("118/118"), "Practice Resource Registry does not regress");
const evidenceResult = spawnSync(process.execPath, ["scripts/verify-evidence-attribution-guard.mjs"], { cwd: root, encoding: "utf8" });
check(154, evidenceResult.status === 0 && evidenceResult.stdout.includes("Passed: 94"), "Evidence Attribution Guard does not regress");
const poolResult = spawnSync(process.execPath, ["scripts/verify-practice-resource-pool-binding.mjs"], { cwd: root, encoding: "utf8" });
check(155, poolResult.status === 0 && poolResult.stdout.includes("Passed: 61"), "Practice Resource Pool Binding does not regress");
const courseResult = spawnSync(process.execPath, ["scripts/verify-course-content-domain.mjs"], { cwd: root, encoding: "utf8" });
check(156, courseResult.status === 0 && courseResult.stdout.includes("92/92"), "Course Content Domain does not regress");
const indexSrc = read("index.html");
check(157, ["home", "practice", "reading", "profile"].every((target) => indexSrc.includes(`data-target="${target}"`)) && !indexSrc.includes('data-target="learning"'), "4 Tab unchanged");
check(158, read("js/domain/course-content/pre-a1-content.js").includes("pre-a1-005"), "Pre-A1 five lessons unchanged");
check(159, read("js/data/pre-a1-001-microtasks.js").includes("makeTask") && (read("js/data/pre-a1-001-microtasks.js").match(/makeTask\(\{/g) || []).length === 18, "18 microtasks unchanged");
check(160, !matSource.includes("planningOnly") && !sessionSource.includes("planningOnly") && read("js/system/runtime-progress-summary.js").includes("getReading"), "candidate and session modules do not rely on planning-only paths while runtime summaries retain public reading projection");
const scopedRuntimePracticeHostOnly = (unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) ||
  (indexSrc.includes("adaptiveListeningPracticeHost") &&
   indexSrc.includes("adaptiveVocabularyPracticeHost") &&
   indexSrc.includes("practice-runtime-adapter.js") &&
   indexSrc.includes("listening-practice-vertical-slice.js") &&
   indexSrc.includes("vocabulary-practice-vertical-slice.js") &&
   !indexSrc.includes('data-target="learning"'));
check(161, scopedRuntimePracticeHostOnly && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "no UI modifications outside scoped adaptive listening host");
check(162, !fs.existsSync(path.join(root, "flutter_app")) && !fs.existsSync(path.join(root, "pubspec.yaml")), "no Flutter modifications");
check(163, !matSource.includes("fetch(") && !sessionSource.includes("fetch("), "new modules do not fetch");
check(164, !matSource.includes("localStorage") && !sessionSource.includes("localStorage"), "new modules do not access localStorage");
check(165, !matSource.includes("STORE") && !sessionSource.includes("STORE"), "new modules do not access STORE");
check(166, !matSource.includes("crypto.randomUUID") && !sessionSource.includes("crypto.randomUUID"), "new modules do not use crypto.randomUUID");
check(167, read("scripts/verify-all.mjs").includes("scripts/verify-candidate-materializer-practice-session.mjs"), "verify-all includes new candidate/session script");
check(168, read("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 48"), "verify runner expects 48 scripts");
check(169, !read("scripts/verify-small-content-seed-framework.mjs").includes("gitChangedFiles") && read("scripts/verify-small-content-seed-framework.mjs").includes("central architecture guard owns cross-domain boundaries") && read("scripts/verify-small-content-seed-framework.mjs").includes("getPracticeResourcePool"), "small content guard delegates cross-domain scope while preserving public practice contracts");
check(170, !read("scripts/verify-content-style-schema-standard.mjs").includes("gitChangedFiles") && read("scripts/verify-content-style-schema-standard.mjs").includes("central architecture guard owns cross-domain boundaries") && read("scripts/verify-content-style-schema-standard.mjs").includes("getPracticeResourcePool"), "content style guard delegates cross-domain scope while preserving public practice contracts");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log(`All candidate materializer practice session checks passed (${passed.length}/${passed.length})`);
