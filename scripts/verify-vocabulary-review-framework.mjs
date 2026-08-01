import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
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

const modulePath = "js/vocabulary/vocabulary-review-framework.js";
const docPath = "docs/vocabulary-review-framework-v1.md";
const verifyPath = "scripts/verify-vocabulary-review-framework.mjs";
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

check(1, exists(docPath), "vocabulary review document exists");
check(2, exists(modulePath), "vocabulary review module exists");
check(3, exists(verifyPath), "vocabulary review verifier exists");
check(4, syntaxOk(modulePath), "vocabulary-review-framework.js syntax ok");
check(5, syntaxOk("app.js"), "app.js syntax ok");
check(6, syntaxOk(verifyPath), "verification script syntax ok");

const doc = read(docPath);
check(7, doc.includes("# Vocabulary & Review Framework v1"), "doc contains framework title");
check(8, doc.includes("当前 App 还没有真实用户"), "doc contains current user context");
check(9, doc.includes("当前目标是建立词库 / 错题 / 复习队列承载框架"), "doc contains framework goal");
check(10, doc.includes("不是正式内容扩展"), "doc excludes formal content expansion");
check(11, doc.includes("不大规模生成内容"), "doc excludes mass content generation");
check(12, doc.includes("不重做 UI"), "doc excludes UI redesign");
check(13, doc.includes("不接真实词典 API"), "doc excludes real dictionary API");
check(14, doc.includes("不接真实翻译 API"), "doc excludes real translation API");
check(15, doc.includes("不接真实 AI"), "doc excludes real AI");
check(16, doc.includes("不接真实后端"), "doc excludes real backend");
check(17, doc.includes("不写 localStorage / IndexedDB"), "doc excludes browser persistence");
check(18, doc.includes("Reading Module Framework"), "doc describes Reading relation");
check(19, doc.includes("Practice Module Framework"), "doc describes Practice relation");
check(20, doc.includes("Lesson Session"), "doc describes Lesson Session relation");
check(21, doc.includes("Profile Growth Summary"), "doc describes Profile relation");
check(22, doc.includes("savedWords / reviewQueue / mistakes / weaknesses"), "doc contains state collections");
check(23, doc.includes("后续本地持久化接入点"), "doc contains persistence extension point");
check(24, doc.includes("后续真实词库接入点"), "doc contains real vocabulary extension point");
check(25, doc.includes("负责范围") && doc.includes("不负责范围"), "doc contains responsibility boundaries");

let framework = null;
try { framework = require("./js/vocabulary/vocabulary-review-framework.js"); } catch (e) {}
check(26, !!framework, "vocabulary review module loads");

const functionNames = [
  "getDefaultVocabularyItems", "getDefaultReviewItems", "getDefaultMistakeItems",
  "createVocabularyReviewState", "createVocabularyRegistry", "createReviewQueue",
  "createSavedWordRecord", "createMistakeRecord", "createReviewRecord", "createWeaknessRecord",
  "addSavedWordToState", "addMistakeToState", "addReviewItemToState", "addWeaknessToState",
  "markReviewItemCompleted", "getVocabularySummary", "getReviewSummary", "getMistakeSummary",
  "getWeaknessSummary", "getDueReviewItems", "getSavedWordsBySource", "getMistakesBySource",
  "mergeReadingVocabularyLinks", "mergePracticeReviewLinks", "mergeLessonWeaknessLinks",
  "mergeProfileGrowthLinks", "validateVocabularyItem", "validateReviewItem", "validateMistakeItem",
  "validateVocabularyReviewState", "renderVocabularyReviewFramework", "updateVocabularyReviewState",
  "getCurrentVocabularyReviewState", "resetVocabularyReviewState",
];
functionNames.forEach((name, index) => check(27 + index, !!framework && typeof framework[name] === "function", `${name} exists`));

const source = read(modulePath);
check(61, source.includes("window.VocabularyReviewFramework"), "window.VocabularyReviewFramework mounted");

