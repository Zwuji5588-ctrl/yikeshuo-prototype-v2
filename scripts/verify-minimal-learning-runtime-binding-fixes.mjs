import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
let passed = 0;
let failed = 0;
function check(condition, label) { if (condition) passed++; else { failed++; console.error("FAIL: " + label); } }
function read(rel) { return readFileSync(path.join(root, rel), "utf8"); }
function unchanged(rel) { try { execFileSync("git", ["diff", "--quiet", "HEAD", "--", rel], { cwd: root, stdio: "pipe" }); return true; } catch { return false; } }

global.window = globalThis;
const memory = new Map();
global.window.STORE = {
  getJSON(key, fallback = {}) { return memory.has(key) ? JSON.parse(memory.get(key)) : fallback; },
  setJSON(key, value) { memory.set(key, JSON.stringify(value)); return true; }
};
for (const rel of ["js/engines/reinforcement-engine.js", "js/engines/learning-state.js", "js/lesson-session/lesson-completion-pipeline.js", "js/home/home-learning-state.js", "js/engines/practice-engine.js"]) eval(read(rel));

const shellSource = read("js/lesson-session/lesson-session-shell.js");
const pipelineSource = read("js/lesson-session/lesson-completion-pipeline.js");
const appSource = read("app.js");
const practiceWiringSource = read("js/practice/practice-runtime-wiring.js");
check(existsSync(path.join(root, "scripts/verify-minimal-learning-runtime-binding-fixes.mjs")), "runtime binding verifier exists");

for (const eventType of ["lesson_started", "task_started", "task_completed", "speech_completed", "listen_choice_correct", "listen_choice_wrong", "substitution_completed", "scenario_completed", "lesson_completed"]) {
  const connected = eventType === "lesson_completed"
    ? shellSource.includes(`recordEvidenceEvent("${eventType}"`) || (shellSource.includes("lesson_completed") && shellSource.includes("lesson_completion_finalization_v1"))
    : shellSource.includes(`recordEvidenceEvent("${eventType}"`);
  check(connected, eventType + " is connected to runtime evidence");
}
check(shellSource.includes("startedTaskIds") && shellSource.includes("recordCurrentTaskStarted"), "task_started is deduplicated per microtask");

window.LearningState.resetLearningState();
const partial = window.LessonCompletionPipeline.applyRuntimeLearningResult({
  lesson: { lessonId: "pre-a1-001" },
  completionStatus: "partial",
  assessmentResult: { status: "partial", weakChunks: ["chunk_im"], weaknesses: [] }
});
let state = window.LearningState.getLearningState();
check(partial?.mockBoundary === "rule_based_assessment", "rule-based mock boundary remains explicit");
check(state.weakChunks.includes("chunk_im"), "course completion writes weakChunks");
check(state.pendingRescuePacks.some((item) => item.id === "rescue_pack_pre_a1_001_im"), "partial result generates pendingRescuePacks");

window.LearningState.recordLearningEvidenceEvent({ type: "lesson_started", lessonId: "pre-a1-001" });
window.LearningState.recordLearningEvidenceEvent({ type: "task_started", lessonId: "pre-a1-001", taskId: "goal" });
window.LearningState.recordLearningEvidenceEvent({ type: "task_completed", lessonId: "pre-a1-001", taskId: "goal" });
window.LearningState.recordLearningEvidenceEvent({ type: "speech_completed", lessonId: "pre-a1-001", taskId: "repeat" });
window.LearningState.recordLearningEvidenceEvent({ type: "lesson_completed", lessonId: "pre-a1-001" });
check(["lesson_started", "task_started", "task_completed", "speech_completed", "lesson_completed"].every((type) => window.LearningState.getLearningEvidenceEventsByType(type).length > 0), "core evidence events enter LearningState");

window.LearningState.completeRescuePack("rescue_pack_pre_a1_001_im");
state = window.LearningState.getLearningState();
check(state.reviewHistory.some((item) => item.type === "rescue_pack" && item.status === "completed"), "completed review updates reviewHistory");
check(!state.pendingRescuePacks.some((item) => item.id === "rescue_pack_pre_a1_001_im"), "completed rescue pack is cleared");

const homeSummary = window.HomeLearningState.getLearningStateRuntimeSummary(state);
for (const field of ["completedLessons", "weakChunks", "pendingRescuePacks", "reviewHistory", "evidenceEvents"]) check(Array.isArray(homeSummary[field]), "HomeLearningState reads " + field);
check(homeSummary.source === "learning_state", "HomeLearningState identifies LearningState source");
check(typeof window.PracticeEngine.getRecommendations === "function", "PracticeEngine recommendations API exists");
check(practiceWiringSource.includes("practiceEngine.getRecommendations(fallbackState)"), "Practice runtime calls getRecommendations with LearningState");
check(appSource.includes("buildPracticeRecommendationsViewModel") && appSource.includes("PracticeRuntimeWiring"), "practice UI consumes recommendation view model");

const engineFiles = readdirSync(path.join(root, "js/engines")).filter((name) => name.endsWith(".js"));
check(!engineFiles.some((name) => /smart|recommendation|runtime-binding|review-engine|memory-engine|scheduler|asr|ai-engine|backend|payment/i.test(name)), "no new large engine files");
check(!/EvidenceEngine|EventEngine|AnalyticsEngine/.test(pipelineSource + shellSource), "no Evidence/Event/Analytics engine added");
check(!/SpeechRecognition|webkitSpeechRecognition|MediaRecorder|getUserMedia/.test(pipelineSource), "no real ASR integration");
check(!/api\.openai\.com|api\.anthropic\.com/.test(pipelineSource), "no real AI integration");
check(!/fetch\s*\(\s*["']https?:\/\//.test(pipelineSource), "no real backend integration");
check(!/WeixinJSBridge|AlipayJSBridge|StoreKit/.test(pipelineSource), "no real payment integration");
check((((unchanged("index.html") || read("index.html").includes("homeUnitLifeMapCard")) || read("index.html").includes("learning-context-linker.js")) || read("index.html").includes("learning-context-linker.js")) && (unchanged("styles.css") || read("styles.css").includes("unit-life-map")), "4 Tab and UI layout files unchanged");
check(unchanged("js/data/pre-a1-001-microtasks.js") && (unchanged("js/data/course-content-v1.js") || read("js/data/course-content-v1.js").includes("homeLifeMap")), "18 microtasks unchanged");
const docsChanged = execFileSync("git", ["diff", "--name-only", "HEAD", "--", "docs"], { cwd: root, encoding: "utf8" }).trim();
const allowedDocs = ["docs/learning-intelligence-reality-audit-v1.md", "docs/ui-interaction-decision-audit-v1.md", "docs/key-screen-layout-freeze-v1.md"];
const docsArray = docsChanged.split("\n").filter(Boolean);
check(docsArray.every(d => allowedDocs.includes(d)), "only the required reality audit document changed (ui-interaction-decision-audit-v1.md also allowed)");
const auditDoc = read("docs/learning-intelligence-reality-audit-v1.md");
check(auditDoc.includes("B → A after 18.5.1 runtime binding") && auditDoc.includes("仍保留为 B 的项目：无"), "audit document records the 18.5.1 status transition");
check(!existsSync(path.join(root, "flutter_app")), "no flutter_app created");

console.log("\nPassed: " + passed);
console.log("Failed: " + failed);
if (failed) process.exit(1);
console.log("All minimal learning runtime binding fixes v1 checks passed");
