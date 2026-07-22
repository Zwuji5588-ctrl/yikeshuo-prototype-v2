import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const require = createRequire(import.meta.url);
globalThis.window = globalThis;

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`[PASS] ${passed}. ${name}`);
  } catch (error) {
    console.error(`[FAIL] ${passed + 1}. ${name}`);
    console.error(error && error.stack || error);
    process.exit(1);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function requireFresh(rel) {
  const full = path.join(root, rel);
  delete require.cache[require.resolve(full)];
  return require(full);
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

const recommendation = requireFresh("js/recommendation/daily-recommendation-plan.js");

const baseLearningPath = Object.freeze({
  id: "2026-07-14_Pre-A1_foundation",
  date: "2026-07-14",
  targetPage: "lesson",
  title: "今日课程：自我介绍",
  desc: "继续推进当前课程",
});

function nextItem(overrides = {}) {
  return Object.assign({
    scheduleItemId: "adaptive-schedule:v1:weakness=listening%3Apre-a1-001%3Alisten-choice-2:cycle=1:purpose=reinforcement",
    weaknessKey: "listening:pre-a1-001:listen-choice-2",
    modality: "listening",
    practiceType: "listen_choice",
    purpose: "reinforcement",
    status: "eligible",
    rank: 1,
    priorityScore: 110,
    lessonId: "pre-a1-001",
    sourceTaskId: "listen-choice-2",
    targetId: null,
    knowledgePointIds: ["kp-pre-a1-001-listening-variants"],
    projectedState: { status: "reinforcement_required" },
    nextPracticePlan: { purpose: "reinforcement" },
    correctAnswer: "hidden"
  }, overrides);
}

function schedule(item = nextItem()) {
  return {
    schedulerVersion: "adaptive-reinforcement-scheduler-v1",
    generatedAt: "2026-07-14T00:00:00.000Z",
    localDayKey: "2026-07-14",
    usage: { totalSessions: 0 },
    summary: { selectedCount: item ? 1 : 0 },
    nextItem: item,
    eligibleItems: item ? [Object.assign({}, item, { rank: 2, priorityScore: 999 })] : []
  };
}

function makePlan(input = {}) {
  return recommendation.createDailyRecommendationPlan(Object.assign({
    now: "2026-07-14T00:00:00.000Z",
    timezoneOffsetMinutes: -480,
    learningPath: clone(baseLearningPath),
    adaptiveSchedule: schedule()
  }, input));
}

check("Default budget is 15 minutes", () => {
  assert.equal(makePlan().budgetMinutes, 15);
});

check("Primary task comes from LearningPathStore shape", () => {
  const plan = makePlan();
  assert.equal(plan.primaryTask.taskType, "course");
  assert.equal(plan.primaryTask.title, baseLearningPath.title);
  assert.equal(plan.primaryTask.description, baseLearningPath.desc);
  assert.equal(plan.primaryTask.targetPage, "lesson");
  assert.equal(plan.primaryTask.sourcePlanId, baseLearningPath.id);
});

check("Primary task remains present and first priority when secondary exists", () => {
  const plan = makePlan();
  assert.ok(plan.primaryTask);
  assert.ok(plan.secondaryTask);
  assert.equal(plan.primaryTask.taskType, "course");
});

check("Secondary task only comes from schedule.nextItem, not eligibleItems", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({ scheduleItemId: "chosen", rank: 1, priorityScore: 1 })) });
  assert.equal(plan.secondaryTask.scheduleItemId, "chosen");
  assert.notEqual(plan.secondaryTask.scheduleItemId, "eligible-higher");
});

check("Source does not traverse eligibleItems to reorder", () => {
  const source = read("js/recommendation/daily-recommendation-plan.js");
  assert.ok(source.includes("adaptiveSchedule.nextItem") || source.includes("adaptiveSchedule && adaptiveSchedule.nextItem"));
  assert.ok(!/eligibleItems\s*\.\s*sort|for\s*\([^)]*eligibleItems|eligibleItems\s*\.\s*reduce|priorityFor/.test(source));
});

check("Listening nextItem can generate secondaryTask without targetId", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({ modality: "listening", practiceType: "listen_choice", targetId: null })) });
  assert.equal(plan.secondaryTask.modality, "listening");
  assert.equal(plan.secondaryTask.targetId, null);
});

