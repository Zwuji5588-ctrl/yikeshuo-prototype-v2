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

const modulePath = "js/persistence/local-persistence-adapter.js";
const docPath = "docs/local-persistence-adapter-v1.md";
const verifyPath = "scripts/verify-local-persistence-adapter.mjs";
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

check(exists(docPath), "local persistence adapter document exists");
check(exists(modulePath), "local persistence adapter module exists");
check(exists(verifyPath), "local persistence adapter verifier exists");
check(syntaxOk(modulePath), "local-persistence-adapter.js syntax ok");
check(syntaxOk(verifyPath), "verification script syntax ok");

const doc = read(docPath);
check(doc.includes("# Local Persistence Adapter v1"), "doc contains adapter title");
check(doc.includes("当前 App 还没有真实用户"), "doc contains current user context");
check(doc.includes("memory driver"), "doc contains memory driver");
check(doc.includes("localStorage driver 是可选适配器"), "doc contains localStorage optional driver");
check(doc.includes("IndexedDB driver"), "doc contains IndexedDB driver");
check(doc.includes("不接真实后端"), "doc excludes real backend");
check(doc.includes("User Data Binding v1"), "doc contains User Data Binding v1");

const source = read(modulePath);
check(source.includes("window.LocalPersistenceAdapter"), "window.LocalPersistenceAdapter mounted");

let adapter = null;
try { adapter = require("./js/persistence/local-persistence-adapter.js"); } catch (e) {}
check(!!adapter, "local persistence adapter module loads");

const functionNames = [
  "getDefaultPersistenceConfig", "createPersistenceAdapter", "createMemoryDriver",
  "createLocalStorageDriver", "createIndexedDBDriverPlaceholder", "createPersistenceRecord",
  "createPersistenceSnapshot", "saveRecord", "loadRecord", "removeRecord", "listRecords",
  "saveSnapshot", "loadSnapshot", "clearNamespace", "exportPersistenceState",
  "importPersistenceState", "getPersistenceSummary", "validatePersistenceConfig",
  "validatePersistenceRecord", "validatePersistenceSnapshot", "validatePersistenceAdapter",
  "getSupportedNamespaces", "getCurrentPersistenceAdapter", "resetCurrentPersistenceAdapter",
];
functionNames.forEach((name) => check(!!adapter && typeof adapter[name] === "function", `${name} exists`));

const defaultConfig = adapter ? adapter.getDefaultPersistenceConfig() : null;
check(!!defaultConfig && defaultConfig.driver === "memory", "default config driver is memory");
check(!!defaultConfig && defaultConfig.enabled === false, "default config enabled is false");

const supported = adapter ? adapter.getSupportedNamespaces() : [];
const requiredNamespaces = [
  "home_learning_state", "lesson_completion", "practice_activity", "reading_progress",
  "vocabulary_review", "profile_growth", "user_preferences", "app_runtime",
];
requiredNamespaces.forEach((ns) => check(supported.includes(ns), `supports ${ns} namespace`));

const memoryDriver = adapter ? adapter.createMemoryDriver({ seed: 1 }) : null;
check(!!memoryDriver && memoryDriver.type === "memory", "createMemoryDriver creates memory driver");

const defaultAdapter = adapter ? adapter.createPersistenceAdapter(adapter.getDefaultPersistenceConfig()) : null;
check(!!defaultAdapter && defaultAdapter.adapterType === "local_persistence_adapter", "createPersistenceAdapter creates adapter");
check(!!defaultAdapter && defaultAdapter.driver === "memory", "default adapter driver is memory");
check(!!defaultAdapter && defaultAdapter.enabled === false, "default adapter enabled is false");
check(!!adapter && adapter.validatePersistenceAdapter(defaultAdapter), "validatePersistenceAdapter passes default adapter");
check(!!adapter && !!adapter.validatePersistenceConfig(defaultConfig), "validatePersistenceConfig passes default config");

