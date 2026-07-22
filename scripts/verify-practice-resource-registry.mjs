import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`${condition ? "[PASS]" : "[FAIL]"} ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function stableString(resource) {
  return JSON.stringify({
    prompt: resource.prompt,
    instruction: resource.instruction,
    options: resource.options,
    correctAnswer: resource.correctAnswer,
    targetText: resource.targetText
  });
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function throwsCode(fn, code) {
  try {
    fn();
    return false;
  } catch (error) {
    return error && error.name === "PracticeResourceRegistryInitializationError" && error.code === code;
  }
}

const listeningPath = "js/domain/practice/listening-practice-resources.js";
const vocabularyPath = "js/domain/practice/vocabulary-practice-resources.js";
const grammarPath = "js/domain/practice/grammar-practice-resources.js";
const contractsPath = "js/domain/practice/practice-modality-contracts.js";
const registryPath = "js/domain/practice/practice-resource-registry.js";
const listeningSrc = read(listeningPath);
const vocabularySrc = read(vocabularyPath);
const grammarSrc = read(grammarPath);
const contractsSrc = read(contractsPath);
const registrySrc = read(registryPath);
const verifyAllSrc = read("scripts/verify-all.mjs");
const runnerSrc = read("scripts/verify-verify-all-runner.mjs");
const seedFrameworkSrc = read("scripts/verify-small-content-seed-framework.mjs");
const styleSchemaSrc = read("scripts/verify-content-style-schema-standard.mjs");

let listeningModule = null;
let registry = null;
let courseDomain = null;
try {
  listeningModule = require(path.join(ROOT, listeningPath));
  check(1, true, "listening-practice-resources.js loads in Node");
} catch (error) {
  check(1, false, `listening-practice-resources.js loads in Node (${error.message})`);
}

try {
  registry = require(path.join(ROOT, registryPath));
  check(2, true, "practice-resource-registry.js loads in Node");
} catch (error) {
  check(2, false, `practice-resource-registry.js loads in Node (${error.message})`);
}

try {
  courseDomain = require(path.join(ROOT, "js/domain/course-content/course-content-domain.js"));
  check(3, true, "CourseContentDomain loads for targetId resolution tests");
} catch (error) {
  check(3, false, `CourseContentDomain loads for targetId resolution tests (${error.message})`);
}

try {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(listeningSrc, sandbox);
  vm.runInContext(vocabularySrc, sandbox);
  vm.runInContext(grammarSrc, sandbox);
  vm.runInContext(contractsSrc, sandbox);
  vm.runInContext(registrySrc, sandbox);
  const nodeKeys = Object.keys(registry || {}).sort().join("|");
  const windowKeys = Object.keys(sandbox.window.PracticeResourceRegistry || {}).sort().join("|");
  check(4, !!sandbox.window.PracticeResourceRegistry && typeof sandbox.window.PracticeResourceRegistry.getAllResources === "function", "browser window export contract exists");
  check(5, nodeKeys === windowKeys, "CommonJS and window API keys match");
} catch (error) {
  check(4, false, `browser window export contract exists (${error.message})`);
  check(5, false, `CommonJS and window API keys match (${error.message})`);
}

try {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(registrySrc, sandbox);
  check(6, false, "browser default init fails when ListeningPracticeResources is missing");
} catch (error) {
  check(6, error && error.code === "practice_resource_seed_missing", "browser default init fails when ListeningPracticeResources is missing");
}

const officialResources = listeningModule ? listeningModule.LISTENING_PRACTICE_RESOURCES : [];
const resources = registry ? registry.getAllResources({ activeOnly: false }) : [];
const activeResources = registry ? registry.getAllResources() : [];
const selectedKp = "kp-pre-a1-001-listening-variants";
const byKp = registry ? registry.getResourcesByKnowledgePoint(selectedKp) : [];
const reinforcement = registry ? registry.getReinforcementResources(selectedKp) : [];
const reassessment = registry ? registry.getReassessmentResources(selectedKp) : [];
const reinforcementResource = reinforcement[0];
const reassessmentOne = reassessment[0];
const reassessmentTwo = reassessment[1];
const factory = registry && registry.createPracticeResourceRegistry;

const disabledFixture = officialResources[0] ? Object.assign(clone(officialResources[0]), {
  resourceId: "test-only-disabled-listening-resource",
  surfaceVariantId: "test-only-disabled-surface",
  status: "disabled",
  purpose: "reassessment",
  reassessmentEligible: true
}) : null;
const testRegistry = factory && disabledFixture ? factory({
  resources: officialResources.concat([disabledFixture]),
  courseContentDomain: courseDomain
}) : null;

check(7, registry && typeof registry.getAllResources === "function", "getAllResources callable");
check(8, typeof factory === "function", "createPracticeResourceRegistry factory exported");
check(9, officialResources.length === 3, "formal listening resources count is exactly 3");
check(10, officialResources.every((resource) => resource.status === "active"), "formal listening resources are all active");
check(11, officialResources.every((resource) => !/disabled-control/.test(resource.resourceId)), "formal resources do not contain disabled-control fixture");
check(12, testRegistry && testRegistry.getAllResources({ activeOnly: false }).some((resource) => resource.resourceId === disabledFixture.resourceId), "disabled fixture is injected only in test registry");
check(13, testRegistry && !testRegistry.getAllResources().some((resource) => resource.resourceId === disabledFixture.resourceId), "disabled fixture excluded by default");
check(14, testRegistry && testRegistry.getAllResources({ activeOnly: false }).some((resource) => resource.resourceId === disabledFixture.resourceId), "activeOnly=false can return injected disabled fixture");
check(15, resources.length === 9 && resources.every((resource) => resource.status === "active"), "default Registry exposes listening, vocabulary, and grammar formal resources");
check(16, new Set(resources.map((resource) => resource.resourceId)).size === resources.length, "all resourceId values are unique");
check(17, registry && registry.validatePracticeResources(resources).valid, "all formal resources pass schema validation");
check(18, resources.every((resource) => Array.isArray(resource.knowledgePointIds) && resource.knowledgePointIds.length > 0), "knowledgePointIds non-empty");
check(19, resources.every((resource) => Array.isArray(resource.sourceLessonIds)), "sourceLessonIds arrays");
check(20, resources.every((resource) => Array.isArray(resource.sourceTaskIds)), "sourceTaskIds arrays");
check(21, resources.filter((resource) => resource.modality === "listening").length === 3 && resources.filter((resource) => resource.modality === "vocabulary").length === 3 && resources.filter((resource) => resource.modality === "grammar").length === 3, "resources cover listening, vocabulary, and grammar modalities");
check(22, resources.filter((resource) => resource.practiceType === "listen_choice").length === 3 && resources.filter((resource) => resource.practiceType === "vocabulary_choice").length === 3 && resources.filter((resource) => resource.practiceType === "grammar_choice").length === 3, "resources cover listen_choice, vocabulary_choice, and grammar_choice");
check(23, resources.every((resource) => ["reinforcement", "reassessment"].includes(resource.purpose)), "purpose only reinforcement/reassessment");
check(24, resources.every((resource) => Array.isArray(resource.options) && resource.options.length >= 2), "options at least two");
check(25, resources.every((resource) => new Set(resource.options).size === resource.options.length), "options have no duplicates");
check(26, resources.every((resource) => resource.options.includes(resource.correctAnswer)), "correctAnswer exists in options");
check(27, resources.every((resource) => resource.scorable === true), "all resources are scorable");
check(28, resources.filter((resource) => resource.purpose === "reassessment").every((resource) => resource.reassessmentEligible === true), "reassessment resources are reassessmentEligible");
check(29, resources.every((resource) => ["active", "disabled"].includes(resource.status)), "status only active/disabled");
check(30, reinforcement.length >= 1 && reassessment.length >= 2, "same knowledge point has at least 1 reinforcement and 2 reassessment resources");
check(31, reassessment.length >= 2 && new Set(reassessment.map((resource) => resource.surfaceVariantId)).size === reassessment.length, "reassessment surfaceVariantId values differ");
check(32, !!reinforcementResource && reassessment.some((resource) => stableString(resource) !== stableString(reinforcementResource)), "reinforcement and reassessment are not identical");
check(33, !!reassessmentOne && !!reassessmentTwo && stableString(reassessmentOne) !== stableString(reassessmentTwo), "two reassessment resources are not identical");

check(34, throwsCode(() => factory({ resources: null, courseContentDomain: courseDomain }), "practice_resource_seed_missing"), "factory rejects null resources with seed_missing");
check(35, throwsCode(() => factory({ resources: [], courseContentDomain: courseDomain }), "practice_resource_seed_empty"), "factory rejects empty resources with seed_empty");
check(36, throwsCode(() => factory({ resources: {}, courseContentDomain: courseDomain }), "practice_resource_seed_invalid_type"), "factory rejects non-array resources with invalid_type");
const invalidResource = officialResources[0] ? Object.assign(clone(officialResources[0]), { resourceId: "test-invalid-resource", correctAnswer: "not an option" }) : null;
let invalidError = null;
try {
  factory({ resources: invalidResource ? [invalidResource] : [], courseContentDomain: courseDomain });
} catch (error) {
  invalidError = error;
}
check(37, invalidError && invalidError.code === "practice_resource_seed_invalid" && Array.isArray(invalidError.validationErrors), "factory rejects invalid resource with validationErrors");
check(38, registry && registry.getAllResources().length > 0, "default Registry does not silently initialize as empty");

if (registry && reinforcementResource) {
  const copy = registry.getResourceById(reinforcementResource.resourceId);
  check(39, copy && copy.resourceId === reinforcementResource.resourceId, "getResourceById returns a copy");
  copy.options.push("pollution");
  copy.knowledgePointIds.push("kp-pollution");
  copy.sourceTaskIds.push("task-pollution");
  copy.evidenceRule.correct = "pollution";
  copy.completionRule.foo = "pollution";
  const reread = registry.getResourceById(reinforcementResource.resourceId);
  check(40, !reread.options.includes("pollution"), "getResourceById options deep copy");
  check(41, !reread.knowledgePointIds.includes("kp-pollution"), "getResourceById knowledgePointIds deep copy");
  check(42, !reread.sourceTaskIds.includes("task-pollution"), "getResourceById sourceTaskIds deep copy");
  check(43, reread.evidenceRule.correct === "listen_choice_correct", "getResourceById evidenceRule deep copy");
  check(44, !("foo" in reread.completionRule), "getResourceById completionRule deep copy");
} else {
  [39, 40, 41, 42, 43, 44].forEach((id) => check(id, false, `deep copy check ${id}`));
}

if (registry) {
  const allCopy = registry.getAllResources();
  const originalFirstCorrect = allCopy[0]?.evidenceRule?.correct;
  check(45, Array.isArray(allCopy) && allCopy.length === activeResources.length, "getAllResources returns copies");
  if (allCopy[0]) {
    allCopy[0].options.push("pollution");
    allCopy[0].evidenceRule.correct = "pollution";
  }
  const rereadAll = registry.getAllResources();
  check(46, !rereadAll[0]?.options.includes("pollution"), "getAllResources nested array deep copy");
  check(47, rereadAll[0]?.evidenceRule.correct === originalFirstCorrect, "getAllResources nested object deep copy");
} else {
  check(45, false, "getAllResources returns copies");
  check(46, false, "getAllResources nested array deep copy");
  check(47, false, "getAllResources nested object deep copy");
}

check(48, byKp.length === 3 && byKp.every((resource) => resource.knowledgePointIds.includes(selectedKp)), "getResourcesByKnowledgePoint filters correctly");
check(49, registry && registry.getResourcesByKnowledgePoint("kp-pre-a1-001-order-drink").length === 0, "knowledge point query does not return other knowledge point resources");
check(50, registry && registry.getResourcesByModality("listening").length === 3 && registry.getResourcesByModality("vocabulary").length === 3 && registry.getResourcesByModality("grammar").length === 3, "getResourcesByModality filters correctly");
check(51, registry && registry.getResourcesByPracticeType("listen_choice").length === 3 && registry.getResourcesByPracticeType("vocabulary_choice").length === 3 && registry.getResourcesByPracticeType("grammar_choice").length === 3, "getResourcesByPracticeType filters correctly");
check(52, reinforcement.every((resource) => resource.purpose === "reinforcement"), "getReinforcementResources only returns reinforcement");
check(53, reassessment.every((resource) => resource.purpose === "reassessment"), "getReassessmentResources only returns reassessment");
check(54, registry && reinforcementResource && registry.getResourcesByKnowledgePoint(selectedKp, { excludeResourceIds: [reinforcementResource.resourceId] }).every((resource) => resource.resourceId !== reinforcementResource.resourceId), "excludeResourceIds works");
check(55, registry && reinforcementResource && registry.getResourcesByKnowledgePoint(selectedKp, { excludeSurfaceVariantIds: [reinforcementResource.surfaceVariantId] }).every((resource) => resource.surfaceVariantId !== reinforcementResource.surfaceVariantId), "excludeSurfaceVariantIds works");
check(56, registry && registry.getResourcesByKnowledgePoint(selectedKp, { excludeResourceIds: "bad", excludeSurfaceVariantIds: "bad" }).length === 3, "non-array exclude lists are ignored safely");
check(57, registry && registry.getResourcesByKnowledgePoint(selectedKp, { difficultyMin: 3 }).every((resource) => resource.difficulty >= 3), "difficultyMin works");
check(58, registry && registry.getResourcesByKnowledgePoint(selectedKp, { difficultyMax: 3 }).every((resource) => resource.difficulty <= 3), "difficultyMax works");
check(59, registry && registry.getResourcesByKnowledgePoint(selectedKp, { difficultyMin: NaN }).length === 3, "NaN difficultyMin is ignored");
check(60, registry && registry.getResourcesByKnowledgePoint(selectedKp, { difficultyMax: Infinity }).length === 3, "Infinity difficultyMax is ignored");
check(61, registry && registry.getResourcesByKnowledgePoint(selectedKp, { difficultyMin: 5, difficultyMax: 2 }).length === 0, "min greater than max returns empty");
check(62, registry && registry.selectResource(registry.getAllResources(), { difficultyMin: 5, difficultyMax: 2 }) === null, "selectResource returns null for invalid difficulty range");
check(63, registry && registry.getResourcesByKnowledgePoint(selectedKp, { limit: 1 }).length === 1, "valid limit works");
check(64, registry && registry.getResourcesByKnowledgePoint(selectedKp, { limit: 0 }).length === 3, "zero limit ignored");
check(65, registry && registry.getResourcesByKnowledgePoint(selectedKp, { limit: -1 }).length === 3, "negative limit ignored");
check(66, registry && registry.getResourcesByKnowledgePoint(selectedKp, { limit: 1.5 }).length === 3, "decimal limit ignored");
check(67, registry && registry.getResourcesByKnowledgePoint(selectedKp, { limit: "1" }).length === 3, "string limit ignored");

const byArray = registry ? registry.resolveResourcesForCandidate({ knowledgePointIds: [selectedKp] }) : null;
const bySingle = registry ? registry.resolveResourcesForCandidate({ knowledgePointId: selectedKp }) : null;
const byTargetKp = registry ? registry.resolveResourcesForCandidate({ targetId: selectedKp }) : null;
const byTargetTask = registry ? registry.resolveResourcesForCandidate({ targetId: "listen-choice-2" }) : null;
const badTargetTask = registry ? registry.resolveResourcesForCandidate({ targetId: "listen-choice-999" }) : null;
const byLessonOnly = registry ? registry.resolveResourcesForCandidate({ lessonId: "pre-a1-001" }) : null;
const byTaskString = registry ? registry.resolveResourcesForCandidate({ targetId: "listening:pre-a1-001" }) : null;
const noKnowledge = registry ? registry.resolveResourcesForCandidate({}) : null;
const noResource = registry ? registry.resolveResourcesForCandidate({ knowledgePointId: "kp-pre-a1-001-order-drink" }) : null;
const mixed = registry ? registry.resolveResourcesForCandidate({ knowledgePointIds: ["kp-missing", selectedKp] }) : null;
const noFallback = registry ? registry.resolveResourcesForCandidate({ knowledgePointIds: ["kp-missing"], knowledgePointId: selectedKp, targetId: selectedKp }) : null;

check(68, byArray && byArray.matched && byArray.resources.length === 3, "resolveResourcesForCandidate supports knowledgePointIds");
check(69, bySingle && bySingle.matched && bySingle.resources.length === 3, "resolveResourcesForCandidate supports knowledgePointId");
check(70, byTargetKp && byTargetKp.matched && byTargetKp.knowledgePointIds.includes(selectedKp), "targetId works when it is an explicit knowledgePointId");
check(71, byTargetTask && byTargetTask.matched && byTargetTask.knowledgePointIds.includes(selectedKp), "targetId=listen-choice-2 resolves through CourseContentDomain task context");
check(72, badTargetTask && badTargetTask.matched === false, "unknown task targetId does not match");
check(73, byLessonOnly && byLessonOnly.matched === false, "does not resolve resources by lessonId");
check(74, byTaskString && byTaskString.matched === false, "does not guess resources from taskId-like strings");
check(75, noKnowledge && noKnowledge.matched === false && noKnowledge.reason === "missing_or_unresolvable_knowledge_point", "missing knowledge point returns matched=false");
check(76, noResource && noResource.matched === false && noResource.reason === "no_matching_resource", "known but unregistered knowledge point returns no_matching_resource");
check(77, noResource && Array.isArray(noResource.resources) && noResource.resources.length === 0, "no matching resource returns resources=[]");
check(78, noResource && noResource.knowledgePointIds.length === 0, "no matching resource reports no matched knowledgePointIds");
check(79, mixed && mixed.matched && mixed.requestedKnowledgePointIds.includes("kp-missing") && mixed.requestedKnowledgePointIds.includes(selectedKp), "mixed KP keeps requestedKnowledgePointIds");
check(80, mixed && mixed.knowledgePointIds.length === 1 && mixed.knowledgePointIds[0] === selectedKp, "mixed KP returns only actual matched knowledgePointIds");
check(81, noFallback && noFallback.matched === false && noFallback.reason === "no_matching_resource", "high-priority unmatched knowledgePointIds do not fall back to lower priority fields");
check(82, noFallback && noFallback.requestedKnowledgePointIds.length === 1 && noFallback.requestedKnowledgePointIds[0] === "kp-missing", "strict priority reports only the authoritative requested KP");

const selectedA = registry ? registry.selectResource(reassessment, { targetDifficulty: 3 }) : null;
const selectedB = registry ? registry.selectResource(reassessment, { targetDifficulty: 3 }) : null;
check(83, selectedA && selectedA.resourceId === selectedB.resourceId, "selectResource result is stable");
check(84, selectedA && [0, 1, 2].every(() => registry.selectResource(reassessment, { targetDifficulty: 3 }).resourceId === selectedA.resourceId), "same input selects same result");
check(85, selectedA && selectedA.difficulty === 3, "targetDifficulty sorting works");
const selectInput = registry ? registry.getAllResources() : [];
const beforeSelect = JSON.stringify(selectInput);
const selectedCopy = registry ? registry.selectResource(selectInput, { targetDifficulty: 3 }) : null;
if (selectedCopy) selectedCopy.options.push("pollution");
check(86, JSON.stringify(selectInput) === beforeSelect, "selectResource does not modify input array or resource objects");
check(87, selectedCopy && !registry.getResourceById(selectedCopy.resourceId).options.includes("pollution"), "selectResource returns a resource copy");
const postReinforcementChoice = registry && reinforcementResource ? registry.selectResource(registry.getResourcesByKnowledgePoint(selectedKp, { purpose: "reassessment", excludeResourceIds: [reinforcementResource.resourceId], excludeSurfaceVariantIds: [reinforcementResource.surfaceVariantId] }), { targetDifficulty: 3 }) : null;
check(88, postReinforcementChoice && postReinforcementChoice.purpose === "reassessment" && postReinforcementChoice.resourceId !== reinforcementResource.resourceId, "can select reassessment after excluding reinforcement resource");
check(89, postReinforcementChoice && postReinforcementChoice.surfaceVariantId !== reinforcementResource.surfaceVariantId, "can select different surface variant after exclusion");
check(90, registry && registry.selectResource(registry.getAllResources(), { excludeResourceIds: registry.getAllResources().map((resource) => resource.resourceId) }) === null, "selectResource returns null when all resources are excluded");

const nestedFunctionResource = officialResources[0] ? Object.assign(clone(officialResources[0]), {
  resourceId: "test-nested-function-resource",
  surfaceVariantId: "test-nested-function-surface",
  metadata: { nested: { invalidFunction: function () {} } }
}) : null;
const optionObjectFunctionResource = officialResources[0] ? Object.assign(clone(officialResources[0]), {
  resourceId: "test-option-object-function-resource",
  surfaceVariantId: "test-option-object-function-surface",
  options: ["valid", { nestedFunction: function () {} }],
  correctAnswer: "valid"
}) : null;
check(91, nestedFunctionResource && registry.validatePracticeResource(nestedFunctionResource).valid === false, "nested function resource validation fails");
check(92, optionObjectFunctionResource && registry.validatePracticeResource(optionObjectFunctionResource).valid === false, "function inside options validation fails");
check(93, !resources.some((resource) => Object.values(resource).some((value) => typeof value === "function")), "formal resources contain no first-level functions");
check(94, !/Math\.random|Date\.now/.test(registrySrc), "registry uses no random or time-based selection");
check(95, !/document\.|window\.document|NodeList|HTMLElement/.test(listeningSrc + registrySrc), "modules do not depend on DOM");
check(96, !/localStorage|sessionStorage/.test(listeningSrc + registrySrc), "modules do not access localStorage");
check(97, !/\bSTORE\b/.test(listeningSrc + registrySrc), "modules do not access STORE");
check(98, !/\bfetch\s*\(/.test(listeningSrc + registrySrc), "modules do not call fetch");
check(99, !/XMLHttpRequest|WebSocket|navigator\.sendBeacon/.test(listeningSrc + registrySrc), "modules have no network dependency");
check(100, registrySrc.includes("assertSeedResources(resources, contractApi)") && registrySrc.includes("validatePracticeResources(resources, contracts || null)"), "default initialization validates formal resources");
check(101, !/catch\s*\([^)]*\)\s*\{\s*return\s*\[\]\s*;/.test(registrySrc), "registry does not silently return an empty resource list on load failure");

check(102, read("js/engines/reinforcement-engine.js").includes("getMemorySchedule") && read("js/engines/reinforcement-engine.js").includes("targetType: \"word\""), "ReinforcementEngine preserves schedule API and supports word candidates");
const practiceEngineHasLearningIntelligenceGuard =
  read("js/engines/practice-engine.js").includes("getPracticeResourcePool") &&
  read("js/engines/practice-engine.js").includes("getRecommendations") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs");
check(103, unchanged("js/engines/practice-engine.js") || practiceEngineHasLearningIntelligenceGuard, "PracticeEngine unchanged or learning intelligence core guarded");
check(104, read("js/engines/assessment-engine.js").includes("getLearningEvidenceContracts"), "AssessmentEngine delegates evidence attribution to LearningEvidenceContracts");
check(105, read("js/engines/learning-state.js").includes("resolveListeningWeaknessAfterReassessment") && read("js/engines/learning-state.js").includes("getWeaknessResolutionHistory"), "LearningState exposes reassessment resolution APIs");
check(106, read("js/engines/reinforcement-engine.js").includes("planningOnly: true"), "planningOnly unchanged");

try {
  execFileSync(process.execPath, ["scripts/verify-evidence-attribution-guard.mjs"], { cwd: ROOT, stdio: "pipe" });
  check(107, true, "Evidence Attribution Guard still passes");
} catch {
  check(107, false, "Evidence Attribution Guard still passes");
}

try {
  execFileSync(process.execPath, ["scripts/verify-course-content-domain.mjs"], { cwd: ROOT, stdio: "pipe" });
  check(108, true, "CourseContentDomain validation does not regress");
} catch {
  check(108, false, "CourseContentDomain validation does not regress");
}

check(109, read("scripts/verify-stage-progression-reinforcement-flow.mjs").includes("listening weak chunks are task-level"), "original listening evidence guard remains present");
const tabTargets = [...read("index.html").matchAll(/class="tab[^"]*"[^>]*data-target="([^"]+)"/g)].map((match) => match[1]);
check(110, JSON.stringify(tabTargets) === JSON.stringify(["home", "practice", "reading", "profile"]), "4 Tab unchanged");
check(111, read("js/domain/course-content/pre-a1-content.js").includes('"pre-a1-001", "pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"'), "Pre-A1 five lessons unchanged");
check(112, require(path.join(ROOT, "js/domain/course-content/course-content-domain.js")).getTasksByLesson("pre-a1-001").length === 18, "pre-a1-001 18 microtasks unchanged");
check(113, verifyAllSrc.includes("scripts/verify-practice-resource-registry.mjs"), "verify-all includes practice resource registry");
check(114, runnerSrc.includes("expectedScripts.length === 48"), "verify runner expects 48 scripts");
check(115, !seedFrameworkSrc.includes("gitChangedFiles") && seedFrameworkSrc.includes("central architecture guard owns cross-domain boundaries"), "small content seed framework delegates cross-domain scope to the architecture guard");
check(116, !styleSchemaSrc.includes("gitChangedFiles") && styleSchemaSrc.includes("central architecture guard owns cross-domain boundaries"), "content style schema guard delegates cross-domain scope to the architecture guard");
const allowedPracticeFiles = [
  '"js/domain/practice/listening-practice-resources.js"',
  '"js/domain/practice/practice-resource-registry.js"',
  '"js/domain/practice/candidate-materializer.js"',
  '"js/domain/practice/practice-session-generator.js"',
  '"js/domain/practice/reinforcement-reassessment-state-machine.js"',
  '"js/domain/practice/adaptive-reinforcement-scheduler.js"',
  '"js/domain/practice/practice-modality-contracts.js"',
  '"js/domain/practice/vocabulary-practice-resources.js"'
];
check(117, seedFrameworkSrc.includes("createReadingModuleFramework") && seedFrameworkSrc.includes("createPracticeModuleFramework"), "small content seed framework preserves cross-module public contracts");
check(118, styleSchemaSrc.includes("createReadingModuleFramework") && styleSchemaSrc.includes("createPracticeModuleFramework"), "content style schema guard preserves cross-module public contracts");

for (const line of passed) console.log(line);
for (const line of failed) console.error(line);

console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log(`All practice resource registry checks passed (${passed.length}/${passed.length})`);