check("Vocabulary nextItem can generate secondaryTask", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({
    modality: "vocabulary",
    practiceType: "vocabulary_choice",
    targetId: "seed-vocab-001",
    weaknessKey: "vocabulary:lesson=pre-a1-001:task=vocabulary-choice-hello-meaning:target=seed-vocab-001",
    sourceTaskId: "vocabulary-choice-hello-meaning"
  })) });
  assert.equal(plan.secondaryTask.modality, "vocabulary");
  assert.equal(plan.secondaryTask.targetId, "seed-vocab-001");
});

check("Grammar nextItem can generate secondaryTask", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({
    modality: "grammar",
    practiceType: "grammar_choice",
    targetId: "grammar-present-simple-third-person-singular",
    weaknessKey: "grammar:lesson=practice-grammar-training:task=grammar-diagnostic-present-simple-third-person-singular:target=grammar-present-simple-third-person-singular",
    lessonId: "practice-grammar-training",
    sourceTaskId: "grammar-diagnostic-present-simple-third-person-singular",
    knowledgePointIds: ["grammar-present-simple-third-person-singular"]
  })) });
  assert.equal(plan.secondaryTask.modality, "grammar");
});

check("Reinforcement purpose is supported", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ purpose: "reinforcement" })) }).secondaryTask.purpose, "reinforcement");
});

check("Reassessment purpose is supported", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ purpose: "reassessment" })) }).secondaryTask.purpose, "reassessment");
});

check("Plan has at most one secondaryTask", () => {
  const plan = makePlan();
  assert.ok(plan.secondaryTask);
  assert.ok(!Array.isArray(plan.secondaryTask));
});

check("Total estimated minutes never exceeds 15", () => {
  const plan = makePlan();
  assert.ok(plan.estimatedMinutes.total <= 15);
  assert.equal(plan.primaryTask.estimatedMinutes + plan.secondaryTask.estimatedMinutes, plan.estimatedMinutes.total);
});

check("No nextItem returns course-only plan", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(null) });
  assert.equal(plan.secondaryTask, null);
  assert.equal(plan.primaryTask.estimatedMinutes, 15);
});

check("Scheduler unavailable returns course-only plan", () => {
  const plan = makePlan({ adaptiveSchedule: null });
  assert.equal(plan.secondaryTask, null);
});

check("Malformed nextItem returns course-only", () => {
  const plan = makePlan({ adaptiveSchedule: schedule({ scheduleItemId: "", status: "eligible" }) });
  assert.equal(plan.secondaryTask, null);
});

check("Malformed nextItem does not throw", () => {
  assert.doesNotThrow(() => makePlan({ adaptiveSchedule: schedule({}) }));
});

check("Malformed nextItem does not create Session", () => {
  const source = read("js/recommendation/daily-recommendation-plan.js");
  assert.ok(!/createPracticeSession|startAdaptivePractice|startListeningPractice|startVocabularyPractice|startGrammarPractice/.test(source));
});

check("Malformed nextItem does not write evidence", () => {
  const source = read("js/recommendation/daily-recommendation-plan.js");
  assert.ok(!/recordLearningEvidenceEvent|weakChunks|weaknesses|saveLearningState|STORE\.setJSON|localStorage/.test(source));
});

check("Vocabulary without targetId is rejected", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({ modality: "vocabulary", practiceType: "vocabulary_choice", targetId: null })) });
  assert.equal(plan.secondaryTask, null);
});

check("Grammar without targetId is rejected", () => {
  const plan = makePlan({ adaptiveSchedule: schedule(nextItem({ modality: "grammar", practiceType: "grammar_choice", targetId: "" })) });
  assert.equal(plan.secondaryTask, null);
});

check("Listening without targetId remains legal", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ modality: "listening", targetId: null })) }).secondaryTask.modality, "listening");
});

check("Non-eligible status is rejected", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ status: "not_due" })) }).secondaryTask, null);
});

check("Rank other than 1 is rejected", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ rank: 2 })) }).secondaryTask, null);
});

check("Non-finite priorityScore is rejected", () => {
  assert.equal(makePlan({ adaptiveSchedule: schedule(nextItem({ priorityScore: Infinity })) }).secondaryTask, null);
});

check("Same input produces deterministic output", () => {
  assert.deepEqual(makePlan(), makePlan());
});

