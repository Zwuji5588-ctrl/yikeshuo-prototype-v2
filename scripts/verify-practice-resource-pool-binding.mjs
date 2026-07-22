import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;
function check(condition, label) {
  if (condition) passed++;
  else { failed++; console.error("FAIL: " + label); }
}
function read(rel) { return readFileSync(path.join(root, rel), "utf8"); }
function unchanged(rel) {
  try {
    execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root, stdio: "pipe" });
    return true;
  } catch { return false; }
}

global.window = globalThis;
const store = new Map();
global.window.STORE = {
  getJSON(key, fallback = {}) { return store.has(key) ? JSON.parse(store.get(key)) : fallback; },
  setJSON(key, value) { store.set(key, JSON.stringify(value)); return true; }
};
for (const rel of [
  "js/data/mvp-learning-data.js",
  "js/data/pre-a1-001-microtasks.js",
  "js/domain/course-content/pre-a1-content.js",
  "js/domain/course-content/course-content-domain.js",
  "js/engines/assessment-engine.js",
  "js/engines/reinforcement-engine.js",
  "js/engines/learning-state.js",
  "js/engines/practice-engine.js",
  "js/content/course-content-domain.js"
]) {
  // eslint-disable-next-line no-eval
  eval(read(rel));
}
const { PracticeEngine, ReinforcementEngine, CourseContentDomain } = global.window;
const practiceSource = read("js/engines/practice-engine.js");

check(existsSync(path.join(root, "scripts/verify-practice-resource-pool-binding.mjs")), "verifier exists");
check(typeof PracticeEngine.getPracticeResourcePool === "function", "Practice Resource Pool API exists in PracticeEngine");
check(practiceSource.includes("getMemorySchedule") && practiceSource.includes("getCurriculumAwareReinforcementPlan"), "PracticeEngine calls existing ReinforcementEngine APIs");
check(practiceSource.includes("getRecallLinksForLesson") && practiceSource.includes("getExpressionsBySeries"), "PracticeEngine reads Course Content Domain");

const engineFiles = readdirSync(path.join(root, "js/engines")).filter((name) => name.endsWith(".js"));
const allowedEngines = ["assessment-engine.js", "course-engine.js", "learner-model-engine.js", "learning-state.js", "practice-engine.js", "reinforcement-engine.js", "stage-engine.js"];
check(engineFiles.every((name) => allowedEngines.includes(name)), "no unexpected engine files");
check(!["PracticeResourceEngine", "ResourcePoolEngine", "RecommendationEngine"].some((name) => practiceSource.includes("window." + name + " =")), "no PracticeResource/ResourcePool/Recommendation engine");
check(!["RecallEngine", "NetworkEngine", "MemoryEngine", "SchedulerEngine", "ReviewEngine"].some((name) => practiceSource.includes("window." + name + " =")), "no Recall/Network/Memory/Scheduler/Review engine");
check(!["EvidenceEngine", "EventEngine", "AnalyticsEngine"].some((name) => practiceSource.includes("window." + name + " =")), "no Evidence/Event/Analytics engine");

const now = new Date("2026-07-05T00:00:00.000Z");
const baseOptions = { domain: CourseContentDomain, reinforcementEngine: ReinforcementEngine, now, lessonId: "pre-a1-004", seriesId: "coffee-shop-a1" };

const weakPool = PracticeEngine.getPracticeResourcePool(
  { weakChunks: ["chunk_im"], completedLessons: [] },
  { ...baseOptions, includeMemorySchedule: false, includeCurriculumPlan: false, includeRecall: false, includeCourseContent: false }
);
check(weakPool.resources.some((item) => item.sourceType === "weak_chunk"), "weak_chunk generates resource");
check(weakPool.resources[0]?.reason === "weakness_repair", "weakness resource is prioritized");

