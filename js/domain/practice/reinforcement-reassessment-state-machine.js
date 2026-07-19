(function () {
  "use strict";

  var STATE_MACHINE_VERSION = "reinforcement-reassessment-state-machine-v1";
  var SCHEMA_VERSION = 1;
  var STATUSES = [
    "reinforcement_required",
    "reinforcement_in_progress",
    "reassessment_ready",
    "reassessment_in_progress",
    "resolved"
  ];

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function isPlainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== "[object Object]") return false;
    if (value === value.window || value.nodeType) return false;
    return true;
  }

  function isPositiveInteger(value) {
    return Number.isInteger(value) && value > 0;
  }

  function loadLearningEvidenceContracts() {
    if (typeof window !== "undefined" && window.LearningEvidenceContracts) return window.LearningEvidenceContracts;
    if (typeof require === "function") {
      try {
        return require("../evidence/learning-evidence-contracts.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  var LearningEvidenceContractsModule = loadLearningEvidenceContracts();

  function getContract(modality) {
    try {
      var evidenceContracts = getEvidenceContracts();
      var policy = evidenceContracts && evidenceContracts.getEvidencePolicyByWeaknessType
        ? evidenceContracts.getEvidencePolicyByWeaknessType(modality)
        : null;
      if (!policy || policy.reinforcementEnabled !== true) return null;
      return {
        modality: policy.modality,
        practiceType: policy.adaptiveTaskTypes && policy.adaptiveTaskTypes[0],
        weaknessType: policy.weaknessType,
        correctEvidenceType: policy.correctEvidenceType,
        wrongEvidenceType: policy.wrongEvidenceType,
        suggestedPracticeType: policy.suggestedPracticeType
      };
    } catch (e) {
      return null;
    }
  }

  function getEvidenceContracts() {
    try {
      if (!LearningEvidenceContractsModule) return null;
      if (typeof LearningEvidenceContractsModule.createLearningEvidenceContracts === "function") {
        var practiceContracts = null;
        if (typeof window !== "undefined" && window.PracticeModalityContracts) practiceContracts = window.PracticeModalityContracts;
        if (!practiceContracts && typeof require === "function") {
          try { practiceContracts = require("./practice-modality-contracts.js"); } catch (e) { practiceContracts = null; }
        }
        return LearningEvidenceContractsModule.createLearningEvidenceContracts({ practiceModalityContracts: practiceContracts });
      }
      return LearningEvidenceContractsModule;
    } catch (e) {
      return null;
    }
  }

  function uniqueSortedStrings(values) {
    return Array.from(new Set(asArray(values).filter(isNonEmptyString))).sort();
  }

  function intersects(left, right) {
    var set = new Set(uniqueSortedStrings(right));
    return uniqueSortedStrings(left).some(function (value) { return set.has(value); });
  }

  function makeWeaknessKey(lessonId, sourceTaskId) {
    return "listening:" + lessonId + ":" + sourceTaskId;
  }

  function makeWeaknessKeyForContext(context) {
    if (context.modality === "vocabulary") {
      return [
        "vocabulary",
        "lesson=" + encodeIdPart(context.lessonId),
        "task=" + encodeIdPart(context.sourceTaskId),
        "target=" + encodeIdPart(context.targetId)
      ].join(":");
    }
    if (context.modality === "grammar") {
      return [
        "grammar",
        "lesson=" + encodeIdPart(context.lessonId),
        "task=" + encodeIdPart(context.sourceTaskId),
        "target=" + encodeIdPart(context.targetId)
      ].join(":");
    }
    return makeWeaknessKey(context.lessonId, context.sourceTaskId);
  }

  function makeStateId(context) {
    var kp = uniqueSortedStrings(context.knowledgePointIds).join(",");
    return [
      "reassessment-state:v1",
      "lesson=" + encodeIdPart(context.lessonId),
      "task=" + encodeIdPart(context.sourceTaskId),
      "kp=" + encodeIdPart(kp)
    ].join(":");
  }

  function buildError(field, code, message) {
    return { field: field, code: code, message: message };
  }

  function validateListeningWeaknessContext(context) {
    var errors = [];
    var value = context || {};
    if (!isNonEmptyString(value.lessonId)) errors.push(buildError("lessonId", "required", "lessonId is required"));
    if (!isNonEmptyString(value.sourceTaskId)) errors.push(buildError("sourceTaskId", "required", "sourceTaskId is required"));
    if (!uniqueSortedStrings(value.knowledgePointIds).length) {
      errors.push(buildError("knowledgePointIds", "required", "knowledgePointIds are required"));
    }
    if (value.modality && value.modality !== "listening") errors.push(buildError("modality", "unsupported", "only listening is supported"));
    if (value.practiceType && value.practiceType !== "listen_choice") {
      errors.push(buildError("practiceType", "unsupported", "only listen_choice is supported"));
    }
    if (value.status && value.status !== "active") errors.push(buildError("status", "inactive", "weakness must be active"));
    if (isNonEmptyString(value.lessonId) && isNonEmptyString(value.sourceTaskId)) {
      var expected = makeWeaknessKey(value.lessonId, value.sourceTaskId);
      if (value.weaknessKey !== expected) {
        errors.push(buildError("weaknessKey", "invalid", "weaknessKey must equal " + expected));
      }
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateWeaknessContext(context) {
    var errors = [];
    var value = context || {};
    var contract = getContract(value.modality);
    if (!contract) errors.push(buildError("modality", "unsupported", "unsupported modality"));
    if (contract && value.practiceType !== contract.practiceType) {
      errors.push(buildError("practiceType", "unsupported", "practiceType must match modality"));
    }
    if (contract && value.weaknessType && value.weaknessType !== contract.weaknessType) {
      errors.push(buildError("weaknessType", "unsupported", "weaknessType must match modality"));
    }
    if (!isNonEmptyString(value.lessonId)) errors.push(buildError("lessonId", "required", "lessonId is required"));
    if (!isNonEmptyString(value.sourceTaskId)) errors.push(buildError("sourceTaskId", "required", "sourceTaskId is required"));
    if ((value.modality === "vocabulary" || value.modality === "grammar") && !isNonEmptyString(value.targetId)) errors.push(buildError("targetId", "required", "targetId is required"));
    if (!uniqueSortedStrings(value.knowledgePointIds).length) errors.push(buildError("knowledgePointIds", "required", "knowledgePointIds are required"));
    if (value.status && value.status !== "active") errors.push(buildError("status", "inactive", "weakness must be active"));
    if (isNonEmptyString(value.lessonId) && isNonEmptyString(value.sourceTaskId)) {
      var expected = makeWeaknessKeyForContext(value);
      if (value.weaknessKey !== expected) errors.push(buildError("weaknessKey", "invalid", "weaknessKey must equal " + expected));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateVocabularyWeaknessContext(context) {
    return validateWeaknessContext(Object.assign({}, context || {}, {
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      weaknessType: "vocabulary"
    }));
  }

  function validateGrammarWeaknessContext(context) {
    return validateWeaknessContext(Object.assign({}, context || {}, {
      modality: "grammar",
      practiceType: "grammar_choice",
      weaknessType: "grammar"
    }));
  }

  function createInitialListeningWeaknessState(context) {
    var validation = validateListeningWeaknessContext(context);
    if (!validation.valid) {
      return { created: false, reason: "invalid_weakness_context", errors: validation.errors, state: null };
    }
    var normalized = {
      weaknessKey: context.weaknessKey,
      lessonId: context.lessonId,
      sourceTaskId: context.sourceTaskId,
      knowledgePointIds: uniqueSortedStrings(context.knowledgePointIds)
    };
    return {
      created: true,
      reason: "created",
      state: {
        schemaVersion: SCHEMA_VERSION,
        stateMachineVersion: STATE_MACHINE_VERSION,
        stateId: makeStateId(normalized),
        weaknessKey: normalized.weaknessKey,
        modality: "listening",
        practiceType: "listen_choice",
        lessonId: normalized.lessonId,
        sourceTaskId: normalized.sourceTaskId,
        knowledgePointIds: normalized.knowledgePointIds,
        status: "reinforcement_required",
        cycleNumber: 1,
        reinforcementAttemptCount: 0,
        reassessmentAttemptCount: 0,
        lastReinforcementEvidenceEventId: null,
        lastReinforcementResourceId: null,
        lastReinforcementSurfaceVariantId: null,
        lastReassessmentEvidenceEventId: null,
        lastReassessmentResourceId: null,
        lastReassessmentSurfaceVariantId: null,
        resolutionEvidenceEventId: null,
        updatedAt: null,
        resolvedAt: null
      }
    };
  }

  function createInitialWeaknessState(context) {
    var validation = validateWeaknessContext(context);
    if (!validation.valid) {
      return { created: false, reason: "invalid_weakness_context", errors: validation.errors, state: null };
    }
    var normalized = {
      weaknessKey: context.weaknessKey,
      weaknessType: context.weaknessType || getContract(context.modality).weaknessType,
      modality: context.modality,
      practiceType: context.practiceType,
      lessonId: context.lessonId,
      sourceTaskId: context.sourceTaskId,
      targetId: context.targetId || null,
      knowledgePointIds: uniqueSortedStrings(context.knowledgePointIds)
    };
    return {
      created: true,
      reason: "created",
      state: {
        schemaVersion: SCHEMA_VERSION,
        stateMachineVersion: STATE_MACHINE_VERSION,
        stateId: [
          "reassessment-state:v1",
          "modality=" + encodeIdPart(normalized.modality),
          "lesson=" + encodeIdPart(normalized.lessonId),
          "task=" + encodeIdPart(normalized.sourceTaskId),
          "target=" + encodeIdPart(normalized.targetId || ""),
          "kp=" + encodeIdPart(normalized.knowledgePointIds.join(","))
        ].join(":"),
        weaknessKey: normalized.weaknessKey,
        weaknessType: normalized.weaknessType,
        modality: normalized.modality,
        practiceType: normalized.practiceType,
        lessonId: normalized.lessonId,
        sourceTaskId: normalized.sourceTaskId,
        targetId: normalized.targetId,
        knowledgePointIds: normalized.knowledgePointIds,
        status: "reinforcement_required",
        cycleNumber: 1,
        reinforcementAttemptCount: 0,
        reassessmentAttemptCount: 0,
        lastReinforcementEvidenceEventId: null,
        lastReinforcementResourceId: null,
        lastReinforcementSurfaceVariantId: null,
        lastReassessmentEvidenceEventId: null,
        lastReassessmentResourceId: null,
        lastReassessmentSurfaceVariantId: null,
        resolutionEvidenceEventId: null,
        updatedAt: null,
        resolvedAt: null
      }
    };
  }

  function createInitialVocabularyWeaknessState(context) {
    return createInitialWeaknessState(Object.assign({}, context || {}, {
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      weaknessType: "vocabulary"
    }));
  }

  function createInitialGrammarWeaknessState(context) {
    return createInitialWeaknessState(Object.assign({}, context || {}, {
      modality: "grammar",
      practiceType: "grammar_choice",
      weaknessType: "grammar"
    }));
  }

  function normalizeSignal(signal) {
    return signal && typeof signal === "object" ? signal : {};
  }

  function signalEvidenceId(signal) {
    return signal.evidenceEventId || signal.evidenceId || (signal.evidenceEvent && signal.evidenceEvent.id) || null;
  }

  function signalCorrect(signal) {
    if (typeof signal.correct === "boolean") return signal.correct;
    if (signal.evidenceEvent && signal.evidenceEvent.result && typeof signal.evidenceEvent.result.isCorrect === "boolean") {
      return signal.evidenceEvent.result.isCorrect;
    }
    return false;
  }

  function signalCompleted(signal) {
    if (typeof signal.completed === "boolean") return signal.completed;
    if (signal.evidenceEvent && signal.evidenceEvent.result && typeof signal.evidenceEvent.result.completed === "boolean") {
      return signal.evidenceEvent.result.completed;
    }
    return false;
  }

  function resourceIdFromSignal(signal) {
    return signal.resourceId || (signal.evidenceEvent && signal.evidenceEvent.metadata && signal.evidenceEvent.metadata.resourceId) || null;
  }

  function surfaceIdFromSignal(signal) {
    return signal.surfaceVariantId || (signal.evidenceEvent && signal.evidenceEvent.metadata && signal.evidenceEvent.metadata.surfaceVariantId) || null;
  }

  function signalMatchesState(state, signal) {
    var event = signal.evidenceEvent || {};
    if (event.lessonId && event.lessonId !== state.lessonId) return false;
    if (event.taskId && event.taskId !== state.sourceTaskId) return false;
    if (Array.isArray(event.knowledgePointIds) && !intersects(event.knowledgePointIds, state.knowledgePointIds)) return false;
    return true;
  }

  function transitionListeningWeaknessState(currentState, rawSignal) {
    var state = clone(currentState);
    var signal = normalizeSignal(rawSignal);
    var eventId = signalEvidenceId(signal);
    if (!state || STATUSES.indexOf(state.status) === -1) {
      return { transitioned: false, reason: "invalid_state", state: clone(currentState) };
    }
    if (eventId && [
      state.lastReinforcementEvidenceEventId,
      state.lastReassessmentEvidenceEventId,
      state.resolutionEvidenceEventId
    ].indexOf(eventId) !== -1) {
      return { transitioned: false, reason: "idempotent", state: state };
    }

    var type = signal.type;
    if (type === "reinforcement_started" && state.status === "reinforcement_required") {
      state.status = "reinforcement_in_progress";
      state.updatedAt = signal.at || null;
      return { transitioned: true, reason: "reinforcement_started", state: state };
    }
    if (type === "reinforcement_answered" && state.status === "reinforcement_in_progress") {
      if (!signalMatchesState(state, signal)) return { transitioned: false, reason: "evidence_context_mismatch", state: state };
      state.reinforcementAttemptCount += 1;
      state.lastReinforcementEvidenceEventId = eventId || state.lastReinforcementEvidenceEventId;
      state.lastReinforcementResourceId = resourceIdFromSignal(signal) || state.lastReinforcementResourceId;
      state.lastReinforcementSurfaceVariantId = surfaceIdFromSignal(signal) || state.lastReinforcementSurfaceVariantId;
      state.updatedAt = signal.at || null;
      state.status = signalCorrect(signal) ? "reassessment_ready" : "reinforcement_required";
      return { transitioned: true, reason: signalCorrect(signal) ? "reinforcement_correct" : "reinforcement_wrong", state: state };
    }
    if (type === "reassessment_started" && state.status === "reassessment_ready") {
      var resourceId = resourceIdFromSignal(signal);
      var surfaceId = surfaceIdFromSignal(signal);
      if (signal.purpose !== "reassessment" || signal.reassessmentEligible !== true) {
        return { transitioned: false, reason: "invalid_reassessment_resource", state: state };
      }
      if (resourceId && resourceId === state.lastReinforcementResourceId) {
        return { transitioned: false, reason: "reassessment_resource_not_independent", state: state };
      }
      if (surfaceId && surfaceId === state.lastReinforcementSurfaceVariantId) {
        return { transitioned: false, reason: "reassessment_surface_not_independent", state: state };
      }
      state.status = "reassessment_in_progress";
      state.lastReassessmentResourceId = resourceId || state.lastReassessmentResourceId;
      state.lastReassessmentSurfaceVariantId = surfaceId || state.lastReassessmentSurfaceVariantId;
      state.updatedAt = signal.at || null;
      return { transitioned: true, reason: "reassessment_started", state: state };
    }
    if (type === "reassessment_answered" && state.status === "reassessment_in_progress") {
      if (!signalMatchesState(state, signal)) return { transitioned: false, reason: "evidence_context_mismatch", state: state };
      if (signal.purpose !== "reassessment") return { transitioned: false, reason: "invalid_reassessment_purpose", state: state };
      if (resourceIdFromSignal(signal) === state.lastReinforcementResourceId) {
        return { transitioned: false, reason: "reassessment_resource_not_independent", state: state };
      }
      if (surfaceIdFromSignal(signal) === state.lastReinforcementSurfaceVariantId) {
        return { transitioned: false, reason: "reassessment_surface_not_independent", state: state };
      }
      if (!state.lastReinforcementEvidenceEventId) return { transitioned: false, reason: "missing_reinforcement_proof", state: state };
      state.reassessmentAttemptCount += 1;
      state.lastReassessmentEvidenceEventId = eventId || state.lastReassessmentEvidenceEventId;
      state.lastReassessmentResourceId = resourceIdFromSignal(signal) || state.lastReassessmentResourceId;
      state.lastReassessmentSurfaceVariantId = surfaceIdFromSignal(signal) || state.lastReassessmentSurfaceVariantId;
      state.updatedAt = signal.at || null;
      if (signalCorrect(signal) && signalCompleted(signal)) {
        if (state.lastReassessmentEvidenceEventId === state.lastReinforcementEvidenceEventId) {
          return { transitioned: false, reason: "same_evidence_not_allowed", state: state };
        }
        state.status = "resolved";
        state.resolutionEvidenceEventId = state.lastReassessmentEvidenceEventId;
        state.resolvedAt = signal.at || null;
        return { transitioned: true, reason: "resolved", state: state };
      }
      state.status = "reinforcement_required";
      state.cycleNumber += 1;
      return { transitioned: true, reason: "reassessment_wrong", state: state };
    }
    return { transitioned: false, reason: "invalid_transition", state: state };
  }

  function transitionWeaknessState(currentState, rawSignal) {
    var state = clone(currentState);
    var signal = normalizeSignal(rawSignal);
    var eventId = signalEvidenceId(signal);
    if (!state || STATUSES.indexOf(state.status) === -1 || !getContract(state.modality)) {
      return { transitioned: false, reason: "invalid_state", state: clone(currentState) };
    }
    if (eventId && [
      state.lastReinforcementEvidenceEventId,
      state.lastReassessmentEvidenceEventId,
      state.resolutionEvidenceEventId
    ].indexOf(eventId) !== -1) {
      return { transitioned: false, reason: "idempotent", state: state };
    }
    var type = signal.type;
    if (type === "reinforcement_started" && state.status === "reinforcement_required") {
      state.status = "reinforcement_in_progress";
      state.updatedAt = signal.at || null;
      return { transitioned: true, reason: "reinforcement_started", state: state };
    }
    if (type === "reinforcement_answered" && state.status === "reinforcement_in_progress") {
      if (!signalMatchesState(state, signal)) return { transitioned: false, reason: "evidence_context_mismatch", state: state };
      state.reinforcementAttemptCount += 1;
      state.lastReinforcementEvidenceEventId = eventId || state.lastReinforcementEvidenceEventId;
      state.lastReinforcementResourceId = resourceIdFromSignal(signal) || state.lastReinforcementResourceId;
      state.lastReinforcementSurfaceVariantId = surfaceIdFromSignal(signal) || state.lastReinforcementSurfaceVariantId;
      state.updatedAt = signal.at || null;
      state.status = signalCorrect(signal) ? "reassessment_ready" : "reinforcement_required";
      return { transitioned: true, reason: signalCorrect(signal) ? "reinforcement_correct" : "reinforcement_wrong", state: state };
    }
    if (type === "reassessment_started" && state.status === "reassessment_ready") {
      var resourceId = resourceIdFromSignal(signal);
      var surfaceId = surfaceIdFromSignal(signal);
      if (signal.purpose !== "reassessment" || signal.reassessmentEligible !== true) return { transitioned: false, reason: "invalid_reassessment_resource", state: state };
      if (resourceId && resourceId === state.lastReinforcementResourceId) return { transitioned: false, reason: "reassessment_resource_not_independent", state: state };
      if (surfaceId && surfaceId === state.lastReinforcementSurfaceVariantId) return { transitioned: false, reason: "reassessment_surface_not_independent", state: state };
      state.status = "reassessment_in_progress";
      state.lastReassessmentResourceId = resourceId || state.lastReassessmentResourceId;
      state.lastReassessmentSurfaceVariantId = surfaceId || state.lastReassessmentSurfaceVariantId;
      state.updatedAt = signal.at || null;
      return { transitioned: true, reason: "reassessment_started", state: state };
    }
    if (type === "reassessment_answered" && state.status === "reassessment_in_progress") {
      if (!signalMatchesState(state, signal)) return { transitioned: false, reason: "evidence_context_mismatch", state: state };
      if (signal.purpose !== "reassessment") return { transitioned: false, reason: "invalid_reassessment_purpose", state: state };
      if (resourceIdFromSignal(signal) === state.lastReinforcementResourceId) return { transitioned: false, reason: "reassessment_resource_not_independent", state: state };
      if (surfaceIdFromSignal(signal) === state.lastReinforcementSurfaceVariantId) return { transitioned: false, reason: "reassessment_surface_not_independent", state: state };
      if (!state.lastReinforcementEvidenceEventId) return { transitioned: false, reason: "missing_reinforcement_proof", state: state };
      state.reassessmentAttemptCount += 1;
      state.lastReassessmentEvidenceEventId = eventId || state.lastReassessmentEvidenceEventId;
      state.lastReassessmentResourceId = resourceIdFromSignal(signal) || state.lastReassessmentResourceId;
      state.lastReassessmentSurfaceVariantId = surfaceIdFromSignal(signal) || state.lastReassessmentSurfaceVariantId;
      state.updatedAt = signal.at || null;
      if (signalCorrect(signal) && signalCompleted(signal)) {
        if (state.lastReassessmentEvidenceEventId === state.lastReinforcementEvidenceEventId) return { transitioned: false, reason: "same_evidence_not_allowed", state: state };
        state.status = "resolved";
        state.resolutionEvidenceEventId = state.lastReassessmentEvidenceEventId;
        state.resolvedAt = signal.at || null;
        return { transitioned: true, reason: "resolved", state: state };
      }
      state.status = "reinforcement_required";
      state.cycleNumber += 1;
      return { transitioned: true, reason: "reassessment_wrong", state: state };
    }
    return { transitioned: false, reason: "invalid_transition", state: state };
  }

  function eventPurpose(event) {
    return event && event.metadata && event.metadata.purpose || null;
  }

  function classifyEvidenceForState(event, state) {
    var contracts = getEvidenceContracts();
    if (!contracts ||
        typeof contracts.classifyWeaknessEvidence !== "function" ||
        typeof contracts.buildWeaknessIdentity !== "function") {
      return { valid: false, reason: "learning_evidence_contracts_unavailable" };
    }
    var classification = contracts.classifyWeaknessEvidence(event);
    if (!classification || classification.valid !== true) {
      return { valid: false, reason: classification && classification.reason || "invalid_evidence" };
    }
    var identity = contracts.buildWeaknessIdentity(event);
    if (!identity || identity.valid !== true || identity.weaknessKey !== state.weaknessKey) {
      return { valid: false, reason: "evidence_context_mismatch" };
    }
    if (!intersects(identity.knowledgePointIds || classification.knowledgePointIds, state.knowledgePointIds)) {
      return { valid: false, reason: "evidence_context_mismatch" };
    }
    return { valid: true, classification: classification, identity: identity };
  }

  function isMatchingGenericEvent(event, state) {
    return classifyEvidenceForState(event, state).valid === true;
  }

  function eventToGenericAnswerSignal(event, state) {
    var classified = classifyEvidenceForState(event, state);
    var classification = classified.classification || {};
    var purpose = eventPurpose(event);
    var type = purpose === "reassessment" ? "reassessment_answered" : "reinforcement_answered";
    var isCorrectEvent = classification.isCorrect === true &&
      classification.outcome === "correct" &&
      !!(event.result && event.result.completed === true);
    return {
      type: type,
      purpose: purpose,
      evidenceEvent: event,
      evidenceEventId: event.id,
      correct: isCorrectEvent,
      completed: isCorrectEvent,
      resourceId: event.metadata && event.metadata.resourceId,
      surfaceVariantId: event.metadata && event.metadata.surfaceVariantId,
      at: event.timestamp
    };
  }

  function isMatchingEvent(event, state) {
    return classifyEvidenceForState(event, state).valid === true;
  }

  function eventToAnswerSignal(event, state) {
    var classified = classifyEvidenceForState(event, state);
    var classification = classified.classification || {};
    var purpose = eventPurpose(event);
    var type = purpose === "reassessment" ? "reassessment_answered" : "reinforcement_answered";
    var isCorrectEvent = classification.isCorrect === true &&
      classification.outcome === "correct" &&
      !!(event.result && event.result.completed === true);
    return {
      type: type,
      purpose: purpose,
      evidenceEvent: event,
      evidenceEventId: event.id,
      correct: isCorrectEvent,
      completed: isCorrectEvent,
      resourceId: event.metadata && event.metadata.resourceId,
      surfaceVariantId: event.metadata && event.metadata.surfaceVariantId,
      at: event.timestamp
    };
  }

  function projectListeningWeaknessState(input) {
    var weakness = input && input.weakness;
    var context = {
      weaknessKey: weakness && (weakness.weaknessKey || weakness.relatedChunkId || weakness.id),
      lessonId: weakness && (weakness.lessonId || weakness.relatedLessonId),
      sourceTaskId: weakness && (weakness.sourceTaskId || weakness.taskId),
      knowledgePointIds: weakness && (weakness.knowledgePointIds || (weakness.knowledgePointId ? [weakness.knowledgePointId] : [])),
      status: weakness && (weakness.status || "active"),
      modality: "listening",
      practiceType: "listen_choice"
    };
    var initial = createInitialListeningWeaknessState(context);
    var diagnostics = [];
    if (!initial.created) {
      return { status: "invalid", nextPurpose: null, resolutionEligible: false, diagnostics: initial.errors, state: null };
    }
    var state = initial.state;
    var seen = new Set();
    asArray(input && input.evidenceEvents).forEach(function (event) {
      if (!event || seen.has(event.id)) {
        if (event && event.id) diagnostics.push({ reason: "duplicate_event_ignored", eventId: event.id });
        return;
      }
      if (event && event.id) seen.add(event.id);
      if (!isMatchingEvent(event, state)) {
        diagnostics.push({ reason: "malformed_or_unmatched_event_ignored", eventId: event && event.id || null });
        return;
      }
      var classified = classifyEvidenceForState(event, state);
      var eventClass = classified.classification || {};
      var purpose = eventClass.purpose;
      if (eventClass.isCorrect === false && purpose === "diagnostic") {
        state = createInitialListeningWeaknessState(context).state;
        return;
      }
      if (purpose === "reinforcement") {
        if (state.status !== "reinforcement_in_progress") {
          state = transitionListeningWeaknessState(state, { type: "reinforcement_started", at: event.timestamp }).state;
        }
        state = transitionListeningWeaknessState(state, eventToAnswerSignal(event, state)).state;
        return;
      }
      if (purpose === "reassessment") {
        if (state.status === "reassessment_ready") {
          state = transitionListeningWeaknessState(state, {
            type: "reassessment_started",
            purpose: "reassessment",
            reassessmentEligible: true,
            resourceId: event.metadata && event.metadata.resourceId,
            surfaceVariantId: event.metadata && event.metadata.surfaceVariantId,
            at: event.timestamp
          }).state;
        }
        state = transitionListeningWeaknessState(state, eventToAnswerSignal(event, state)).state;
      }
    });
    var nextPurpose = state.status === "reassessment_ready" ? "reassessment" :
      state.status === "reinforcement_required" ? "reinforcement" : null;
    return {
      status: state.status,
      nextPurpose: nextPurpose,
      reinforcementEvidenceEventId: state.lastReinforcementEvidenceEventId,
      reassessmentEvidenceEventId: state.lastReassessmentEvidenceEventId,
      lastReinforcementResourceId: state.lastReinforcementResourceId,
      lastReinforcementSurfaceVariantId: state.lastReinforcementSurfaceVariantId,
      lastFailedReassessmentResourceId: state.status !== "resolved" ? state.lastReassessmentResourceId : null,
      lastFailedReassessmentSurfaceVariantId: state.status !== "resolved" ? state.lastReassessmentSurfaceVariantId : null,
      resolutionEligible: state.status === "resolved",
      diagnostics: diagnostics,
      state: clone(state)
    };
  }

  function contextFromWeakness(weakness, modality) {
    var contract = getContract(modality || (weakness && weakness.modality) || (weakness && weakness.type));
    var lessonId = weakness && (weakness.lessonId || weakness.relatedLessonId);
    var sourceTaskId = weakness && (weakness.sourceTaskId || weakness.taskId);
    var targetId = weakness && weakness.targetId || null;
    return {
      weaknessKey: weakness && (weakness.weaknessKey || weakness.relatedChunkId || weakness.id),
      weaknessType: contract && contract.weaknessType,
      modality: contract && contract.modality,
      practiceType: contract && contract.practiceType,
      lessonId: lessonId,
      sourceTaskId: sourceTaskId,
      targetId: targetId,
      knowledgePointIds: weakness && (weakness.knowledgePointIds || (weakness.knowledgePointId ? [weakness.knowledgePointId] : [])),
      status: weakness && (weakness.status || "active")
    };
  }

  function projectWeaknessState(input) {
    var weakness = input && input.weakness;
    var modality = input && input.modality || (weakness && (weakness.modality || weakness.type));
    var context = contextFromWeakness(weakness, modality);
    var contract = getContract(context.modality);
    var initial = createInitialWeaknessState(context);
    var diagnostics = [];
    if (!contract || !initial.created) {
      return { status: "invalid", nextPurpose: null, resolutionEligible: false, diagnostics: initial.errors || diagnostics, state: null };
    }
    var state = initial.state;
    var seen = new Set();
    asArray(input && input.evidenceEvents).forEach(function (event) {
      if (!event || seen.has(event.id)) {
        if (event && event.id) diagnostics.push({ reason: "duplicate_event_ignored", eventId: event.id });
        return;
      }
      if (event && event.id) seen.add(event.id);
      if (!isMatchingGenericEvent(event, state)) {
        diagnostics.push({ reason: "malformed_or_unmatched_event_ignored", eventId: event && event.id || null });
        return;
      }
      var classified = classifyEvidenceForState(event, state);
      var eventClass = classified.classification || {};
      var purpose = eventClass.purpose;
      if (eventClass.isCorrect === false && purpose === "diagnostic") {
        state = createInitialWeaknessState(context).state;
        return;
      }
      if (purpose === "reinforcement") {
        if (state.status !== "reinforcement_in_progress") {
          state = transitionWeaknessState(state, { type: "reinforcement_started", at: event.timestamp }).state;
        }
        state = transitionWeaknessState(state, eventToGenericAnswerSignal(event, state)).state;
        return;
      }
      if (purpose === "reassessment") {
        if (state.status === "reassessment_ready") {
          state = transitionWeaknessState(state, {
            type: "reassessment_started",
            purpose: "reassessment",
            reassessmentEligible: true,
            resourceId: event.metadata && event.metadata.resourceId,
            surfaceVariantId: event.metadata && event.metadata.surfaceVariantId,
            at: event.timestamp
          }).state;
        }
        state = transitionWeaknessState(state, eventToGenericAnswerSignal(event, state)).state;
      }
    });
    var nextPurpose = state.status === "reassessment_ready" ? "reassessment" :
      state.status === "reinforcement_required" ? "reinforcement" : null;
    return {
      status: state.status,
      nextPurpose: nextPurpose,
      reinforcementEvidenceEventId: state.lastReinforcementEvidenceEventId,
      reassessmentEvidenceEventId: state.lastReassessmentEvidenceEventId,
      lastReinforcementResourceId: state.lastReinforcementResourceId,
      lastReinforcementSurfaceVariantId: state.lastReinforcementSurfaceVariantId,
      lastFailedReassessmentResourceId: state.status !== "resolved" ? state.lastReassessmentResourceId : null,
      lastFailedReassessmentSurfaceVariantId: state.status !== "resolved" ? state.lastReassessmentSurfaceVariantId : null,
      resolutionEligible: state.status === "resolved",
      diagnostics: diagnostics,
      state: clone(state)
    };
  }

  function projectVocabularyWeaknessState(input) {
    return projectWeaknessState(Object.assign({}, input || {}, { modality: "vocabulary" }));
  }

  function projectGrammarWeaknessState(input) {
    return projectWeaknessState(Object.assign({}, input || {}, { modality: "grammar" }));
  }

  function withoutNulls(values) {
    return uniqueSortedStrings(asArray(values).filter(function (value) { return value != null; }));
  }

  function buildNextPracticePlan(projectedState) {
    var projected = projectedState || {};
    if (projected.status === "resolved") {
      return { available: false, reason: "weakness_resolved" };
    }
    if (projected.status === "reassessment_ready") {
      return {
        available: true,
        purpose: "reassessment",
        excludeResourceIds: withoutNulls([projected.lastReinforcementResourceId, projected.lastFailedReassessmentResourceId]),
        excludeSurfaceVariantIds: withoutNulls([projected.lastReinforcementSurfaceVariantId, projected.lastFailedReassessmentSurfaceVariantId])
      };
    }
    if (projected.status === "reinforcement_required") {
      return {
        available: true,
        purpose: "reinforcement",
        excludeResourceIds: [],
        excludeSurfaceVariantIds: []
      };
    }
    return { available: false, reason: "practice_not_available" };
  }

  function validateRuntimeEvidenceEvent(event, expectedPurpose, state) {
    var classified = classifyEvidenceForState(event, state);
    if (!classified.valid) return { valid: false, reason: classified.reason };
    var classification = classified.classification || {};
    if (expectedPurpose === "reinforcement" && classification.canUseForReinforcement !== true) {
      return { valid: false, reason: "invalid_reinforcement_evidence" };
    }
    if (expectedPurpose === "reassessment" && classification.canUseForResolution !== true) {
      return { valid: false, reason: "invalid_reassessment_evidence" };
    }
    if (!isNonEmptyString(event.id)) return { valid: false, reason: "invalid_runtime_evidence_metadata" };
    if (!isPlainObject(event.metadata)) return { valid: false, reason: "invalid_runtime_evidence_metadata" };
    if (!isNonEmptyString(event.metadata.resourceId) ||
        !isNonEmptyString(event.metadata.surfaceVariantId) ||
        !isNonEmptyString(event.metadata.variantGroupId) ||
        !isNonEmptyString(event.metadata.materializationId) ||
        !isNonEmptyString(event.metadata.runtimeSessionId) ||
        !isNonEmptyString(event.metadata.runtimeTaskId) ||
        !isPositiveInteger(event.metadata.attemptNumber)) {
      return { valid: false, reason: "invalid_runtime_evidence_metadata" };
    }
    return { valid: true };
  }

  function validateGenericRuntimeEvidenceEvent(event, expectedPurpose, state) {
    var metadataValidation = validateRuntimeEvidenceEvent(event, expectedPurpose, state);
    if (!metadataValidation.valid) return metadataValidation;
    if ((state.modality === "vocabulary" || state.modality === "grammar") && event.metadata.targetId !== state.targetId) {
      return { valid: false, reason: "invalid_runtime_evidence_metadata" };
    }
    return { valid: true };
  }

  function validateResolutionEvidenceWithContracts(state, reinforcement, reassessment, reinforcementResource, reassessmentResource) {
    var contracts = getEvidenceContracts();
    if (!contracts || typeof contracts.validateResolutionEvidence !== "function") {
      return { valid: false, reason: "learning_evidence_contracts_unavailable" };
    }
    return contracts.validateResolutionEvidence({
      weaknessIdentity: {
        valid: true,
        weaknessKey: state.weaknessKey,
        weaknessType: state.weaknessType,
        modality: state.modality,
        practiceType: state.practiceType,
        lessonId: state.lessonId,
        sourceTaskId: state.sourceTaskId,
        targetId: state.targetId || null,
        knowledgePointIds: state.knowledgePointIds
      },
      reinforcementEvidenceEvent: reinforcement,
      reassessmentEvidenceEvent: reassessment,
      reinforcementResource: reinforcementResource,
      reassessmentResource: reassessmentResource
    });
  }

  function validateResourceForEvidence(resource, event, expectedPurpose, state) {
    if (!resource || !isPlainObject(resource)) return { valid: false, reason: expectedPurpose + "_resource_invalid" };
    if (resource.resourceId !== event.metadata.resourceId ||
        resource.surfaceVariantId !== event.metadata.surfaceVariantId ||
        resource.variantGroupId !== event.metadata.variantGroupId) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    if (resource.purpose !== expectedPurpose ||
        resource.modality !== "listening" ||
        resource.practiceType !== "listen_choice" ||
        resource.status !== "active") {
      return { valid: false, reason: expectedPurpose + "_resource_invalid" };
    }
    if (expectedPurpose === "reassessment" && resource.reassessmentEligible !== true) {
      return { valid: false, reason: "reassessment_resource_invalid" };
    }
    if (asArray(resource.sourceLessonIds).indexOf(state.lessonId) === -1 ||
        asArray(resource.sourceTaskIds).indexOf(state.sourceTaskId) === -1 ||
        !intersects(resource.knowledgePointIds, state.knowledgePointIds)) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    return { valid: true };
  }

  function validateGenericResourceForEvidence(resource, event, expectedPurpose, state) {
    var contract = getContract(state.modality);
    if (!resource || !isPlainObject(resource) || !contract) return { valid: false, reason: expectedPurpose + "_resource_invalid" };
    if (resource.resourceId !== event.metadata.resourceId ||
        resource.surfaceVariantId !== event.metadata.surfaceVariantId ||
        resource.variantGroupId !== event.metadata.variantGroupId) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    if (resource.purpose !== expectedPurpose ||
        resource.modality !== contract.modality ||
        resource.practiceType !== contract.practiceType ||
        resource.status !== "active") {
      return { valid: false, reason: expectedPurpose + "_resource_invalid" };
    }
    if (expectedPurpose === "reassessment" && resource.reassessmentEligible !== true) {
      return { valid: false, reason: "reassessment_resource_invalid" };
    }
    if (state.modality === "vocabulary" && (resource.targetId !== state.targetId || resource.targetKind !== "word")) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    if (state.modality === "grammar" && (resource.targetId !== state.targetId || resource.targetKind !== "grammar_point")) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    if (asArray(resource.sourceLessonIds).indexOf(state.lessonId) === -1 ||
        asArray(resource.sourceTaskIds).indexOf(state.sourceTaskId) === -1 ||
        !intersects(resource.knowledgePointIds, state.knowledgePointIds)) {
      return { valid: false, reason: "resource_context_mismatch" };
    }
    return { valid: true };
  }

  function verifyListeningResolutionProof(input) {
    var value = input || {};
    var weakness = value.weakness || {};
    var reinforcement = value.reinforcementEvidenceEvent || value.reinforcementEvent || null;
    var reassessment = value.reassessmentEvidenceEvent || value.reassessmentEvent || null;
    var reinforcementResource = value.reinforcementResource || null;
    var reassessmentResource = value.reassessmentResource || null;
    var projected = value.projectedState || null;
    var context = {
      weaknessKey: value.weaknessKey || weakness.weaknessKey || weakness.relatedChunkId || weakness.id,
      lessonId: value.lessonId || weakness.relatedLessonId || weakness.lessonId,
      sourceTaskId: value.taskId || value.sourceTaskId || weakness.taskId || weakness.sourceTaskId,
      knowledgePointIds: value.knowledgePointIds || weakness.knowledgePointIds || (weakness.knowledgePointId ? [weakness.knowledgePointId] : []),
      status: weakness.status || "active",
      modality: "listening",
      practiceType: "listen_choice"
    };
    var initial = createInitialListeningWeaknessState(context);
    if (!initial.created) return { verified: false, reason: "invalid_weakness_context", errors: initial.errors };
    if (!reinforcement || !reassessment) return { verified: false, reason: "missing_evidence" };
    if (projected) {
      if (projected.status !== "resolved" || projected.resolutionEligible !== true) {
        return { verified: false, reason: "projection_not_resolved" };
      }
      if (projected.reinforcementEvidenceEventId !== reinforcement.id ||
          projected.reassessmentEvidenceEventId !== reassessment.id) {
        return { verified: false, reason: "resolution_proof_projection_mismatch" };
      }
    }
    var contractResolutionValidation = validateResolutionEvidenceWithContracts(initial.state, reinforcement, reassessment, reinforcementResource, reassessmentResource);
    if (!contractResolutionValidation.valid) return { verified: false, reason: contractResolutionValidation.reason };
    var reinforcementEvidenceValidation = validateRuntimeEvidenceEvent(reinforcement, "reinforcement", initial.state);
    if (!reinforcementEvidenceValidation.valid) return { verified: false, reason: reinforcementEvidenceValidation.reason };
    var reassessmentEvidenceValidation = validateRuntimeEvidenceEvent(reassessment, "reassessment", initial.state);
    if (!reassessmentEvidenceValidation.valid) return { verified: false, reason: reassessmentEvidenceValidation.reason };
    if (reinforcement.id === reassessment.id) return { verified: false, reason: "same_evidence_not_allowed" };

    var reinforcementResourceValidation = validateResourceForEvidence(reinforcementResource, reinforcement, "reinforcement", initial.state);
    if (!reinforcementResourceValidation.valid) return { verified: false, reason: reinforcementResourceValidation.reason };
    var reassessmentResourceValidation = validateResourceForEvidence(reassessmentResource, reassessment, "reassessment", initial.state);
    if (!reassessmentResourceValidation.valid) return { verified: false, reason: reassessmentResourceValidation.reason };

    if (reinforcementResource.resourceId === reassessmentResource.resourceId ||
        reinforcement.metadata.resourceId === reassessment.metadata.resourceId) {
      return { verified: false, reason: "reassessment_not_independent" };
    }
    if (reinforcementResource.surfaceVariantId === reassessmentResource.surfaceVariantId ||
        reinforcement.metadata.surfaceVariantId === reassessment.metadata.surfaceVariantId) {
      return { verified: false, reason: "reassessment_not_independent" };
    }
    if (reinforcement.metadata.materializationId === reassessment.metadata.materializationId ||
        reinforcement.metadata.runtimeSessionId === reassessment.metadata.runtimeSessionId) {
      return { verified: false, reason: "reassessment_not_independent" };
    }
    if (reinforcementResource.variantGroupId !== reassessmentResource.variantGroupId) {
      return { verified: false, reason: "resource_context_mismatch" };
    }
    return { verified: true, reason: "resolved", weaknessKey: context.weaknessKey };
  }

  function verifyWeaknessResolutionProof(input) {
    var value = input || {};
    var weakness = value.weakness || {};
    var modality = value.modality || weakness.modality || weakness.type;
    var context = contextFromWeakness(Object.assign({}, weakness, {
      weaknessKey: value.weaknessKey || weakness.weaknessKey || weakness.relatedChunkId || weakness.id,
      relatedLessonId: value.lessonId || weakness.relatedLessonId || weakness.lessonId,
      taskId: value.taskId || value.sourceTaskId || weakness.taskId || weakness.sourceTaskId,
      targetId: value.targetId || weakness.targetId,
      knowledgePointIds: value.knowledgePointIds || weakness.knowledgePointIds || (weakness.knowledgePointId ? [weakness.knowledgePointId] : [])
    }), modality);
    var initial = createInitialWeaknessState(context);
    if (!initial.created) return { verified: false, reason: "invalid_weakness_context", errors: initial.errors };
    var state = initial.state;
    var reinforcement = value.reinforcementEvidenceEvent || value.reinforcementEvent || null;
    var reassessment = value.reassessmentEvidenceEvent || value.reassessmentEvent || null;
    var reinforcementResource = value.reinforcementResource || null;
    var reassessmentResource = value.reassessmentResource || null;
    var projected = value.projectedState || null;
    if (!reinforcement || !reassessment) return { verified: false, reason: "missing_evidence" };
    if (projected) {
      if (projected.status !== "resolved" || projected.resolutionEligible !== true) return { verified: false, reason: "projection_not_resolved" };
      if (projected.reinforcementEvidenceEventId !== reinforcement.id || projected.reassessmentEvidenceEventId !== reassessment.id) {
        return { verified: false, reason: "resolution_proof_projection_mismatch" };
      }
    }
    var contractResolutionValidation = validateResolutionEvidenceWithContracts(state, reinforcement, reassessment, reinforcementResource, reassessmentResource);
    if (!contractResolutionValidation.valid) return { verified: false, reason: contractResolutionValidation.reason };
    var reinforcementEvidenceValidation = validateGenericRuntimeEvidenceEvent(reinforcement, "reinforcement", state);
    if (!reinforcementEvidenceValidation.valid) return { verified: false, reason: reinforcementEvidenceValidation.reason };
    var reassessmentEvidenceValidation = validateGenericRuntimeEvidenceEvent(reassessment, "reassessment", state);
    if (!reassessmentEvidenceValidation.valid) return { verified: false, reason: reassessmentEvidenceValidation.reason };
    if (reinforcement.id === reassessment.id) return { verified: false, reason: "same_evidence_not_allowed" };
    var reinforcementResourceValidation = validateGenericResourceForEvidence(reinforcementResource, reinforcement, "reinforcement", state);
    if (!reinforcementResourceValidation.valid) return { verified: false, reason: reinforcementResourceValidation.reason };
    var reassessmentResourceValidation = validateGenericResourceForEvidence(reassessmentResource, reassessment, "reassessment", state);
    if (!reassessmentResourceValidation.valid) return { verified: false, reason: reassessmentResourceValidation.reason };
    if (reinforcementResource.resourceId === reassessmentResource.resourceId ||
        reinforcementResource.surfaceVariantId === reassessmentResource.surfaceVariantId ||
        reinforcement.metadata.resourceId === reassessment.metadata.resourceId ||
        reinforcement.metadata.surfaceVariantId === reassessment.metadata.surfaceVariantId ||
        reinforcement.metadata.materializationId === reassessment.metadata.materializationId ||
        reinforcement.metadata.runtimeSessionId === reassessment.metadata.runtimeSessionId) {
      return { verified: false, reason: "reassessment_not_independent" };
    }
    if (reinforcementResource.variantGroupId !== reassessmentResource.variantGroupId) {
      return { verified: false, reason: "resource_context_mismatch" };
    }
    return { verified: true, reason: "resolved", weaknessKey: context.weaknessKey };
  }

  function verifyVocabularyResolutionProof(input) {
    return verifyWeaknessResolutionProof(Object.assign({}, input || {}, { modality: "vocabulary" }));
  }

  function verifyGrammarResolutionProof(input) {
    return verifyWeaknessResolutionProof(Object.assign({}, input || {}, { modality: "grammar" }));
  }

  var api = {
    STATE_MACHINE_VERSION: STATE_MACHINE_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    STATUSES: STATUSES.slice(),
    validateListeningWeaknessContext: validateListeningWeaknessContext,
    validateWeaknessContext: validateWeaknessContext,
    validateVocabularyWeaknessContext: validateVocabularyWeaknessContext,
    validateGrammarWeaknessContext: validateGrammarWeaknessContext,
    createInitialListeningWeaknessState: createInitialListeningWeaknessState,
    createInitialWeaknessState: createInitialWeaknessState,
    createInitialVocabularyWeaknessState: createInitialVocabularyWeaknessState,
    createInitialGrammarWeaknessState: createInitialGrammarWeaknessState,
    transitionListeningWeaknessState: transitionListeningWeaknessState,
    transitionWeaknessState: transitionWeaknessState,
    projectListeningWeaknessState: projectListeningWeaknessState,
    projectWeaknessState: projectWeaknessState,
    projectVocabularyWeaknessState: projectVocabularyWeaknessState,
    projectGrammarWeaknessState: projectGrammarWeaknessState,
    buildNextPracticePlan: buildNextPracticePlan,
    verifyListeningResolutionProof: verifyListeningResolutionProof,
    verifyWeaknessResolutionProof: verifyWeaknessResolutionProof,
    verifyVocabularyResolutionProof: verifyVocabularyResolutionProof,
    verifyGrammarResolutionProof: verifyGrammarResolutionProof
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ReinforcementReassessmentStateMachine = api;
})();
