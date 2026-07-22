import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const passed = [];
const failed = [];

function check(id, condition, label) {
  (condition ? passed : failed).push(`[${condition ? "PASS" : "FAIL"}] ${id}. ${label}`);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}`);
  if (start < 0) return "";
  const brace = source.indexOf("{", start);
  let depth = 0;
  for (let index = brace; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(start, index + 1);
  }
  return "";
}

const runtimeSource = read("js/system/runtime-progress-summary.js");
const appSource = read("app.js");
const indexSource = read("index.html");
const profileModule = require(path.join(ROOT, "js/system/profile-data-view-model.js"));
const vocabularyProjection = require(path.join(ROOT, "js/domain/memory/vocabulary-memory-consumer-projection.js"));

function abilityFor(memoryItems) {
  const window = {
    LearningState: {
      getLearningState() {
        return {
          completedLessons: [],
          lessonResults: {},
          weaknesses: [],
          pendingRescuePacks: [],
          completedRescuePacks: [],
          reviewHistory: [],
          memoryItems
        };
      }
    },
    VocabularyMemoryConsumerProjection: vocabularyProjection,
    STORE: {
      get() { return null; },
      getJSON() { return {}; }
    }
  };
  const sandbox = { window, console, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, isFinite };
  vm.createContext(sandbox);
  vm.runInContext(runtimeSource, sandbox);
  return sandbox.window.RuntimeProgressSummary.getAbilityGrowth();
}

const future = "2999-01-01T00:00:00.000Z";
const masteredAbility = abilityFor({
  "word:coffee": {
    itemKey: "word:coffee",
    itemType: "word",
    status: "mastered",
    text: "coffee",
    nextReviewAt: future
  }
});
const dimensionMaxTotal = Object.values(masteredAbility.dimensions).reduce((sum, item) => sum + item.maxScore, 0);
check(1, masteredAbility.dimensions.vocabulary.score === 180, "mastered vocabulary maps the 0-100 capability rate onto the 180-point dimension");
check(2, masteredAbility.dimensions.vocabulary.maxScore === 180, "vocabulary dimension advertises its formal 180-point budget");
check(3, dimensionMaxTotal === 1000, `ability dimension budgets sum to 1000 (got ${dimensionMaxTotal})`);

function runtimeSummaryForWeeklyActivity() {
  const recent = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const old = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const learningState = {
    completedLessons: ["recent-lesson", "old-lesson"],
    lessonResults: {
      "recent-lesson": { status: "passed", completedAt: recent },
      "old-lesson": { status: "passed", completedAt: old }
    },
    learningEvidenceEvents: [],
    memoryItems: {},
    weaknesses: [],
    pendingRescuePacks: [],
    completedRescuePacks: [],
    reviewHistory: []
  };
  const readingState = {
    articles: {
      recent: { progressPercent: 100, completedAt: recent },
      old: { progressPercent: 100, completedAt: old }
    },
    readLaterIds: []
  };
  const window = {
    LearningState: { getLearningState() { return learningState; } },
    PracticeModuleFramework: {
      getCurrentPracticeModuleFrameworkState() {
        return { today: {}, recentActivities: [{ activityId: "recent", createdAt: recent }, { activityId: "old", createdAt: old }] };
      }
    },
    ReadingUserState: {
      loadReadingUserState() { return readingState; },
      getReadingStateProjection() { return { summary: {} }; }
    },
    ReadingContentRegistry: { getAllReadingArticles() { return []; } },
    VocabularyMemoryConsumerProjection: vocabularyProjection,
    LearningActivityLedger: { getSummary() { return {}; } },
    STORE: { get() { return null; }, getJSON() { return {}; } }
  };
  const sandbox = { window, console, Date, Math, JSON, Object, Array, Number, String, Boolean, Set, Map, isFinite };
  vm.createContext(sandbox);
  vm.runInContext(runtimeSource, sandbox);
  return sandbox.window.RuntimeProgressSummary.buildProgressSummary();
}

const weeklyRuntime = runtimeSummaryForWeeklyActivity();
check("3a", weeklyRuntime.weeklyCourseCompletedCount === 1, "runtime derives weekly lessons from formal lesson result timestamps");
check("3b", weeklyRuntime.weeklyPracticeCompletedCount === 1, "runtime derives weekly practices from formal activity timestamps");
check("3c", weeklyRuntime.weeklyReadingCompletedCount === 1, "runtime derives weekly reading from formal completion timestamps");

const profileVm = profileModule.buildProfileDataViewModel({
  runtimeProgressSummary: {
    weeklyMinutes: 55,
    courseCompletedCount: 9,
    practiceCompletedCount: 8,
    articlesRead: 7,
    weeklyCourseCompletedCount: 2,
    weeklyPracticeCompletedCount: 3,
    weeklyReadingCompletedCount: 4
  }
});
check(4, profileVm.growth.weeklyActivity.completedLessonCount === 2, "Profile weekly lesson count uses the weekly runtime projection");
check(5, profileVm.growth.weeklyActivity.practiceCount === 3, "Profile weekly practice count uses the weekly runtime projection");
check(6, profileVm.growth.weeklyActivity.readingCount === 4, "Profile weekly reading count uses the weekly runtime projection");

check(7, typeof profileModule.buildProfileBadgeGallery === "function", "Profile exposes a pure formal badge gallery projection");
const badgeGallery = profileModule.buildProfileBadgeGallery?.({
  badges: [
    { id: "lesson-starter", title: "闯关新星", description: "完成第一节课程", progress: 0, target: 1, status: "locked" },
    { id: "reading-sprout", title: "阅读新芽", description: "完成第一篇阅读", progress: 1, target: 1, status: "unlocked" }
  ]
});
check(8, badgeGallery?.unlockedCount === 1 && badgeGallery?.totalCount === 2, "badge gallery counts only formal runtime badges");
check(9, badgeGallery?.items?.[0]?.status === "locked" && badgeGallery?.items?.[1]?.status === "unlocked", "badge gallery preserves formal lock states without time-of-day side effects");

const seedBody = functionBody(appSource, "seedErrorbook");
const legacyErrorbookBody = functionBody(appSource, "isLegacyDemoErrorbook");
let seededErrorbook = null;
try {
  const fakeStore = {
    KEYS: { ERRORBOOK: "yks_errorbook" },
    get() { return null; },
    getJSON() { return null; },
    setJSON(key, value) { seededErrorbook = value; }
  };
  vm.runInNewContext(`${legacyErrorbookBody}; ${seedBody}; seedErrorbook();`, { STORE: fakeStore });
} catch {}
check(10, seededErrorbook?.correctedCount === 0, "a new user error book starts with zero corrected items");
check(11, Array.isArray(seededErrorbook?.errors) && seededErrorbook.errors.length === 0, "a new user error book does not receive demo mistakes");

let migratedErrorbook = null;
try {
  const legacyDemo = {
    correctedCount: 12,
    errors: ["eb1", "eb2", "eb3", "eb4", "eb5", "eb6"].map((id) => ({ id }))
  };
  const fakeStore = {
    KEYS: { ERRORBOOK: "yks_errorbook" },
    get() { return JSON.stringify(legacyDemo); },
    getJSON() { return legacyDemo; },
    setJSON(key, value) { migratedErrorbook = value; }
  };
  vm.runInNewContext(`${legacyErrorbookBody}; ${seedBody}; seedErrorbook();`, { STORE: fakeStore });
} catch {}
check("11a", migratedErrorbook?.correctedCount === 0 && migratedErrorbook?.errors?.length === 0, "the untouched legacy demo error book is safely migrated to an empty formal state");

let realErrorbookWasOverwritten = false;
try {
  const realState = { correctedCount: 1, errors: [{ id: "user-error-1" }] };
  const fakeStore = {
    KEYS: { ERRORBOOK: "yks_errorbook" },
    get() { return JSON.stringify(realState); },
    getJSON() { return realState; },
    setJSON() { realErrorbookWasOverwritten = true; }
  };
  vm.runInNewContext(`${legacyErrorbookBody}; ${seedBody}; seedErrorbook();`, { STORE: fakeStore });
} catch {}
check("11b", !realErrorbookWasOverwritten, "real user error-book data is never removed by the legacy migration");

const syncHomeBody = functionBody(appSource, "syncHomeProgress");
const buildHomeBody = functionBody(appSource, "buildHomeViewModel");
check(12, !syncHomeBody.includes("getStreak(true)"), "opening Home does not persist a legacy streak day");
check(13, !/summary\.streakDays\s*\|\|\s*getStreak/.test(buildHomeBody), "Home renders the authoritative runtime streak even when it is zero");

const emptyCta = indexSource.match(/<button[^>]*data-target="word-practice"[^>]*>[^<]*<\/button>/)?.[0] || "";
check(14, /disabled|aria-disabled="true"/.test(emptyCta), "empty vocabulary CTA is disabled before resources are available");
check(15, appSource.includes("syncVocabularyTrainingAvailability"), "vocabulary CTA availability is synchronized from the real word pool");
check(16, indexSource.includes("会员解锁完整记录"), "free-user growth record copy explains the membership boundary before navigation");

passed.forEach((line) => console.log(line));
failed.forEach((line) => console.error(line));
console.log(`\nTotal: ${passed.length + failed.length}`);
console.log(`Passed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);
process.exit(failed.length ? 1 : 0);
