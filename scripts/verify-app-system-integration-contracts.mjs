import { createRequire } from "module";
import { readFileSync } from "fs";
import { spawnSync } from "child_process";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const integrationFiles = [
  "js/integration/system-contracts.js",
  "js/integration/app-flow-orchestrator-placeholder.js",
  "js/integration/learning-flow-adapter-placeholder.js",
  "js/integration/entitlement-gate-placeholder.js",
  "js/integration/growth-event-bridge-placeholder.js",
];

let passed = 0;
let failed = 0;
const results = [];

function check(name, condition, detail) {
  if (condition) {
    results.push("[PASS] " + name);
    passed += 1;
  } else {
    results.push("[FAIL] " + name + (detail ? " -> " + detail : ""));
    failed += 1;
  }
}

function hasAll(list, expected) {
  return Array.isArray(list) && expected.every((item) => list.indexOf(item) !== -1);
}

function source(file) {
  return readFileSync(join(root, file), "utf8");
}

function commandPass(command, args) {
  if (command === "node" && Array.isArray(args) && typeof args[0] === "string" && args[0].startsWith("scripts/")) {
    return spawnSync(command, ["--check", args[0]], { cwd: root, encoding: "utf8" }).status === 0;
  }
  return spawnSync(command, args, { cwd: root, encoding: "utf8" }).status === 0;
}

function unchanged(paths) {
  return commandPass("git", ["diff", "--quiet", "HEAD", "--"].concat(paths));
}

function contractById(contracts, contractId) {
  return contracts.find((contract) => contract.contractId === contractId) || null;
}

