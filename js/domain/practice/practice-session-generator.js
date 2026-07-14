(function () {
  "use strict";

  var PRACTICE_SESSION_SCHEMA_VERSION = 1;
  var PRACTICE_SESSION_GENERATOR_VERSION = "practice-session-generator-v1";

  // legacy PracticeEngine runtime remains active; materialized sessions are not yet wired into live UI.

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function isPlainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== "[object Object]") return false;
    var prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }

  function hasRuntimeObject(value, seen) {
    if (typeof value === "function") return true;
    if (!value || typeof value !== "object") return false;
    if (seen.has(value)) return false;
    seen.add(value);
    if (typeof Node !== "undefined" && value instanceof Node) return true;
    if (typeof Window !== "undefined" && value instanceof Window) return true;
    for (var key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key) && hasRuntimeObject(value[key], seen)) return true;
    }
    return false;
  }

  function loadModalityContracts() {
    if (typeof window !== "undefined" && window.PracticeModalityContracts) return window.PracticeModalityContracts;
    if (typeof require === "function") {
      try {
        return require("./practice-modality-contracts.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  var ModalityContracts = loadModalityContracts();

  function getContractForTask(task) {
    return ModalityContracts && typeof ModalityContracts.getPracticeModalityContract === "function"
      ? ModalityContracts.getPracticeModalityContract(task && task.modality)
      : null;
  }

  function addError(errors, field, code, message) {
    errors.push({ field: field, code: code, message: message });
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function isStringArray(value, allowEmpty) {
    return Array.isArray(value) && (allowEmpty || value.length > 0) && value.every(function (item) {
      return isNonEmptyString(item);
    });
  }

  function hasDuplicate(values) {
    return new Set(values).size !== values.length;
  }

  function hasControlCharacter(value) {
    return /[\u0000-\u001F\u007F]/.test(value);
  }

  function normalizeSessionId(sessionId) {
    if (typeof sessionId !== "string") return null;
    var normalized = sessionId.trim();
    if (!normalized || hasControlCharacter(normalized)) return null;
    return normalized;
  }

  function isValidIsoDate(value) {
    if (typeof value !== "string" || value.trim() === "") return false;
    var time = Date.parse(value);
    return !Number.isNaN(time) && new Date(time).toISOString() === value;
  }

  function validateTaskLike(task, fieldPrefix, requireTemplateId) {
    var errors = [];
    if (!isPlainObject(task)) {
      addError(errors, fieldPrefix, "invalid", fieldPrefix + " must be a plain object");
      return errors;
    }
    [
      "resourceId", "materializationId", "purpose", "modality", "practiceType",
      "knowledgePointIds", "prompt", "instruction", "targetText", "options",
      "correctAnswer", "evidenceRule", "completionRule", "scorable",
      "reassessmentEligible", "variantGroupId", "surfaceVariantId", "status"
    ].forEach(function (field) {
      if (!(field in task)) addError(errors, fieldPrefix + "." + field, "required", field + " is required");
    });
    if (requireTemplateId && !isNonEmptyString(task.taskTemplateId)) addError(errors, fieldPrefix + ".taskTemplateId", "invalid", "taskTemplateId must be a non-empty string");
    if (!isNonEmptyString(task.materializationId)) addError(errors, fieldPrefix + ".materializationId", "invalid", "materializationId must be a non-empty string");
    if (!isNonEmptyString(task.resourceId)) addError(errors, fieldPrefix + ".resourceId", "invalid", "resourceId must be a non-empty string");
    if (task.purpose !== "reinforcement" && task.purpose !== "reassessment") addError(errors, fieldPrefix + ".purpose", "invalid", "purpose must be reinforcement or reassessment");
    var contract = getContractForTask(task);
    if (!contract) addError(errors, fieldPrefix + ".modality", "invalid", "unsupported modality");
    if (contract && task.practiceType !== contract.practiceType) addError(errors, fieldPrefix + ".practiceType", "invalid", "practiceType must match modality contract");
    if (!isStringArray(task.knowledgePointIds, false)) addError(errors, fieldPrefix + ".knowledgePointIds", "invalid", "knowledgePointIds must be a non-empty string array");
    if ("sourceLessonIds" in task && !Array.isArray(task.sourceLessonIds)) addError(errors, fieldPrefix + ".sourceLessonIds", "invalid", "sourceLessonIds must be an array");
    if ("sourceTaskIds" in task && !Array.isArray(task.sourceTaskIds)) addError(errors, fieldPrefix + ".sourceTaskIds", "invalid", "sourceTaskIds must be an array");
    if (!Array.isArray(task.options) || task.options.length < 2 || !task.options.every(isNonEmptyString)) {
      addError(errors, fieldPrefix + ".options", "invalid", "options must contain at least two non-empty strings");
    } else {
      if (hasDuplicate(task.options)) addError(errors, fieldPrefix + ".options", "duplicate", "options must be unique");
      if (task.options.indexOf(task.correctAnswer) === -1) addError(errors, fieldPrefix + ".correctAnswer", "missing_from_options", "correctAnswer must exist in options");
    }
    if (!task.evidenceRule || !contract || task.evidenceRule.correct !== contract.correctEvidenceType || task.evidenceRule.wrong !== contract.wrongEvidenceType) {
      addError(errors, fieldPrefix + ".evidenceRule", "invalid", "evidence rule must match modality contract");
    }
    if (!isPlainObject(task.completionRule) || task.completionRule.type !== "correct_option_selected") {
      addError(errors, fieldPrefix + ".completionRule", "invalid", "completionRule.type must be correct_option_selected");
    }
    if (task.scorable !== true) addError(errors, fieldPrefix + ".scorable", "invalid", "task must be scorable");
    if (task.purpose === "reassessment" && task.reassessmentEligible !== true) {
      addError(errors, fieldPrefix + ".reassessmentEligible", "invalid", "reassessment tasks must be reassessmentEligible");
    }
    if (!Number.isFinite(task.difficulty)) addError(errors, fieldPrefix + ".difficulty", "invalid", "difficulty must be a finite number");
    if (!Number.isFinite(task.estimatedSeconds) || task.estimatedSeconds <= 0) addError(errors, fieldPrefix + ".estimatedSeconds", "invalid", "estimatedSeconds must be a positive finite number");
    if (!isNonEmptyString(task.variantGroupId)) addError(errors, fieldPrefix + ".variantGroupId", "invalid", "variantGroupId must be a non-empty string");
    if (!isNonEmptyString(task.surfaceVariantId)) addError(errors, fieldPrefix + ".surfaceVariantId", "invalid", "surfaceVariantId must be a non-empty string");
    if (task.status !== "ready") addError(errors, fieldPrefix + ".status", "invalid", "status must be ready");
    if (hasRuntimeObject(task, new Set())) addError(errors, fieldPrefix, "runtime_object", fieldPrefix + " must not contain runtime objects");
    return errors;
  }

  function validateTaskBlueprint(taskBlueprint) {
    var errors = [];
    if (!isPlainObject(taskBlueprint)) {
      errors.push({ field: "taskBlueprint", code: "invalid_task_blueprint", message: "taskBlueprint must be an object" });
      return { valid: false, errors: errors };
    }
    [
      "taskTemplateId", "schemaVersion", "taskVersion", "resourceId", "contentVersion",
      "targetId", "targetKind",
      "materializationId", "purpose", "modality", "practiceType", "knowledgePointIds",
      "sourceLessonIds", "sourceTaskIds", "targetText", "prompt", "instruction",
      "options", "correctAnswer", "difficulty", "estimatedSeconds", "evidenceRule",
      "completionRule", "scorable", "reassessmentEligible", "variantGroupId",
      "surfaceVariantId", "status"
    ].forEach(function (field) {
      if (!(field in taskBlueprint)) errors.push({ field: field, code: "required", message: field + " is required" });
    });
    if (!Number.isInteger(taskBlueprint.schemaVersion) || taskBlueprint.schemaVersion <= 0) {
      addError(errors, "schemaVersion", "invalid", "schemaVersion must be a positive integer");
    }
    if (!isNonEmptyString(taskBlueprint.taskVersion)) addError(errors, "taskVersion", "invalid", "taskVersion must be a non-empty string");
    errors.push.apply(errors, validateTaskLike(taskBlueprint, "taskBlueprint", true));
    return { valid: errors.length === 0, errors: errors };
  }

  function validatePracticeSession(session) {
    var errors = [];
    if (!isPlainObject(session)) {
      errors.push({ field: "session", code: "invalid_session", message: "session must be an object" });
      return { valid: false, errors: errors };
    }
    var normalizedSessionId = normalizeSessionId(session.sessionId);
    if (!normalizedSessionId || normalizedSessionId !== session.sessionId) addError(errors, "sessionId", "invalid", "sessionId must be a normalized non-empty string without control characters");
    if (session.source !== "candidate_materializer") addError(errors, "source", "invalid", "source must be candidate_materializer");
    if (session.status !== "ready") addError(errors, "status", "invalid", "session status must be ready");
    if (session.purpose !== "reinforcement" && session.purpose !== "reassessment") addError(errors, "purpose", "invalid", "purpose must be reinforcement or reassessment");
    if (!Array.isArray(session.candidateIds)) addError(errors, "candidateIds", "invalid", "candidateIds must be an array");
    if (!isStringArray(session.materializationIds, false)) addError(errors, "materializationIds", "invalid", "materializationIds must be a non-empty string array");
    if (!isStringArray(session.knowledgePointIds, false)) addError(errors, "knowledgePointIds", "invalid", "knowledgePointIds must be a non-empty string array");
    if (!Array.isArray(session.tasks) || session.tasks.length !== 1) addError(errors, "tasks", "invalid", "v1 sessions must contain one task");
    if (!Array.isArray(session.taskIds)) addError(errors, "taskIds", "invalid", "taskIds must be an array");
    if (Array.isArray(session.taskIds) && hasDuplicate(session.taskIds)) addError(errors, "taskIds", "duplicate", "taskIds must be unique");
    if (Array.isArray(session.tasks)) {
      var taskIds = session.tasks.map(function (task) { return task && task.taskId; });
      if (hasDuplicate(taskIds)) addError(errors, "tasks.taskId", "duplicate", "task taskIds must be unique");
      if (Array.isArray(session.taskIds) && session.taskIds.length !== session.tasks.length) addError(errors, "taskIds", "invalid", "taskIds must match tasks");
      var totalSeconds = 0;
      for (var i = 0; i < session.tasks.length; i++) {
        var task = session.tasks[i];
        errors.push.apply(errors, validateTaskLike(task, "tasks[" + i + "]", true));
        if (Array.isArray(session.taskIds) && session.taskIds[i] !== task.taskId) addError(errors, "taskIds[" + i + "]", "mismatch", "taskIds must match tasks");
        if (task.sessionId !== session.sessionId) addError(errors, "tasks[" + i + "].sessionId", "mismatch", "task sessionId must match session");
        if (Array.isArray(session.materializationIds) && session.materializationIds.indexOf(task.materializationId) === -1) addError(errors, "tasks[" + i + "].materializationId", "missing_from_session", "task materializationId must be listed on session");
        if (Array.isArray(session.knowledgePointIds) && Array.isArray(task.knowledgePointIds)) {
          var outside = task.knowledgePointIds.some(function (kp) { return session.knowledgePointIds.indexOf(kp) === -1; });
          if (outside) addError(errors, "tasks[" + i + "].knowledgePointIds", "not_subset", "task knowledgePointIds must be a subset of session knowledgePointIds");
        }
        totalSeconds += Number(task.estimatedSeconds) || 0;
      }
      if (session.tasks.length && session.estimatedSeconds !== totalSeconds) addError(errors, "estimatedSeconds", "mismatch", "estimatedSeconds must equal task total");
    }
    if (session.generatedAt !== null && !isValidIsoDate(session.generatedAt)) addError(errors, "generatedAt", "invalid", "generatedAt must be null or a valid ISO string");
    if (hasRuntimeObject(session, new Set())) addError(errors, "session", "runtime_object", "session must not contain runtime objects");
    return { valid: errors.length === 0, errors: errors };
  }

  function unique(values) {
    return Array.from(new Set(asArray(values).filter(function (value) {
      return value != null && value !== "";
    })));
  }

  function createTaskInstance(taskBlueprint, sessionId) {
    return {
      taskId: sessionId + ":task:1",
      taskTemplateId: taskBlueprint.taskTemplateId,
      sessionId: sessionId,
      resourceId: taskBlueprint.resourceId,
      targetId: taskBlueprint.targetId || null,
      targetKind: taskBlueprint.targetKind || null,
      candidateId: taskBlueprint.candidateId || null,
      materializationId: taskBlueprint.materializationId,
      purpose: taskBlueprint.purpose,
      modality: taskBlueprint.modality,
      practiceType: taskBlueprint.practiceType,
      knowledgePointIds: clone(taskBlueprint.knowledgePointIds || []),
      prompt: taskBlueprint.prompt,
      instruction: taskBlueprint.instruction,
      targetText: taskBlueprint.targetText,
      options: clone(taskBlueprint.options || []),
      correctAnswer: taskBlueprint.correctAnswer,
      difficulty: taskBlueprint.difficulty,
      estimatedSeconds: taskBlueprint.estimatedSeconds,
      evidenceRule: clone(taskBlueprint.evidenceRule),
      completionRule: clone(taskBlueprint.completionRule),
      scorable: taskBlueprint.scorable,
      reassessmentEligible: taskBlueprint.reassessmentEligible,
      variantGroupId: taskBlueprint.variantGroupId,
      surfaceVariantId: taskBlueprint.surfaceVariantId,
      status: "ready"
    };
  }

  function createPracticeSession(materialization, options) {
    var rawOptions = options && typeof options === "object" ? options : {};
    if (!materialization || typeof materialization !== "object") return { created: false, reason: "invalid_materialization", session: null };
    if (materialization.materialized !== true) return { created: false, reason: "materialization_not_successful", session: null };
    var normalizedSessionId = normalizeSessionId(rawOptions.sessionId);
    if (!normalizedSessionId) return { created: false, reason: "missing_session_id", session: null };
    if ("generatedAt" in rawOptions && rawOptions.generatedAt != null && !isValidIsoDate(rawOptions.generatedAt)) {
      return { created: false, reason: "invalid_generated_at", session: null };
    }

    var blueprint = materialization.taskBlueprint;
    var blueprintValidation = validateTaskBlueprint(blueprint);
    if (!blueprintValidation.valid) return { created: false, reason: "invalid_task_blueprint", session: null };

    var task = createTaskInstance(blueprint, normalizedSessionId);
    var session = {
      sessionId: normalizedSessionId,
      schemaVersion: PRACTICE_SESSION_SCHEMA_VERSION,
      sessionVersion: "practice-session-v1",
      source: "candidate_materializer",
      status: "ready",
      purpose: materialization.purpose,
      candidateIds: unique([materialization.candidateRef && materialization.candidateRef.candidateId]),
      materializationIds: unique([materialization.materializationId]),
      knowledgePointIds: unique(task.knowledgePointIds),
      taskIds: [task.taskId],
      tasks: [task],
      estimatedSeconds: Number(blueprint.estimatedSeconds) || 0,
      generatedAt: typeof rawOptions.generatedAt === "string"
        ? rawOptions.generatedAt
        : null
    };
    return { created: true, reason: "created", session: clone(session) };
  }

  function evaluatePracticeTaskResponse(session, taskId, response) {
    if (!session || typeof session !== "object") {
      return { evaluated: false, reason: "session_not_found", evidenceEventType: null, evidencePayload: null };
    }
    var task = asArray(session.tasks).find(function (item) { return item && item.taskId === taskId; });
    if (!task) return { evaluated: false, reason: "task_not_found", evidenceEventType: null, evidencePayload: null };
    if (task.scorable !== true) return { evaluated: false, reason: "task_not_scorable", evidenceEventType: null, evidencePayload: null };
    var contract = getContractForTask(task);
    if (!contract || task.practiceType !== contract.practiceType) return { evaluated: false, reason: "unsupported_practice_type", evidenceEventType: null, evidencePayload: null };
    if (!task.evidenceRule || task.evidenceRule.correct !== contract.correctEvidenceType || task.evidenceRule.wrong !== contract.wrongEvidenceType) {
      return { evaluated: false, reason: "unsupported_practice_type", evidenceEventType: null, evidencePayload: null };
    }
    if (!response || typeof response !== "object" || Array.isArray(response) || typeof response.selectedAnswer !== "string") {
      return { evaluated: false, reason: "invalid_response", evidenceEventType: null, evidencePayload: null };
    }
    if (!Array.isArray(task.options) || task.options.indexOf(response.selectedAnswer) === -1) {
      return { evaluated: false, reason: "answer_not_in_options", evidenceEventType: null, evidencePayload: null };
    }

    var correct = response.selectedAnswer === task.correctAnswer;
    if (!task.completionRule || task.completionRule.type !== "correct_option_selected") {
      return { evaluated: false, reason: "unsupported_completion_rule", evidenceEventType: null, evidencePayload: null };
    }
    var evidenceEventType = correct ? task.evidenceRule.correct : task.evidenceRule.wrong;
    var payload = {
      sessionId: session.sessionId,
      taskId: task.taskId,
      resourceId: task.resourceId,
      targetId: task.targetId || null,
      targetKind: task.targetKind || null,
      candidateId: task.candidateId || null,
      materializationId: task.materializationId,
      knowledgePointIds: clone(task.knowledgePointIds || []),
      selectedAnswer: response.selectedAnswer,
      correctAnswer: task.correctAnswer,
      purpose: task.purpose,
      modality: task.modality,
      practiceType: task.practiceType,
      surfaceVariantId: task.surfaceVariantId,
      variantGroupId: task.variantGroupId
    };
    return clone({
      evaluated: true,
      reason: "evaluated",
      sessionId: session.sessionId,
      taskId: task.taskId,
      taskTemplateId: task.taskTemplateId,
      resourceId: task.resourceId,
      targetId: task.targetId || null,
      targetKind: task.targetKind || null,
      candidateId: task.candidateId || null,
      materializationId: task.materializationId,
      purpose: task.purpose,
      modality: task.modality,
      practiceType: task.practiceType,
      knowledgePointIds: clone(task.knowledgePointIds || []),
      selectedAnswer: response.selectedAnswer,
      correctAnswer: task.correctAnswer,
      correct: correct,
      score: correct ? 1 : 0,
      outcome: correct ? "correct" : "wrong",
      completed: correct === true,
      scorable: true,
      evidenceEventType: evidenceEventType,
      evidencePayload: payload
    });
  }

  function createPracticeSessionGenerator() {
    return {
      PRACTICE_SESSION_SCHEMA_VERSION: PRACTICE_SESSION_SCHEMA_VERSION,
      PRACTICE_SESSION_GENERATOR_VERSION: PRACTICE_SESSION_GENERATOR_VERSION,
      createPracticeSessionGenerator: createPracticeSessionGenerator,
      validateTaskBlueprint: validateTaskBlueprint,
      validatePracticeSession: validatePracticeSession,
      createPracticeSession: createPracticeSession,
      evaluatePracticeTaskResponse: evaluatePracticeTaskResponse
    };
  }

  var api = createPracticeSessionGenerator();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PracticeSessionGenerator = api;
})();
