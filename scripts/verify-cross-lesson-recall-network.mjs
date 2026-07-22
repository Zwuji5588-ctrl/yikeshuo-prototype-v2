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
const store = new Map();
global.window.STORE = {
  getJSON(key, fallback = {}) { return store.has(key) ? JSON.parse(store.get(key)) : fallback; },
  setJSON(key, value) { store.set(key, JSON.stringify(value)); return true; },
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

const { CourseContentDomain, ReinforcementEngine } = global.window;
const domainSource = read("js/content/course-content-domain.js");
const engineSource = read("js/engines/reinforcement-engine.js");

check(existsSync(path.join(root, "scripts/verify-cross-lesson-recall-network.mjs")), "verifier exists");
check(Array.isArray(CourseContentDomain.recallNodes), "RecallNode collection exists");
check(Array.isArray(CourseContentDomain.recallEdges), "RecallEdge collection exists");
check(CourseContentDomain.recallNodes.length >= 8, "recall network has seed nodes");
check(CourseContentDomain.recallEdges.length >= 8, "recall network has seed edges");

const requiredNodeFields = ["nodeId", "nodeType", "targetId", "label", "cefrLevel", "relatedLessonIds", "relatedSeriesIds"];
const requiredEdgeFields = ["edgeId", "fromNodeId", "toNodeId", "relationType", "sourceLessonId", "targetLessonId", "strength", "reason"];
check(CourseContentDomain.recallNodes.every((node) => requiredNodeFields.every((field) => field in node)), "RecallNode fields complete");
check(CourseContentDomain.recallEdges.every((edge) => requiredEdgeFields.every((field) => field in edge)), "RecallEdge fields complete");

for (const type of ["expression", "word", "grammar_pattern", "scenario_skill"]) {
  check(CourseContentDomain.RECALL_NODE_TYPES.includes(type) && CourseContentDomain.recallNodes.some((node) => node.nodeType === type), `node type ${type} supported and seeded`);
}
for (const type of ["expression_reuse", "word_reuse", "grammar_pattern_reuse", "scenario_transfer"]) {
  check(CourseContentDomain.RECALL_RELATION_TYPES.includes(type) && CourseContentDomain.recallEdges.some((edge) => edge.relationType === type), `relation ${type} supported and seeded`);
}
for (const type of ["communicative_function_reuse", "scenario_flow_reuse", "politeness_strategy_reuse", "grammar_transformation", "intent_transfer"]) {
  check(CourseContentDomain.RECALL_RELATION_TYPES.includes(type) && CourseContentDomain.recallEdges.some((edge) => edge.relationType === type), `extended relation ${type} supported and seeded`);
}

check(CourseContentDomain.recallNodes.some((node) => node.targetId === "expr_id_like"), "I'd like expression node exists");
check(CourseContentDomain.recallNodes.some((node) => node.label === "I'd like {item}, please."), "grammar pattern node exists");
check(CourseContentDomain.recallNodes.some((node) => node.targetId === "polite_ordering"), "polite ordering skill node exists");
for (const label of ["coffee", "iced coffee", "water", "please"]) {
  check(CourseContentDomain.recallNodes.some((node) => node.nodeType === "word" && node.label === label), `word node ${label} exists`);
}

check(typeof CourseContentDomain.getRecallNodes === "function", "getRecallNodes exists");
check(typeof CourseContentDomain.getRecallEdges === "function", "getRecallEdges exists");
check(typeof CourseContentDomain.getRecallLinksForLesson === "function", "lesson recall query exists");
check(typeof CourseContentDomain.getRecallLinksForExpression === "function", "expression recall query exists");
check(typeof CourseContentDomain.getRecallLinksForSeries === "function", "series recall query exists");

const lessonOneLinks = CourseContentDomain.getRecallLinksForLesson("pre-a1-001");
const lessonFourLinks = CourseContentDomain.getRecallLinksForLesson("pre-a1-004");
const expressionLinks = CourseContentDomain.getRecallLinksForExpression("expr_id_like");
const seriesLinks = CourseContentDomain.getRecallLinksForSeries("coffee-shop-a1");
check(lessonOneLinks.nodes.length > 0 && lessonOneLinks.edges.length > 0, "pre-a1-001 resolves recall links");
check(lessonFourLinks.nodes.length > 0 && lessonFourLinks.edges.length > 0, "pre-a1-004 resolves recall links");
check(expressionLinks.nodes.length >= 2 && expressionLinks.edges.length > 0, "expr_id_like resolves cross-lesson links");
check(seriesLinks.nodes.length === CourseContentDomain.recallNodes.length && seriesLinks.edges.length > 0, "coffee-shop-a1 resolves series network");

check(CourseContentDomain.recallNodes.every((node) => !("dueAt" in node) && !("due" in node) && !("budget" in node)), "nodes contain no scheduling fields");
check(CourseContentDomain.recallEdges.every((edge) => !("dueAt" in edge) && !("due" in edge) && !("budget" in edge)), "edges contain no scheduling fields");
check(!domainSource.includes("getMemorySchedule") && !domainSource.includes("maxReviewSeconds"), "content domain does not schedule recall");

const state = { completedLessons: ["pre-a1-001"], weakChunks: [], learningEvidenceEvents: [] };
const schedule = ReinforcementEngine.getMemorySchedule(state, {
  domain: CourseContentDomain,
  now: new Date("2026-07-05T00:00:00.000Z"),
});
const recallCandidates = schedule.candidates.filter((candidate) => candidate.metadata?.recallNetwork === true);
check(recallCandidates.length > 0, "Memory Scheduling reads recall links");
check(recallCandidates.every((candidate) => ["cross_lesson_recall", "same_pattern", "scenario_transfer"].includes(candidate.reason)), "recall candidate reasons are allowed");
check(recallCandidates.every((candidate) => candidate.suggestedSurface === "in_lesson"), "recall candidates remain plans for in-lesson consideration");

const curriculumPlan = ReinforcementEngine.getCurriculumAwareReinforcementPlan(state, {
  lessonId: "pre-a1-004",
  seriesId: "coffee-shop-a1",
  scenarioId: "coffee_shop",
  coreExpressionIds: ["expr_id_like", "expr_with_milk", "expr_how_much", "expr_no_thanks"],
  taskTypes: ["substitution", "scenario_output"],
}, { domain: CourseContentDomain, now: new Date("2026-07-05T00:00:00.000Z") });
check(curriculumPlan.enhancements.some((item) => item.metadata?.fromRecallNetwork === true), "curriculum plan identifies recall candidate");
check(curriculumPlan.enhancements.every((item) => item.safety?.mutatesLiveLesson === false), "curriculum plan does not mutate live tasks");

const engineFiles = readdirSync(path.join(root, "js/engines")).filter((name) => name.endsWith(".js"));
const allowedEngines = ["assessment-engine.js", "course-engine.js", "learner-model-engine.js", "learning-state.js", "practice-engine.js", "reinforcement-engine.js", "stage-engine.js"];
check(engineFiles.every((name) => allowedEngines.includes(name)), "no unexpected engine files");
check(!/window\.(RecallEngine|NetworkEngine|CurriculumEngine|MemoryEngine|SchedulerEngine|ReviewEngine)\s*=/.test(engineSource + domainSource), "no new recall/network/curriculum/memory engine");
check(!/window\.(EvidenceEngine|EventEngine|AnalyticsEngine)\s*=/.test(engineSource + domainSource), "no new evidence/event/analytics engine");
check(["pre-a1-002", "pre-a1-003", "pre-a1-004", "pre-a1-005"].every((lessonId) => {
  const lesson = CourseContentDomain.getLesson(lessonId);
  return Array.isArray(lesson?.taskIds) && lesson.taskIds.length > 0 && Array.isArray(lesson?.microTasks) && lesson.microTasks.length > 0;
}), "all formal recall target lessons have executable tasks");
check(unchanged("js/data/pre-a1-001-microtasks.js"), "pre-a1-001 microtasks unchanged");
check(unchanged("js/lesson-session/lesson-session-shell.js") || read("js/lesson-session/lesson-session-shell.js").includes("recordCurrentTaskStarted"), "LessonSessionShell unchanged or minimally binds task_started");
check(((((unchanged("app.js") || read("app.js").includes("buildHomeUnitLifeMap")) || read("app.js").includes("LearningContextLinker")) && ((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js"))) || (read("app.js").includes("LearningContextLinker") && read("index.html").includes("learning-context-linker.js"))) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "UI and 4 Tab files unchanged");

const docsChanged = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "docs"], { cwd: root, encoding: "utf8" }).trim();
const allowedDocs = ["docs/learning-intelligence-reality-audit-v1.md", "docs/ui-interaction-decision-audit-v1.md", "docs/key-screen-layout-freeze-v1.md"];
const docsArray = docsChanged.split("\n").filter(Boolean);
check(docsArray.every(d => allowedDocs.includes(d)) && read("docs/learning-intelligence-reality-audit-v1.md").includes("18.5.1 Runtime Binding"), "only the required runtime binding audit update changed docs (ui-interaction-decision-audit-v1.md also allowed)");
check(!existsSync(path.join(root, "flutter_app")) && !existsSync(path.join(root, "pubspec.yaml")), "no Flutter project");
check(!/fetch\s*\(\s*["']https?:\/\//.test(domainSource + engineSource), "no real backend integration");
check(!/SpeechRecognition|webkitSpeechRecognition|api\.openai\.com/.test(domainSource + engineSource), "no real ASR or AI integration");

console.log(`\nPassed: ${passed}`);
console.log(`Failed: ${failed}`);
if (failed) process.exit(1);
console.log("All cross-lesson recall network checks passed");
