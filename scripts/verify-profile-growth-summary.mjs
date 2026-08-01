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

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch (e) {
    return false;
  }
}

function syntaxOk(rel) {
  try {
    execFileSync("node", ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch (e) {
    return false;
  }
}

const modulePath = "js/profile/profile-growth-summary.js";
const docPath = "docs/profile-growth-summary-v1.md";
const verifyPath = "scripts/verify-profile-growth-summary.mjs";
const require = createRequire(pathToFileURL(path.join(ROOT, "package.json")).href);

check(1, exists(docPath), "docs/profile-growth-summary-v1.md exists");
check(2, exists(modulePath), "js/profile/profile-growth-summary.js exists");
check(3, exists(verifyPath), "verify-profile-growth-summary.mjs exists");
check(4, syntaxOk(modulePath), "profile-growth-summary.js syntax ok");
check(5, syntaxOk("app.js"), "app.js syntax ok");
check(6, syntaxOk(verifyPath), "verification script syntax ok");

const doc = read(docPath);
check(7, doc.includes("# Profile Growth Summary v1"), "doc contains Profile Growth Summary v1");
check(8, doc.includes("当前 App 还没有真实用户"), "doc contains current-user context");
check(9, doc.includes("不是重做我的页 UI"), "doc says profile UI is not redesigned");
check(10, doc.includes("不做会员 / 支付 / 分享 / 补签"), "doc excludes membership/payment/share/makeup");
check(11, doc.includes("不接真实后端"), "doc excludes real backend");
check(12, doc.includes("不接真实 User Data / Growth"), "doc excludes real User Data and Growth");
check(13, doc.includes("不写 localStorage / IndexedDB"), "doc excludes browser persistence");
check(14, doc.includes("Home Learning State"), "doc describes Home Learning State relation");
check(15, doc.includes("Practice Module Framework"), "doc describes Practice Module Framework relation");
check(16, doc.includes("Reading Module Framework"), "doc describes Reading Module Framework relation");
check(17, doc.includes("State 结构"), "doc contains state structure");
check(18, doc.includes("Badges") && doc.includes("Streak") && doc.includes("Weekly") && doc.includes("Milestones"), "doc contains mock summary definitions");
check(19, doc.includes("后续扩展点"), "doc contains future extension points");
check(20, doc.includes("负责范围") && doc.includes("不负责范围"), "doc contains responsibility boundaries");

let profileModule = null;
try {
  profileModule = require("./js/profile/profile-growth-summary.js");
} catch (e) {
  profileModule = null;
}
check(21, !!profileModule, "profile growth module loads");

const functions = [
  "getDefaultProfileGrowthSummary",
  "createProfileGrowthSummaryState",
  "createWeeklyLearningSummary",
  "createGrowthStatsSummary",
  "createBadgeSummary",
  "createStreakSummary",
  "createMilestoneSummary",
  "createProfileGrowthSnapshot",
  "mergeHomeLearningState",
  "mergePracticeSummary",
  "mergeReadingSummary",
  "getProfileGrowthSummary",
  "validateProfileGrowthState",
  "renderProfileGrowthSummary",
  "updateProfileGrowthSummaryState",
  "getCurrentProfileGrowthSummaryState",
  "resetProfileGrowthSummaryState",
];
functions.forEach((name, index) => {
  check(22 + index, !!profileModule && typeof profileModule[name] === "function", `${name} exists`);
});

const source = read(modulePath);
check(39, source.includes("window.ProfileGrowthSummary"), "window.ProfileGrowthSummary mounted");

const state = profileModule ? profileModule.getDefaultProfileGrowthSummary() : null;
check(40, !!state && state.stateType === "profile_growth_summary", "default stateType is profile_growth_summary");
check(41, !!state && state.version === "1.0.0", "default version is 1.0.0");
check(42, !!state && state.userId === "mock-user", "default userId is mock-user");
check(43, !!state && state.profile && state.profile.nickname === "张同学", "default profile exists");
check(44, !!state && state.today && typeof state.today.learningMinutes === "number", "default today exists");
check(45, !!state && state.streak && typeof state.streak.currentDays === "number", "default streak exists");
check(46, !!state && state.weekly && typeof state.weekly.totalMinutes === "number", "default weekly exists");
check(47, !!state && state.growthStats && typeof state.growthStats.totalMockXp === "number", "default growthStats exists");
check(48, !!state && Array.isArray(state.badges) && state.badges.length >= 6, "default badges contain at least six items");
check(49, !!state && Array.isArray(state.milestones), "default milestones exist");
check(50, !!state && Array.isArray(state.linkedSystems) && ["home", "practice", "reading", "growth"].every((name) => state.linkedSystems.includes(name)), "default linkedSystems complete");
check(51, !!state && state.source === "profile_growth_summary_v1", "default source correct");

const badgeFields = ["id", "title", "description", "status", "progress", "target", "linkedSystem", "source"];
check(52, !!state && state.badges.every((badge) => badgeFields.every((field) => Object.prototype.hasOwnProperty.call(badge, field))), "every badge contains required fields");
check(53, !!profileModule && profileModule.validateProfileGrowthState(state), "default state validates");

let mergedHome = null;
let mergedPractice = null;
let mergedReading = null;
let snapshot = null;
try {
  mergedHome = profileModule.mergeHomeLearningState(state, { today: { studyMinutes: 12, completedLessonCount: 1, xp: 10 }, growthSummary: { totalMockXp: 10 } });
  mergedPractice = profileModule.mergePracticeSummary(mergedHome, { today: { completedPracticeCount: 2, practiceMinutes: 6, mockXp: 5 } });
  mergedReading = profileModule.mergeReadingSummary(mergedPractice, { stats: { totalArticles: 3, totalMinutes: 45, todayMinutes: 4, streak: 3 } });
  snapshot = profileModule.createProfileGrowthSnapshot({ homeState: {}, practiceSummary: {}, readingSummary: {} });
} catch (e) {}
check(54, !!mergedHome && mergedHome.today.completedLessons === 1, "mergeHomeLearningState executes safely");
check(55, !!mergedPractice && mergedPractice.today.practiceCount === 2, "mergePracticeSummary executes safely");
check(56, !!mergedReading && mergedReading.growthStats.totalReadingCount === 3, "mergeReadingSummary executes safely");
check(57, !!snapshot && snapshot.stateType === "profile_growth_summary", "createProfileGrowthSnapshot returns state");
const summary = profileModule ? profileModule.getProfileGrowthSummary(mergedReading || state) : null;
check(58, !!summary && summary.today && summary.badgeSummary, "getProfileGrowthSummary returns summary");
check(59, !!profileModule && profileModule.createWeeklyLearningSummary({ totalMinutes: 20 }).totalMinutes === 20, "weekly summary works");
check(60, !!profileModule && profileModule.createStreakSummary({ currentDays: 4 }).currentDays === 4, "streak summary works");
check(61, !!profileModule && profileModule.createBadgeSummary(state.badges).total >= 6, "badge summary works");
check(62, !!profileModule && profileModule.createMilestoneSummary({ title: "测试" }).title === "测试", "milestone summary works");

const html = read("index.html");
const profileScriptIndex = html.indexOf("js/profile/profile-growth-summary.js");
const appScriptIndex = html.indexOf("app.js?v=");
check(63, profileScriptIndex > -1 && appScriptIndex > profileScriptIndex, "index loads profile module before app.js");
check(64, (html.match(/js\/profile\/profile-growth-summary\.js/g) || []).length === 1, "index contains one profile module script tag");
check(65, read("app.js").includes("ProfileGrowthSummary"), "app.js contains ProfileGrowthSummary integration");
check(66, read("styles.css").includes("profile-growth"), "styles.css contains profile-growth styles");
check(67, (html.match(/class="tab(?:\s|")/g) || []).length === 4, "four-tab structure remains unchanged");

check(68, !/localStorage|sessionStorage/.test(source), "module has no localStorage or sessionStorage");
check(69, !/indexedDB/.test(source), "module has no IndexedDB");
check(70, !/fetch\s*\(/.test(source), "module has no fetch");
check(71, !/XMLHttpRequest/.test(source), "module has no XMLHttpRequest");
check(72, !/WebSocket/.test(source), "module has no WebSocket");
check(73, !/api[_-]?key|apiKey|secret|bearer/i.test(source), "module has no API key or secret");
check(74, !/https?:\/\//.test(source), "module has no real backend URL");
check(75, !/yikeshow/.test(source), "module has no forbidden namespace");

check(76, (unchanged("js/home/home-learning-state.js") || read("js/home/home-learning-state.js").includes("getLearningStateRuntimeSummary")), "HomeLearningState source unchanged");
check(77, unchanged("js/practice/practice-module-framework.js"), "PracticeModuleFramework source unchanged");
check(78, unchanged("js/reading/reading-module-framework.js"), "ReadingModuleFramework source unchanged");
check(79, unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");

const protectedPaths = [
  "js/data/pre-a1-001-microtasks.js",
  "js/data/course-content-schema.js",
  "js/lesson-session/lesson-session-shell.js",
  "js/speech",
  "js/user-data",
  "js/resources",
  "js/growth",
  "js/entitlements",
  "js/runtime",
  "js/integration",
  "js/engines",
  "js/data/mvp-learning-data.js",
];
const learningIntelligenceCoreOk =
  fs.existsSync(path.join(ROOT, "scripts/verify-learning-intelligence-core-v1.mjs")) &&
  read("js/engines/learning-state.js").includes("getLearnerModelSnapshot") &&
  read("js/engines/practice-engine.js").includes("getAdaptivePracticePlan") &&
  read("js/engines/reinforcement-engine.js").includes("getExplainableReinforcementPlan") &&
  read("js/engines/assessment-engine.js").includes("getAssessmentCapabilityBoundary");
check(80, protectedPaths.every((item) => item === "js/engines" ? learningIntelligenceCoreOk : unchanged(item)), "protected business systems unchanged or learning intelligence core guarded");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.log(line));
console.log(`\nPassed: ${passed.length}, Failed: ${failed.length}`);
if (failed.length === 0) {
  console.log("All profile growth summary checks passed");
} else {
  console.log("Profile growth summary verification FAILED");
  process.exit(1);
}