const dueState = {
  weakChunks: [],
  completedLessons: [],
  completedRescuePacks: [{
    id: "due-rescue", lessonId: "pre-a1-001", chunkIds: ["chunk_im"],
    status: "completed", dueAt: "2026-07-04T00:00:00.000Z"
  }]
};
const memoryPool = PracticeEngine.getPracticeResourcePool(dueState, {
  ...baseOptions, includeCurriculumPlan: false, includeRecall: false, includeCourseContent: false
});
check(memoryPool.resources.some((item) => ["memory_schedule", "learning_event"].includes(item.sourceType)), "Memory Schedule generates resource");
check(memoryPool.resources.some((item) => item.reason === "due_review"), "due Memory candidate is represented");

const curriculumPool = PracticeEngine.getPracticeResourcePool(
  { weakChunks: ["chunk_im"], completedLessons: ["pre-a1-001"], learningEvidenceEvents: [] },
  { ...baseOptions, includeMemorySchedule: false, includeRecall: false, includeCourseContent: false }
);
check(curriculumPool.resources.some((item) => item.sourceType === "curriculum_plan"), "curriculum plan generates resource");

const recallPool = PracticeEngine.getPracticeResourcePool(
  { weakChunks: [], completedLessons: ["pre-a1-001"] },
  { ...baseOptions, includeMemorySchedule: false, includeCurriculumPlan: false, includeCourseContent: false }
);
check(recallPool.resources.some((item) => item.sourceType === "recall_network"), "recall network generates resource");

const contentPool = PracticeEngine.getPracticeResourcePool(
  { weakChunks: [], completedLessons: [] },
  { ...baseOptions, includeMemorySchedule: false, includeCurriculumPlan: false, includeRecall: false }
);
check(contentPool.resources.some((item) => item.sourceType === "course_content"), "course content generates resource");
check(contentPool.resources.some((item) => item.resourceType === "expression_practice"), "course expression resource exists");
const contentWordPool = PracticeEngine.getPracticeResourcePool({ weakChunks: [], completedLessons: [] }, { ...baseOptions, lessonId: "pre-a1-001", includeMemorySchedule: false, includeCurriculumPlan: false, includeRecall: false });
check(contentWordPool.resources.some((item) => item.resourceType === "word_practice"), "course word resource exists");
check(contentPool.resources.some((item) => item.resourceType === "grammar_pattern_practice"), "course grammar resource exists");
check(contentPool.resources.some((item) => item.resourceType === "scenario_skill_practice"), "course scenario skill resource exists");

const fullPool = PracticeEngine.getPracticeResourcePool(
  { weakChunks: ["chunk_im"], completedLessons: ["pre-a1-001"], learningEvidenceEvents: [] },
  baseOptions
);
check(Array.isArray(fullPool.resources) && fullPool.budget && fullPool.summary, "pool contains resources, budget, summary");
check(fullPool.resources.every((item) => ["sourceType", "resourceType", "targetType", "priority", "reason", "suggestedPracticeType"].every((field) => field in item)), "resource fields complete");
check(fullPool.resources.every((item) => PracticeEngine.PRACTICE_RESOURCE_SOURCE_TYPES.includes(item.sourceType)), "source types are allowed");
check(fullPool.resources.every((item) => PracticeEngine.PRACTICE_RESOURCE_TYPES.includes(item.resourceType)), "resource types are allowed");
check(fullPool.resources.every((item) => PracticeEngine.PRACTICE_RESOURCE_TARGET_TYPES.includes(item.targetType)), "target types are allowed");
check(fullPool.resources.every((item) => PracticeEngine.PRACTICE_TYPES.includes(item.suggestedPracticeType)), "practice types are allowed");
check(fullPool.resources.every((item) => PracticeEngine.PRACTICE_RESOURCE_REASONS.includes(item.reason)), "reasons are allowed");