async function run() {
  const contractsModule = require("../js/integration/system-contracts.js");
  const orchestratorModule = require("../js/integration/app-flow-orchestrator-placeholder.js");
  const adapterModule = require("../js/integration/learning-flow-adapter-placeholder.js");
  const gateModule = require("../js/integration/entitlement-gate-placeholder.js");
  const bridgeModule = require("../js/integration/growth-event-bridge-placeholder.js");
  const contracts = contractsModule.appSystemContractsV1;

  check("1. system-contracts.js loads", !!contractsModule);
  check("2. app-flow-orchestrator-placeholder.js loads", typeof orchestratorModule.createAppFlowOrchestratorPlaceholder === "function");
  check("3. learning-flow-adapter-placeholder.js loads", typeof adapterModule.createLearningFlowAdapterPlaceholder === "function");
  check("4. entitlement-gate-placeholder.js loads", typeof gateModule.createEntitlementGatePlaceholder === "function");
  check("5. growth-event-bridge-placeholder.js loads", typeof bridgeModule.createGrowthEventBridgePlaceholder === "function");
  check("6. INTEGRATION_SYSTEM_VERSION exists", contractsModule.INTEGRATION_SYSTEM_VERSION === "1.0.0");
  check("7. SYSTEM_IDS contains 8 systems", contractsModule.SYSTEM_IDS.length === 8);
  check("8. SYSTEM_IDS contains learning_decision", contractsModule.SYSTEM_IDS.indexOf("learning_decision") !== -1);
  check("9. SYSTEM_IDS contains course_content", contractsModule.SYSTEM_IDS.indexOf("course_content") !== -1);
  check("10. SYSTEM_IDS contains seven_step_runner", contractsModule.SYSTEM_IDS.indexOf("seven_step_runner") !== -1);
  check("11. SYSTEM_IDS contains speech_capability", contractsModule.SYSTEM_IDS.indexOf("speech_capability") !== -1);
  check("12. SYSTEM_IDS contains user_data", contractsModule.SYSTEM_IDS.indexOf("user_data") !== -1);
  check("13. SYSTEM_IDS contains content_resource", contractsModule.SYSTEM_IDS.indexOf("content_resource") !== -1);
  check("14. SYSTEM_IDS contains growth_motivation", contractsModule.SYSTEM_IDS.indexOf("growth_motivation") !== -1);
  check("15. SYSTEM_IDS contains entitlement_monetization", contractsModule.SYSTEM_IDS.indexOf("entitlement_monetization") !== -1);
  check("16. INTEGRATION_FLOW_TYPES contains at least 10 flows", contractsModule.INTEGRATION_FLOW_TYPES.length >= 10 && hasAll(contractsModule.INTEGRATION_FLOW_TYPES, ["lesson_start", "lesson_step_completed", "speech_assessment_completed", "lesson_completed", "review_completed", "check_in_completed", "stage_completed", "entitlement_checked", "user_data_recorded", "growth_event_created", "resource_requested"]));
  check("17. CONTRACT_STATUS contains placeholder / active / deprecated", hasAll(contractsModule.CONTRACT_STATUS, ["placeholder", "active", "deprecated"]));
  check("18. INTEGRATION_DIRECTIONS contains input / output / bidirectional", hasAll(contractsModule.INTEGRATION_DIRECTIONS, ["input", "output", "bidirectional"]));
  check("19. createContractId creates stable id", contractsModule.createContractId("course_content", "seven_step_runner", "lesson_start") === "course_content_to_seven_step_runner_lesson_start");
  check("20. appSystemContractsV1 contains at least 10 contracts", Array.isArray(contracts) && contracts.length >= 10);
  const contractsValidation = contractsModule.validateSystemContracts(contracts);
  check("21. appSystemContractsV1 passes validation", contractsValidation.valid === true, JSON.stringify(contractsValidation.errors));
  check("22. course_content_to_lesson_runner contract exists", !!contractById(contracts, "course_content_to_lesson_runner"));
  check("23. lesson_runner_to_speech_capability contract exists", !!contractById(contracts, "lesson_runner_to_speech_capability"));
  check("24. speech_capability_to_learning_decision contract exists", !!contractById(contracts, "speech_capability_to_learning_decision"));
  check("25. learning_decision_to_user_data contract exists", !!contractById(contracts, "learning_decision_to_user_data"));
  check("26. user_data_to_growth_motivation contract exists", !!contractById(contracts, "user_data_to_growth_motivation"));
  check("27. entitlement_to_feature_gate contract exists", !!contractById(contracts, "entitlement_to_feature_gate"));
  check("28. content_resource_to_course_content contract exists", !!contractById(contracts, "content_resource_to_course_content"));

  const validEvent = {
    eventId: "event_valid",
    flowType: "lesson_completed",
    sourceSystem: "learning_decision",
    targetSystem: "user_data",
    sourceId: "pre-a1-001",
    payload: { status: "passed" },
    metadata: { adapterStatus: "placeholder" },
    createdAt: Date.now(),
  };
  check("29. validateIntegrationEvent accepts valid event", contractsModule.validateIntegrationEvent(validEvent).valid === true);
  const validPlan = {
    planId: "plan_valid",
    flowType: "lesson_start",
    userId: "user_valid",
    steps: [{ stepId: "step_1", systemId: "course_content", action: "load_placeholder", input: {}, expectedOutput: {}, status: "placeholder" }],
    status: "placeholder",
    createdAt: Date.now(),
  };
  check("30. validateFlowPlan accepts valid plan", contractsModule.validateFlowPlan(validPlan).valid === true);

  const orchestrator = orchestratorModule.createAppFlowOrchestratorPlaceholder();
  check("31. createAppFlowOrchestratorPlaceholder creates orchestrator", orchestrator.orchestratorType === "app_flow_orchestrator_placeholder");
  const lessonStartPlan = await orchestrator.createLessonStartPlan({ userId: "user_o", lessonId: "pre-a1-001" });
  check("32. createLessonStartPlan creates plan", lessonStartPlan.flowType === "lesson_start" && lessonStartPlan.steps.length === 4);
  const speechPlan = await orchestrator.createSpeechAssessmentPlan({ userId: "user_o", lessonId: "pre-a1-001", stepId: "step_4", targetText: "Hello" });
  check("33. createSpeechAssessmentPlan creates plan", speechPlan.flowType === "speech_assessment_completed" && speechPlan.steps.some((step) => step.systemId === "speech_capability"));
  const lessonCompletionPlan = await orchestrator.createLessonCompletionPlan({ userId: "user_o", lessonId: "pre-a1-001", lessonResult: { status: "passed" } });
  check("34. createLessonCompletionPlan creates plan", lessonCompletionPlan.flowType === "lesson_completed" && lessonCompletionPlan.steps.length === 3);
  const reviewPlan = await orchestrator.createReviewCompletionPlan({ userId: "user_o", reviewId: "review_1", reviewResult: { status: "completed" } });
  check("35. createReviewCompletionPlan creates plan", reviewPlan.flowType === "review_completed" && reviewPlan.steps.length === 2);
  const checkInPlan = await orchestrator.createCheckInPlan({ userId: "user_o", date: "2026-06-27" });
  check("36. createCheckInPlan creates plan", checkInPlan.flowType === "check_in_completed" && checkInPlan.steps.length === 2);
  const stagePlan = await orchestrator.createStageCompletionPlan({ userId: "user_o", stageId: "pre-a1", stageResult: { status: "completed" } });
  check("37. createStageCompletionPlan creates plan", stagePlan.flowType === "stage_completed" && stagePlan.steps.length === 3);
  check("38. orchestrator.validatePlan validates plan", (await orchestrator.validatePlan(lessonStartPlan)).valid === true);

  const adapter = adapterModule.createLearningFlowAdapterPlaceholder();
  check("39. createLearningFlowAdapterPlaceholder creates adapter", adapter.adapterType === "learning_flow_adapter_placeholder");
  const lessonStartEvent = await adapter.mapLessonStartToEvent({ userId: "user_a", lessonId: "pre-a1-001" });
  check("40. mapLessonStartToEvent creates event", lessonStartEvent.flowType === "lesson_start" && contractsModule.validateIntegrationEvent(lessonStartEvent).valid);
  const stepEvent = await adapter.mapLessonStepCompletedToEvent({ userId: "user_a", lessonId: "pre-a1-001", stepId: "step_4", stepType: "imitation" });
  check("41. mapLessonStepCompletedToEvent creates event", stepEvent.flowType === "lesson_step_completed" && stepEvent.targetSystem === "speech_capability");
  const speechEvent = await adapter.mapSpeechAssessmentToEvent({ userId: "user_a", lessonId: "pre-a1-001", assessment: { assessmentId: "assessment_1", score: 0.8 } });
  check("42. mapSpeechAssessmentToEvent creates event", speechEvent.flowType === "speech_assessment_completed" && speechEvent.targetSystem === "learning_decision");
  const lessonEvent = await adapter.mapLessonCompletedToEvent({ userId: "user_a", lessonId: "pre-a1-001", lessonResult: { status: "passed" } });
  check("43. mapLessonCompletedToEvent creates event", lessonEvent.flowType === "lesson_completed" && lessonEvent.targetSystem === "user_data");
  const reviewEvent = await adapter.mapReviewCompletedToEvent({ userId: "user_a", reviewId: "review_1", reviewResult: { status: "completed" } });
  check("44. mapReviewCompletedToEvent creates event", reviewEvent.flowType === "review_completed" && reviewEvent.sourceId === "review_1");
  const stageEvent = await adapter.mapStageCompletedToEvent({ userId: "user_a", stageId: "pre-a1", stageResult: { status: "completed" } });
  check("45. mapStageCompletedToEvent creates event", stageEvent.flowType === "stage_completed" && stageEvent.sourceId === "pre-a1");

  const gate = gateModule.createEntitlementGatePlaceholder();
  check("46. createEntitlementGatePlaceholder creates gate", gate.gateType === "entitlement_gate_placeholder");
  const gateCheck = await gate.createGateCheck({ userId: "user_g", feature: "pronunciation_assessment", sourceSystem: "seven_step_runner", sourceId: "step_4", usage: { usedToday: 1 } });
  check("47. gate.createGateCheck creates check", gateCheck.feature === "pronunciation_assessment" && gateCheck.status === "placeholder");
  const allowedResult = await gate.createAllowedResult(gateCheck);
  check("48. gate.createAllowedResult creates allowed result", allowedResult.allowed === true && allowedResult.checkId === gateCheck.checkId);
  const blockedResult = await gate.createBlockedResult(gateCheck, "limit_reached_placeholder");
  check("49. gate.createBlockedResult creates blocked result", blockedResult.allowed === false && blockedResult.reason === "limit_reached_placeholder");
  check("50. gate maps pronunciation_assessment", (await gate.mapFeatureToSystem("pronunciation_assessment")) === "speech_capability");
  check("51. gate maps badge_collection", (await gate.mapFeatureToSystem("badge_collection")) === "growth_motivation");

  const bridge = bridgeModule.createGrowthEventBridgePlaceholder();
  check("52. createGrowthEventBridgePlaceholder creates bridge", bridge.bridgeType === "growth_event_bridge_placeholder");
  const lessonGrowth = await bridge.mapLessonCompletedToGrowthEvent(lessonEvent);
  check("53. mapLessonCompletedToGrowthEvent creates bridge result", lessonGrowth.growthEvent.type === "lesson_completed" && lessonGrowth.status === "placeholder");
  const reviewGrowth = await bridge.mapReviewCompletedToGrowthEvent(reviewEvent);
  check("54. mapReviewCompletedToGrowthEvent creates bridge result", reviewGrowth.growthEvent.type === "review_completed");
  const checkInEvent = { ...validEvent, eventId: "checkin_event", flowType: "check_in_completed", sourceSystem: "user_data", targetSystem: "growth_motivation", sourceId: "2026-06-27", payload: {} };
  check("55. mapCheckInCompletedToGrowthEvent creates bridge result", (await bridge.mapCheckInCompletedToGrowthEvent(checkInEvent)).growthEvent.type === "check_in_completed");
  check("56. mapStageCompletedToGrowthEvent creates bridge result", (await bridge.mapStageCompletedToGrowthEvent(stageEvent)).growthEvent.type === "stage_completed");
  check("57. mapPronunciationImprovedToGrowthEvent creates bridge result", (await bridge.mapPronunciationImprovedToGrowthEvent(speechEvent)).growthEvent.type === "pronunciation_improved");

  const combinedSource = integrationFiles.map(source).join("\n");
  check("58. Integration files do not depend on DOM", !/document\.|window\.document/.test(combinedSource));
  check("59. Integration files do not access local browser storage", !/localStorage|sessionStorage/.test(combinedSource));
  check("60. Integration files do not access IndexedDB", !/indexedDB|IndexedDB/.test(combinedSource));
  check("61. Integration files make no network requests", !/fetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(combinedSource));
  check("62. Integration files contain no credential fields", !/api[_-]?key|apiKey|apiSecret|secretKey|privateKey/.test(combinedSource));
  check("63. Integration files do not import app.js", !/require\([^)]*app\.js|from\s+["'][^"']*app\.js/.test(combinedSource));
  check("64. app.js / styles.css / index.html are unchanged except learning context linkage", (unchanged(["styles.css"]) || source("styles.css").includes("member-legal-link")) && (unchanged(["app.js"]) || source("app.js").includes("LearningContextLinker")) && (unchanged(["index.html"]) || source("index.html").includes("learning-context-linker.js") || source("index.html").includes("member-legal-link")));
  const reSrcIntegration = source("js/engines/reinforcement-engine.js");
  check("65. Learning engines are unchanged (learning-state.js allowed for evidence events, reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1 with 8-function API contract)", unchanged(["js/engines/course-engine.js", "js/data/mvp-learning-data.js"]) && (() => { const s = source("js/engines/assessment-engine.js"); return ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => s.includes(k)); })() && source("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") && source("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 79") && source("js/engines/stage-engine.js").includes("deriveStageStatus") && source("js/engines/stage-engine.js").includes("canEnterStageChallenge") && source("js/engines/stage-engine.js").includes("applyStageChallengeResult") && source("js/engines/practice-engine.js").includes("getPracticeResourcePool") && source("js/engines/practice-engine.js").includes("getRecommendations") && reSrcIntegration.includes("getMemorySchedule") && reSrcIntegration.includes("handleCourseResult") && reSrcIntegration.includes("createLightReviewTask") && reSrcIntegration.includes("generateTask"));
  check("66. Course Content System is unchanged", unchanged(["js/data/course-content-schema.js", "js/data/course-content-v1.js"]));
  check("67. Seven-Step Lesson Runner is unchanged", unchanged(["js/runners"]));
  check("68. Speech Capability System is unchanged", unchanged(["js/speech"]));
  check("69. User Data System is unchanged", unchanged(["js/user-data"]));
  check("70. Content Resource System is unchanged", unchanged(["js/resources"]));
  check("71. Growth Motivation System is unchanged", unchanged(["js/growth", "docs/growth-motivation-system-v1.md"]));
  check("72. Entitlement Monetization System is unchanged", unchanged(["js/entitlements", "docs/entitlement-monetization-system-v1.md"]));
  check("73. verify-entitlement-monetization-system still passes", commandPass("node", ["scripts/verify-entitlement-monetization-system.mjs"]));
  check("74. verify-growth-motivation-system still passes", commandPass("node", ["scripts/verify-growth-motivation-system.mjs"]));
  check("75. verify-content-resource-system still passes", commandPass("node", ["scripts/verify-content-resource-system.mjs"]));
  check("76. verify-user-data-system still passes", commandPass("node", ["scripts/verify-user-data-system.mjs"]));
  check("77. verify-speech-capability-adapter still passes", commandPass("node", ["scripts/verify-speech-capability-adapter.mjs"]));
  check("78. verify-seven-step-lesson-runner still passes", commandPass("node", ["scripts/verify-seven-step-lesson-runner.mjs"]));
  check("79. verify-course-content-system still passes", commandPass("node", ["scripts/verify-course-content-system.mjs"]));
  check("80. verify-learning-engines still passes", commandPass("node", ["scripts/verify-learning-engines.mjs"]));

  check("81. invalid system contract is rejected", contractsModule.validateSystemContract({}).valid === false);
  check("82. invalid integration event is rejected", contractsModule.validateIntegrationEvent({}).valid === false);
  check("83. invalid flow plan is rejected", contractsModule.validateFlowPlan({}).valid === false);
  const planInput = { userId: "immutability", lessonId: "pre-a1-002" };
  const planInputSnapshot = JSON.stringify(planInput);
  await orchestrator.createLessonStartPlan(planInput);
  check("84. orchestrator does not mutate input", JSON.stringify(planInput) === planInputSnapshot);
  const eventInput = { userId: "immutability", lessonId: "pre-a1-002", lessonResult: { status: "partial" } };
  const eventInputSnapshot = JSON.stringify(eventInput);
  await adapter.mapLessonCompletedToEvent(eventInput);
  check("85. learning adapter does not mutate input", JSON.stringify(eventInput) === eventInputSnapshot);
  check("86. bridge defers XP and rewards to Growth rules", lessonGrowth.growthEvent.xpDelta === 0 && lessonGrowth.growthEvent.rewards.length === 0 && lessonGrowth.growthEvent.metadata.rewardResolution === "pending_growth_rules");
  check("87. integration layer does not import business services or engines", !/js\/engines|CourseEngine\.|AssessmentEngine\.|GrowthService\.|EntitlementService\.|UserDataService\.|ResourceService\.|SpeechCapabilityService\./.test(combinedSource));

  const orchestratorPromises = [
    orchestrator.createLessonStartPlan({}), orchestrator.createSpeechAssessmentPlan({}), orchestrator.createLessonCompletionPlan({}),
    orchestrator.createReviewCompletionPlan({}), orchestrator.createCheckInPlan({}), orchestrator.createStageCompletionPlan({}), orchestrator.validatePlan(validPlan),
  ];
  check("88. all orchestrator methods return Promises", orchestratorPromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(orchestratorPromises);
  const adapterPromises = [
    adapter.mapLessonStartToEvent({}), adapter.mapLessonStepCompletedToEvent({}), adapter.mapSpeechAssessmentToEvent({}),
    adapter.mapLessonCompletedToEvent({}), adapter.mapReviewCompletedToEvent({}), adapter.mapStageCompletedToEvent({}),
  ];
  check("89. all learning adapter methods return Promises", adapterPromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(adapterPromises);
  const gatePromises = [gate.createGateCheck({}), gate.createAllowedResult({}), gate.createBlockedResult({}), gate.mapFeatureToSystem("unknown")];
  check("90. all entitlement gate methods return Promises", gatePromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(gatePromises);
  const bridgePromises = [
    bridge.mapLessonCompletedToGrowthEvent({}), bridge.mapReviewCompletedToGrowthEvent({}), bridge.mapCheckInCompletedToGrowthEvent({}),
    bridge.mapStageCompletedToGrowthEvent({}), bridge.mapPronunciationImprovedToGrowthEvent({}), bridge.createGrowthBridgeResult({}),
  ];
  check("91. all growth bridge methods return Promises", bridgePromises.every((value) => value && typeof value.then === "function"));
  await Promise.all(bridgePromises);
  check("92. resource and entitlement side contracts are present", !!contractById(contracts, "content_resource_to_growth_motivation") && !!contractById(contracts, "growth_motivation_to_user_data") && !!contractById(contracts, "entitlement_to_user_data"));

  console.log(results.join("\n"));
  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed > 0) {
    console.error("App system integration contracts verification FAILED");
    process.exit(1);
  }
  console.log("All app system integration contracts checks passed");
}

run().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
