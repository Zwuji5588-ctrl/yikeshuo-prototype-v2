(function () {
  "use strict";

  var PIPELINE_VERSION = "1.0.0";
  var DEFAULT_USER_ID = "mock-user";
  var DEFAULT_XP_DELTA = 10;
  var SEVEN_STEP_TYPES = [
    "scene_intro",
    "listening_input",
    "key_breakdown",
    "imitation",
    "substitution",
    "speaking_output",
    "feedback_review",
  ];

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function generateId(prefix) {
    return (prefix || "id") + "-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
  }

  function getRunnerModule() {
    if (typeof window !== "undefined" && window.SevenStepLessonRunner) {
      return window.SevenStepLessonRunner;
    }
    if (typeof require !== "undefined") {
      try {
        return require("../runners/seven-step-lesson-runner.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  /* ── Event ── */
  function createLessonCompletionEvent(options) {
    var opts = isPlainObject(options) ? options : {};
    var lesson = opts.lesson;
    var runnerState = opts.runnerState;
    var userId = opts.userId || DEFAULT_USER_ID;
    var completedAt = opts.completedAt || new Date().toISOString();

    if (!isPlainObject(lesson)) {
      throw new Error("createLessonCompletionEvent: lesson is required");
    }

    var runner = getRunnerModule();
    var steps = Array.isArray(lesson.steps) ? lesson.steps : [];
    var totalStepCount = steps.length;
    var completedStepTypes = steps
      .map(function (s) { return s && s.stepType; })
      .filter(function (t) { return typeof t === "string"; });

    var completedStepCount = completedStepTypes.length;

    /* 如果有 runner，用 runner snapshot 确认完成数 */
    if (runner && runnerState) {
      try {
        var snapshot = runner.getRunnerSnapshot(lesson, runnerState);
        completedStepCount = snapshot.completedCount || completedStepCount;
      } catch (e) {
        /* 安全降级 */
      }
    }

    return {
      eventType: "lesson_completed",
      lessonId: lesson.lessonId || null,
      lessonTitle: lesson.title || "",
      stageId: lesson.stageId || null,
      unitId: lesson.unitId || null,
      userId: userId,
      completedStepCount: completedStepCount,
      totalStepCount: totalStepCount,
      completedStepTypes: completedStepTypes,
      completedAt: completedAt,
      source: "lesson_session_shell",
      version: PIPELINE_VERSION,
    };
  }

  function validateLessonCompletionEvent(event) {
    if (!isPlainObject(event)) return false;
    if (event.eventType !== "lesson_completed") return false;
    if (typeof event.lessonId !== "string" || !event.lessonId) return false;
    if (typeof event.userId !== "string" || !event.userId) return false;
    if (typeof event.completedStepCount !== "number") return false;
    if (typeof event.totalStepCount !== "number") return false;
    if (!Array.isArray(event.completedStepTypes)) return false;
    if (typeof event.completedAt !== "string" || !event.completedAt) return false;
    if (event.source !== "lesson_session_shell") return false;
    return true;
  }

  /* ── Mock Store（纯内存存储，不使用浏览器持久化） ── */
  function createMockLessonCompletionStore() {
    var records = [];

    return {
      recordCompletion: function (event) {
        var record = {
          recordId: generateId("mock-record"),
          lessonId: event.lessonId,
          userId: event.userId,
          completedAt: event.completedAt,
          status: "mock_recorded",
          data: event,
        };
        records.push(record);
        return record;
      },
      getRecords: function () {
        return records.slice();
      },
      getRecordById: function (recordId) {
        for (var i = 0; i < records.length; i++) {
          if (records[i].recordId === recordId) return records[i];
        }
        return null;
      },
      clear: function () {
        records = [];
      },
    };
  }

  /* ── Result ── */
  function createLessonCompletionResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var event = opts.event;
    var userDataResult = opts.userDataResult;
    var growthResult = opts.growthResult;

    var xpDelta = (growthResult && typeof growthResult.xpDelta === "number")
      ? growthResult.xpDelta
      : DEFAULT_XP_DELTA;

    var summary = {
      title: "本节完成",
      subtitle: "你已经完成 " + (event ? event.completedStepCount : 7) + "/" + (event ? event.totalStepCount : 7) + " 个学习动作",
      completedStepCount: event ? event.completedStepCount : 0,
      xpDelta: xpDelta,
      nextActionLabel: "回到首页",
    };

    return {
      resultType: "lesson_completion_result",
      status: "completed",
      event: event,
      userDataResult: userDataResult,
      growthResult: growthResult,
      summary: summary,
    };
  }

  function validateLessonCompletionResult(result) {
    if (!isPlainObject(result)) return false;
    if (result.resultType !== "lesson_completion_result") return false;
    if (result.status !== "completed") return false;
    if (!isPlainObject(result.event)) return false;
    if (!isPlainObject(result.userDataResult)) return false;
    if (!isPlainObject(result.growthResult)) return false;
    if (!isPlainObject(result.summary)) return false;
    return true;
  }

  function getLessonCompletionSummary(result) {
    if (!isPlainObject(result) || !isPlainObject(result.summary)) {
      return null;
    }
    return result.summary;
  }

  /* ── Pipeline ── */
  function runLessonCompletionPipeline(options) {
    var opts = isPlainObject(options) ? options : {};
    var runtime = opts.runtime;
    var lesson = opts.lesson;
    var runnerState = opts.runnerState;
    var userId = opts.userId || DEFAULT_USER_ID;

    /* 1. 创建 completion event */
    var event = createLessonCompletionEvent({
      lesson: lesson,
      runnerState: runnerState,
      userId: userId,
    });

    /* 2. 记录到 user data（安全降级） */
    var userDataResult;
    var mockStore = createMockLessonCompletionStore();
    try {
      if (runtime && typeof runtime.getService === "function" && runtime.hasService && runtime.hasService("user_data")) {
        var userDataService = runtime.getService("user_data");
        /* 如果 user data service 有 recordLessonCompletion 方法，使用它 */
        if (userDataService && typeof userDataService.recordLessonCompletion === "function") {
          var udResult = userDataService.recordLessonCompletion(event);
          userDataResult = {
            status: "mock_recorded",
            recordId: (udResult && udResult.recordId) || generateId("mock-record"),
            message: "recorded via user_data service",
          };
        } else {
          var udRecord = mockStore.recordCompletion(event);
          userDataResult = {
            status: "mock_recorded",
            recordId: udRecord.recordId,
            message: "recorded via mock memory store (user_data service unavailable)",
          };
        }
      } else {
        var udRecord2 = mockStore.recordCompletion(event);
        userDataResult = {
          status: "mock_recorded",
          recordId: udRecord2.recordId,
          message: "recorded via mock memory store (no runtime)",
        };
      }
    } catch (e) {
      var udRecord3 = mockStore.recordCompletion(event);
      userDataResult = {
        status: "mock_recorded",
        recordId: udRecord3.recordId,
        message: "recorded via mock memory store (fallback)",
      };
    }

    /* 3. 生成 mock growth result（安全降级） */
    var growthResult;
    try {
      if (runtime && typeof runtime.getService === "function" && runtime.hasService && runtime.hasService("growth")) {
        var growthService = runtime.getService("growth");
        if (growthService && typeof growthService.recordLessonCompleted === "function") {
          var gResult = growthService.recordLessonCompleted(event);
          growthResult = {
            status: "mock_growth_event_created",
            eventId: (gResult && gResult.eventId) || generateId("mock-growth-event"),
            xpDelta: (gResult && typeof gResult.xpDelta === "number") ? gResult.xpDelta : DEFAULT_XP_DELTA,
            message: "growth event via growth service",
          };
        } else {
          growthResult = {
            status: "mock_growth_event_created",
            eventId: generateId("mock-growth-event"),
            xpDelta: DEFAULT_XP_DELTA,
            message: "growth event via mock (growth service unavailable)",
          };
        }
      } else {
        growthResult = {
          status: "mock_growth_event_created",
          eventId: generateId("mock-growth-event"),
          xpDelta: DEFAULT_XP_DELTA,
          message: "growth event via mock (no runtime)",
        };
      }
    } catch (e) {
      growthResult = {
        status: "mock_growth_event_created",
        eventId: generateId("mock-growth-event"),
        xpDelta: DEFAULT_XP_DELTA,
        message: "growth event via mock (fallback)",
      };
    }

    /* 4. 创建 completion result */
    var result = createLessonCompletionResult({
      event: event,
      userDataResult: userDataResult,
      growthResult: growthResult,
    });

    result.learningStateResult = applyRuntimeLearningResult({
      lesson: lesson,
      assessmentResult: opts.assessmentResult || null,
      completionStatus: opts.completionStatus || null,
    });

    return result;
  }

  function applyRuntimeLearningResult(options) {
    var opts = isPlainObject(options) ? options : {};
    var lesson = opts.lesson;
    var assessment = isPlainObject(opts.assessmentResult) ? opts.assessmentResult : null;
    if (!lesson || !lesson.lessonId || !assessment) return null;
    var status = opts.completionStatus || assessment.completionStatus || assessment.status || "passed";
    var weakChunks = Array.isArray(assessment.weakChunks) ? assessment.weakChunks.slice() : [];
    var reinforcement = typeof window !== "undefined" ? window.ReinforcementEngine : null;
    var learningState = typeof window !== "undefined" ? window.LearningState : null;
    var task = reinforcement && typeof reinforcement.generateTask === "function"
      ? reinforcement.generateTask({ lessonId: lesson.lessonId, completionStatus: status, weakChunks: weakChunks })
      : null;
    var courseResult = {
      lessonId: lesson.lessonId,
      completionStatus: status,
      status: status,
      weakChunks: weakChunks,
      assessmentResult: assessment,
      targetPracticeId: task && task.taskId || null,
      statePatch: {
        lessonResult: { status: status, completedAt: new Date().toISOString() },
        weakChunks: weakChunks,
        pendingRescuePack: task && task.type === "rescue_pack" ? task.taskId : null,
      }
    };
    var stored = learningState && typeof learningState.applyCourseResult === "function"
      ? learningState.applyCourseResult(courseResult)
      : null;
    if (reinforcement && typeof reinforcement.handleCourseResult === "function") reinforcement.handleCourseResult(courseResult);
    return { courseResult: courseResult, storedLessonResult: stored, mockBoundary: "rule_based_assessment" };
  }

  function createLearningEvidenceEvent(options) {
    var opts = isPlainObject(options) ? options : {};
    return {
      id: opts.id || generateId("evt"),
      type: opts.type || "unknown",
      timestamp: opts.timestamp || new Date().toISOString(),
      source: opts.source || "lesson_completion_pipeline",
      lessonId: opts.lessonId || null,
      taskId: opts.taskId || null,
      taskType: opts.taskType || null,
      targetText: opts.targetText || null,
      learningObjective: opts.learningObjective || null,
      internalLearningPhase: opts.internalLearningPhase || null,
      result: opts.result || null,
      metadata: opts.metadata || null
    };
  }

  function recordEvidenceEventToLearningState(event) {
    if (typeof window !== "undefined" && window.LearningState && typeof window.LearningState.recordLearningEvidenceEvent === "function") {
      return window.LearningState.recordLearningEvidenceEvent(event);
    }
    return null;
  }

  var EVIDENCE_EVENT_TYPES = [
    "lesson_started",
    "task_started",
    "listen_choice_correct",
    "listen_choice_wrong",
    "tap_understanding_completed",
    "politeness_choice_completed",
    "speech_completed",
    "substitution_completed",
    "scenario_completed",
    "task_completed",
    "lesson_completed",
    "weak_chunk_detected",
    "review_resolved"
  ];

  var api = {
    PIPELINE_VERSION: PIPELINE_VERSION,
    DEFAULT_USER_ID: DEFAULT_USER_ID,
    DEFAULT_XP_DELTA: DEFAULT_XP_DELTA,
    SEVEN_STEP_TYPES: SEVEN_STEP_TYPES,
    EVIDENCE_EVENT_TYPES: EVIDENCE_EVENT_TYPES,
    createLessonCompletionEvent: createLessonCompletionEvent,
    createLessonCompletionResult: createLessonCompletionResult,
    runLessonCompletionPipeline: runLessonCompletionPipeline,
    applyRuntimeLearningResult: applyRuntimeLearningResult,
    createMockLessonCompletionStore: createMockLessonCompletionStore,
    getLessonCompletionSummary: getLessonCompletionSummary,
    validateLessonCompletionEvent: validateLessonCompletionEvent,
    validateLessonCompletionResult: validateLessonCompletionResult,
    createLearningEvidenceEvent: createLearningEvidenceEvent,
    recordEvidenceEventToLearningState: recordEvidenceEventToLearningState,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.LessonCompletionPipeline = api;
  }
})();