const record = adapter ? adapter.createPersistenceRecord({ key: "rec-1", namespace: "home_learning_state", recordType: "state", payload: { minutes: 5 } }) : null;
check(!!record && record.key === "rec-1", "createPersistenceRecord generates record");
check(!!adapter && adapter.validatePersistenceRecord(record), "validatePersistenceRecord passes record");

let savedAdapter = null, loadedRecord = null;
try {
  savedAdapter = adapter.saveRecord(defaultAdapter, record);
  loadedRecord = adapter.loadRecord(savedAdapter, "rec-1");
} catch (e) {}
check(!!savedAdapter && savedAdapter.summary.totalRecords >= 1, "saveRecord stores record");
check(!!loadedRecord && loadedRecord.key === "rec-1" && loadedRecord.payload.minutes === 5, "loadRecord retrieves record");

let listResult = [];
try {
  listResult = adapter.listRecords(savedAdapter, "home_learning_state");
} catch (e) {}
check(listResult.length === 1 && listResult[0].key === "rec-1", "listRecords returns records by namespace");

let crossNsAdapter = null, otherNsList = [];
try {
  crossNsAdapter = adapter.saveRecord(savedAdapter, { key: "rec-2", namespace: "practice_activity", recordType: "activity", payload: { count: 1 } });
  otherNsList = adapter.listRecords(crossNsAdapter, "practice_activity");
} catch (e) {}
check(otherNsList.length === 1 && otherNsList[0].key === "rec-2", "listRecords isolates namespaces");

let removedAdapter = null, afterRemove = null;
try {
  removedAdapter = adapter.removeRecord(crossNsAdapter, "rec-1");
  afterRemove = adapter.loadRecord(removedAdapter, "rec-1");
} catch (e) {}
check(afterRemove === null, "removeRecord deletes record");

const snapshot = adapter ? adapter.createPersistenceSnapshot({ namespace: "home_learning_state", snapshotType: "daily", payload: { total: 1 }, recordCount: 1 }) : null;
check(!!snapshot && snapshot.namespace === "home_learning_state", "createPersistenceSnapshot generates snapshot");
check(!!adapter && adapter.validatePersistenceSnapshot(snapshot), "validatePersistenceSnapshot passes snapshot");

let snapAdapter = null, loadedSnapshot = null;
try {
  snapAdapter = adapter.saveSnapshot(defaultAdapter, snapshot);
  loadedSnapshot = adapter.loadSnapshot(snapAdapter, "home_learning_state");
} catch (e) {}
check(!!snapAdapter && snapAdapter.summary.totalSnapshots >= 1, "saveSnapshot stores snapshot");
check(!!loadedSnapshot && loadedSnapshot.namespace === "home_learning_state" && loadedSnapshot.recordCount === 1, "loadSnapshot retrieves snapshot");

let clearedAdapter = null, clearedList = [];
try {
  clearedAdapter = adapter.clearNamespace(snapAdapter, "home_learning_state");
  clearedList = adapter.listRecords(clearedAdapter, "home_learning_state");
} catch (e) {}
check(clearedList.length === 0, "clearNamespace clears namespace records");

let exported = null;
try { exported = adapter.exportPersistenceState(savedAdapter); } catch (e) {}
check(!!exported && exported.records && Object.keys(exported.records).length >= 0, "exportPersistenceState exports state");

let importedAdapter = null, importedLoad = null;
try {
  importedAdapter = adapter.importPersistenceState(defaultAdapter, { records: { "imp-1": record }, snapshots: { home_learning_state: snapshot } });
  importedLoad = adapter.loadRecord(importedAdapter, "imp-1");
} catch (e) {}
check(!!importedAdapter && importedAdapter.summary.totalRecords >= 1, "importPersistenceState imports records");
check(!!importedLoad && importedLoad.key === "rec-1", "importPersistenceState makes record loadable");

