import { createRequire } from "module";
import { readFileSync } from "fs";
import { execSync } from "child_process";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const schema = require("../js/user-data/user-data-schema.js");
const mockStoreModule = require("../js/user-data/mock-user-data-store.js");
const serviceModule = require("../js/user-data/user-data-service.js");
const cloudSyncModule = require("../js/user-data/cloud-sync-adapter-placeholder.js");

let passed = 0;
let failed = 0;
const checks = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    checks.push("[PASS] " + name);
  } else {
    failed += 1;
    checks.push("[FAIL] " + name + (detail ? " -> " + detail : ""));
  }
}

function readSource(rel) {
  return readFileSync(join(__dirname, "..", rel), "utf-8");
}

function scanPatterns(source, patterns) {
  const hits = [];
  for (const p of patterns) {
    if (new RegExp(p).test(source)) hits.push(p);
  }
  return hits;
}

// 1-4. Modules load
check("1. user-data-schema.js loads", schema !== null && typeof schema === "object", "schema is " + typeof schema);
check("2. mock-user-data-store.js loads", mockStoreModule !== null && typeof mockStoreModule === "object", "mockStoreModule is " + typeof mockStoreModule);
check("3. user-data-service.js loads", serviceModule !== null && typeof serviceModule === "object", "serviceModule is " + typeof serviceModule);
check("4. cloud-sync-adapter-placeholder.js loads", cloudSyncModule !== null && typeof cloudSyncModule === "object", "cloudSyncModule is " + typeof cloudSyncModule);

// 5. USER_DATA_VERSION
check(
  "5. USER_DATA_VERSION exists",
  typeof schema.USER_DATA_VERSION === "string" && schema.USER_DATA_VERSION.length > 0,
  "got " + schema.USER_DATA_VERSION
);

// 6. USER_DATA_SECTIONS has 8 sections
const expectedSections = ["profile", "learningProgress", "lessonRecords", "weaknessRecords", "reviewRecords", "checkInRecords", "entitlementState", "syncState"];
check(
  "6. USER_DATA_SECTIONS contains 8 sections",
  Array.isArray(schema.USER_DATA_SECTIONS) && schema.USER_DATA_SECTIONS.length === 8 && expectedSections.every((s) => schema.USER_DATA_SECTIONS.indexOf(s) >= 0),
  "got " + JSON.stringify(schema.USER_DATA_SECTIONS)
);

// 7. USER_DATA_RECORD_TYPES contains key types
const expectedRecordTypes = ["lesson_completed", "weakness_created", "review_completed", "check_in"];
check(
  "7. USER_DATA_RECORD_TYPES contains lesson_completed / weakness_created / review_completed / check_in",
  Array.isArray(schema.USER_DATA_RECORD_TYPES) && expectedRecordTypes.every((t) => schema.USER_DATA_RECORD_TYPES.indexOf(t) >= 0),
  "got " + JSON.stringify(schema.USER_DATA_RECORD_TYPES)
);

// 8. SYNC_STATUS
const expectedSync = ["local_only", "pending_sync", "synced", "sync_failed"];
check(
  "8. SYNC_STATUS contains local_only / pending_sync / synced / sync_failed",
  Array.isArray(schema.SYNC_STATUS) && expectedSync.every((s) => schema.SYNC_STATUS.indexOf(s) >= 0),
  "got " + JSON.stringify(schema.SYNC_STATUS)
);

// 9. ENTITLEMENT_TIERS
const expectedTiers = ["free", "trial", "member", "lifetime"];
check(
  "9. ENTITLEMENT_TIERS contains free / trial / member / lifetime",
  Array.isArray(schema.ENTITLEMENT_TIERS) && expectedTiers.every((t) => schema.ENTITLEMENT_TIERS.indexOf(t) >= 0),
  "got " + JSON.stringify(schema.ENTITLEMENT_TIERS)
);

// 10. createDefaultUserData
const defaultData = schema.createDefaultUserData("user_test_1");
check(
  "10. createDefaultUserData creates default data",
  defaultData !== null && typeof defaultData === "object" && defaultData.userId === "user_test_1",
  "got userId=" + defaultData.userId
);

// 11. default userData passes validateUserData
const defaultValidation = schema.validateUserData(defaultData);
check(
  "11. default userData passes validateUserData",
  defaultValidation.valid === true,
  "errors: " + JSON.stringify(defaultValidation.errors)
);

// 12. default entitlement tier is free
check(
  "12. default entitlement tier is free",
  defaultData.entitlementState.tier === "free",
  "got " + defaultData.entitlementState.tier
);

