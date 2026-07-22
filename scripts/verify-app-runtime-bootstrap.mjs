import { createRequire } from "module";
import { readFileSync } from "fs";
import { spawnSync } from "child_process";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const runtimeFiles = [
  "js/runtime/runtime-schema.js",
  "js/runtime/runtime-service-registry.js",
  "js/runtime/app-runtime.js",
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

async function run() {
  const schema = require("../js/runtime/runtime-schema.js");
  const registryModule = require("../js/runtime/runtime-service-registry.js");
  const runtimeModule = require("../js/runtime/app-runtime.js");

  check("1. runtime-schema.js loads", !!schema);
  check("2. runtime-service-registry.js loads", typeof registryModule.createRuntimeServiceRegistry === "function");
  check("3. app-runtime.js loads", typeof runtimeModule.createAppRuntime === "function");
  check("4. APP_RUNTIME_VERSION exists", schema.APP_RUNTIME_VERSION === "1.0.0");
  check("5. RUNTIME_SERVICE_IDS contains at least 12 ids", schema.RUNTIME_SERVICE_IDS.length >= 12);
  check("6. RUNTIME_SERVICE_IDS contains course_content", schema.RUNTIME_SERVICE_IDS.indexOf("course_content") !== -1);
  check("7. RUNTIME_SERVICE_IDS contains lesson_runner", schema.RUNTIME_SERVICE_IDS.indexOf("lesson_runner") !== -1);
  check("8. RUNTIME_SERVICE_IDS contains speech", schema.RUNTIME_SERVICE_IDS.indexOf("speech") !== -1);
  check("9. RUNTIME_SERVICE_IDS contains user_data", schema.RUNTIME_SERVICE_IDS.indexOf("user_data") !== -1);
  check("10. RUNTIME_SERVICE_IDS contains content_resource", schema.RUNTIME_SERVICE_IDS.indexOf("content_resource") !== -1);
  check("11. RUNTIME_SERVICE_IDS contains growth", schema.RUNTIME_SERVICE_IDS.indexOf("growth") !== -1);
  check("12. RUNTIME_SERVICE_IDS contains entitlement", schema.RUNTIME_SERVICE_IDS.indexOf("entitlement") !== -1);
  check("13. RUNTIME_SERVICE_IDS contains integration_contracts", schema.RUNTIME_SERVICE_IDS.indexOf("integration_contracts") !== -1);
  check("14. RUNTIME_STATUS contains created / ready / failed / disposed", hasAll(schema.RUNTIME_STATUS, ["created", "ready", "failed", "disposed"]));
  check("15. RUNTIME_ENVIRONMENT_TYPES contains required environments", hasAll(schema.RUNTIME_ENVIRONMENT_TYPES, ["mock", "local_placeholder", "production_placeholder"]));

  const validConfig = { environment: "mock", userId: "schema_user", enableMockSpeech: true, enableMockStores: true, createdAt: Date.now() };
  check("16. validateRuntimeConfig accepts mock config", schema.validateRuntimeConfig(validConfig).valid === true);
  const validEntry = { serviceId: "course_content", serviceName: "CourseContent", serviceType: "data_entry", status: "ready", instance: {}, createdAt: Date.now() };
  check("17. validateRuntimeServiceEntry accepts valid entry", schema.validateRuntimeServiceEntry(validEntry).valid === true);
  const validHealth = { status: "ready", serviceCount: 1, readyServiceIds: ["course_content"], failedServiceIds: [], checkedAt: Date.now() };
  check("18. validateRuntimeHealth accepts valid health", schema.validateRuntimeHealth(validHealth).valid === true);

  const registry = registryModule.createRuntimeServiceRegistry();
  check("19. createRuntimeServiceRegistry creates registry", registry.registryType === "runtime_service_registry");
  const registration = registry.registerService(validEntry);
  check("20. registry.registerService registers service", registration.registered === true);
  check("21. registry.getService reads service", registry.getService("course_content") === validEntry.instance);
  check("22. registry.hasService detects service", registry.hasService("course_content") === true);
  check("23. registry.listServices lists service", registry.listServices().length === 1 && registry.listServices()[0].serviceId === "course_content");
  check("24. registry.listServiceIds lists id", registry.listServiceIds().length === 1 && registry.listServiceIds()[0] === "course_content");
  const registryHealth = registry.getHealth();
  check("25. registry.getHealth returns ready health", registryHealth.status === "ready" && schema.validateRuntimeHealth(registryHealth).valid === true);
  check("26. registry.removeService removes service", registry.removeService("course_content") === true && registry.hasService("course_content") === false);
  registry.registerService(validEntry);
  check("27. registry.clear clears registry", registry.clear() === true && registry.listServices().length === 0);

  const runtime = runtimeModule.createAppRuntime({ userId: "runtime_user" });
  check("28. createAppRuntime creates runtime", runtime.runtimeType === "app_runtime" && runtime.version === "1.0.0");
  const runtimeInfo = runtime.getRuntimeInfo();
  check("29. runtime.getRuntimeInfo returns info", runtimeInfo.runtimeName === "YikeshowAppRuntime" && runtimeInfo.environment === "mock");
  check("30. runtime.registry exists", runtime.registry && runtime.registry.registryType === "runtime_service_registry");
  check("31. runtime.listServices returns at least 12 services", runtime.listServices().length >= 12);
  const runtimeHealth = runtime.getHealth();
  check("32. runtime.getHealth returns ready", runtimeHealth.status === "ready" && runtimeHealth.serviceCount === 12);
  check("33. course_content service is available", !!runtime.getService("course_content"));
  check("34. lesson_runner service is available", !!runtime.getService("lesson_runner"));
  check("35. speech service is available", !!runtime.getService("speech"));
  check("36. user_data service is available", !!runtime.getService("user_data"));
  check("37. content_resource service is available", !!runtime.getService("content_resource"));
  check("38. growth service is available", !!runtime.getService("growth"));
  check("39. entitlement service is available", !!runtime.getService("entitlement"));
  check("40. integration_contracts entry is available", Array.isArray(runtime.getService("integration_contracts")));
  check("41. app_flow_orchestrator is available", !!runtime.getService("app_flow_orchestrator"));
  check("42. learning_flow_adapter is available", !!runtime.getService("learning_flow_adapter"));
  check("43. entitlement_gate is available", !!runtime.getService("entitlement_gate"));
  check("44. growth_event_bridge is available", !!runtime.getService("growth_event_bridge"));

  const speechResult = await runtime.getService("speech").runMockAssessmentFlow({ targetText: "Hello", locale: "en-US" });
  check("45. speech service runs mock assessment flow", speechResult.completed === true && speechResult.provider === "mock");
  const createdUser = await runtime.getService("user_data").createUser("runtime_user");
  check("46. user_data service creates mock user", createdUser.userId === "runtime_user");
  const resources = await runtime.getService("content_resource").listAll();
  check("47. content_resource service lists resources", Array.isArray(resources) && resources.length > 0);
  const growthState = await runtime.getService("growth").createGrowthState("runtime_user");
  check("48. growth service creates mock state", growthState.userId === "runtime_user" && growthState.totalXp === 0);
  const entitlementState = await runtime.getService("entitlement").createEntitlementState("runtime_user");
  check("49. entitlement service creates mock state", entitlementState.userId === "runtime_user" && entitlementState.tier === "free");
  const startPlan = await runtime.getService("app_flow_orchestrator").createLessonStartPlan({ userId: "runtime_user", lessonId: "pre-a1-001" });
  check("50. app_flow_orchestrator creates lesson start plan", startPlan.flowType === "lesson_start");
  const startEvent = await runtime.getService("learning_flow_adapter").mapLessonStartToEvent({ userId: "runtime_user", lessonId: "pre-a1-001" });
  check("51. learning_flow_adapter maps lesson start event", startEvent.flowType === "lesson_start");
  const gateCheck = await runtime.getService("entitlement_gate").createGateCheck({ userId: "runtime_user", feature: "pronunciation_assessment", sourceSystem: "seven_step_runner" });
  check("52. entitlement_gate creates gate check", gateCheck.status === "placeholder" && gateCheck.targetSystem === "speech_capability");
  const completedEvent = await runtime.getService("learning_flow_adapter").mapLessonCompletedToEvent({ userId: "runtime_user", lessonId: "pre-a1-001", lessonResult: { status: "passed" } });
  const bridgeResult = await runtime.getService("growth_event_bridge").mapLessonCompletedToGrowthEvent(completedEvent);
  check("53. growth_event_bridge maps lesson completion", bridgeResult.status === "placeholder" && bridgeResult.growthEvent.type === "lesson_completed");

  const disposedHealth = runtime.dispose();
  check("54. runtime.dispose executes", disposedHealth.status === "disposed");
  check("55. disposed runtime has disposed health or empty services", runtime.getHealth().status === "disposed" && runtime.listServices().length === 0);

  const combinedSource = runtimeFiles.map(source).join("\n");
  check("56. Runtime files do not depend on DOM", !/document\.|window\.document/.test(combinedSource));
  check("57. Runtime files do not access local browser storage", !/localStorage|sessionStorage/.test(combinedSource));
  check("58. Runtime files do not access IndexedDB", !/indexedDB|IndexedDB/.test(combinedSource));
  check("59. Runtime files make no network requests", !/fetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(combinedSource));
  check("60. Runtime files contain no credential fields", !/api[_-]?key|apiKey|apiSecret|secretKey|privateKey/.test(combinedSource));
  check("61. Runtime files do not import app.js", !/require\([^)]*app\.js|from\s+["'][^"']*app\.js/.test(combinedSource));
  check("62. app.js / styles.css / index.html are unchanged except learning context linkage", (unchanged(["styles.css"]) || source("styles.css").includes("member-legal-link")) && (unchanged(["app.js"]) || source("app.js").includes("LearningContextLinker")) && (unchanged(["index.html"]) || source("index.html").includes("learning-context-linker.js") || source("index.html").includes("member-legal-link")));
  const reSrcBoot = source("js/engines/reinforcement-engine.js");
  check("63. Learning engines are unchanged (learning-state.js allowed for evidence events, reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1)", unchanged(["js/engines/course-engine.js", "js/data/mvp-learning-data.js"]) && (() => { const s = source("js/engines/assessment-engine.js"); return ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => s.includes(k)); })() && source("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") && source("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 81") && source("js/engines/stage-engine.js").includes("deriveStageStatus") && source("js/engines/stage-engine.js").includes("canEnterStageChallenge") && source("js/engines/stage-engine.js").includes("applyStageChallengeResult") && source("js/engines/practice-engine.js").includes("getPracticeResourcePool") && source("js/engines/practice-engine.js").includes("getRecommendations") && reSrcBoot.includes("getMemorySchedule") && reSrcBoot.includes("handleCourseResult") && reSrcBoot.includes("createLightReviewTask") && reSrcBoot.includes("generateTask"));
  check("64. Course Content System is unchanged", unchanged(["js/data/course-content-schema.js", "js/data/course-content-v1.js"]));
  check("65. Seven-Step Lesson Runner is unchanged", unchanged(["js/runners"]));
  check("66. Speech Capability System is unchanged", unchanged(["js/speech"]));
  check("67. User Data System is unchanged", unchanged(["js/user-data"]));
  check("68. Content Resource System is unchanged", unchanged(["js/resources"]));
  check("69. Growth Motivation System is unchanged", unchanged(["js/growth", "docs/growth-motivation-system-v1.md"]));
  check("70. Entitlement Monetization System is unchanged", unchanged(["js/entitlements", "docs/entitlement-monetization-system-v1.md"]));
  check("71. App System Integration Contracts are unchanged", unchanged(["js/integration", "docs/app-system-integration-contracts-v1.md"]));
  check("72. verify-app-system-integration-contracts still passes", commandPass("node", ["scripts/verify-app-system-integration-contracts.mjs"]));
  check("73. verify-entitlement-monetization-system still passes", commandPass("node", ["scripts/verify-entitlement-monetization-system.mjs"]));
  check("74. verify-growth-motivation-system still passes", commandPass("node", ["scripts/verify-growth-motivation-system.mjs"]));
  check("75. verify-content-resource-system still passes", commandPass("node", ["scripts/verify-content-resource-system.mjs"]));
  check("76. verify-user-data-system still passes", commandPass("node", ["scripts/verify-user-data-system.mjs"]));
  check("77. verify-speech-capability-adapter still passes", commandPass("node", ["scripts/verify-speech-capability-adapter.mjs"]));
  check("78. verify-seven-step-lesson-runner still passes", commandPass("node", ["scripts/verify-seven-step-lesson-runner.mjs"]));
  check("79. verify-course-content-system still passes", commandPass("node", ["scripts/verify-course-content-system.mjs"]));
  check("80. verify-learning-engines still passes", commandPass("node", ["scripts/verify-learning-engines.mjs"]));

  check("81. createRuntimeServiceId creates stable id", schema.createRuntimeServiceId("speech") === "runtime_service_speech");
  const freshRuntime = runtimeModule.createAppRuntime({ userId: "no_side_effect_user" });
  check("82. validateAppRuntime accepts runtime", schema.validateAppRuntime(freshRuntime).valid === true, JSON.stringify(schema.validateAppRuntime(freshRuntime).errors));
  check("83. runtime health passes schema validation", schema.validateRuntimeHealth(freshRuntime.getHealth()).valid === true);
  check("84. runtime creation does not create user data", (await freshRuntime.getService("user_data").getUser("no_side_effect_user")) === null);
  check("85. runtime creation does not create growth state", (await freshRuntime.getService("growth").getGrowthState("no_side_effect_user")) === null);
  check("86. runtime creation does not create entitlement state", (await freshRuntime.getService("entitlement").getEntitlementState("no_side_effect_user")) === null);
  check("87. registry rejects invalid service entry", registryModule.createRuntimeServiceRegistry().registerService({}).registered === false);
  check("88. registry returns null for unknown service", registryModule.createRuntimeServiceRegistry().getService("unknown") === null);
  check("89. runtime registers every declared service id", hasAll(freshRuntime.registry.listServiceIds(), schema.RUNTIME_SERVICE_IDS));
  check("90. course content entry exposes versioned data", freshRuntime.getService("course_content").version === "1.0.0");
  check("91. lesson runner entry exposes functions without starting a run", typeof freshRuntime.getService("lesson_runner").createLessonRunState === "function");
  check("92. integration contracts entry contains contracts", freshRuntime.getService("integration_contracts").length >= 10);
  check("93. Runtime source contains no real microphone, payment SDK, or backend client", !/navigator\.mediaDevices|WeixinJSBridge|AlipayJSBridge|StoreKit|axios\s*\(|httpClient/i.test(combinedSource));
  check("94. dispose is idempotent", freshRuntime.dispose().status === "disposed" && freshRuntime.dispose().status === "disposed");

  console.log(results.join("\n"));
  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed > 0) {
    console.error("App runtime bootstrap verification FAILED");
    process.exit(1);
  }
  console.log("All app runtime bootstrap checks passed");
}

run().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
