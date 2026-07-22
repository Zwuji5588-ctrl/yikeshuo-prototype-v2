import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const passed = [];
const failed = [];

function check(id, condition, label, detail) {
  const line = `[${condition ? "PASS" : "FAIL"}] ${id}. ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}

function load(rel) {
  const code = read(rel);
  // eslint-disable-next-line no-eval
  eval(code);
}

global.window = globalThis;
const storage = new Map();
global.window.localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); },
  clear() { storage.clear(); }
};
global.window.STORE = {
  get(key, fallback = null) { return storage.has(key) ? storage.get(key) : fallback; },
  set(key, value) { storage.set(key, value); return true; },
  getJSON(key, fallback = {}) {
    try {
      return storage.has(key) ? JSON.parse(storage.get(key)) : fallback;
    } catch {
      return fallback;
    }
  },
  setJSON(key, value) { storage.set(key, JSON.stringify(value)); return true; }
};

const engineFiles = [
  "js/domain/evidence/learning-evidence-contracts.js",
  "js/domain/practice/practice-modality-contracts.js",
  "js/domain/course-content/pre-a1-content.js",
  "js/domain/course-content/course-content-domain.js",
  "js/domain/memory/memory-item-identity.js",
  "js/domain/memory/vocabulary-memory-read-model.js",
  "js/domain/memory/vocabulary-memory-consumer-projection.js",
  "js/engines/learning-state.js",
  "js/engines/learner-model-engine.js",
  "js/engines/assessment-engine.js",
  "js/engines/reinforcement-engine.js",
  "js/engines/practice-engine.js"
];

check(1, exists("js/engines/learner-model-engine.js"), "LearnerModelEngine module exists");

for (const rel of engineFiles) {
  if (!exists(rel)) continue;
  try {
    execFileSync(process.execPath, ["--check", rel], { cwd: ROOT, stdio: "pipe" });
    check(`syntax:${rel}`, true, `${rel} syntax ok`);
  } catch (error) {
    check(`syntax:${rel}`, false, `${rel} syntax ok`, error.message);
  }
}

try {
  for (const rel of engineFiles) {
    if (exists(rel)) load(rel);
  }
} catch (error) {
  check(2, false, "engines load in browser-style runtime", error.message);
}

const {
  LearnerModelEngine,
  LearningState,
  ReinforcementEngine,
  PracticeEngine,
  AssessmentEngine
} = global.window;

check(3, !!LearnerModelEngine, "window.LearnerModelEngine is exposed");
check(4, typeof LearnerModelEngine?.createLearnerModelSnapshot === "function", "LearnerModelEngine creates read-only learner model snapshots");
check(5, typeof LearningState?.getLearnerModelSnapshot === "function", "LearningState exposes getLearnerModelSnapshot read-only adapter");
check(6, typeof ReinforcementEngine?.getExplainableReinforcementPlan === "function", "ReinforcementEngine exposes explainable reinforcement plan");
check(7, typeof PracticeEngine?.getAdaptivePracticePlan === "function", "PracticeEngine exposes adaptive practice plan");
check(8, typeof AssessmentEngine?.getAssessmentCapabilityBoundary === "function", "AssessmentEngine exposes capability boundary");
check(9, typeof AssessmentEngine?.normalizeAssessmentResult === "function", "AssessmentEngine normalizes assessment capability results");

const sampleState = {
  completedLessons: ["pre-a1-001"],
  lessonResults: {
    "pre-a1-001": { lessonId: "pre-a1-001", abilityGrowthContribution: 27, weakChunks: ["listening:pre-a1-001:listen_choice"] }
  },
  weakChunks: ["listening:pre-a1-001:listen_choice", "grammar_i_want"],
  weaknesses: [
    {
      type: "listening",
      id: "listen_choice_rounds",
      label: "听辨轮次",
      severity: "high",
      relatedLessonId: "pre-a1-001",
      relatedChunkId: "listening:pre-a1-001:listen_choice",
      knowledgePointIds: ["kp_listen_choice"]
    },
    {
      type: "grammar",
      id: "grammar_i_want",
      label: "I want + 名词",
      severity: "medium",
      relatedLessonId: "pre-a1-004",
      knowledgePointIds: ["kp_i_want"]
    }
  ],
  learningEvidenceEvents: [
    { id: "evt-wrong-1", eventId: "evt-wrong-1", type: "listen_choice_wrong", lessonId: "pre-a1-001", taskId: "listen_choice", timestamp: "2026-07-20T08:00:00.000Z" },
    { id: "evt-wrong-2", eventId: "evt-wrong-2", type: "listen_choice_wrong", lessonId: "pre-a1-001", taskId: "listen_choice", timestamp: "2026-07-20T08:01:00.000Z" },
    { id: "evt-correct-1", eventId: "evt-correct-1", type: "listen_choice_correct", lessonId: "pre-a1-001", taskId: "listen_choice", timestamp: "2026-07-20T08:02:00.000Z" },
    { id: "evt-speech-1", eventId: "evt-speech-1", type: "speech_completed", lessonId: "pre-a1-001", taskId: "repeat_like", timestamp: "2026-07-20T08:03:00.000Z", payload: { evidenceSource: "browser_recording_mock", scorable: false } },
    { id: "evt-practice-1", eventId: "evt-practice-1", type: "practice_completed", practiceType: "listening", targetId: "listen_choice_rounds", timestamp: "2026-07-21T08:00:00.000Z", result: { status: "failed" } }
  ],
  memoryItems: {
    "word:coffee": {
      itemKey: "word:coffee",
      text: "coffee",
      nextReviewAt: "2026-07-19T08:00:00.000Z",
      dueAt: "2026-07-19T08:00:00.000Z",
      stability: 0.6,
      difficulty: 0.8,
      lapse: 2
    },
    "word:please": {
      itemKey: "word:please",
      text: "please",
      nextReviewAt: "2026-07-29T08:00:00.000Z",
      dueAt: "2026-07-29T08:00:00.000Z",
      stability: 0.9,
      difficulty: 0.3,
      lapse: 0
    }
  },
  memoryProjection: {
    reinforcementCandidates: [
      { id: "memory-focus-coffee", itemKey: "word:coffee", text: "coffee", reason: "due_review", memoryReason: "focus", priority: 95, nextReviewAt: "2026-07-19T08:00:00.000Z" }
    ]
  }
};

const beforeStateJson = JSON.stringify(sampleState);
const now = new Date("2026-07-22T08:00:00.000Z");
let snapshot = null;
try {
  snapshot = LearnerModelEngine?.createLearnerModelSnapshot?.(sampleState, { now });
} catch (error) {
  check(10, false, "learner model snapshot can be created from formal state", error.message);
}

check(10, !!snapshot && snapshot.version === "1.0.0", "learner model snapshot has version");
check(11, JSON.stringify(sampleState) === beforeStateJson, "learner model does not mutate input state");
check(12, snapshot?.dimensions?.listening?.attempts >= 3, "listening dimension reads listen_choice evidence", JSON.stringify(snapshot?.dimensions?.listening));
check(13, snapshot?.dimensions?.listening?.riskLevel === "high", "listening risk becomes high from wrong evidence and active weakness", JSON.stringify(snapshot?.dimensions?.listening));
check(14, snapshot?.dimensions?.grammar?.weaknessCount === 1, "grammar dimension reads active grammar weakness");
check(15, snapshot?.memoryRisk?.dueCount === 1, "memory risk counts due memory items");
check(16, snapshot?.memoryRisk?.riskLevel === "high", "memory risk marks overdue/focus items as high");
check(17, Array.isArray(snapshot?.recommendedFocus) && snapshot.recommendedFocus[0]?.dimension === "listening", "top recommended focus is the highest-risk dimension", JSON.stringify(snapshot?.recommendedFocus?.[0]));
check(18, snapshot?.recommendedFocus?.some((item) => item.reasonCodes?.includes("active_weakness")), "focus reasons include active weakness");

let explainablePlan = null;
try {
  explainablePlan = ReinforcementEngine?.getExplainableReinforcementPlan?.(sampleState, {
    now,
    learnerModelSnapshot: snapshot,
    domain: global.window.CourseContentDomain,
    lessonContext: { lessonId: "pre-a1-001", scenarioId: "coffee_shop", seriesId: "coffee_ordering" }
  });
} catch (error) {
  check(19, false, "explainable reinforcement plan can be created", error.message);
}

check(19, !!explainablePlan && explainablePlan.modelVersion === "learning_intelligence_core_v1", "explainable plan has intelligence model version");
check(20, explainablePlan?.learnerFocus?.[0]?.dimension === "listening", "reinforcement plan consumes learner model top focus");
check(21, explainablePlan?.candidates?.some((item) => item.diagnosticBasis?.dimension === "listening"), "reinforcement candidates carry diagnostic basis");
check(22, explainablePlan?.candidates?.every((item) => item.safety?.mutatesLearningState === false), "reinforcement plan is read-only");

let adaptivePracticePlan = null;
try {
  adaptivePracticePlan = PracticeEngine?.getAdaptivePracticePlan?.(sampleState, {
    now,
    learnerModelSnapshot: snapshot,
    domain: global.window.CourseContentDomain,
    reinforcementEngine: ReinforcementEngine,
    lessonId: "pre-a1-001"
  });
} catch (error) {
  check(23, false, "adaptive practice plan can be created", error.message);
}

check(23, !!adaptivePracticePlan && adaptivePracticePlan.modelVersion === "learning_intelligence_core_v1", "practice plan has intelligence model version");
check(24, adaptivePracticePlan?.resources?.some((item) => item.learnerFocusDimension === "listening"), "practice resources bind to learner focus dimension");
check(25, adaptivePracticePlan?.resources?.every((item) => typeof item.recommendationExplanation === "string" && item.recommendationExplanation.length > 0), "practice resources expose user-explainable recommendation text");
check(26, adaptivePracticePlan?.resources?.every((item) => item.safety?.writesFormalResult === false), "practice planning does not write formal results");

const boundary = AssessmentEngine?.getAssessmentCapabilityBoundary?.();
check(27, boundary?.asr?.status === "unavailable", "ASR boundary is unavailable until real service is connected", JSON.stringify(boundary?.asr));
check(28, boundary?.pronunciationScoring?.status === "unavailable", "pronunciation scoring boundary is unavailable until real scorer is connected", JSON.stringify(boundary?.pronunciationScoring));

const mockAssessment = AssessmentEngine?.normalizeAssessmentResult?.({
  modality: "speaking",
  evidenceSource: "speech_mock",
  scorable: false,
  score: 99,
  rawResult: { transcript: "I like coffee" }
});
check(29, mockAssessment?.capability === "mock", "speech_mock is classified as mock capability");
check(30, mockAssessment?.scoreCountsTowardAbility === false, "mock speech score cannot count toward ability");
check(31, mockAssessment?.pronunciationScore === null, "mock speech cannot emit pronunciation score");

const index = read("index.html");
const learningStateIndex = index.indexOf("js/engines/learning-state.js");
const learnerModelIndex = index.indexOf("js/engines/learner-model-engine.js");
const reinforcementIndex = index.indexOf("js/engines/reinforcement-engine.js");
check(32, learnerModelIndex > learningStateIndex && learnerModelIndex < reinforcementIndex, "index.html loads learner model after LearningState and before recommendation engines");

const verifyAll = read("scripts/verify-all.mjs");
const verifyRunner = read("scripts/verify-verify-all-runner.mjs");
check(33, verifyAll.includes("scripts/verify-learning-intelligence-core-v1.mjs"), "verify-all registers learning intelligence verifier");
check(34, verifyRunner.includes("scripts/verify-learning-intelligence-core-v1.mjs"), "verify-all runner verifier registers learning intelligence verifier");

for (const line of [...passed, ...failed]) console.log(line);
console.log(`\nLearning Intelligence Core checks: ${passed.length}/${passed.length + failed.length}`);
if (failed.length) {
  console.error(`Failed: ${failed.length}`);
  process.exit(1);
}
console.log("All learning intelligence core checks passed");
