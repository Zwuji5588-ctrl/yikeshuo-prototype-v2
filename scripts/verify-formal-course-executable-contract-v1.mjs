import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const domain = require("../js/domain/course-content/course-content-domain.js");
const shell = require("../js/lesson-session/lesson-session-shell.js");

const passed = [];
const failed = [];

function check(label, condition, detail = "") {
  const line = `[${condition ? "PASS" : "FAIL"}] ${label}${detail ? ` (${detail})` : ""}`;
  (condition ? passed : failed).push(line);
}

function optionValue(option) {
  if (typeof option === "string") return option;
  return option && (option.targetText || option.value || option.label) || "";
}

function completeRecording(state, task, needsPlayback) {
  if (needsPlayback) {
    shell.applyTaskExecutionEvent(state, task, "playback_completed", { standard: true });
  }
  shell.applyTaskExecutionEvent(state, task, "recording_started", { startedAt: 1000 });
  shell.applyTaskExecutionEvent(state, task, "recording_finished", {
    durationMs: Math.max(800, Number(task.minimumSpeechDurationMs) || 800),
    mockBoundary: "browser_recording_mock",
  });
  shell.applyTaskExecutionEvent(state, task, "recording_confirmed");
}

function executeTask(task, state) {
  switch (task.type) {
    case "intro":
    case "scene":
    case "scene_intro":
      shell.applyTaskExecutionEvent(state, task, "primary_action_done");
      break;
    case "listen":
      shell.applyTaskExecutionEvent(state, task, "playback_completed");
      break;
    case "listen_choice":
      task.rounds.forEach((round) => {
        shell.applyTaskExecutionEvent(state, task, "playback_completed", { roundId: round.id });
        shell.applyTaskExecutionEvent(state, task, "listen_choice_selected", {
          roundId: round.id,
          selected: round.correctAnswer,
        });
      });
      break;
    case "tap_to_understand":
      task.tapTargets.forEach((target) => {
        shell.applyTaskExecutionEvent(state, task, "tap_target_completed", {
          targetText: target.text || target.targetText || String(target),
        });
      });
      break;
    case "politeness_choice":
      shell.applyTaskExecutionEvent(state, task, "option_selected", { value: task.correctAnswer });
      break;
    case "substitution":
      shell.applyTaskExecutionEvent(state, task, "option_selected", { value: optionValue(task.options[0]) });
      if (task.requiresSpeechMock) completeRecording(state, task, false);
      break;
    case "scenario_output":
      if (Array.isArray(task.options) && task.options.length) {
        shell.applyTaskExecutionEvent(state, task, "option_selected", { value: optionValue(task.options[0]) });
      }
      shell.applyTaskExecutionEvent(state, task, "playback_completed");
      completeRecording(state, task, false);
      break;
    case "repeat_chunk":
    case "repeat_sentence":
    case "imitation":
      completeRecording(state, task, true);
      break;
    case "recall_prompt":
    case "speaking":
    case "speaking_output":
      completeRecording(state, task, false);
      break;
    case "completion_summary":
      shell.applyTaskExecutionEvent(state, task, "primary_action_done");
      break;
    default:
      break;
  }
}

const lessonIds = domain.getAllLessonIds();
check("formal course registry is not empty", lessonIds.length > 0, `lessons=${lessonIds.length}`);

for (const lessonId of lessonIds) {
  const lesson = domain.getLesson(lessonId);
  const microTasks = lesson && Array.isArray(lesson.microTasks) ? lesson.microTasks : [];
  const domainTasks = domain.getTasksByLesson(lessonId);
  const executableTasks = microTasks.filter((task) => task.type !== "completion_summary");
  const summaryTasks = microTasks.filter((task) => task.type === "completion_summary");

  check(`${lessonId} is formally exposed`, lesson && lesson.metadataOnly !== true);
  check(`${lessonId} has formal microTasks`, microTasks.length > 0, `microTasks=${microTasks.length}`);
  check(`${lessonId} has executable tasks`, executableTasks.length > 0, `executable=${executableTasks.length}`);
  check(`${lessonId} has matching domain tasks`, domainTasks.length === microTasks.length, `domain=${domainTasks.length}, micro=${microTasks.length}`);
  check(`${lessonId} has exactly one completion summary`, summaryTasks.length === 1, `summaries=${summaryTasks.length}`);
  check(`${lessonId} task ids are unique`, new Set(microTasks.map((task) => task.id)).size === microTasks.length);

  const state = shell.createMicroTaskLessonState(lesson || { microTasks: [] });
  for (const task of microTasks) {
    const definition = shell.getTaskExecutionDefinition(task);
    check(`${lessonId}/${task.id} has a known executor`, definition.known === true, `type=${task.type}`);
    check(`${lessonId}/${task.id} declares an executable action`, Boolean(definition.executableAction));
    check(`${lessonId}/${task.id} declares a completion condition`, Boolean(definition.completionCondition));
    check(`${lessonId}/${task.id} declares evidence`, Boolean(definition.evidenceEvent));
    check(`${lessonId}/${task.id} belongs to the lesson`, task.lessonId == null || task.lessonId === lessonId, `task.lessonId=${task.lessonId || "inherited"}`);

    if (task.type === "listen_choice") {
      check(`${lessonId}/${task.id} has listening rounds`, Array.isArray(task.rounds) && task.rounds.length > 0);
      check(`${lessonId}/${task.id} rounds have ids and answers`, task.rounds.every((round) => round.id && round.correctAnswer && Array.isArray(round.options) && round.options.length >= 2));
    }
    if (task.type === "tap_to_understand") {
      check(`${lessonId}/${task.id} has tap targets`, Array.isArray(task.tapTargets) && task.tapTargets.length > 0);
    }
    if (task.type === "substitution") {
      check(`${lessonId}/${task.id} has selectable options`, Array.isArray(task.options) && task.options.length > 0);
    }

    if (definition.known) {
      executeTask(task, state);
      check(`${lessonId}/${task.id} can satisfy its completion predicate`, shell.canCompleteMicroTask(task, state).canComplete === true);
      check(`${lessonId}/${task.id} progress remains JSON serializable`, (() => {
        try {
          return JSON.parse(JSON.stringify(state)) != null;
        } catch {
          return false;
        }
      })());
    }
  }
}

const validation = domain.validateContent();
check("formal course domain remains valid", validation.ok === true, (validation.errors || []).join(" | "));

for (const line of [...passed, ...failed]) console.log(line);
console.log(`\nPassed: ${passed.length}`);
console.log(`Failed: ${failed.length}`);

if (failed.length) {
  console.error("Formal course executable contract verification FAILED");
  process.exit(1);
}

console.log("Formal course executable contract verification passed");
