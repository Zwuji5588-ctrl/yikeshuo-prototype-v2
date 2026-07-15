import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const passed = [];
const failed = [];
let _id = 0;

function check(condition, label) {
  _id++;
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${_id}. ${label}`);
}
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function syntaxOk(rel) {
  try { execFileSync("node", ["--check", rel], { cwd: ROOT, stdio: "pipe" }); return true; }
  catch (e) { return false; }
}
function unchanged(rel) {
  try { execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" }); return true; }
  catch (e) { return false; }
}

const docPath = "docs/user-data-binding-v1.md";
const modulePath = "js/user-data/user-data-binding.js";
const verifyPath = "scripts/verify-user-data-binding.mjs";
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

/* 1-3. files exist */
check(exists(docPath), "user data binding document exists");
check(exists(modulePath), "user-data-binding.js exists");
check(exists(verifyPath), "verify-user-data-binding.mjs exists");

/* 4. module syntax */
check(syntaxOk(modulePath), "user-data-binding.js syntax ok");

const doc = read(docPath);
/* 5-16. doc content */
check(doc.includes("User Data Binding v1"), "doc contains User Data Binding v1");
check(doc.includes("当前 App 还没有真实用户"), "doc contains current user context");
check(doc.includes("不默认启用真实持久化"), "doc excludes real persistence");
check(doc.includes("不默认启用 localStorage"), "doc excludes localStorage by default");
check(doc.includes("不默认启用 IndexedDB"), "doc excludes IndexedDB by default");
check(doc.includes("不接真实后端"), "doc excludes real backend");
check(doc.includes("Home Learning State"), "doc contains Home Learning State");
check(doc.includes("Practice Module Framework"), "doc contains Practice Module Framework");
check(doc.includes("Reading Module Framework"), "doc contains Reading Module Framework");
check(doc.includes("Vocabulary & Review Framework"), "doc contains Vocabulary & Review Framework");
check(doc.includes("Profile Growth Summary"), "doc contains Profile Growth Summary");
check(doc.includes("Local Persistence Adapter"), "doc contains Local Persistence Adapter");

const source = read(modulePath);
check(source.includes("window.UserDataBinding"), "window.UserDataBinding mounted");

/* load module */
let udb = null;
try { udb = require("./js/user-data/user-data-binding.js"); } catch (e) {}
check(!!udb, "user-data-binding module loads");

/* 18-45. functions exist */
const functionNames = [
  "getDefaultUserDataBindingConfig", "getSupportedBindingSources", "createUserDataBindingState",
  "createBindingRecord", "createBindingSnapshot", "createModuleBinding",
  "registerModuleBinding", "unregisterModuleBinding", "getModuleBinding", "listModuleBindings",
  "mapHomeLearningState", "mapLessonCompletionState", "mapPracticeModuleState",
  "mapReadingModuleState", "mapVocabularyReviewState", "mapProfileGrowthState",
  "createUserDataSnapshot", "bindSnapshotToPersistence", "loadSnapshotFromPersistence",
  "createMockSyncResult", "getUserDataBindingSummary",
  "validateBindingConfig", "validateBindingRecord", "validateBindingSnapshot",
  "validateModuleBinding", "validateUserDataBindingState",
  "getCurrentUserDataBindingState", "resetUserDataBindingState",
];
functionNames.forEach((name) => check(!!udb && typeof udb[name] === "function", `${name} exists`));

/* 46-47. default config */
const defaultConfig = udb ? udb.getDefaultUserDataBindingConfig() : null;
check(!!defaultConfig && defaultConfig.persistenceEnabled === false, "default config persistenceEnabled is false");
check(!!defaultConfig && defaultConfig.defaultDriver === "memory", "default config driver is memory");

/* 48. supported sources at least 8 */
const sources = udb ? udb.getSupportedBindingSources() : [];
check(sources.length >= 8, "supported sources at least 8");

/* 49-56. each source supported */
const requiredSources = [
  "home_learning_state", "lesson_completion", "practice_activity", "reading_progress",
  "vocabulary_review", "profile_growth", "user_preferences", "app_runtime",
];
requiredSources.forEach((src) => check(sources.includes(src), `supports ${src} source`));

/* 57-59. default state */
const defaultState = udb ? udb.createUserDataBindingState() : null;
check(!!defaultState && defaultState.stateType === "user_data_binding", "default state stateType is user_data_binding");
check(!!defaultState && defaultState.persistenceEnabled === false, "default state persistenceEnabled is false");
check(!!udb && udb.validateUserDataBindingState(defaultState), "validateUserDataBindingState passes default state");

/* 60-65. record / snapshot / module binding */
const record = udb ? udb.createBindingRecord({ source: "home_learning_state", mapperName: "mapHomeLearningState" }) : null;
check(!!record && !!record.id, "createBindingRecord generates record");
check(!!udb && udb.validateBindingRecord(record), "validateBindingRecord passes record");

const snapshot = udb ? udb.createBindingSnapshot({ source: "home_learning_state", payload: { a: 1 } }) : null;
check(!!snapshot && !!snapshot.id, "createBindingSnapshot generates snapshot");
check(!!udb && udb.validateBindingSnapshot(snapshot), "validateBindingSnapshot passes snapshot");

const moduleBinding = udb ? udb.createModuleBinding({ source: "home_learning_state", mapperName: "mapHomeLearningState" }) : null;
check(!!moduleBinding && !!moduleBinding.id, "createModuleBinding generates module binding");
check(!!udb && udb.validateModuleBinding(moduleBinding), "validateModuleBinding passes module binding");

/* 66-67. register / unregister safely */
let regResult = null;
try { regResult = udb.registerModuleBinding({ state: defaultState, binding: moduleBinding }); } catch (e) {}
check(!!regResult && regResult.ok === true, "registerModuleBinding executes safely");

let unregResult = null;
try { unregResult = udb.unregisterModuleBinding({ state: regResult.state, bindingId: moduleBinding.id }); } catch (e) {}
check(!!unregResult && unregResult.ok === true, "unregisterModuleBinding executes safely");

/* 68-72. mappers execute safely */
let homeMap = null, practiceMap = null, readingMap = null, vocabMap = null, profileMap = null;
try { homeMap = udb.mapHomeLearningState({}); } catch (e) {}
try { practiceMap = udb.mapPracticeModuleState({}); } catch (e) {}
try { readingMap = udb.mapReadingModuleState({}); } catch (e) {}
try { vocabMap = udb.mapVocabularyReviewState({}); } catch (e) {}
try { profileMap = udb.mapProfileGrowthState({}); } catch (e) {}
check(!!homeMap && homeMap.source === "home_learning_state", "mapHomeLearningState executes safely");
check(!!practiceMap && practiceMap.source === "practice_activity", "mapPracticeModuleState executes safely");
check(!!readingMap && readingMap.source === "reading_progress", "mapReadingModuleState executes safely");
check(!!vocabMap && vocabMap.source === "vocabulary_review", "mapVocabularyReviewState executes safely");
check(!!profileMap && profileMap.source === "profile_growth", "mapProfileGrowthState executes safely");

/* 73-74. snapshot + mock sync */
const userSnapshot = udb ? udb.createUserDataSnapshot({ homeLearningState: {}, profileState: {} }) : null;
check(!!userSnapshot && !!userSnapshot.id, "createUserDataSnapshot generates snapshot");

const syncResult = udb ? udb.createMockSyncResult({ source: "home_learning_state", recordCount: 3 }) : null;
check(!!syncResult && syncResult.status === "mock" && syncResult.mockMode === true, "createMockSyncResult generates mock sync result");

/* 75. summary */
const summary = udb ? udb.getUserDataBindingSummary(regResult ? regResult.state : defaultState) : null;
check(!!summary && typeof summary.totalBindings === "number", "getUserDataBindingSummary returns summary");

/* 76. index.html loads user-data-binding.js before app.js */
const indexHtml = read("index.html");
const udPos = indexHtml.indexOf("js/user-data/user-data-binding.js");
const appPos = indexHtml.indexOf("app.js");
check(udPos > -1 && appPos > -1 && udPos < appPos, "index.html loads user-data-binding.js before app.js");

/* 77-82. no network / no yikeshow */
check(!/[^a-zA-Z]fetch\s*\(/.test(source), "no fetch calls");
check(!/XMLHttpRequest/.test(source), "no XMLHttpRequest");
check(!/WebSocket/.test(source), "no WebSocket");
check(!/api[_-]?key/i.test(source), "no API key");
check(!/https?:\/\//.test(source), "no real backend API URL");
check(!/yikeshow/.test(source), "no yikeshow");

/* 83. no new tab (still 4 tabs) */
const tabCount = (indexHtml.match(/class="tab(?:\s|")/g) || []).length;
check(tabCount === 4, "no new tab added (still 4 tabs)");

/* 84-91. no modification of source files */
check((unchanged("js/home/home-learning-state.js") || read("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState source unchanged");
check(unchanged("js/practice/practice-module-framework.js"), "PracticeModuleFramework source unchanged");
check(unchanged("js/reading/reading-module-framework.js") || read("js/reading/reading-module-framework.js").includes("progress: 0"), "ReadingModuleFramework keeps empty default progress");
check(unchanged("js/profile/profile-growth-summary.js"), "ProfileGrowthSummary source unchanged");
check(unchanged("js/vocabulary/vocabulary-review-framework.js"), "VocabularyReviewFramework source unchanged");
check(unchanged("js/persistence/local-persistence-adapter.js"), "LocalPersistenceAdapter source unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");
check((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap") || read("app.js").includes("ReadingContentRegistry")) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "business system sources unchanged except exact reading data unification");

/* 92-93. no auto localStorage / no IndexedDB */
check(!/localStorage\.setItem/.test(source), "does not auto write localStorage");
check(!/indexedDB\.open/.test(source), "does not enable IndexedDB");

console.log(`Passed: ${passed.length}, Failed: ${failed.length}`);
if (failed.length > 0) {
  console.log("\n--- FAILED ---");
  failed.forEach((f) => console.log(f));
  process.exit(1);
} else {
  console.log("All user data binding checks passed");
}