// 13. default sync status is local_only
check(
  "13. default sync status is local_only",
  defaultData.syncState.status === "local_only",
  "got " + defaultData.syncState.status
);

// Build store for subsequent tests
const store = mockStoreModule.createMockUserDataStore({});

// 14. createMockUserDataStore returns storeType mock_memory
check(
  "14. createMockUserDataStore returns storeType mock_memory",
  store.storeType === "mock_memory",
  "got " + store.storeType
);

// 15. createUserData creates user
const createdUser = await store.createUserData("user_a");
check(
  "15. createUserData creates user",
  createdUser !== null && createdUser.userId === "user_a",
  "got " + JSON.stringify(createdUser)
);

// 16. getUserData reads user
const fetchedUser = await store.getUserData("user_a");
check(
  "16. getUserData reads user",
  fetchedUser !== null && fetchedUser.userId === "user_a",
  "got " + JSON.stringify(fetchedUser)
);

// 17. saveUserData saves user
const customData = schema.createDefaultUserData("user_b");
customData.profile.nickname = "Tester";
const savedUser = await store.saveUserData(customData);
check(
  "17. saveUserData saves user",
  savedUser !== null && savedUser.userId === "user_b" && savedUser.profile.nickname === "Tester",
  "got " + JSON.stringify(savedUser)
);

// 18. updateProfile updates nickname
const updatedProfile = await store.updateProfile("user_b", { nickname: "NewName" });
check(
  "18. updateProfile updates nickname",
  updatedProfile !== null && updatedProfile.nickname === "NewName",
  "got " + JSON.stringify(updatedProfile)
);

// 19. addLessonRecord writes to lessonRecords
const lessonRec = await store.addLessonRecord("user_a", { lessonId: "pre-a1-001", stageId: "pre-a1", unitId: "basic-expressions", score: 0.85, mastery: 0.8 });
check(
  "19. addLessonRecord writes to lessonRecords",
  lessonRec !== null && lessonRec.type === "lesson_completed" && lessonRec.lessonId === "pre-a1-001",
  "got " + JSON.stringify(lessonRec)
);
const userAfterLesson = await store.getUserData("user_a");
check(
  "19b. lessonRecord appears in user data",
  Array.isArray(userAfterLesson.lessonRecords) && userAfterLesson.lessonRecords.length === 1,
  "got length=" + (userAfterLesson.lessonRecords ? userAfterLesson.lessonRecords.length : "none")
);

// 20. addWeaknessRecord writes to weaknessRecords
const weaknessRec = await store.addWeaknessRecord("user_a", { weaknessId: "w1", weaknessType: "pronunciation", relatedChunkId: "chunk_thank_you" });
check(
  "20. addWeaknessRecord writes to weaknessRecords",
  weaknessRec !== null && (weaknessRec.type === "weakness_created" || weaknessRec.type === "weakness_resolved") && weaknessRec.weaknessId === "w1",
  "got " + JSON.stringify(weaknessRec)
);
const userAfterWeakness = await store.getUserData("user_a");
check(
  "20b. weaknessRecord appears in user data",
  Array.isArray(userAfterWeakness.weaknessRecords) && userAfterWeakness.weaknessRecords.length === 1,
  "got length=" + (userAfterWeakness.weaknessRecords ? userAfterWeakness.weaknessRecords.length : "none")
);

// 21. addReviewRecord writes to reviewRecords
const reviewRec = await store.addReviewRecord("user_a", { reviewType: "light_review", targetId: "chunk_thank_you" });
check(
  "21. addReviewRecord writes to reviewRecords",
  reviewRec !== null && reviewRec.type === "review_completed" && reviewRec.reviewType === "light_review",
  "got " + JSON.stringify(reviewRec)
);
const userAfterReview = await store.getUserData("user_a");
check(
  "21b. reviewRecord appears in user data",
  Array.isArray(userAfterReview.reviewRecords) && userAfterReview.reviewRecords.length === 1,
  "got length=" + (userAfterReview.reviewRecords ? userAfterReview.reviewRecords.length : "none")
);

// 22. addCheckInRecord writes to checkInRecords
const checkInRec = await store.addCheckInRecord("user_a", { date: "2026-06-27", streakDay: 1 });
check(
  "22. addCheckInRecord writes to checkInRecords",
  checkInRec !== null && checkInRec.type === "check_in" && checkInRec.date === "2026-06-27",
  "got " + JSON.stringify(checkInRec)
);
const userAfterCheckIn = await store.getUserData("user_a");
check(
  "22b. checkInRecord appears in user data",
  Array.isArray(userAfterCheckIn.checkInRecords) && userAfterCheckIn.checkInRecords.length === 1,
  "got length=" + (userAfterCheckIn.checkInRecords ? userAfterCheckIn.checkInRecords.length : "none")
);

