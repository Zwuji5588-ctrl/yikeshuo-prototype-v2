(function () {
  "use strict";

  var LESSON_RUNNER_VERSION = "1.0.0";

  var STEP_TYPES = [
    "scene_intro",
    "listening_input",
    "key_breakdown",
    "imitation",
    "substitution",
    "speaking_output",
    "feedback_review",
  ];

  var TOTAL_STEPS = STEP_TYPES.length;

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isArray(value) {
    return Array.isArray(value);
  }

  function indexOfStepType(stepType) {
    return STEP_TYPES.indexOf(stepType);
  }

  function validateLessonForRunner(lesson) {
    var errors = [];
    var lessonPath = "lesson:" + (lesson && lesson.lessonId ? lesson.lessonId : "unknown");

    if (!isPlainObject(lesson)) {
      return { valid: false, errors: [makeError("lesson", "lesson must be an object")] };
    }

    if (!lesson.lessonId) {
      errors.push(makeError(lessonPath + ".lessonId", "missing lessonId"));
    }

    if (!lesson.title) {
      errors.push(makeError(lessonPath + ".title", "missing title"));
    }

    if (!isArray(lesson.steps)) {
      errors.push(makeError(lessonPath + ".steps", "steps must be an array"));
      return { valid: false, errors: errors };
    }

    if (lesson.steps.length !== TOTAL_STEPS) {
      errors.push(
        makeError(
          lessonPath + ".steps",
          "steps must have exactly " + TOTAL_STEPS + " items, got " + lesson.steps.length
        )
      );
    }

    for (var i = 0; i < lesson.steps.length && i < STEP_TYPES.length; i++) {
      var step = lesson.steps[i];
      if (!isPlainObject(step)) {
        errors.push(makeError(lessonPath + ".steps[" + i + "]", "step must be an object"));
        continue;
      }
      if (step.stepType !== STEP_TYPES[i]) {
        errors.push(
          makeError(
            lessonPath + ".steps[" + i + "].stepType",
            "expected '" + STEP_TYPES[i] + "', got '" + step.stepType + "'"
          )
        );
      }
    }

    return { valid: errors.length === 0, errors: errors };
  }

  function createLessonRunState(lesson) {
    var initialState = {
      lessonId: lesson && lesson.lessonId ? lesson.lessonId : null,
      currentStepIndex: 0,
      currentStepType: STEP_TYPES[0],
      completedStepTypes: [],
      status: "in_progress",
    };
    return cloneRunState(initialState);
  }

  function cloneRunState(runState) {
    if (!isPlainObject(runState)) {
      return {
        lessonId: null,
        currentStepIndex: 0,
        currentStepType: STEP_TYPES[0],
        completedStepTypes: [],
        status: "in_progress",
      };
    }
    return {
      lessonId: runState.lessonId || null,
      currentStepIndex:
        typeof runState.currentStepIndex === "number" ? runState.currentStepIndex : 0,
      currentStepType:
        indexOfStepType(runState.currentStepType) >= 0
          ? runState.currentStepType
          : STEP_TYPES[0],
      completedStepTypes: isArray(runState.completedStepTypes)
        ? runState.completedStepTypes.slice()
        : [],
      status: runState.status === "completed" ? "completed" : "in_progress",
    };
  }

  function getCurrentStep(lesson, runState) {
    if (!isPlainObject(lesson) || !isArray(lesson.steps)) {
      return null;
    }
    var idx =
      isPlainObject(runState) && typeof runState.currentStepIndex === "number"
        ? runState.currentStepIndex
        : 0;
    if (idx < 0 || idx >= lesson.steps.length) {
      return null;
    }
    return lesson.steps[idx];
  }

  function getStepByType(lesson, stepType) {
    if (!isPlainObject(lesson) || !isArray(lesson.steps)) {
      return null;
    }
    for (var i = 0; i < lesson.steps.length; i++) {
      if (lesson.steps[i] && lesson.steps[i].stepType === stepType) {
        return lesson.steps[i];
      }
    }
    return null;
  }

  function getRunnerSnapshot(lesson, runState) {
    var state = cloneRunState(runState);
    var totalSteps = TOTAL_STEPS;
    var currentStepType = state.currentStepType;
    var currentIndex = state.currentStepIndex;
    var completedCount = state.completedStepTypes.length;
    var isComplete = completedCount >= totalSteps && state.status === "completed";
    var isFirstStep = currentIndex === 0;
    var isLastStep = currentIndex === totalSteps - 1;
    var nextStepType = null;
    var previousStepType = null;

    if (currentIndex + 1 < totalSteps) {
      nextStepType = STEP_TYPES[currentIndex + 1];
    }
    if (currentIndex - 1 >= 0) {
      previousStepType = STEP_TYPES[currentIndex - 1];
    }

    return {
      lessonId: state.lessonId,
      title: isPlainObject(lesson) ? lesson.title || null : null,
      currentStepIndex: currentIndex,
      currentStepType: currentStepType,
      totalSteps: totalSteps,
      completedCount: completedCount,
      progress: totalSteps === 0 ? 0 : Math.min(completedCount / totalSteps, 1),
      isFirstStep: isFirstStep,
      isLastStep: isLastStep,
      isComplete: isComplete,
      nextStepType: nextStepType,
      previousStepType: previousStepType,
      status: state.status,
    };
  }

  function goToNextStep(lesson, runState) {
    var state = cloneRunState(runState);
    if (state.currentStepIndex + 1 < TOTAL_STEPS) {
      state.currentStepIndex = state.currentStepIndex + 1;
      state.currentStepType = STEP_TYPES[state.currentStepIndex];
    }
    return state;
  }

  function goToPreviousStep(lesson, runState) {
    var state = cloneRunState(runState);
    if (state.currentStepIndex - 1 >= 0) {
      state.currentStepIndex = state.currentStepIndex - 1;
      state.currentStepType = STEP_TYPES[state.currentStepIndex];
    }
    return state;
  }

  function goToStep(lesson, runState, stepType) {
    var state = cloneRunState(runState);
    var idx = indexOfStepType(stepType);
    if (idx >= 0) {
      state.currentStepIndex = idx;
      state.currentStepType = STEP_TYPES[idx];
    }
    return state;
  }

  function completeCurrentStep(lesson, runState) {
    var state = cloneRunState(runState);
    var stepType = state.currentStepType;
    if (state.completedStepTypes.indexOf(stepType) < 0) {
      state.completedStepTypes.push(stepType);
    }
    if (state.completedStepTypes.length >= TOTAL_STEPS) {
      state.status = "completed";
    }
    return state;
  }

  function completeStep(lesson, runState, stepType) {
    var state = cloneRunState(runState);
    if (indexOfStepType(stepType) < 0) {
      return state;
    }
    if (state.completedStepTypes.indexOf(stepType) < 0) {
      state.completedStepTypes.push(stepType);
    }
    if (state.completedStepTypes.length >= TOTAL_STEPS) {
      state.status = "completed";
    }
    return state;
  }

  function isLessonRunComplete(lesson, runState) {
    var state = cloneRunState(runState);
    return (
      state.completedStepTypes.length >= TOTAL_STEPS && state.status === "completed"
    );
  }

  var api = {
    LESSON_RUNNER_VERSION: LESSON_RUNNER_VERSION,
    STEP_TYPES: STEP_TYPES,
    TOTAL_STEPS: TOTAL_STEPS,
    createLessonRunState: createLessonRunState,
    getCurrentStep: getCurrentStep,
    getStepByType: getStepByType,
    getRunnerSnapshot: getRunnerSnapshot,
    goToNextStep: goToNextStep,
    goToPreviousStep: goToPreviousStep,
    goToStep: goToStep,
    completeCurrentStep: completeCurrentStep,
    completeStep: completeStep,
    isLessonRunComplete: isLessonRunComplete,
    validateLessonForRunner: validateLessonForRunner,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.SevenStepLessonRunner = api;
  }
})();
