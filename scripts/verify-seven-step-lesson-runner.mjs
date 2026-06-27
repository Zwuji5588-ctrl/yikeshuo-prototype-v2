import { createRequire } from "module";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const runner = require("../js/runners/seven-step-lesson-runner.js");
const courseContent = require("../js/data/course-content-v1.js");

let passed = 0;
let failed = 0;
const checks = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    checks.push("[PASS] " + name);
  } else {
    failed += 1;
    checks.push("[FAIL] " + name + (detail ? " -> " + detail : ""));
  }
}

function findLesson(content, lessonId) {
  for (const stage of content.stages) {
    for (const unit of stage.units) {
      for (const lesson of unit.lessons) {
        if (lesson.lessonId === lessonId) return lesson;
      }
    }
  }
  return null;
}

const sampleLesson = findLesson(courseContent, "pre-a1-001");

// 1. Module loads
check(
  "1. Runner module loads via require",
  runner !== null && typeof runner === "object",
  "runner is " + typeof runner
);

// 2. LESSON_RUNNER_VERSION
check(
  "2. LESSON_RUNNER_VERSION is 1.0.0",
  runner.LESSON_RUNNER_VERSION === "1.0.0",
  "got " + runner.LESSON_RUNNER_VERSION
);

// 3. STEP_TYPES matches fixed seven-step order
const expectedSteps = [
  "scene_intro",
  "listening_input",
  "key_breakdown",
  "imitation",
  "substitution",
  "speaking_output",
  "feedback_review",
];
check(
  "3. STEP_TYPES matches fixed seven-step order",
  Array.isArray(runner.STEP_TYPES) &&
    runner.STEP_TYPES.length === 7 &&
    runner.STEP_TYPES.every((s, i) => s === expectedSteps[i]),
  "got " + JSON.stringify(runner.STEP_TYPES)
);

// 4. TOTAL_STEPS === 7
check("4. TOTAL_STEPS is 7", runner.TOTAL_STEPS === 7, "got " + runner.TOTAL_STEPS);

// 5. createLessonRunState initial state correct
const initState = runner.createLessonRunState(sampleLesson);
check(
  "5. createLessonRunState initial state (index 0, scene_intro, empty completed, in_progress)",
  initState.currentStepIndex === 0 &&
    initState.currentStepType === "scene_intro" &&
    Array.isArray(initState.completedStepTypes) &&
    initState.completedStepTypes.length === 0 &&
    initState.status === "in_progress",
  "got " + JSON.stringify(initState)
);

// 6. createLessonRunState captures lessonId
check(
  "6. createLessonRunState captures lessonId",
  initState.lessonId === "pre-a1-001",
  "got " + initState.lessonId
);

// 7. createLessonRunState does not mutate input lesson
const lessonBefore = JSON.stringify(sampleLesson);
runner.createLessonRunState(sampleLesson);
check(
  "7. createLessonRunState does not mutate input lesson",
  JSON.stringify(sampleLesson) === lessonBefore,
  "lesson mutated"
);

// 8. getCurrentStep returns current step object
const currentStep = runner.getCurrentStep(sampleLesson, initState);
check(
  "8. getCurrentStep returns current step object at index 0",
  currentStep !== null &&
    currentStep.stepType === "scene_intro" &&
    typeof currentStep.title === "string",
  "got " + JSON.stringify(currentStep)
);

// 9. getStepByType returns correct step by stepType
const feedbackStep = runner.getStepByType(sampleLesson, "feedback_review");
check(
  "9. getStepByType returns feedback_review step",
  feedbackStep !== null && feedbackStep.stepType === "feedback_review",
  "got " + JSON.stringify(feedbackStep)
);

// 10. getStepByType returns null for unknown stepType
check(
  "10. getStepByType returns null for unknown stepType",
  runner.getStepByType(sampleLesson, "non_existent") === null,
  "expected null"
);

// 11. getRunnerSnapshot returns all required fields
const snapshot = runner.getRunnerSnapshot(sampleLesson, initState);
const requiredFields = [
  "lessonId",
  "title",
  "currentStepIndex",
  "currentStepType",
  "totalSteps",
  "completedCount",
  "progress",
  "isFirstStep",
  "isLastStep",
  "isComplete",
  "nextStepType",
  "previousStepType",
  "status",
];
const missingFields = requiredFields.filter((f) => !(f in snapshot));
check(
  "11. getRunnerSnapshot returns all required fields",
  missingFields.length === 0,
  "missing: " + missingFields.join(", ")
);

// 12. getRunnerSnapshot initial: isFirstStep true, isLastStep false
check(
  "12. getRunnerSnapshot initial: isFirstStep true, isLastStep false, previousStepType null, nextStepType listening_input",
  snapshot.isFirstStep === true &&
    snapshot.isLastStep === false &&
    snapshot.previousStepType === null &&
    snapshot.nextStepType === "listening_input",
  "got " + JSON.stringify(snapshot)
);