// 23. updateEntitlementState updates tier
const updatedEnt = await store.updateEntitlementState("user_a", { tier: "member" });
check(
  "23. updateEntitlementState updates tier",
  updatedEnt !== null && updatedEnt.tier === "member",
  "got " + JSON.stringify(updatedEnt)
);

// 24. updateSyncState updates status
const updatedSync = await store.updateSyncState("user_a", { status: "pending_sync" });
check(
  "24. updateSyncState updates status",
  updatedSync !== null && updatedSync.status === "pending_sync",
  "got " + JSON.stringify(updatedSync)
);

// 25. exportUserData exports user data
const exported = await store.exportUserData("user_a");
check(
  "25. exportUserData exports user data",
  exported !== null && exported.userId === "user_a",
  "got " + JSON.stringify(exported)
);

// 26. importUserData imports user data
const importData = schema.createDefaultUserData("user_c");
importData.profile.nickname = "Imported";
const imported = await store.importUserData(importData);
check(
  "26. importUserData imports user data",
  imported !== null && imported.userId === "user_c" && imported.profile.nickname === "Imported",
  "got " + JSON.stringify(imported)
);
const fetchedImported = await store.getUserData("user_c");
check(
  "26b. imported user is retrievable",
  fetchedImported !== null && fetchedImported.userId === "user_c",
  "got " + JSON.stringify(fetchedImported)
);

// 27. clearUserData clears user data
const cleared = await store.clearUserData("user_a");
const afterClear = await store.getUserData("user_a");
check(
  "27. clearUserData clears user data",
  cleared === true && afterClear === null,
  "cleared=" + cleared + ", afterClear=" + JSON.stringify(afterClear)
);

// 28. createUserDataService wraps store
const service = serviceModule.createUserDataService(store);
check(
  "28. createUserDataService wraps store",
  service !== null && typeof service === "object" && typeof service.recordLessonCompletion === "function",
  "service missing methods"
);

// 29. service.recordLessonCompletion writes lesson record
await service.createUser("user_svc");
const svcLesson = await service.recordLessonCompletion("user_svc", { lessonId: "pre-a1-005", score: 0.9, mastery: 0.85 });
check(
  "29. service.recordLessonCompletion writes lesson record",
  svcLesson !== null && svcLesson.type === "lesson_completed" && svcLesson.lessonId === "pre-a1-005",
  "got " + JSON.stringify(svcLesson)
);

// 30. service.recordWeakness writes weakness record
const svcWeakness = await service.recordWeakness("user_svc", { weaknessId: "w2", weaknessType: "grammar" });
check(
  "30. service.recordWeakness writes weakness record",
  svcWeakness !== null && svcWeakness.weaknessId === "w2",
  "got " + JSON.stringify(svcWeakness)
);

// 31. service.recordReviewCompletion writes review record
const svcReview = await service.recordReviewCompletion("user_svc", { reviewType: "rescue_pack", targetId: "rescue_pack_1" });
check(
  "31. service.recordReviewCompletion writes review record",
  svcReview !== null && svcReview.type === "review_completed" && svcReview.reviewType === "rescue_pack",
  "got " + JSON.stringify(svcReview)
);

// 32. service.recordCheckIn writes check-in record
const svcCheckIn = await service.recordCheckIn("user_svc", { date: "2026-06-27", streakDay: 3 });
check(
  "32. service.recordCheckIn writes check-in record",
  svcCheckIn !== null && svcCheckIn.type === "check_in" && svcCheckIn.streakDay === 3,
  "got " + JSON.stringify(svcCheckIn)
);

// 33. service.updateEntitlement updates entitlement
const svcEnt = await service.updateEntitlement("user_svc", { tier: "trial" });
check(
  "33. service.updateEntitlement updates entitlement",
  svcEnt !== null && svcEnt.tier === "trial",
  "got " + JSON.stringify(svcEnt)
);

// 34. service.updateSync updates sync state
const svcSync = await service.updateSync("user_svc", { status: "synced" });
check(
  "34. service.updateSync updates sync state",
  svcSync !== null && svcSync.status === "synced",
  "got " + JSON.stringify(svcSync)
);