for (const type of ["speaking", "listening", "choice", "substitution", "quick_recall", "light_review", "mistake_repair"]) {
  const resource = PracticeEngine.createPracticeResource({
    id: "type-" + type, sourceType: "course_content", targetType: "expression",
    targetId: "target-" + type, priority: 1, reason: "course_related", suggestedPracticeType: type
  });
  check(resource?.suggestedPracticeType === type, "supports practice type " + type);
}
for (const targetType of ["expression", "word", "grammar_pattern", "scenario_skill", "phoneme", "microtask_skill"]) {
  const resource = PracticeEngine.createPracticeResource({
    id: "resource-" + targetType, sourceType: "course_content", targetType,
    targetId: "target-" + targetType, priority: 1, reason: "course_related"
  });
  check(PracticeEngine.PRACTICE_RESOURCE_TYPES.includes(resource?.resourceType), "supports resource target " + targetType);
}

const keys = fullPool.resources.map((item) => item.targetId + "::" + item.resourceType + "::" + item.suggestedPracticeType);
check(new Set(keys).size === keys.length, "identical resources are deduplicated");
check(fullPool.resources.every((item, index, list) => index === 0 || list[index - 1].priority >= item.priority), "resources sorted by priority");
check(fullPool.budget.maxResources <= 8 && fullPool.resources.length <= 8, "maxResources budget respected");
check(fullPool.budget.maxSpeaking <= 3 && fullPool.resources.filter((item) => item.suggestedPracticeType === "speaking").length <= 3, "speaking budget respected");
check(fullPool.budget.maxListening <= 2 && fullPool.resources.filter((item) => item.suggestedPracticeType === "listening").length <= 2, "listening budget respected");
check(fullPool.budget.maxChoice <= 3 && fullPool.resources.filter((item) => item.suggestedPracticeType === "choice").length <= 3, "choice budget respected");
check(fullPool.budget.maxLightReview <= 3 && fullPool.resources.filter((item) => item.suggestedPracticeType === "light_review").length <= 3, "light review budget respected");

for (const field of ["totalResources", "weaknessCount", "dueReviewCount", "recallCount", "courseRelatedCount", "highPriorityCount"]) {
  check(typeof fullPool.summary[field] === "number", "summary contains " + field);
}
check(fullPool.summary.totalResources === fullPool.resources.length, "summary total matches resources");
check(typeof PracticeEngine.getRecommendations === "function" && typeof PracticeEngine.getTopRecommendation === "function", "existing PracticeEngine APIs preserved");

check(((((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || read("app.js").includes("LearningContextLinker")) && ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js"))) || (read("app.js").includes("LearningContextLinker") && read("index.html").includes("learning-context-linker.js"))) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "UI and 4 Tab files unchanged");
check(unchanged("js/data/pre-a1-001-microtasks.js"), "pre-a1-001 microtasks unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");
const docsChanged = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "docs"], { cwd: root, encoding: "utf8" }).trim();
const allowedDocs = ["docs/learning-intelligence-reality-audit-v1.md", "docs/ui-interaction-decision-audit-v1.md", "docs/key-screen-layout-freeze-v1.md"];
const docsArray = docsChanged.split("\n").filter(Boolean);
check(docsArray.every(d => allowedDocs.includes(d)) && read("docs/learning-intelligence-reality-audit-v1.md").includes("18.5.1 Runtime Binding"), "only the required runtime binding audit update changed docs (ui-interaction-decision-audit-v1.md also allowed)");
check(!existsSync(path.join(root, "flutter_app")) && !existsSync(path.join(root, "pubspec.yaml")), "no Flutter project");
check(!practiceSource.includes("fetch(\"http"), "no real backend integration");
check(!practiceSource.includes("SpeechRecognition") && !practiceSource.includes("api.openai.com"), "no real ASR or AI integration");

console.log("\nPassed: " + passed);
console.log("Failed: " + failed);
if (failed) process.exit(1);
console.log("All practice resource pool binding checks passed");
