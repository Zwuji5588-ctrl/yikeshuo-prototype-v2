import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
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

function syntaxOk(rel) {
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}`);
  if (start < 0) return "";
  const brace = source.indexOf("{", start);
  if (brace < 0) return "";
  let depth = 0;
  for (let i = brace; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") depth--;
    if (depth === 0) return source.slice(start, i + 1);
  }
  return source.slice(start);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stable(value) {
  return JSON.stringify(value);
}

const modulePath = "js/system/profile-data-view-model.js";
const verifierPath = "scripts/verify-profile-data-unification.mjs";
const appPath = "app.js";
const indexPath = "index.html";
const stylesPath = "styles.css";

check(1, exists(modulePath), "ProfileDataViewModel module exists");
check(2, syntaxOk(verifierPath), "profile data verifier syntax ok");
check(3, !exists(modulePath) || syntaxOk(modulePath), "profile-data-view-model.js syntax ok");

const moduleSource = exists(modulePath) ? read(modulePath) : "";
check(4, !!moduleSource && moduleSource.includes("buildProfileDataViewModel"), "module exports buildProfileDataViewModel");
check(5, !!moduleSource && moduleSource.includes("buildProfileLearningSummary"), "module exports buildProfileLearningSummary");
check(6, !!moduleSource && moduleSource.includes("buildProfileGrowthSummary"), "module exports buildProfileGrowthSummary");
check(7, !!moduleSource && moduleSource.includes("buildProfileAchievementSummary"), "module exports buildProfileAchievementSummary");
check(8, !!moduleSource && moduleSource.includes("buildProfileServiceSummary"), "module exports buildProfileServiceSummary");
check(9, !!moduleSource && moduleSource.includes("window.ProfileDataViewModel"), "module mounts window.ProfileDataViewModel");
check(10, !!moduleSource && moduleSource.includes("module.exports"), "module supports CommonJS require");
check(11, !!moduleSource && !/\bdocument\b|querySelector|getElementById/.test(moduleSource), "module does not access DOM");
check(12, !!moduleSource && !/\blocalStorage\b|sessionStorage|indexedDB/.test(moduleSource), "module does not access browser storage");
check(13, !!moduleSource && !/\bSTORE\b/.test(moduleSource), "module does not access STORE");
check(14, !!moduleSource && !/\bLearningState\b/.test(moduleSource), "module does not directly access LearningState");
check(15, !!moduleSource && !/Date\.now\s*\(/.test(moduleSource), "module does not call Date.now");
check(16, !!moduleSource && !/Math\.random\s*\(/.test(moduleSource), "module does not generate random data");

let mod = null;
try {
  mod = exists(modulePath) ? require(path.join(ROOT, modulePath)) : null;
} catch {
  mod = null;
}

const fixture = {
  learningState: {
    completedLessons: ["pre-a1-001", "pre-a1-001", "pre-a1-002"],
    currentCefrStage: "A1",
    lessonResults: {
      "pre-a1-001": { status: "passed" },
      "pre-a1-002": { status: "mastered" }
    }
  },
  runtimeProgressSummary: {
    todayMinutes: 12,
    weeklyMinutes: 42,
    totalStudyMinutes: 130,
    courseCompletedCount: 2,
    currentLessonProgressPercent: 38,
    currentLevel: "A1",
    currentStage: "A1",
    streakDays: 5,
    readingMinutes: 31,
    articlesRead: 2,
    todayNewWords: 3,
    badgeProgressList: [
      { id: "streak-7", title: "坚持一周", status: "in_progress", progress: 5, target: 7 },
      { id: "lesson-starter", title: "闯关新星", status: "unlocked", progress: 1, target: 1 },
      { id: "reading-sprout", title: "阅读新芽", status: "unlocked", progress: 1, target: 1 }
    ],
    growthSeries: {
      vocabulary: [{ date: "2026-07-15", value: 4 }],
      pronunciation: [{ date: "2026-07-15", value: 80 }],
      fluency: [{ date: "2026-07-15", value: 70 }],
      duration: [{ date: "2026-07-15", value: 9 }]
    }
  },
  vocabularyProjection: {
    counts: { total: 5, new: 1, due: 1, focus: 1, learning: 1, mastered: 1, suspended: 1, attempted: 4 },
    capability: { score: 58, masteredRatio: 0.25, focusRatio: 0.25, dueRatio: 0.25, learningRatio: 0.25, attemptedCount: 4 }
  },
  readingState: {
    summary: { completedCount: 2, readingMinutes: 31, savedArticleCount: 4, todayNewWords: 3 }
  },
  growthState: {
    streak: { currentDays: 4, bestDays: 8 },
    weekly: { totalMinutes: 40 },
    growthStats: { totalCompletedLessons: 1, totalPracticeCount: 6, totalReadingCount: 2 },
    badges: [{ id: "legacy", status: "locked", progress: 0, target: 1 }]
  },
  streakState: { days: 6, longestDays: 9 },
  achievementState: {
    badges: [
      { id: "a", title: "A", status: "unlocked" },
      { id: "b", title: "B", status: "locked" },
      { id: "c", title: "C", status: "in_progress" },
      { id: "d", title: "D", status: "unlocked" }
    ]
  },
  membershipState: { tier: "trial", isMember: true, expiryAt: "2026-07-30T00:00:00.000Z", upgradeAvailable: true, shareRewardAvailable: true },
  userProfile: { nickname: "Mina", avatar: "avatar.png", level: "A1 Learner" },
  servicesState: { makeUpCheckInRemaining: 1, learningRecordShareAvailable: true, settingsAvailable: true },
  now: "2026-07-16T00:00:00.000Z"
};

const before = clone(fixture);
let vm = null;
let vm2 = null;
let emptyVm = null;
try {
  vm = mod?.buildProfileDataViewModel?.(fixture);
  vm2 = mod?.buildProfileDataViewModel?.(fixture);
  emptyVm = mod?.buildProfileDataViewModel?.({});
} catch {
  vm = null;
}

check(17, !!emptyVm && !!emptyVm.user && !!emptyVm.learning && !!emptyVm.vocabulary && !!emptyVm.reading && !!emptyVm.growth && !!emptyVm.achievements && !!emptyVm.membership && !!emptyVm.services, "empty state output is complete and safe");
check(18, !!vm && stable(vm) === stable(vm2), "same input produces deterministic output");
check(19, stable(fixture) === stable(before), "input object is not mutated");
check(20, vm?.user?.nickname === "Mina" && vm?.user?.avatar === "avatar.png", "user basic information correct");
check(21, vm?.membership?.tier === "trial" && vm?.membership?.isMember === true && vm?.membership?.shareRewardAvailable === true, "membership state correct");
check(22, vm?.learning?.todayStudyMinutes === 12 && vm?.learning?.weeklyStudyMinutes === 42 && vm?.learning?.totalStudyMinutes === 130, "today weekly and total study minutes stay separated");
check(23, vm?.learning?.completedLessonCount === 2, "completedLessonCount is deduplicated");
check(24, vm?.learning?.currentStage === "A1", "currentStage comes from formal learning state");
check(25, vm?.learning?.streakDays === 6 && vm?.learning?.longestStreakDays === 9, "streak uses the provided single source");
check(26, vm?.vocabulary?.total === 5 && vm?.vocabulary?.mastered === 1 && vm?.vocabulary?.total !== vm?.vocabulary?.mastered, "vocabulary total and mastered are separated");
check(27, vm?.vocabulary?.focus === 1 && vm?.vocabulary?.due === 1 && vm?.vocabulary?.capabilityScore === 58, "vocabulary stats come from Phase 2D projection");
check(28, vm?.reading?.completedArticleCount === 2 && vm?.reading?.readingMinutes === 31 && vm?.reading?.savedArticleCount === 4 && vm?.reading?.newWordCount === 3, "reading stats come from reading state");
check(29, Array.isArray(vm?.growth?.vocabularyGrowth) && vm.growth.vocabularyGrowth.length === 1 && vm.growth.weeklyActivity.totalMinutes === 42, "growth history and current weekly stats are not mixed");
check(30, vm?.achievements?.unlockedCount === 2 && vm?.achievements?.totalCount === 4 && vm?.achievements?.recentBadges?.length === 3, "achievement summary is derived from formal badge data");
check(31, vm?.services?.makeUpCheckInRemaining === 1 && vm?.services?.learningRecordShareAvailable === true && vm?.services?.settingsAvailable === true, "service summary correct");

const app = read(appPath);
const index = read(indexPath);
const styles = read(stylesPath);
const buildProfileBody = functionBody(app, "buildProfileViewModel");
const shareBody = functionBody(app, "syncShareStats");

check(32, index.includes("js/system/profile-data-view-model.js"), "index.html loads profile-data-view-model.js");
check(33, index.indexOf("js/system/profile-data-view-model.js") > -1 && index.indexOf("app.js?v=") > index.indexOf("js/system/profile-data-view-model.js"), "profile data view model loads before app.js");
check(34, app.includes("function getCurrentProfileDataViewModel"), "runtime wrapper getCurrentProfileDataViewModel exists");
check(35, buildProfileBody.includes("getCurrentProfileDataViewModel"), "Profile first render uses unified view model");
check(36, buildProfileBody.includes("profileData"), "Profile direct refresh path consumes one snapshot");
check(37, !buildProfileBody.includes("document.getElementById(\"profileUsername\")"), "Profile build no longer reads nickname from DOM text");
check(38, !buildProfileBody.includes("STORE.getJSON(\"yks_user_profile\""), "Profile build no longer reads STORE directly");
check(39, shareBody.includes("getCurrentProfileDataViewModel"), "share stats use unified profile view model");
check(40, !shareBody.includes("STORE.get(STORE.KEYS.STREAK)") && !shareBody.includes("RuntimeProgressSummary?.buildProgressSummary"), "share stats no longer duplicate streak or vocabulary formulas");
check(41, app.includes("renderProfileViewModel(viewModel)") && app.includes("viewModel.profileData"), "rendered Profile view model carries unified profile data");
check(42, /ProfileDataViewModel\??\.buildProfileDataViewModel/.test(app), "runtime wrapper calls ProfileDataViewModel");
check(43, !app.includes("ProfileDataViewModel.buildProfileDataViewModel({})"), "runtime wrapper does not fake empty profile data when formal inputs exist");
check(44, styles.includes("page-profile"), "styles.css still contains existing Profile styles");
check(45, !styles.includes("profile-data-view-model"), "no Profile visual styles added for data unification");
check(46, (index.match(/class=\"tab(?:\s|\")/g) || []).length === 4, "four bottom tabs remain");
check(47, !app.includes("weakWords") || app.includes("vocabularySignalsToAdaptiveWeaknesses"), "Profile data unification does not restore weakWords as profile source");

const verifyAll = read("scripts/verify-all.mjs");
const verifyRunner = read("scripts/verify-verify-all-runner.mjs");
check(48, (verifyAll.match(/scripts\/verify-profile-data-unification\.mjs/g) || []).length === 1, "Profile data verifier registered once in verify-all");
check(49, (verifyRunner.match(/scripts\/verify-profile-data-unification\.mjs/g) || []).length === 1, "Profile data verifier registered once in verify-verify-all-runner");
const verifierSource = read(verifierPath);
check(50, !/execFileSync\s*\([^)]*verify-all\.mjs|spawnSync\s*\([^)]*verify-all\.mjs/.test(verifierSource), "focused verifier does not run verify-all");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length) process.exit(1);
console.log("All profile data unification checks passed");
