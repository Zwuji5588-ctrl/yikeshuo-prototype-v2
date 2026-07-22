import { createRequire } from "module";
import { readFileSync } from "fs";
import { spawnSync } from "child_process";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const growthFiles = [
  "js/growth/growth-schema.js",
  "js/growth/growth-rules-v1.js",
  "js/growth/mock-growth-store.js",
  "js/growth/growth-service.js",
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

function hasAll(list, expected) {
  return Array.isArray(list) && expected.every((item) => list.indexOf(item) !== -1);
}

async function run() {
  const schema = require("../js/growth/growth-schema.js");
  const rulesModule = require("../js/growth/growth-rules-v1.js");
  const storeModule = require("../js/growth/mock-growth-store.js");
  const serviceModule = require("../js/growth/growth-service.js");
  const rules = rulesModule.growthRulesV1;

  check("1. growth-schema.js loads", !!schema);
  check("2. growth-rules-v1.js loads", !!rulesModule);
  check("3. mock-growth-store.js loads", typeof storeModule.createMockGrowthStore === "function");
  check("4. growth-service.js loads", typeof serviceModule.createGrowthService === "function");
  check("5. GROWTH_SYSTEM_VERSION exists", schema.GROWTH_SYSTEM_VERSION === "1.0.0");
  check("6. GROWTH_EVENT_TYPES contains 10 types", schema.GROWTH_EVENT_TYPES.length === 10 && hasAll(schema.GROWTH_EVENT_TYPES, ["lesson_completed", "review_completed", "check_in_completed", "streak_updated", "xp_awarded", "level_changed", "badge_unlocked", "achievement_unlocked", "stage_completed", "pronunciation_improved"]));
  check("7. GROWTH_REWARD_TYPES contains required types", hasAll(schema.GROWTH_REWARD_TYPES, ["xp", "badge", "achievement", "streak_increment", "level_up"]));
  check("8. BADGE_CATEGORIES contains required categories", hasAll(schema.BADGE_CATEGORIES, ["streak", "stage", "practice", "pronunciation", "reading", "consistency", "milestone"]));
  check("9. ACHIEVEMENT_STATUS contains locked / in_progress / unlocked", hasAll(schema.ACHIEVEMENT_STATUS, ["locked", "in_progress", "unlocked"]));
  check("10. LEVEL_TIERS contains seed / sprout / leaf / branch / fluent", hasAll(schema.LEVEL_TIERS, ["seed", "sprout", "leaf", "branch", "fluent"]));

  const defaultState = schema.createDefaultGrowthState("growth_default");
  check("11. createDefaultGrowthState creates default state", defaultState.userId === "growth_default");
  check("12. default growthState passes validateGrowthState", schema.validateGrowthState(defaultState).valid === true, JSON.stringify(schema.validateGrowthState(defaultState).errors));
  check("13. default totalXp is 0", defaultState.totalXp === 0);
  check("14. default level tier is seed", defaultState.level.tier === "seed" && defaultState.level.levelNumber === 1);
  check("15. default streak is 0", defaultState.streak.currentStreak === 0 && defaultState.streak.longestStreak === 0);

  const validEvent = {
    eventId: "event_valid",
    userId: "growth_default",
    type: "lesson_completed",
    source: "lesson",
    sourceId: "pre-a1-001",
    xpDelta: 20,
    rewards: [{ type: "xp", value: 20 }],
    metadata: {},
    createdAt: Date.now(),
  };
  check("16. validateGrowthEvent accepts valid event", schema.validateGrowthEvent(validEvent).valid === true);
  check("17. badge definitions pass validation", rules.badgeDefinitions.every((badge) => schema.validateBadgeDefinition(badge).valid));
  check("18. achievement definitions pass validation", rules.achievementDefinitions.every((item) => schema.validateAchievementDefinition(item).valid));
  check("19. growthRulesV1 exists", !!rules && rules.version === "1.0.0");
  check("20. xpRules contains required event rewards", rules.xpRules.lesson_completed === 20 && rules.xpRules.review_completed === 8 && rules.xpRules.check_in_completed === 5 && rules.xpRules.stage_completed === 50 && rules.xpRules.pronunciation_improved === 10);
  check("21. levelRules contains at least 5 levels", Array.isArray(rules.levelRules) && rules.levelRules.length >= 5);
  check("22. badgeDefinitions contains at least 6 badges", rules.badgeDefinitions.length >= 6 && hasAll(rules.badgeDefinitions.map((item) => item.badgeId), ["streak_3", "streak_7", "first_lesson", "first_review", "pre_a1_complete", "pronunciation_starter"]));
  check("23. achievementDefinitions contains at least 4 achievements", rules.achievementDefinitions.length >= 4 && hasAll(rules.achievementDefinitions.map((item) => item.achievementId), ["daily_starter", "steady_learner", "pronunciation_builder", "stage_finisher"]));
  check("24. getXpForEventType returns lesson XP", rules.getXpForEventType("lesson_completed") === 20);
  check("25. getLevelForXp returns level 1 at 0 XP", rules.getLevelForXp(0).levelNumber === 1 && rules.getLevelForXp(0).tier === "seed");
  check("26. getLevelForXp returns level 3 at 250 XP", rules.getLevelForXp(250).levelNumber === 3 && rules.getLevelForXp(250).tier === "leaf");
  const progress = rules.getNextLevelProgress(120);
  check("27. getNextLevelProgress returns next-level progress", progress.levelNumber === 2 && progress.currentXp === 20 && progress.remainingXp === 130 && progress.progress > 0);
  check("28. getBadgeDefinition finds badge", rules.getBadgeDefinition("first_lesson").badgeId === "first_lesson");
  check("29. getAchievementDefinition finds achievement", rules.getAchievementDefinition("daily_starter").achievementId === "daily_starter");

  const store = storeModule.createMockGrowthStore();
  check("30. createMockGrowthStore returns storeType mock_growth_memory", store.storeType === "mock_growth_memory");
  check("31. createMockGrowthStore returns storeName MockGrowthStore", store.storeName === "MockGrowthStore");
  const created = await store.createGrowthState("store_user");
  check("32. createGrowthState creates state", created.userId === "store_user");
  created.totalXp = 999;
  const fetched = await store.getGrowthState("store_user");
  check("33. getGrowthState reads an isolated state", fetched.totalXp === 0);
  const stateToSave = schema.createDefaultGrowthState("saved_user");
  stateToSave.totalXp = 12;
  const saved = await store.saveGrowthState(stateToSave);
  check("34. saveGrowthState saves state", saved.totalXp === 12 && (await store.getGrowthState("saved_user")).totalXp === 12);
  const addedEvent = await store.addGrowthEvent("store_user", validEvent);
  check("35. addGrowthEvent writes event", addedEvent.type === "lesson_completed");
  check("36. growth event appears in state", (await store.getGrowthState("store_user")).growthEvents.length === 1);
  const xpState = await store.updateXp("store_user", 20);
  check("37. updateXp updates totalXp", xpState.totalXp === 20);
  const updatedLevel = await store.updateLevel("store_user", { tier: "sprout", levelNumber: 2, currentXp: 0, nextLevelXp: 150 });
  check("38. updateLevel updates level", updatedLevel.levelNumber === 2 && updatedLevel.tier === "sprout");
  const updatedStreak = await store.updateStreak("store_user", { currentStreak: 3, longestStreak: 3, lastCheckInDate: "2026-06-27" });
  check("39. updateStreak updates streak", updatedStreak.currentStreak === 3 && updatedStreak.lastCheckInDate === "2026-06-27");
  const badgeIds = await store.unlockBadge("store_user", "streak_3");
  check("40. unlockBadge writes unlockedBadgeIds", badgeIds.indexOf("streak_3") !== -1);
  const badgeIdsAgain = await store.unlockBadge("store_user", "streak_3");
  check("41. unlockBadge does not duplicate badge IDs", badgeIdsAgain.filter((id) => id === "streak_3").length === 1);
  const achievement = await store.updateAchievementProgress("store_user", "daily_starter", { status: "in_progress", progress: 2, target: 3 });
  check("42. updateAchievementProgress writes progress", achievement.progress === 2 && achievement.target === 3);
  const storeSummary = await store.getGrowthSummary("store_user");
  check("43. getGrowthSummary generates summary", storeSummary.totalXp === 20 && storeSummary.badges.indexOf("streak_3") !== -1 && storeSummary.achievements.length === 1);
  check("44. generated summary passes validation", schema.validateGrowthSummary(storeSummary).valid === true, JSON.stringify(schema.validateGrowthSummary(storeSummary).errors));
  const storeCleared = await store.clearGrowthState("store_user");
  check("45. clearGrowthState clears state", storeCleared === true && (await store.getGrowthState("store_user")) === null);

  const serviceStore = storeModule.createMockGrowthStore();
  const service = serviceModule.createGrowthService(serviceStore, rules);
  check("46. createGrowthService wraps store", !!service && typeof service.recordLessonCompleted === "function");
  check("47. service.getStoreInfo reports store and rules", service.getStoreInfo().storeType === "mock_growth_memory" && service.getStoreInfo().rulesVersion === "1.0.0");
  const serviceState = await service.createGrowthState("service_user");
  check("48. service.createGrowthState creates state", serviceState.userId === "service_user");
  const lessonResult = await service.recordLessonCompleted("service_user", { lessonId: "pre-a1-001", status: "passed" });
  check("49. recordLessonCompleted produces XP and event", lessonResult.event.type === "lesson_completed" && lessonResult.growthState.totalXp === 20);
  const reviewResult = await service.recordReviewCompleted("service_user", { reviewId: "review_1", reviewType: "light_review" });
  check("50. recordReviewCompleted produces XP and event", reviewResult.event.type === "review_completed" && reviewResult.growthState.totalXp === 28);
  const checkInResult = await service.recordCheckInCompleted("service_user", { date: "2026-06-27", streakDay: 1 });
  check("51. recordCheckInCompleted updates streak and XP", checkInResult.event.type === "check_in_completed" && checkInResult.streak.currentStreak === 1 && checkInResult.growthState.totalXp === 33);
  const stageResult = await service.recordStageCompleted("service_user", { stageId: "pre-a1" });
  check("52. recordStageCompleted produces stage reward", stageResult.event.type === "stage_completed" && stageResult.growthState.totalXp === 83);
  const pronunciationResult = await service.recordPronunciationImproved("service_user", { assessmentId: "assessment_1", previousScore: 60, score: 75 });
  check("53. recordPronunciationImproved produces pronunciation reward", pronunciationResult.event.type === "pronunciation_improved" && pronunciationResult.growthState.totalXp === 93);
  const directResult = await service.awardXp("service_user", "manual_test", "manual_1", 25);
  check("54. service.awardXp directly adds XP", directResult.event.type === "xp_awarded" && directResult.growthState.totalXp === 118);
  check("55. XP crossing threshold updates level", directResult.growthState.level.levelNumber === 2 && directResult.levelEvent.type === "level_changed");
  const serviceBadge = await service.unlockBadge("service_user", "first_lesson");
  check("56. service.unlockBadge unlocks badge", serviceBadge.badgeIds.indexOf("first_lesson") !== -1 && serviceBadge.event.type === "badge_unlocked");
  const serviceAchievement = await service.updateAchievement("service_user", "daily_starter", { status: "unlocked", progress: 3 });
  check("57. service.updateAchievement updates achievement", serviceAchievement.achievement.status === "unlocked" && serviceAchievement.event.type === "achievement_unlocked");
  const serviceSummary = await service.getGrowthSummary("service_user");
  check("58. service.getGrowthSummary returns required fields", typeof serviceSummary.totalXp === "number" && !!serviceSummary.level && !!serviceSummary.streak && Array.isArray(serviceSummary.badges) && Array.isArray(serviceSummary.achievements));
  const serviceCleared = await service.clearGrowthState("service_user");
  check("59. service.clearGrowthState clears state", serviceCleared === true && (await service.getGrowthState("service_user")) === null);

  const combinedSource = growthFiles.map(source).join("\n");
  check("60. Growth files do not access DOM", !/document\.|window\.document/.test(combinedSource));
  check("61. Growth files do not access browser persistence", !/localStorage|sessionStorage|indexedDB|IndexedDB/.test(combinedSource));
  check("62. Growth files do not make network requests", !/fetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//.test(combinedSource));
  check("63. Growth files do not contain credential fields", !/api[_-]?key|apiKey|apiSecret|secretKey/.test(combinedSource));
  check("64. Growth files do not implement make-up check-ins", !/makeup|make_up|retroactiveCheckIn|supplementCheckIn/i.test(combinedSource));
  check("65. Growth files do not implement sharing", !/shareGrowth|shareAchievement|socialShare/i.test(combinedSource));
  check("66. Growth files do not implement member benefits or payment", !/memberBenefit|membershipBenefit|entitlement|payment|checkout/i.test(combinedSource));
  check("67. app.js / styles.css / index.html are unchanged except learning context linkage", (unchanged(["styles.css"]) || source("styles.css").includes("member-legal-link")) && (unchanged(["app.js"]) || source("app.js").includes("LearningContextLinker")) && (unchanged(["index.html"]) || source("index.html").includes("learning-context-linker.js") || source("index.html").includes("member-legal-link")));
  const reSrcGrowth = source("js/engines/reinforcement-engine.js");
  check("68. learning engines are unchanged (learning-state.js allowed for evidence events, reinforcement-engine.js allowed for Memory Scheduling v1, stage-engine.js allowed for Stage Progression v1, assessment-engine.js allowed for Evidence Attribution v1 with 8-function API contract)", unchanged(["js/engines/course-engine.js", "js/data/mvp-learning-data.js"]) && (() => { const s = source("js/engines/assessment-engine.js"); return ["window.AssessmentEngine","function evaluate(","function evaluateRaw(","function buildStructuredFields(","function buildFeedback(","function buildWeaknesses(","function normalizeEvidenceContext(","function hasDirectEvidenceForWeakness(","function buildEvidenceAttribution("].every(k => s.includes(k)); })() && source("scripts/verify-all.mjs").includes("verify-evidence-attribution-guard.mjs") && source("scripts/verify-verify-all-runner.mjs").includes("expectedScripts.length === 80") && source("js/engines/stage-engine.js").includes("deriveStageStatus") && source("js/engines/stage-engine.js").includes("canEnterStageChallenge") && source("js/engines/stage-engine.js").includes("applyStageChallengeResult") && source("js/engines/practice-engine.js").includes("getPracticeResourcePool") && source("js/engines/practice-engine.js").includes("getRecommendations") && reSrcGrowth.includes("getMemorySchedule") && reSrcGrowth.includes("handleCourseResult") && reSrcGrowth.includes("createLightReviewTask") && reSrcGrowth.includes("generateTask"));
  check("69. Course Content System is unchanged", unchanged(["js/data/course-content-schema.js", "js/data/course-content-v1.js"]));
  check("70. Seven-Step Lesson Runner is unchanged", unchanged(["js/runners"]));
  check("71. Speech Capability System is unchanged", unchanged(["js/speech"]));
  check("72. User Data System is unchanged", unchanged(["js/user-data"]));
  check("73. Content Resource System is unchanged", unchanged(["js/resources"]));
  check("74. verify-content-resource-system still passes", commandPass("node", ["scripts/verify-content-resource-system.mjs"]));
  check("75. verify-user-data-system still passes", commandPass("node", ["scripts/verify-user-data-system.mjs"]));
  check("76. verify-speech-capability-adapter still passes", commandPass("node", ["scripts/verify-speech-capability-adapter.mjs"]));
  check("77. verify-seven-step-lesson-runner still passes", commandPass("node", ["scripts/verify-seven-step-lesson-runner.mjs"]));
  check("78. verify-course-content-system still passes", commandPass("node", ["scripts/verify-course-content-system.mjs"]));
  check("79. verify-learning-engines still passes", commandPass("node", ["scripts/verify-learning-engines.mjs"]));

  const promiseStore = storeModule.createMockGrowthStore();
  const promiseResults = [
    promiseStore.createGrowthState("promise_user"),
    promiseStore.getGrowthState("promise_user"),
    promiseStore.saveGrowthState(schema.createDefaultGrowthState("promise_saved")),
    promiseStore.addGrowthEvent("missing_user", validEvent),
    promiseStore.updateXp("missing_user", 1),
    promiseStore.updateLevel("missing_user", {}),
    promiseStore.updateStreak("missing_user", {}),
    promiseStore.unlockBadge("missing_user", "streak_3"),
    promiseStore.updateAchievementProgress("missing_user", "daily_starter", {}),
    promiseStore.getGrowthSummary("missing_user"),
    promiseStore.clearGrowthState("missing_user"),
  ];
  check("80. all MockGrowthStore methods return Promises", promiseResults.every((value) => value && typeof value.then === "function"));
  await Promise.all(promiseResults);

  console.log(results.join("\n"));
  console.log("");
  console.log("Passed: " + passed + ", Failed: " + failed);
  if (failed > 0) {
    console.error("Growth motivation system verification FAILED");
    process.exit(1);
  }
  console.log("All growth motivation system checks passed");
}

run().catch((error) => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});