// 35. cloud sync placeholder returns adapterType cloud_sync_placeholder
const cloudSync = cloudSyncModule.createCloudSyncAdapterPlaceholder();
check(
  "35. cloud sync placeholder returns adapterType cloud_sync_placeholder",
  cloudSync.adapterType === "cloud_sync_placeholder",
  "got " + cloudSync.adapterType
);

// 36. cloud sync placeholder methods return not_implemented
const csSync = await cloudSync.syncUserData({});
const csPull = await cloudSync.pullUserData("user_x");
const csPush = await cloudSync.pushUserData({});
const csConflict = await cloudSync.resolveConflict({}, {});
check(
  "36. cloud sync placeholder methods return not_implemented",
  csSync.status === "not_implemented" && csPull.status === "not_implemented" && csPush.status === "not_implemented" && csConflict.status === "not_implemented",
  "got statuses: " + JSON.stringify([csSync.status, csPull.status, csPush.status, csConflict.status])
);

// 37-41. Code scan: no DOM / localStorage / network / API key / login
const userDataFiles = [
  "js/user-data/user-data-schema.js",
  "js/user-data/mock-user-data-store.js",
  "js/user-data/user-data-service.js",
  "js/user-data/cloud-sync-adapter-placeholder.js",
];

const domPatterns = ["document\\.", "window\\.document"];
const storagePatterns = ["localStorage", "sessionStorage", "indexedDB", "IndexedDB"];
const networkPatterns = ["fetch\\(", "XMLHttpRequest", "WebSocket", "http://", "https://"];
const apiKeyPatterns = ["appId", "apiKey", "apiSecret", "api_key", "secretKey"];
const loginPatterns = ["signIn", "signin", "signUp", "signup", "authenticate", "password"];

let domClean = true, storageClean = true, networkClean = true, apiKeyClean = true, loginClean = true;
const domHits = [], storageHits = [], networkHits = [], apiKeyHits = [], loginHits = [];

for (const file of userDataFiles) {
  const source = readSource(file);
  // Allow window.Xxx = api export pattern (1 per file)
  const windowCount = (source.match(/window\./g) || []).length;
  if (windowCount > 1) domHits.push(file + ": window. x" + windowCount);
  for (const p of domPatterns) {
    if (new RegExp(p).test(source)) { domHits.push(file + ": " + p); domClean = false; }
  }
  for (const p of storagePatterns) {
    if (new RegExp(p).test(source)) { storageHits.push(file + ": " + p); storageClean = false; }
  }
  for (const p of networkPatterns) {
    if (new RegExp(p).test(source)) { networkHits.push(file + ": " + p); networkClean = false; }
  }
  for (const p of apiKeyPatterns) {
    if (new RegExp(p).test(source)) { apiKeyHits.push(file + ": " + p); apiKeyClean = false; }
  }
  for (const p of loginPatterns) {
    if (new RegExp(p).test(source)) { loginHits.push(file + ": " + p); loginClean = false; }
  }
}

check("37. No DOM access in user-data files", domClean, "hits: " + domHits.join(", "));
check("38. No localStorage / IndexedDB in user-data files", storageClean, "hits: " + storageHits.join(", "));
check("39. No network requests in user-data files", networkClean, "hits: " + networkHits.join(", "));
check("40. No API keys in user-data files", apiKeyClean, "hits: " + apiKeyHits.join(", "));
check("41. No login / auth in user-data files", loginClean, "hits: " + loginHits.join(", "));

// 42-45. Existing verification scripts still pass (also verifies no modification to LearningState / Course Content / Runner / Speech)
function runScript(scriptPath) {
  try {
    execSync("node " + scriptPath, { stdio: "pipe", cwd: join(__dirname, "..") });
    return true;
  } catch (e) {
    return false;
  }
}

check("42. verify-speech-capability-adapter.mjs still passes (Speech Capability not modified)", runScript("scripts/verify-speech-capability-adapter.mjs"), "script failed");
check("43. verify-seven-step-lesson-runner.mjs still passes (Runner not modified)", runScript("scripts/verify-seven-step-lesson-runner.mjs"), "script failed");
check("44. verify-course-content-system.mjs still passes (Course Content not modified)", runScript("scripts/verify-course-content-system.mjs"), "script failed");
check("45. verify-learning-engines.mjs still passes (LearningState / engines not modified)", runScript("scripts/verify-learning-engines.mjs"), "script failed");

console.log(checks.join("\n"));
console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);

if (failed > 0) {
  console.error("User data system verification FAILED");
  process.exit(1);
} else {
  console.log("All user data system checks passed");
  process.exit(0);
}
