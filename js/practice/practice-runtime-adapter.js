(function () {
  "use strict";

  var PRACTICE_RUNTIME_ADAPTER_VERSION = "practice-runtime-adapter-v1";
  var VALID_STATUSES = [
    "idle", "available", "active", "awaiting_playback", "awaiting_answer",
    "awaiting_retry", "completed", "unavailable", "error"
  ];

  function PracticeRuntimeAdapterInitializationError(code, message) {
    var error = new Error(message);
    error.name = "PracticeRuntimeAdapterInitializationError";
    error.code = code;
    return error;
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function uniqueStrings(values) {
    return Array.from(new Set(asArray(values).filter(function (value) {
      return typeof value === "string" && value;
    })));
  }

  function intersectStrings(left, right) {
    var rightSet = new Set(uniqueStrings(right));
    return uniqueStrings(left).filter(function (value) { return rightSet.has(value); });
  }

  function parseTimestamp(value) {
    if (typeof value !== "string" || !value) return null;
    var time = Date.parse(value);
    return Number.isNaN(time) ? null : time;
  }

  function newestEvidenceEvent(events) {
    var sorted = asArray(events).slice().sort(function (a, b) {
      var at = parseTimestamp(a && a.timestamp);
      var bt = parseTimestamp(b && b.timestamp);
      if (at == null && bt == null) return 0;
      if (at == null) return 1;
      if (bt == null) return -1;
      return bt - at;
    });
    return sorted[0] || null;
  }

  function requireApi(value, checks, code, label) {
    if (!value) {
      throw PracticeRuntimeAdapterInitializationError(code, label + " is required");
    }
    var missing = checks.filter(function (name) { return typeof value[name] !== "function"; });
    if (missing.length) {
      throw PracticeRuntimeAdapterInitializationError(code, label + " missing API: " + missing.join(", "));
    }
  }

  function getEvidenceEvents(learningState, lessonId) {
    if (lessonId && typeof learningState.getLearningEvidenceEventsForLesson === "function") {
      return asArray(learningState.getLearningEvidenceEventsForLesson(lessonId));
    }
    if (typeof learningState.getLearningEvidenceEvents === "function") {
      return asArray(learningState.getLearningEvidenceEvents()).filter(function (event) {
        return !lessonId || event.lessonId === lessonId;
      });
    }
    return [];
  }

  function buildDefaultState() {
    return {
      status: "idle",
      opportunity: null,
      candidate: null,
      enrichedCandidate: null,
      materialization: null,
      session: null,
      playbackCount: 0,
      attemptCount: 0,
      lastEvaluation: null,
      lastEvidenceEvent: null,
      error: null
    };
  }

  function isListeningWrongCandidate(candidate) {
    return candidate &&
      candidate.sourceType === "learning_event" &&
      candidate.reason === "recent_wrong" &&
      candidate.targetType === "microtask_skill" &&
      isNonEmptyString(candidate.lessonId) &&
      candidate.sourceId === "listen_wrong:" + candidate.lessonId;
  }

  function createPracticeRuntimeAdapter(config) {
    var deps = config || {};
    requireApi(deps.learningState, ["getLearningState", "recordLearningEvidenceEvent"], "practice_runtime_learning_state_missing", "learningState");
    if (typeof deps.learningState.getLearningEvidenceEvents !== "function" &&
        typeof deps.learningState.getLearningEvidenceEventsForLesson !== "function") {
      throw PracticeRuntimeAdapterInitializationError("practice_runtime_learning_state_missing", "learningState evidence reader is required");
    }
    requireApi(deps.reinforcementEngine, ["getMemorySchedule"], "practice_runtime_reinforcement_engine_missing", "reinforcementEngine");
    requireApi(deps.practiceResourceRegistry, ["getReinforcementResources"], "practice_runtime_registry_missing", "practiceResourceRegistry");
    requireApi(deps.candidateMaterializer, ["materializeCandidate"], "practice_runtime_materializer_missing", "candidateMaterializer");
    requireApi(deps.practiceSessionGenerator, ["createPracticeSession", "evaluatePracticeTaskResponse"], "practice_runtime_session_generator_missing", "practiceSessionGenerator");
    if (typeof deps.nowProvider !== "function") {
      throw PracticeRuntimeAdapterInitializationError("practice_runtime_clock_missing", "nowProvider is required");
    }
    if (typeof deps.sessionIdProvider !== "function") {
      throw PracticeRuntimeAdapterInitializationError("practice_runtime_session_id_provider_missing", "sessionIdProvider is required");
    }

    var state = buildDefaultState();

    function setUnavailable(reason) {
      state.status = "unavailable";
      state.opportunity = { available: false, reason: reason };
      state.error = null;
      return clone(state.opportunity);
    }

    function getScheduleCandidates(learningStateSnapshot) {
      var schedule = deps.reinforcementEngine.getMemorySchedule(learningStateSnapshot, {
        domain: deps.courseContentDomain || null
      });
      if (!schedule || !Array.isArray(schedule.candidates)) return null;
      return schedule.candidates;
    }

    function findResourceBackedKnowledgePoints(knowledgePointIds) {
      return uniqueStrings(knowledgePointIds).filter(function (knowledgePointId) {
        var resources = deps.practiceResourceRegistry.getReinforcementResources(knowledgePointId, {
          modality: "listening",
          practiceType: "listen_choice",
          purpose: "reinforcement"
        });
        return resources.length > 0;
      });
    }

    function inspectListeningOpportunity() {
      var learningStateSnapshot;
      try {
        learningStateSnapshot = deps.learningState.getLearningState();
      } catch (error) {
        return setUnavailable("learning_state_unavailable");
      }
      var candidates;
      try {
        candidates = getScheduleCandidates(learningStateSnapshot);
      } catch (error) {
        return setUnavailable("memory_schedule_unavailable");
      }
      if (!Array.isArray(candidates)) return setUnavailable("memory_schedule_unavailable");

      var candidate = candidates.find(isListeningWrongCandidate) || null;
      if (!candidate) return setUnavailable("no_listening_wrong_candidate");

      var evidenceEvents = getEvidenceEvents(deps.learningState, candidate.lessonId).filter(function (event) {
        return event &&
          event.type === "listen_choice_wrong" &&
          event.lessonId === candidate.lessonId &&
          Array.isArray(event.knowledgePointIds);
      });
      if (!evidenceEvents.length) return setUnavailable("no_matching_evidence_event");

      var evidence = newestEvidenceEvent(evidenceEvents);
      var knowledgePointIds = uniqueStrings(evidence && evidence.knowledgePointIds);
      if (!knowledgePointIds.length) return setUnavailable("evidence_missing_knowledge_point");

      var resourceBackedKnowledgePointIds = findResourceBackedKnowledgePoints(knowledgePointIds);
      if (!resourceBackedKnowledgePointIds.length) return setUnavailable("no_registered_listening_resource");

      var opportunity = {
        available: true,
        reason: "eligible_listening_wrong_evidence",
        candidate: clone(candidate),
        sourceEvidenceEvent: clone(evidence),
        lessonId: candidate.lessonId,
        sourceTaskId: evidence.taskId || null,
        knowledgePointIds: resourceBackedKnowledgePointIds,
        availableResourceCount: resourceBackedKnowledgePointIds.reduce(function (count, kp) {
          return count + deps.practiceResourceRegistry.getReinforcementResources(kp, {
            modality: "listening",
            practiceType: "listen_choice",
            purpose: "reinforcement"
          }).length;
        }, 0)
      };

      state.status = "available";
      state.opportunity = clone(opportunity);
      state.candidate = clone(candidate);
      state.error = null;
      return clone(opportunity);
    }

    function buildEnrichedCandidate(opportunity) {
      var candidate = clone(opportunity.candidate);
      return {
        id: candidate.id || null,
        sourceType: candidate.sourceType,
        sourceId: candidate.sourceId,
        targetType: candidate.targetType,
        targetId: candidate.targetId,
        lessonId: candidate.lessonId,
        priority: typeof candidate.priority === "number" ? candidate.priority : null,
        reason: candidate.reason,
        purpose: "reinforcement",
        knowledgePointIds: clone(opportunity.knowledgePointIds),
        metadata: {
          runtimeAdapterVersion: PRACTICE_RUNTIME_ADAPTER_VERSION,
          sourceEvidenceEventId: opportunity.sourceEvidenceEvent && opportunity.sourceEvidenceEvent.id || null,
          sourceEvidenceTaskId: opportunity.sourceEvidenceEvent && opportunity.sourceEvidenceEvent.taskId || null
        }
      };
    }

    function startListeningPractice(options) {
      if (["active", "awaiting_playback", "awaiting_answer", "awaiting_retry"].indexOf(state.status) !== -1) {
        return { started: false, reason: "session_not_active", state: getRuntimeState() };
      }
      var opportunity = inspectListeningOpportunity();
      if (!opportunity.available) return { started: false, reason: opportunity.reason, state: getRuntimeState() };

      var enrichedCandidate = buildEnrichedCandidate(opportunity);
      var materialization = deps.candidateMaterializer.materializeCandidate(enrichedCandidate, Object.assign({}, options || {}, {
        purpose: "reinforcement",
        modality: "listening",
        practiceType: "listen_choice"
      }));
      if (!materialization || materialization.materialized !== true || materialization.purpose !== "reinforcement") {
        state.status = "error";
        state.error = { reason: "materialization_failed", materialization: clone(materialization) };
        return { started: false, reason: "materialization_failed", materialization: clone(materialization), state: getRuntimeState() };
      }

      var sessionResult = deps.practiceSessionGenerator.createPracticeSession(materialization, {
        sessionId: deps.sessionIdProvider(),
        generatedAt: deps.nowProvider()
      });
      if (!sessionResult || sessionResult.created !== true) {
        state.status = "error";
        state.error = { reason: "session_creation_failed", sessionResult: clone(sessionResult) };
        return { started: false, reason: "session_creation_failed", sessionResult: clone(sessionResult), state: getRuntimeState() };
      }

      state.status = "awaiting_playback";
      state.opportunity = clone(opportunity);
      state.candidate = clone(opportunity.candidate);
      state.enrichedCandidate = clone(enrichedCandidate);
      state.materialization = clone(materialization);
      state.session = clone(sessionResult.session);
      state.playbackCount = 0;
      state.attemptCount = 0;
      state.lastEvaluation = null;
      state.lastEvidenceEvent = null;
      state.error = null;
      return { started: true, reason: "started", state: getRuntimeState(), viewModel: getListeningViewModel() };
    }

    function getCurrentTask() {
      return state.session && Array.isArray(state.session.tasks) ? state.session.tasks[0] : null;
    }

    function validateSessionTask(payload) {
      var task = getCurrentTask();
      if (!state.session || !task) return { valid: false, reason: "session_not_active" };
      if (!payload || payload.sessionId !== state.session.sessionId) return { valid: false, reason: "session_mismatch" };
      if (payload.taskId !== task.taskId) return { valid: false, reason: "task_mismatch" };
      return { valid: true, task: task };
    }

    function markPlaybackCompleted(payload) {
      var validation = validateSessionTask(payload);
      if (!validation.valid) return { played: false, reason: validation.reason, state: getRuntimeState() };
      if (payload && payload.playbackFailed) {
        state.status = state.status === "awaiting_retry" ? "awaiting_retry" : "awaiting_playback";
        return { played: false, reason: "playback_failed", state: getRuntimeState() };
      }
      if (["awaiting_playback", "awaiting_retry", "awaiting_answer"].indexOf(state.status) === -1) {
        return { played: false, reason: "session_not_active", state: getRuntimeState() };
      }
      state.playbackCount += 1;
      state.status = "awaiting_answer";
      return { played: true, reason: "played", state: getRuntimeState(), viewModel: getListeningViewModel() };
    }

    function canSubmitCurrentAttempt() {
      return state.status === "awaiting_answer" && state.playbackCount > state.attemptCount;
    }

    function chooseStableEvidenceLessonId(taskBlueprint, sourceEvidence) {
      var sourceLessonIds = asArray(taskBlueprint && taskBlueprint.sourceLessonIds);
      if (sourceEvidence && sourceLessonIds.indexOf(sourceEvidence.lessonId) !== -1) return sourceEvidence.lessonId;
      return sourceLessonIds[0] || (sourceEvidence && sourceEvidence.lessonId) || null;
    }

    function chooseStableEvidenceTaskId(taskBlueprint, sourceEvidence) {
      var sourceTaskIds = asArray(taskBlueprint && taskBlueprint.sourceTaskIds);
      if (sourceEvidence && sourceTaskIds.indexOf(sourceEvidence.taskId) !== -1) return sourceEvidence.taskId;
      return sourceTaskIds[0] || (sourceEvidence && sourceEvidence.taskId) || null;
    }

    function buildEvidenceEvent(evaluation, attemptNumber) {
      var task = getCurrentTask();
      var sourceEvidence = state.opportunity && state.opportunity.sourceEvidenceEvent;
      var taskBlueprint = state.materialization && state.materialization.taskBlueprint;
      var knowledgePointIds = intersectStrings(sourceEvidence && sourceEvidence.knowledgePointIds, task && task.knowledgePointIds);
      if (!knowledgePointIds.length) return null;
      var lessonId = chooseStableEvidenceLessonId(taskBlueprint, sourceEvidence);
      var stableTaskId = chooseStableEvidenceTaskId(taskBlueprint, sourceEvidence);
      if (!lessonId || !stableTaskId) return null;
      var outcome = evaluation.outcome || (evaluation.correct ? "correct" : "wrong");
      return {
        id: [
          "practice-evidence:v1",
          "session=" + encodeIdPart(state.session.sessionId),
          "task=" + encodeIdPart(task.taskId),
          "attempt=" + encodeIdPart(attemptNumber),
          "outcome=" + encodeIdPart(outcome)
        ].join(":"),
        type: evaluation.evidenceEventType,
        timestamp: deps.nowProvider(),
        source: "practice_runtime_adapter_v1",
        lessonId: lessonId,
        taskId: stableTaskId,
        taskType: "listen_choice",
        targetText: task.targetText,
        knowledgePointIds: knowledgePointIds,
        suggestedPracticeType: "listening",
        result: {
          selected: evaluation.selectedAnswer,
          correct: evaluation.correctAnswer,
          isCorrect: evaluation.correct,
          score: evaluation.score,
          outcome: outcome,
          completed: evaluation.completed,
          targetText: task.targetText
        },
        metadata: {
          runtimeSessionId: state.session.sessionId,
          runtimeTaskId: task.taskId,
          resourceId: task.resourceId,
          candidateId: task.candidateId || null,
          materializationId: task.materializationId,
          attemptNumber: attemptNumber,
          purpose: task.purpose,
          surfaceVariantId: task.surfaceVariantId,
          variantGroupId: task.variantGroupId
        }
      };
    }

    function submitListeningAnswer(payload) {
      var validation = validateSessionTask(payload);
      if (!validation.valid) return { submitted: false, reason: validation.reason, state: getRuntimeState() };
      if (state.status === "completed") return { submitted: false, reason: "session_already_completed", state: getRuntimeState() };
      if (state.status === "awaiting_playback" || state.status === "awaiting_retry") {
        return { submitted: false, reason: "playback_required", state: getRuntimeState() };
      }
      if (state.status !== "awaiting_answer") return { submitted: false, reason: "session_not_active", state: getRuntimeState() };
      if (!canSubmitCurrentAttempt()) return { submitted: false, reason: "playback_required", state: getRuntimeState() };

      var response = { selectedAnswer: payload && payload.selectedAnswer };
      var evaluation = deps.practiceSessionGenerator.evaluatePracticeTaskResponse(state.session, payload.taskId, response);
      if (!evaluation || evaluation.evaluated !== true) {
        return { submitted: false, reason: "answer_evaluation_failed", evaluation: clone(evaluation), state: getRuntimeState() };
      }

      var attemptNumber = state.attemptCount + 1;
      var evidenceEvent = buildEvidenceEvent(evaluation, attemptNumber);
      if (!evidenceEvent) return { submitted: false, reason: "evidence_attribution_failed", evaluation: clone(evaluation), state: getRuntimeState() };

      var recorded;
      try {
        recorded = deps.learningState.recordLearningEvidenceEvent(evidenceEvent);
      } catch (error) {
        return { submitted: false, reason: "evidence_record_failed", error: error && error.message || String(error), state: getRuntimeState() };
      }
      if (!recorded) {
        return { submitted: false, reason: "evidence_record_failed", state: getRuntimeState() };
      }

      state.attemptCount = attemptNumber;
      state.lastEvaluation = clone(evaluation);
      state.lastEvidenceEvent = clone(recorded);
      state.status = evaluation.correct ? "completed" : "awaiting_retry";
      return {
        submitted: true,
        reason: "submitted",
        evaluation: clone(evaluation),
        evidenceEvent: clone(recorded),
        state: getRuntimeState(),
        viewModel: getListeningViewModel()
      };
    }

    function getRuntimeState() {
      return clone(state);
    }

    function getListeningViewModel() {
      var task = getCurrentTask();
      var visible = state.status !== "idle" && state.status !== "unavailable" && state.status !== "error";
      var feedback = { type: null, message: "" };
      if (state.lastEvaluation) {
        feedback = state.lastEvaluation.correct
          ? { type: "correct", message: "听对了，这一句已经分辨出来了。" }
          : { type: "wrong", message: "还差一点，重新听一遍再选。" };
      }
      return clone({
        visible: visible,
        status: state.status,
        title: "听辨强化",
        subtitle: "根据刚才容易混淆的句子，再听一次。",
        sessionId: state.session ? state.session.sessionId : null,
        taskId: task ? task.taskId : null,
        prompt: task ? task.prompt : "",
        instruction: task ? task.instruction : "",
        options: task ? clone(task.options || []) : [],
        canPlay: ["awaiting_playback", "awaiting_answer", "awaiting_retry"].indexOf(state.status) !== -1,
        canSubmit: canSubmitCurrentAttempt(),
        canRetry: state.status === "awaiting_retry",
        playbackCount: state.playbackCount,
        attemptCount: state.attemptCount,
        feedback: feedback,
        completed: state.status === "completed"
      });
    }

    function resetListeningPractice() {
      state = buildDefaultState();
      return getRuntimeState();
    }

    return {
      PRACTICE_RUNTIME_ADAPTER_VERSION: PRACTICE_RUNTIME_ADAPTER_VERSION,
      createPracticeRuntimeAdapter: createPracticeRuntimeAdapter,
      inspectListeningOpportunity: inspectListeningOpportunity,
      startListeningPractice: startListeningPractice,
      getRuntimeState: getRuntimeState,
      getListeningViewModel: getListeningViewModel,
      markPlaybackCompleted: markPlaybackCompleted,
      submitListeningAnswer: submitListeningAnswer,
      resetListeningPractice: resetListeningPractice
    };
  }

  var browserSessionCounter = 0;
  function createBrowserPracticeRuntimeAdapter(root) {
    var w = root || (typeof window !== "undefined" ? window : null);
    if (!w) {
      throw PracticeRuntimeAdapterInitializationError("practice_runtime_window_missing", "window is required for browser adapter");
    }
    return createPracticeRuntimeAdapter({
      learningState: w.LearningState,
      reinforcementEngine: w.ReinforcementEngine,
      courseContentDomain: w.CourseContentDomain,
      practiceResourceRegistry: w.PracticeResourceRegistry,
      candidateMaterializer: w.CandidateMaterializer,
      practiceSessionGenerator: w.PracticeSessionGenerator,
      nowProvider: function () { return new Date().toISOString(); },
      sessionIdProvider: function () {
        if (w.crypto && typeof w.crypto.randomUUID === "function") {
          return "adaptive-listening-" + w.crypto.randomUUID();
        }
        browserSessionCounter += 1;
        return "adaptive-listening-" + Date.now() + "-" + browserSessionCounter;
      }
    });
  }

  var api = {
    PRACTICE_RUNTIME_ADAPTER_VERSION: PRACTICE_RUNTIME_ADAPTER_VERSION,
    VALID_STATUSES: VALID_STATUSES.slice(),
    PracticeRuntimeAdapterInitializationError: PracticeRuntimeAdapterInitializationError,
    createPracticeRuntimeAdapter: createPracticeRuntimeAdapter,
    createBrowserPracticeRuntimeAdapter: createBrowserPracticeRuntimeAdapter
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PracticeRuntimeAdapter = api;
})();