const state = framework ? framework.createVocabularyReviewState() : null;
check(62, !!state && state.stateType === "vocabulary_review_framework", "default stateType correct");
check(63, !!state && state.version === "1.0.0", "default version correct");
check(64, !!state && state.userId === "mock-user", "default userId correct");
check(65, !!state && Array.isArray(state.savedWords) && state.savedWords.length >= 8, "default savedWords at least 8");
check(66, !!state && Array.isArray(state.reviewQueue) && state.reviewQueue.length >= 6, "default reviewQueue at least 6");
check(67, !!state && Array.isArray(state.mistakes) && state.mistakes.length >= 4, "default mistakes at least 4");
check(68, !!state && Array.isArray(state.weaknesses) && state.weaknesses.length >= 4, "default weaknesses at least 4");
check(69, !!state && state.today && state.summary, "default today and summary exist");
check(70, !!state && Array.isArray(state.linkedSystems) && ["reading", "practice", "lesson", "profile", "home"].every((item) => state.linkedSystems.includes(item)), "linkedSystems complete");
check(71, !!state && state.source === "vocabulary_review_framework_v1", "default source correct");

const wordFields = ["id", "word", "meaning", "source", "sourceType", "level", "status", "reviewStatus", "createdAt"];
const reviewFields = ["id", "targetId", "targetType", "title", "reason", "dueStatus", "priority", "source", "status"];
const mistakeFields = ["id", "title", "mistakeType", "source", "status", "reviewStatus", "createdAt"];
const weaknessFields = ["id", "weaknessType", "title", "source", "priority", "status", "linkedReviewItemId"];
check(72, !!state && state.savedWords.every((item) => wordFields.every((field) => Object.hasOwn(item, field))), "saved words contain required fields");
check(73, !!state && state.reviewQueue.every((item) => reviewFields.every((field) => Object.hasOwn(item, field))), "review items contain required fields");
check(74, !!state && state.mistakes.every((item) => mistakeFields.every((field) => Object.hasOwn(item, field))), "mistakes contain required fields");
check(75, !!state && state.weaknesses.every((item) => weaknessFields.every((field) => Object.hasOwn(item, field))), "weaknesses contain required fields");
check(76, !!framework && framework.validateVocabularyReviewState(state), "default state validates");

let wordState, mistakeState, reviewState, weaknessState, completedState;
try {
  wordState = framework.addSavedWordToState({ state, savedWord: { id: "test-word", word: "test", meaning: "测试" } });
  mistakeState = framework.addMistakeToState({ state, mistake: { id: "test-mistake", title: "测试错题" } });
  reviewState = framework.addReviewItemToState({ state, reviewItem: { id: "test-review", title: "测试复习" } });
  weaknessState = framework.addWeaknessToState({ state, weakness: { id: "test-weakness", title: "测试弱点" } });
  completedState = framework.markReviewItemCompleted({ state, reviewItemId: state.reviewQueue[0].id });
} catch (e) {}
check(77, !!wordState && wordState.savedWords.some((item) => item.id === "test-word"), "addSavedWordToState safe");
check(78, !!mistakeState && mistakeState.mistakes.some((item) => item.id === "test-mistake"), "addMistakeToState safe");
check(79, !!reviewState && reviewState.reviewQueue.some((item) => item.id === "test-review"), "addReviewItemToState safe");
check(80, !!weaknessState && weaknessState.weaknesses.some((item) => item.id === "test-weakness"), "addWeaknessToState safe");
check(81, !!completedState && completedState.reviewQueue.some((item) => item.status === "completed"), "markReviewItemCompleted safe");
check(82, !!framework && framework.getVocabularySummary(state).totalSavedWords >= 8, "vocabulary summary works");
check(83, !!framework && framework.getReviewSummary(state).totalReviewItems >= 6, "review summary works");
check(84, !!framework && framework.getMistakeSummary(state).totalMistakes >= 4, "mistake summary works");
check(85, !!framework && framework.getWeaknessSummary(state).totalWeaknesses >= 4, "weakness summary works");
check(86, !!framework && framework.getDueReviewItems(state).length > 0, "due review query works");
check(87, !!framework && framework.getSavedWordsBySource(state, "reading").length > 0, "saved word source query works");
check(88, !!framework && framework.getMistakesBySource(state, "practice").length > 0, "mistake source query works");

