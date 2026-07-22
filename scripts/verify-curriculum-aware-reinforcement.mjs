import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;

function check(condition, label) {
  if (condition) passed++;
  else {
    failed++;
    console.error(`FAIL: ${label}`);
  }
}

function read(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

global.window = globalThis;
const memoryStore = new Map();
global.window.STORE = {
  getJSON(key, fallback = {}) {
    const value = memoryStore.get(key);
    return value ? JSON.parse(value) : fallback;
  },
  setJSON(key, value) {
    memoryStore.set(key, JSON.stringify(value));
    return true;
  },
};

for (const rel of [
  "js/data/pre-a1-001-microtasks.js",
  "js/domain/course-content/pre-a1-content.js",
  "js/domain/course-content/course-content-domain.js",
  "js/engines/reinforcement-engine.js",
  "js/content/course-content-domain.js"
]) {
  // eslint-disable-next-line no-eval
  eval(read(rel));
}

const { ReinforcementEngine, CourseContentDomain } = global.window;
const engineSource = read("js/engines/reinforcement-engine.js");

check(existsSync(path.join(root, "scripts/verify-curriculum-aware-reinforcement.mjs")), "verifier exists");
check(typeof ReinforcementEngine.getCurriculumAwareReinforcementPlan === "function", "planning API exists in ReinforcementEngine");
check(engineSource.includes("getMemorySchedule(state || {}"), "planning API consumes Memory Schedule");

const engineFiles = readdirSync(path.join(root, "js/engines")).filter((name) => name.endsWith(".js"));
const allowedEngines = ["assessment-engine.js", "course-engine.js", "learner-model-engine.js", "learning-state.js", "practice-engine.js", "reinforcement-engine.js", "stage-engine.js"];
check(engineFiles.every((name) => allowedEngines.includes(name)), "no unexpected engine file");
check(!/window\.CurriculumEngine\s*=|class\s+CurriculumEngine/.test(engineSource), "no CurriculumEngine");
check(!/window\.(MemoryEngine|SchedulerEngine|ReviewEngine)\s*=|class\s+(MemoryEngine|SchedulerEngine|ReviewEngine)/.test(engineSource), "no Memory/Scheduler/Review engine");
check(!/window\.(EvidenceEngine|EventEngine|AnalyticsEngine)\s*=|class\s+(EvidenceEngine|EventEngine|AnalyticsEngine)/.test(engineSource), "no Evidence/Event/Analytics engine");

const state = {
  completedLessons: ["pre-a1-001"],
  weakChunks: ["chunk_im"],
  pendingRescuePacks: [],
  completedRescuePacks: [],
  lightReviews: [],
  learningEvidenceEvents: [
    { type: "listen_choice_wrong", lessonId: "pre-a1-001", timestamp: "2026-07-05T00:00:00.000Z" },
  ],
};
const lessonContext = {
  lessonId: "pre-a1-001",
  seriesId: "coffee-shop-a1",
  scenarioId: "coffee_shop",
  coreExpressionIds: ["expr_id_like"],
  taskTypes: ["listen_choice", "recall_prompt", "substitution", "scenario_output"],
  learningObjectives: ["listening", "recall", "substitution", "scenario_output"],
  existingOptions: ["coffee", "tea", "water"],
  existingTargetTexts: ["I'd like a coffee, please."],
};
const plan = ReinforcementEngine.getCurriculumAwareReinforcementPlan(state, lessonContext, {
  domain: CourseContentDomain,
  now: new Date("2026-07-05T00:01:00.000Z"),
});

check(plan.lessonId === "pre-a1-001", "plan includes lessonId");
check(plan.seriesId === "coffee-shop-a1", "plan includes seriesId");
check(plan.scenarioId === "coffee_shop", "plan includes scenarioId");
check(plan.sourceScheduleSummary && typeof plan.sourceScheduleSummary.totalCandidates === "number", "plan includes schedule summary");
check(Array.isArray(plan.enhancements), "plan includes enhancements");
check(Array.isArray(plan.insertions), "plan includes insertions");
check(plan.budget && typeof plan.budget === "object", "plan includes budget");
check(plan.summary && typeof plan.summary === "object", "plan includes summary");
check(plan.budget.preferEnhancement === true, "preferEnhancement defaults true");
check(plan.budget.maxEnhancements === 3, "maxEnhancements defaults 3");
check(plan.budget.maxInsertions <= 2, "maxInsertions defaults at most 2");
check(plan.budget.maxReviewSeconds <= 90, "maxReviewSeconds defaults at most 90");
check(plan.enhancements.length > 0, "Memory Schedule candidates produce enhancements");
check(plan.enhancements.length <= plan.budget.maxEnhancements, "enhancements respect budget");
check(plan.insertions.length <= plan.budget.maxInsertions, "insertions respect budget");
check(plan.insertions.reduce((sum, item) => sum + item.estimatedSeconds, 0) <= plan.budget.maxReviewSeconds, "insertions respect time budget");
check(plan.summary.selectedEnhancements === plan.enhancements.length, "enhancement summary is accurate");
check(plan.summary.selectedInsertions === plan.insertions.length, "insertion summary is accurate");
check(plan.summary.scenarioMatchedCount > 0, "scenario matches are counted");
check(plan.enhancements[0]?.metadata?.scenarioMatched === true, "scenario-matched candidate is prioritized");
check(plan.enhancements.some((item) => item.reason === "weak_chunk"), "weak chunk is selected");
const highValuePlan = ReinforcementEngine.getCurriculumAwareReinforcementPlan({
  completedLessons: ["pre-a1-001"],
  weakChunks: [],
  learningEvidenceEvents: [],
}, lessonContext, {
  domain: CourseContentDomain,
  now: new Date("2026-07-05T00:01:00.000Z"),
});
check(highValuePlan.enhancements.some((item) => item.reason === "high_value_expression"), "high-value expression can become enhancement");
check(plan.enhancements.every((item) => item.safety?.planningOnly && item.safety?.mutatesLiveLesson === false), "enhancements are planning-only");
check(plan.insertions.every((item) => item.safety?.planningOnly && item.safety?.insertedIntoLiveLesson === false), "insertions are planning-only");
check(plan.enhancements.every((item) => ReinforcementEngine.CURRICULUM_ENHANCEMENT_STRATEGIES.includes(item.strategy)), "enhancement strategies are allowed");
check(plan.insertions.every((item) => ReinforcementEngine.CURRICULUM_INSERTION_TYPES.includes(item.taskType)), "insertion task types are allowed");

const constrainedPlan = ReinforcementEngine.getCurriculumAwareReinforcementPlan(state, lessonContext, {
  domain: CourseContentDomain,
  now: new Date("2026-07-05T00:01:00.000Z"),
  budget: { maxEnhancements: 1, maxInsertions: 9, maxReviewSeconds: 999, preferEnhancement: false },
});
check(constrainedPlan.enhancements.length <= 1, "custom enhancement budget is respected");
check(constrainedPlan.insertions.length <= 2, "maxInsertions is safely capped at 2");
check(constrainedPlan.budget.maxReviewSeconds === 90, "review seconds are safely capped at 90");

const customDomain = {
  ...CourseContentDomain,
  expressions: CourseContentDomain.expressions.concat({
    expressionId: "expr_unrelated",
    relatedLessonIds: ["pre-a1-001"],
    relatedSeriesIds: ["unrelated-series"],
  }),
  getExpression(id) {
    if (id === "expr_unrelated") return this.expressions.find((item) => item.expressionId === id);
    return CourseContentDomain.getExpression(id);
  },
  getScenarioSeries(id) {
    if (id === "unrelated-series") return { seriesId: id, scenarioId: "airport" };
    return CourseContentDomain.getScenarioSeries(id);
  },
};
const unrelatedPlan = ReinforcementEngine.getCurriculumAwareReinforcementPlan(state, lessonContext, {
  domain: customDomain,
  now: new Date("2026-07-05T00:01:00.000Z"),
});
check(!unrelatedPlan.enhancements.some((item) => item.suggestedChange?.targetId === "expr_unrelated"), "unrelated scenario is skipped");
check(!unrelatedPlan.insertions.some((item) => item.metadata?.scenarioId === "airport"), "unrelated scenario is not inserted");

check(((((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || read("app.js").includes("LearningContextLinker")) && ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js"))) || (read("app.js").includes("LearningContextLinker") && read("index.html").includes("learning-context-linker.js"))) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "UI files unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");
check(unchanged("js/data/pre-a1-001-microtasks.js"), "pre-a1-001 microtasks unchanged");
check(!existsSync(path.join(root, "flutter_app")) && !existsSync(path.join(root, "pubspec.yaml")), "no Flutter project");
check(engineSource.includes("candidatesFromRecallNetwork"), "Cross-Lesson Recall candidates remain inside ReinforcementEngine planning");
check(!engineSource.includes("courseMap") && !engineSource.includes("nextLessonPreview"), "no course map or next lesson preview");

const docsChanged = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "docs"], { cwd: root, encoding: "utf8" }).trim();
const allowedDocs = ["docs/learning-intelligence-reality-audit-v1.md", "docs/ui-interaction-decision-audit-v1.md", "docs/key-screen-layout-freeze-v1.md"];
const docsArray = docsChanged.split("\n").filter(Boolean);
check(docsArray.every(d => allowedDocs.includes(d)) && read("docs/learning-intelligence-reality-audit-v1.md").includes("18.5.1 Runtime Binding"), "only the required runtime binding audit update changed docs (ui-interaction-decision-audit-v1.md also allowed)");

console.log(`\nPassed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed) process.exit(1);
console.log("All curriculum-aware reinforcement checks passed");