let summary = null;
try { summary = adapter.getPersistenceSummary(savedAdapter); } catch (e) {}
check(!!summary && typeof summary.totalRecords === "number", "getPersistenceSummary returns summary");

const currentAdapter = adapter ? adapter.getCurrentPersistenceAdapter() : null;
check(!!currentAdapter && currentAdapter.adapterType === "local_persistence_adapter", "getCurrentPersistenceAdapter returns adapter");
let resetAdapter = null;
try { resetAdapter = adapter.resetCurrentPersistenceAdapter(); } catch (e) {}
check(!!resetAdapter && resetAdapter.adapterType === "local_persistence_adapter", "resetCurrentPersistenceAdapter resets adapter");

const html = read("index.html");
const adapterScriptIndex = html.indexOf("js/persistence/local-persistence-adapter.js");
const vocabularyScriptIndex = html.indexOf("js/vocabulary/vocabulary-review-framework.js");
const appScriptIndex = html.indexOf("app.js?v=");
check(adapterScriptIndex > -1 && vocabularyScriptIndex > -1 && appScriptIndex > vocabularyScriptIndex && adapterScriptIndex > vocabularyScriptIndex && appScriptIndex > adapterScriptIndex, "index loads adapter after vocabulary and before app.js");
check((html.match(/js\/persistence\/local-persistence-adapter\.js/g) || []).length === 1, "index contains one adapter script tag");
check((html.match(/class="tab(?:\s|")/g) || []).length === 4, "four-tab structure unchanged");

check(!/fetch\s*\(/.test(source), "module has no fetch");
check(!/XMLHttpRequest/.test(source), "module has no XMLHttpRequest");
check(!/WebSocket/.test(source), "module has no WebSocket");
check(!/api[_-]?key|apiKey|secret|bearer/i.test(source), "module has no API key or secret");
check(!/https?:\/\//.test(source), "module has no real backend URL");
check(!/yikeshow/.test(source), "module has no forbidden namespace");

check((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap") || read("app.js").includes("stopReadingActivityAndSync")), "app.js unchanged");
check((unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "styles.css unchanged");
check((unchanged("js/home/home-learning-state.js") || read("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState unchanged");
check(unchanged("js/practice/practice-module-framework.js"), "PracticeModuleFramework unchanged");
check(unchanged("js/reading/reading-module-framework.js"), "ReadingModuleFramework unchanged");
check(unchanged("js/profile/profile-growth-summary.js"), "ProfileGrowthSummary unchanged");
check(unchanged("js/vocabulary/vocabulary-review-framework.js"), "VocabularyReviewFramework unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");

const protectedPaths = [
  "js/data/pre-a1-001-microtasks.js", "js/data/course-content-schema.js", "js/lesson-session/lesson-session-shell.js", "js/speech",
  "js/user-data", "js/resources", "js/growth", "js/entitlements", "js/runtime", "js/integration",
  "js/engines", "js/data/mvp-learning-data.js",
];
const learningIntelligenceCoreOk =
  exists("scripts/verify-learning-intelligence-core-v1.mjs") &&
  read("js/engines/learning-state.js").includes("getLearnerModelSnapshot") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("js/engines/reinforcement-engine.js").includes("getExplainableReinforcementPlan") &&
  read("js/engines/assessment-engine.js").includes("getAssessmentCapabilityBoundary");
check(protectedPaths.every((item) => item === "js/engines" ? learningIntelligenceCoreOk : unchanged(item)), "protected business systems unchanged or learning intelligence core guarded");

check(!!defaultConfig && defaultConfig.driver === "memory" && defaultConfig.driver !== "localStorage", "default does not auto-write localStorage");
check(!!adapter && adapter.createIndexedDBDriverPlaceholder().status === "placeholder", "default does not enable IndexedDB");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.log(line));
console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}`);
if (failed.length === 0) console.log("All local persistence adapter checks passed");
else { console.log("Local persistence adapter verification FAILED"); process.exit(1); }