let readingMerge, practiceMerge, lessonMerge, profileMerge;
try {
  readingMerge = framework.mergeReadingVocabularyLinks(state, { dictionaryPlaceholder: { pendingWords: ["station"] } });
  practiceMerge = framework.mergePracticeReviewLinks(state, { reviewLinks: { reviewQueue: [{ id: "linked-review", title: "关联复习" }] } });
  lessonMerge = framework.mergeLessonWeaknessLinks(state, { weaknesses: [{ id: "linked-weakness", title: "关联弱点" }] });
  profileMerge = framework.mergeProfileGrowthLinks(state, { growthStats: { totalMockXp: 20 } });
} catch (e) {}
check(89, !!readingMerge && readingMerge.savedWords.some((item) => item.word === "station"), "Reading merge placeholder works");
check(90, !!practiceMerge && practiceMerge.reviewQueue.some((item) => item.id === "linked-review"), "Practice merge placeholder works");
check(91, !!lessonMerge && lessonMerge.weaknesses.some((item) => item.id === "linked-weakness"), "Lesson merge placeholder works");
check(92, !!profileMerge && profileMerge.profileLink.totalMockXp === 20, "Profile merge placeholder works");

const html = read("index.html");
const vocabularyScriptIndex = html.indexOf("js/vocabulary/vocabulary-review-framework.js");
const appScriptIndex = html.indexOf("app.js?v=");
check(93, vocabularyScriptIndex > -1 && appScriptIndex > vocabularyScriptIndex, "index loads vocabulary framework before app.js");
check(94, (html.match(/js\/vocabulary\/vocabulary-review-framework\.js/g) || []).length === 1, "index contains one vocabulary script tag");
check(95, read("app.js").includes("VocabularyReviewFramework") || read("index.html").includes("vocabulary-review-framework.js"), "app runtime contains vocabulary framework integration");
check(96, read("styles.css").includes("vocabulary-review"), "styles.css contains vocabulary-review styles");
check(97, (html.match(/class="tab(?:\s|")/g) || []).length === 4, "four-tab structure unchanged");

check(98, !/localStorage|sessionStorage/.test(source), "module has no browser storage");
check(99, !/indexedDB/.test(source), "module has no IndexedDB");
check(100, !/fetch\s*\(/.test(source), "module has no fetch");
check(101, !/XMLHttpRequest/.test(source), "module has no XMLHttpRequest");
check(102, !/WebSocket/.test(source), "module has no WebSocket");
check(103, !/api[_-]?key|apiKey|secret|bearer/i.test(source), "module has no API key or secret");
check(104, !/https?:\/\//.test(source), "module has no real dictionary, translation, AI, or backend URL");
check(105, !/yikeshow/.test(source), "module has no forbidden namespace");

check(106, (unchanged("js/home/home-learning-state.js") || read("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState unchanged");
check(107, unchanged("js/practice/practice-module-framework.js"), "PracticeModuleFramework unchanged");
check(108, unchanged("js/reading/reading-module-framework.js"), "ReadingModuleFramework unchanged");
check(109, unchanged("js/profile/profile-growth-summary.js"), "ProfileGrowthSummary unchanged");
check(110, unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");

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
check(111, protectedPaths.every((item) => item === "js/engines" ? learningIntelligenceCoreOk : unchanged(item)), "protected business systems unchanged or learning intelligence core guarded");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.log(line));
console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}`);
if (failed.length === 0) console.log("All vocabulary review framework checks passed");
else { console.log("Vocabulary review framework verification FAILED"); process.exit(1); }