// 13. getRunnerSnapshot at last step: isLastStep true, nextStepType null
let lastState = runner.createLessonRunState(sampleLesson);
for (let i = 0; i < 6; i++) {
  lastState = runner.goToNextStep(sampleLesson, lastState);
}
const lastSnapshot = runner.getRunnerSnapshot(sampleLesson, lastState);
check(
  "13. getRunnerSnapshot at last step: isLastStep true, nextStepType null, isFirstStep false, previousStepType speaking_output",
  lastSnapshot.isLastStep === true &&
    lastSnapshot.isFirstStep === false &&
    lastSnapshot.nextStepType === null &&
    lastSnapshot.previousStepType === "speaking_output" &&
    lastSnapshot.currentStepType === "feedback_review",
  "got " + JSON.stringify(lastSnapshot)
);

// 14. getRunnerSnapshot progress calculation correct
let withProgress = runner.createLessonRunState(sampleLesson);
withProgress = runner.completeStep(sampleLesson, withProgress, "scene_intro");
withProgress = runner.completeStep(sampleLesson, withProgress, "listening_input");
const halfSnapshot = runner.getRunnerSnapshot(sampleLesson, withProgress);
check(
  "14. getRunnerSnapshot progress = completedCount / totalSteps",
  halfSnapshot.completedCount === 2 &&
    halfSnapshot.progress === 2 / 7 &&
    halfSnapshot.isComplete === false,
  "got completedCount=" +
    halfSnapshot.completedCount +
    ", progress=" +
    halfSnapshot.progress
);

// 15. getRunnerSnapshot isComplete reflects status
let completedState = runner.createLessonRunState(sampleLesson);
for (const stepType of expectedSteps) {
  completedState = runner.completeStep(sampleLesson, completedState, stepType);
}
const completedSnapshot = runner.getRunnerSnapshot(sampleLesson, completedState);
check(
  "15. getRunnerSnapshot isComplete true when all done + status completed",
  completedSnapshot.isComplete === true &&
    completedSnapshot.status === "completed" &&
    completedSnapshot.completedCount === 7,
  "got isComplete=" +
    completedSnapshot.isComplete +
    ", status=" +
    completedSnapshot.status
);

// 16. goToNextStep advances index by 1
const next1 = runner.goToNextStep(sampleLesson, initState);
check(
  "16. goToNextStep advances index by 1 and updates currentStepType",
  next1.currentStepIndex === 1 && next1.currentStepType === "listening_input",
  "got index=" + next1.currentStepIndex + ", type=" + next1.currentStepType
);

// 17. goToNextStep does not overflow at last step
let atLast = runner.createLessonRunState(sampleLesson);
for (let i = 0; i < 6; i++) {
  atLast = runner.goToNextStep(sampleLesson, atLast);
}
const atLastSnapshot = runner.getRunnerSnapshot(sampleLesson, atLast);
check(
  "17. goToNextStep does not overflow at last step",
  atLast.currentStepIndex === 6 && atLast.currentStepType === "feedback_review",
  "got index=" + atLast.currentStepIndex
);
const overflow = runner.goToNextStep(sampleLesson, atLast);
check(
  "17b. goToNextStep at last step keeps index at 6",
  overflow.currentStepIndex === 6 && overflow.currentStepType === "feedback_review",
  "got index=" + overflow.currentStepIndex
);

// 18. goToPreviousStep decreases index by 1
const prev1 = runner.goToPreviousStep(sampleLesson, next1);
check(
  "18. goToPreviousStep decreases index by 1 and updates currentStepType",
  prev1.currentStepIndex === 0 && prev1.currentStepType === "scene_intro",
  "got index=" + prev1.currentStepIndex + ", type=" + prev1.currentStepType
);

// 19. goToPreviousStep does not underflow at first step
const underflow = runner.goToPreviousStep(sampleLesson, initState);
check(
  "19. goToPreviousStep at first step keeps index at 0",
  underflow.currentStepIndex === 0 && underflow.currentStepType === "scene_intro",
  "got index=" + underflow.currentStepIndex
);

// 20. goToStep jumps to specified stepType
const jumped = runner.goToStep(sampleLesson, initState, "speaking_output");
check(
  "20. goToStep jumps to specified stepType",
  jumped.currentStepIndex === 5 && jumped.currentStepType === "speaking_output",
  "got index=" + jumped.currentStepIndex + ", type=" + jumped.currentStepType
);

// 21. goToStep unknown stepType no change
const noChange = runner.goToStep(sampleLesson, jumped, "non_existent");
check(
  "21. goToStep unknown stepType keeps current state",
  noChange.currentStepIndex === 5 && noChange.currentStepType === "speaking_output",
  "got index=" + noChange.currentStepIndex
);