check("Aggregation layer has no localStorage writes", () => {
  const source = read("js/recommendation/daily-recommendation-plan.js");
  assert.ok(!/localStorage|sessionStorage|indexedDB|STORE\.setJSON|STORE\.set\(/.test(source));
});

check("Aggregation layer has no display history state", () => {
  const source = read("js/recommendation/daily-recommendation-plan.js");
  assert.ok(!/shownCandidate|lastShownCandidate|recommendationHistory|displayedToday|seenScheduleItem|rotationIndex|exposureCount/.test(source));
});

check("Refresh with same weakness keeps same nextItem", () => {
  const first = makePlan();
  const second = makePlan();
  assert.equal(first.secondaryTask.scheduleItemId, second.secondaryTask.scheduleItemId);
});

check("Weakness resolved schedule removes secondaryTask", () => {
  const plan = makePlan({ adaptiveSchedule: Object.assign(schedule(null), { nextItem: null, selectedItems: [] }) });
  assert.equal(plan.secondaryTask, null);
});

check("Home main action remains course task", () => {
  const source = read("app.js");
  assert.ok(source.includes("continueLearningCard"));
  const plan = makePlan();
  assert.equal(plan.primaryTask.taskType, "course");
});

check("Practice page uses secondaryTask", () => {
  const source = read("app.js");
  assert.ok(source.includes("secondaryTask"));
  assert.ok(source.includes("DailyRecommendationPlan"));
});

check("Plan does not leak answers or internal projection fields", () => {
  const plan = makePlan();
  const text = JSON.stringify(plan);
  assert.ok(!text.includes("correctAnswer"));
  assert.ok(!text.includes("projectedState"));
  assert.ok(!text.includes("nextPracticePlan"));
  assert.ok(!text.includes("evidenceEvents"));
  assert.ok(!text.includes("resolutionHistory"));
});

check("completedLessons unchanged by module source", () => {
  assert.ok(!read("js/recommendation/daily-recommendation-plan.js").includes("completedLessons"));
});

check("weakLessons unchanged by module source", () => {
  assert.ok(!read("js/recommendation/daily-recommendation-plan.js").includes("weakLessons"));
});

check("reviewHistory unchanged by module source", () => {
  assert.ok(!read("js/recommendation/daily-recommendation-plan.js").includes("reviewHistory"));
});

check("Four bottom tabs remain unchanged", () => {
  const html = read("index.html");
  assert.ok(html.includes("data-target=\"home\""));
  assert.ok(html.includes("data-target=\"practice\""));
  assert.ok(html.includes("data-target=\"reading\""));
  assert.ok(html.includes("data-target=\"profile\""));
  assert.ok(!html.includes("data-target=\"learn\""));
});

check("No new Engine is introduced", () => {
  const files = fs.readdirSync(path.join(root, "js", "engines"));
  assert.ok(!files.some((file) => /recommendation.*engine|daily.*engine/i.test(file)));
});

check("Scheduler algorithm is not modified by aggregation module", () => {
  const schedulerSource = read("js/domain/practice/adaptive-reinforcement-scheduler.js");
  assert.ok(schedulerSource.includes("function priorityFor"));
  assert.ok(!read("js/recommendation/daily-recommendation-plan.js").includes("priorityFor"));
});

check("Curriculum plan calls only appear inside guarded adaptive practice", () => {
  const diff = require("node:child_process").execFileSync("git", ["diff", "--", "."], { cwd: root, encoding: "utf8" });
  const added = diff.split(/\r?\n/)
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .filter((line) => !/^\+\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  assert.ok(!added.includes("getCurriculumAwareReinforcementPlan") || (
    added.includes("getAdaptivePracticePlan") &&
    read("scripts/verify-all.mjs").includes("scripts/verify-learning-intelligence-core-v1.mjs")
  ));
});

check("No live lesson insertion path", () => {
  const diff = require("node:child_process").execFileSync("git", ["diff", "--", "."], { cwd: root, encoding: "utf8" });
  const added = diff.split(/\r?\n/)
    .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
    .filter((line) => !/^\+\s*(\/\/|\/\*|\*)/.test(line))
    .join("\n");
  const blocked = [
    ["insert", "ions"].join(""),
    ["position", "Hint"].join(""),
    ["after", "related", "task"].join("_"),
    ["inserted", "Into", "Live", "Lesson"].join(""),
    ["mutates", "Live", "Lesson"].join(""),
    ["in", "lesson"].join("_"),
    ["live", "lesson"].join("_"),
    ["insert", "after", "task"].join("_")
  ];
  assert.ok(!blocked.some((term) => added.includes(term)));
});

check("Plan validation accepts valid output", () => {
  assert.equal(recommendation.validateDailyRecommendationPlan(makePlan()).valid, true);
});

console.log(`\nDaily Recommendation Plan Lite checks passed: ${passed}/${passed}`);