// 22. completeCurrentStep records completion (no duplicate)
let s1 = runner.createLessonRunState(sampleLesson);
s1 = runner.completeCurrentStep(sampleLesson, s1);
check(
  "22a. completeCurrentStep records scene_intro",
  s1.completedStepTypes.length === 1 && s1.completedStepTypes[0] === "scene_intro",
  "got " + JSON.stringify(s1.completedStepTypes)
);
const s1Again = runner.completeCurrentStep(sampleLesson, s1);
check(
  "22b. completeCurrentStep does not duplicate",
  s1Again.completedStepTypes.length === 1,
  "got length=" + s1Again.completedStepTypes.length
);

// 23. completeStep records specified step completion (no duplicate)
let s2 = runner.createLessonRunState(sampleLesson);
s2 = runner.completeStep(sampleLesson, s2, "imitation");
check(
  "23a. completeStep records specified step imitation",
  s2.completedStepTypes.indexOf("imitation") >= 0,
  "got " + JSON.stringify(s2.completedStepTypes)
);
const s2Again = runner.completeStep(sampleLesson, s2, "imitation");
check(
  "23b. completeStep does not duplicate",
  s2Again.completedStepTypes.length === s2.completedStepTypes.length,
  "got length=" + s2Again.completedStepTypes.length
);

// 24. completeStep unknown stepType no change
let s3 = runner.createLessonRunState(sampleLesson);
const s3Before = JSON.stringify(s3);
s3 = runner.completeStep(sampleLesson, s3, "non_existent");
check(
  "24. completeStep unknown stepType does not change state",
  JSON.stringify(s3) === s3Before,
  "state changed"
);

// 25. isLessonRunComplete returns true only when all 7 done + status completed
check(
  "25a. isLessonRunComplete false initially",
  runner.isLessonRunComplete(sampleLesson, initState) === false,
  "expected false"
);
check(
  "25b. isLessonRunComplete true when all 7 steps done",
  runner.isLessonRunComplete(sampleLesson, completedState) === true,
  "expected true"
);

// 26. validateLessonForRunner returns valid for valid lesson
const validResult = runner.validateLessonForRunner(sampleLesson);
check(
  "26. validateLessonForRunner returns valid for valid lesson",
  validResult.valid === true && Array.isArray(validResult.errors) && validResult.errors.length === 0,
  "got valid=" + validResult.valid + ", errors=" + validResult.errors.length
);

// 27. validateLessonForRunner returns invalid for missing fields / wrong steps
const invalidLesson = {
  lessonId: "bad-lesson",
  steps: [
    { stepType: "scene_intro" },
    { stepType: "wrong_type" },
  ],
};
const invalidResult = runner.validateLessonForRunner(invalidLesson);
check(
  "27. validateLessonForRunner invalid for missing title + wrong steps count + wrong stepType",
  invalidResult.valid === false && invalidResult.errors.length >= 3,
  "got valid=" + invalidResult.valid + ", errors=" + invalidResult.errors.length
);

// 28. Runner does not access DOM/localStorage (code inspection)
const runnerSource = readFileSync(
  join(__dirname, "..", "js", "runners", "seven-step-lesson-runner.js"),
  "utf-8"
);
const forbiddenPatterns = [
  /document\./,
  /localStorage/,
  /sessionStorage/,
  /window\.document/,
  /window\.localStorage/,
  /alert\(/,
  /console\./,
];
let forbiddenHits = [];
for (const pattern of forbiddenPatterns) {
  const matches = runnerSource.match(new RegExp(pattern.source, "g"));
  if (matches) forbiddenHits.push(pattern.source + " x" + matches.length);
}
// Allow only window.SevenStepLessonRunner export pattern
const windowExports = (runnerSource.match(/window\./g) || []).length;
check(
  "28. Runner does not access DOM/localStorage (only window.SevenStepLessonRunner export allowed)",
  forbiddenHits.length === 0 && windowExports === 1,
  "forbidden hits: " + forbiddenHits.join(", ") + "; window. count=" + windowExports
);

// Pure functional: input runState not mutated
let pureTest = runner.createLessonRunState(sampleLesson);
const pureBefore = JSON.stringify(pureTest);
runner.goToNextStep(sampleLesson, pureTest);
runner.completeCurrentStep(sampleLesson, pureTest);
runner.goToStep(sampleLesson, pureTest, "imitation");
check(
  "28b. Runner does not mutate input runState (pure functional)",
  JSON.stringify(pureTest) === pureBefore,
  "input mutated"
);

console.log(checks.join("\n"));
console.log("");
console.log("Passed: " + passed + ", Failed: " + failed);

if (failed > 0) {
  console.error("Seven-step lesson runner verification FAILED");
  process.exit(1);
} else {
  console.log("All seven-step lesson runner checks passed");
  process.exit(0);
}
