(function () {
  "use strict";

  var LEARNING_EVIDENCE_CONTRACTS_VERSION = "learning-evidence-contracts-v1";

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function freezeDeep(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    Object.keys(value).forEach(function (key) { freezeDeep(value[key]); });
    return Object.freeze(value);
  }

  function isPlainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== "[object Object]") return false;
    if (value === value.window || value.nodeType) return false;
    return true;
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function uniqueStrings(values) {
    return Array.from(new Set(asArray(values).filter(function (value) {
      return typeof value === "string" && value.trim() !== "";
    }))).sort();
  }

  function isNonEmptyString(value) {
    return typeof value === "string" && value.trim() !== "";
  }

  function isValidIso(value) {
    if (!isNonEmptyString(value)) return false;
    var time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString() === value;
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function intersects(left, right) {
    var set = new Set(uniqueStrings(right));
    return uniqueStrings(left).some(function (item) { return set.has(item); });
  }

  function getPurpose(event) {
    var metadataPurpose = event && event.metadata && event.metadata.purpose;
    if (metadataPurpose === "diagnostic" || metadataPurpose === "reinforcement" || metadataPurpose === "reassessment") return metadataPurpose;
    if (!metadataPurpose && event && event.source !== "practice_runtime_adapter_v1") return "diagnostic";
    return null;
  }

  function getRootPracticeContracts(config) {
    if (config && Object.prototype.hasOwnProperty.call(config, "practiceModalityContracts")) {
      return config.practiceModalityContracts || null;
    }
    if (typeof window !== "undefined" && window.PracticeModalityContracts) return window.PracticeModalityContracts;
    if (typeof require === "function") {
      try { return require("../practice/practice-modality-contracts.js"); } catch (error) { return null; }
    }
    return null;
  }

  function makeUnavailableApi(reason) {
    function unavailableClassification() {
      return {
        recognized: false,
        valid: false,
        reason: reason || "learning_evidence_contracts_unavailable",
        weaknessType: null,
        modality: null,
        taskType: null,
        purpose: null,
        outcome: null,
        isCorrect: null,
        directEvidence: false,
        canCreateAssessmentWeakness: false,
        canCreateAdaptiveWeakness: false,
        canUseForReinforcement: false,
        canUseForReassessment: false,
        canUseForResolution: false,
        targetId: null,
        knowledgePointIds: []
      };
    }
    return freezeDeep({
      LEARNING_EVIDENCE_CONTRACTS_VERSION: LEARNING_EVIDENCE_CONTRACTS_VERSION,
      isAvailable: function () { return false; },
      getEvidencePolicyByWeaknessType: function () { return null; },
      getEvidencePolicyByTaskType: function () { return null; },
      getSupportedEvidenceWeaknessTypes: function () { return []; },
      classifyWeaknessEvidence: unavailableClassification,
      buildWeaknessIdentity: function () { return { valid: false, reason: reason || "learning_evidence_contracts_unavailable", weaknessKey: null }; },
      calibrateWeaknessEvidence: function () { return { evidenceCount: 0, severity: "low", confidence: 0, cycleStartedAt: null, latestWrongAt: null, eventIds: [], diagnostics: [{ reason: reason || "learning_evidence_contracts_unavailable" }] }; },
      validateResolutionEvidence: function () { return { valid: false, reason: reason || "learning_evidence_contracts_unavailable" }; },
      validateLearningEvidenceContracts: function () { return { valid: false, errors: [{ field: "practiceModalityContracts", code: "unavailable" }] }; }
    });
  }

  function createLearningEvidenceContracts(config) {
    var practiceContracts = getRootPracticeContracts(config || {});
    if (!practiceContracts ||
        typeof practiceContracts.getPracticeModalityContract !== "function" ||
        typeof practiceContracts.getPracticeModalityContractByPracticeType !== "function") {
      return makeUnavailableApi("practice_modality_contracts_unavailable");
    }

    var listening = practiceContracts.getPracticeModalityContract("listening");
    var vocabulary = practiceContracts.getPracticeModalityContract("vocabulary");
    var grammar = practiceContracts.getPracticeModalityContract("grammar");
    if (!listening || !vocabulary || !grammar) return makeUnavailableApi("practice_modality_contracts_unavailable");

    var policies = freezeDeep({
      listening: {
        weaknessType: "listening",
        modality: "listening",
        recognizedTaskTypes: ["listen_choice"],
        adaptiveTaskTypes: ["listen_choice"],
        correctEvidenceType: listening.correctEvidenceType,
        wrongEvidenceType: listening.wrongEvidenceType,
        suggestedPracticeType: listening.suggestedPracticeType,
        directEvidenceRecognized: true,
        assessmentAttributionEnabled: false,
        adaptiveWeaknessCreationEnabled: true,
        reinforcementEnabled: true,
        reassessmentEnabled: true,
        resolutionEnabled: true,
        targetRequired: false,
        knowledgePointIdsRequired: true,
        mockEvidenceAllowed: false,
        diagnosticSourceAllowlist: ["lesson_session_shell", "lesson_session"],
        runtimeSourceAllowlist: ["practice_runtime_adapter_v1"]
      },
      vocabulary: {
        weaknessType: "vocabulary",
        modality: "vocabulary",
        recognizedTaskTypes: ["vocabulary_choice", "word_meaning", "spelling", "vocabulary_recall"],
        adaptiveTaskTypes: ["vocabulary_choice"],
        correctEvidenceType: vocabulary.correctEvidenceType,
        wrongEvidenceType: vocabulary.wrongEvidenceType,
        suggestedPracticeType: vocabulary.suggestedPracticeType,
        directEvidenceRecognized: true,
        assessmentAttributionEnabled: true,
        adaptiveWeaknessCreationEnabled: true,
        reinforcementEnabled: true,
        reassessmentEnabled: true,
        resolutionEnabled: true,
        targetRequired: true,
        knowledgePointIdsRequired: true,
        mockEvidenceAllowed: false,
        diagnosticSourceAllowlist: ["word_training_runtime_v1"],
        runtimeSourceAllowlist: ["practice_runtime_adapter_v1"]
      },
      grammar: {
        weaknessType: "grammar",
        modality: "grammar",
        recognizedTaskTypes: ["grammar_choice", "word_order", "sentence_structure"],
        adaptiveTaskTypes: ["grammar_choice"],
        correctEvidenceType: grammar.correctEvidenceType,
        wrongEvidenceType: grammar.wrongEvidenceType,
        suggestedPracticeType: grammar.suggestedPracticeType,
        directEvidenceRecognized: true,
        assessmentAttributionEnabled: false,
        adaptiveWeaknessCreationEnabled: true,
        reinforcementEnabled: true,
        reassessmentEnabled: true,
        resolutionEnabled: true,
        targetRequired: true,
        knowledgePointIdsRequired: true,
        mockEvidenceAllowed: false,
        diagnosticSourceAllowlist: ["grammar_training_runtime_v1"],
        runtimeSourceAllowlist: ["practice_runtime_adapter_v1"]
      },
      expression: {
        weaknessType: "expression",
        modality: "expression",
        recognizedTaskTypes: ["scene_output", "speaking_output", "substitution"],
        adaptiveTaskTypes: [],
        correctEvidenceType: null,
        wrongEvidenceType: null,
        suggestedPracticeType: "expression",
        directEvidenceRecognized: true,
        assessmentAttributionEnabled: true,
        adaptiveWeaknessCreationEnabled: false,
        reinforcementEnabled: false,
        reassessmentEnabled: false,
        resolutionEnabled: false,
        targetRequired: false,
        knowledgePointIdsRequired: false,
        mockEvidenceAllowed: false,
        diagnosticSourceAllowlist: ["course_output", "lesson_session_shell"],
        runtimeSourceAllowlist: []
      },
      pronunciation: {
        weaknessType: "pronunciation",
        modality: "pronunciation",
        recognizedTaskTypes: ["pronunciation", "speaking", "speech_completed"],
        adaptiveTaskTypes: [],
        correctEvidenceType: null,
        wrongEvidenceType: null,
        suggestedPracticeType: "pronunciation",
        directEvidenceRecognized: true,
        assessmentAttributionEnabled: true,
        adaptiveWeaknessCreationEnabled: false,
        reinforcementEnabled: false,
        reassessmentEnabled: false,
        resolutionEnabled: false,
        targetRequired: false,
        knowledgePointIdsRequired: false,
        mockEvidenceAllowed: false,
        diagnosticSourceAllowlist: ["pronunciation_assessment"],
        runtimeSourceAllowlist: []
      }
    });

    function policyByWeaknessType(weaknessType) {
      return policies[weaknessType] || null;
    }

    function policyByTaskType(taskType) {
      var found = Object.keys(policies).map(function (key) { return policies[key]; }).find(function (policy) {
        return policy.recognizedTaskTypes.indexOf(taskType) !== -1 || policy.adaptiveTaskTypes.indexOf(taskType) !== -1;
      });
      return found || null;
    }

    function classifyWeaknessEvidence(event) {
      try {
        if (!isPlainObject(event)) return makeUnavailableApi("malformed_event").classifyWeaknessEvidence();
        var policy = policyByTaskType(event.taskType);
        var contract = practiceContracts.getPracticeModalityContractByPracticeType(event.taskType);
        if (!policy) {
          if (event.modality === "pronunciation" || event.taskType === "pronunciation" || event.source === "speech_mock") policy = policies.pronunciation;
          else return Object.assign(makeUnavailableApi("unsupported_task_type").classifyWeaknessEvidence(), { recognized: false });
        }
        var purpose = getPurpose(event);
        var kps = uniqueStrings(event.knowledgePointIds);
        var result = event.result || {};
        var typeMatchesWrong = event.type === policy.wrongEvidenceType;
        var typeMatchesCorrect = event.type === policy.correctEvidenceType;
        var runtimePurpose = purpose === "reinforcement" || purpose === "reassessment";
        var sourceAllowed = runtimePurpose
          ? policy.runtimeSourceAllowlist.indexOf(event.source) !== -1
          : policy.diagnosticSourceAllowlist.indexOf(event.source) !== -1;
        var targetId = event.metadata && event.metadata.targetId || event.targetId || null;
        var recognized = true;
        var directEvidence = policy.directEvidenceRecognized === true;
        var valid = true;
        var reason = "ok";

        if (event.source === "speech_mock" && policy.mockEvidenceAllowed !== true) {
          valid = false; reason = "mock_evidence_not_allowed";
        } else if (!policy.correctEvidenceType && !policy.wrongEvidenceType && policy.weaknessType === "pronunciation") {
          valid = event.modality === "pronunciation" &&
            event.scorable === true &&
            (typeof event.score === "number" || (result && typeof result.score === "number") || event.evidenceSource === "pronunciation_assessment") &&
            event.evidenceSource !== "speech_mock" &&
            Array.isArray(event.evidenceEventIds) && event.evidenceEventIds.length > 0;
          reason = valid ? "ok" : "invalid_pronunciation_evidence";
        } else if (policy.correctEvidenceType && !typeMatchesWrong && !typeMatchesCorrect) {
          valid = false; reason = "unsupported_event_type";
        } else if (!isValidIso(event.timestamp)) {
          valid = false; reason = "invalid_timestamp";
        } else if (!sourceAllowed) {
          valid = false; reason = "unsupported_source";
        } else if (purpose !== "diagnostic" && purpose !== "reinforcement" && purpose !== "reassessment") {
          valid = false; reason = "unsupported_purpose";
        } else if (!isNonEmptyString(event.lessonId) || !isNonEmptyString(event.taskId)) {
          valid = false; reason = "missing_context";
        } else if (contract && (event.taskType !== contract.practiceType || event.suggestedPracticeType !== contract.suggestedPracticeType)) {
          valid = false; reason = "task_contract_mismatch";
        } else if (policy.knowledgePointIdsRequired && !kps.length) {
          valid = false; reason = "missing_knowledge_point";
        } else if (!isPlainObject(result)) {
          valid = false; reason = "invalid_result";
        } else if (typeMatchesWrong && (result.isCorrect !== false || result.outcome !== "wrong")) {
          valid = false; reason = "invalid_wrong_result";
        } else if (typeMatchesCorrect && (result.isCorrect !== true || result.outcome !== "correct")) {
          valid = false; reason = "invalid_correct_result";
        } else if (policy.targetRequired && !isNonEmptyString(targetId)) {
          valid = false; reason = "missing_target";
        } else if (runtimePurpose && event.source !== "practice_runtime_adapter_v1") {
          valid = false; reason = "invalid_runtime_source";
        }

        return {
          recognized: recognized,
          valid: valid,
          reason: reason,
          weaknessType: policy.weaknessType,
          modality: policy.modality,
          taskType: event.taskType || null,
          purpose: purpose,
          outcome: result && result.outcome || null,
          isCorrect: typeof result.isCorrect === "boolean" ? result.isCorrect : null,
          directEvidence: directEvidence && valid,
          canCreateAssessmentWeakness: valid && policy.assessmentAttributionEnabled === true && purpose === "diagnostic",
          canCreateAdaptiveWeakness: valid && policy.adaptiveWeaknessCreationEnabled === true && purpose === "diagnostic" && typeMatchesWrong && policy.adaptiveTaskTypes.indexOf(event.taskType) !== -1,
          canUseForReinforcement: valid && policy.reinforcementEnabled === true && purpose === "reinforcement",
          canUseForReassessment: valid && policy.reassessmentEnabled === true && purpose === "reassessment",
          canUseForResolution: valid && policy.resolutionEnabled === true && purpose === "reassessment" && typeMatchesCorrect,
          targetId: targetId,
          knowledgePointIds: kps
        };
      } catch (error) {
        return makeUnavailableApi("classification_failed").classifyWeaknessEvidence();
      }
    }

    function buildWeaknessIdentity(event) {
      var classified = classifyWeaknessEvidence(event);
      if (!classified.valid && !classified.recognized) return { valid: false, reason: classified.reason, weaknessKey: null };
      if (!isNonEmptyString(event.lessonId) || !isNonEmptyString(event.taskId)) return { valid: false, reason: "missing_context", weaknessKey: null };
      if (classified.modality === "listening") {
        return {
          valid: true,
          weaknessKey: "listening:" + event.lessonId + ":" + event.taskId,
          weaknessType: "listening",
          modality: "listening",
          practiceType: "listen_choice",
          lessonId: event.lessonId,
          sourceTaskId: event.taskId,
          targetId: null,
          knowledgePointIds: classified.knowledgePointIds
        };
      }
      if (classified.modality === "vocabulary") {
        if (!isNonEmptyString(classified.targetId)) return { valid: false, reason: "missing_target", weaknessKey: null };
        return {
          valid: true,
          weaknessKey: ["vocabulary", "lesson=" + encodeIdPart(event.lessonId), "task=" + encodeIdPart(event.taskId), "target=" + encodeIdPart(classified.targetId)].join(":"),
          weaknessType: "vocabulary",
          modality: "vocabulary",
          practiceType: "vocabulary_choice",
          lessonId: event.lessonId,
          sourceTaskId: event.taskId,
          targetId: classified.targetId,
          knowledgePointIds: classified.knowledgePointIds
        };
      }
      if (classified.modality === "grammar") {
        if (!isNonEmptyString(classified.targetId)) return { valid: false, reason: "missing_target", weaknessKey: null };
        return {
          valid: true,
          weaknessKey: ["grammar", "lesson=" + encodeIdPart(event.lessonId), "task=" + encodeIdPart(event.taskId), "target=" + encodeIdPart(classified.targetId)].join(":"),
          weaknessType: "grammar",
          modality: "grammar",
          practiceType: "grammar_choice",
          lessonId: event.lessonId,
          sourceTaskId: event.taskId,
          targetId: classified.targetId,
          knowledgePointIds: classified.knowledgePointIds
        };
      }
      return { valid: false, reason: "identity_not_adaptive", weaknessKey: null };
    }

    function calibrateWeaknessEvidence(input) {
      var identity = input && input.weaknessIdentity || {};
      var history = asArray(input && input.resolutionHistory).filter(function (item) {
        return item && item.weaknessKey === identity.weaknessKey && isValidIso(item.resolvedAt);
      }).sort(function (a, b) { return Date.parse(b.resolvedAt) - Date.parse(a.resolvedAt); });
      var since = history[0] ? Date.parse(history[0].resolvedAt) : -Infinity;
      var seen = new Set();
      var accepted = [];
      asArray(input && input.evidenceEvents).forEach(function (event) {
        if (!event || seen.has(event.id)) return;
        seen.add(event.id);
        if (!isValidIso(event.timestamp) || Date.parse(event.timestamp) <= since) return;
        var classified = classifyWeaknessEvidence(event);
        if (!classified.valid || classified.isCorrect !== false || classified.outcome !== "wrong") return;
        var eventIdentity = buildWeaknessIdentity(event);
        if (!eventIdentity.valid || eventIdentity.weaknessKey !== identity.weaknessKey) return;
        accepted.push(event);
      });
      var count = accepted.length;
      var severity = count >= 5 ? "high" : count >= 3 ? "medium" : "low";
      var confidence = count >= 5 ? 0.95 : count === 4 ? 0.90 : count === 3 ? 0.75 : count === 2 ? 0.60 : count === 1 ? 0.45 : 0;
      return {
        evidenceCount: count,
        severity: severity,
        confidence: confidence,
        cycleStartedAt: accepted[0] ? accepted[0].timestamp : null,
        latestWrongAt: accepted[count - 1] ? accepted[count - 1].timestamp : null,
        eventIds: accepted.map(function (event) { return event.id; })
      };
    }

    function hasStrictCorrectResult(event) {
      var result = event && event.result;
      return isPlainObject(result) &&
        result.isCorrect === true &&
        result.completed === true &&
        result.outcome === "correct" &&
        result.score === 1 &&
        isNonEmptyString(result.selected) &&
        isNonEmptyString(result.correct) &&
        result.selected === result.correct;
    }

    function validateResolutionEvidence(input) {
      var identity = input && input.weaknessIdentity || {};
      var reinforcement = input && input.reinforcementEvidenceEvent;
      var reassessment = input && input.reassessmentEvidenceEvent;
      var reinforcementClass = classifyWeaknessEvidence(reinforcement);
      var reassessmentClass = classifyWeaknessEvidence(reassessment);
      if (!reinforcementClass.canUseForReinforcement || reinforcementClass.isCorrect !== true) return { valid: false, reason: "invalid_reinforcement_evidence" };
      if (!reassessmentClass.canUseForResolution || reassessmentClass.isCorrect !== true) return { valid: false, reason: "invalid_reassessment_evidence" };
      if (!hasStrictCorrectResult(reinforcement)) return { valid: false, reason: "invalid_reinforcement_result" };
      if (!hasStrictCorrectResult(reassessment)) return { valid: false, reason: "invalid_reassessment_result" };
      var reinforcementIdentity = buildWeaknessIdentity(reinforcement);
      var reassessmentIdentity = buildWeaknessIdentity(reassessment);
      if (!reinforcementIdentity.valid || !reassessmentIdentity.valid || reinforcementIdentity.weaknessKey !== identity.weaknessKey || reassessmentIdentity.weaknessKey !== identity.weaknessKey) {
        return { valid: false, reason: "evidence_context_mismatch" };
      }
      var reinforcementResource = input.reinforcementResource;
      var reassessmentResource = input.reassessmentResource;
      if (!isPlainObject(reinforcementResource) || !isPlainObject(reassessmentResource)) return { valid: false, reason: "missing_resource" };
      if (reinforcementResource.resourceId !== reinforcement.metadata.resourceId || reassessmentResource.resourceId !== reassessment.metadata.resourceId) return { valid: false, reason: "resource_context_mismatch" };
      if (reinforcementResource.purpose !== "reinforcement" || reassessmentResource.purpose !== "reassessment" || reassessmentResource.reassessmentEligible !== true) return { valid: false, reason: "resource_purpose_invalid" };
      if (reinforcementResource.resourceId === reassessmentResource.resourceId ||
          reinforcementResource.surfaceVariantId === reassessmentResource.surfaceVariantId ||
          reinforcement.metadata.runtimeSessionId === reassessment.metadata.runtimeSessionId ||
          reinforcement.metadata.materializationId === reassessment.metadata.materializationId ||
          reinforcement.id === reassessment.id) return { valid: false, reason: "reassessment_not_independent" };
      if (reinforcementResource.variantGroupId !== reassessmentResource.variantGroupId) return { valid: false, reason: "resource_context_mismatch" };
      return { valid: true, reason: "resolved" };
    }

    var api = {
      LEARNING_EVIDENCE_CONTRACTS_VERSION: LEARNING_EVIDENCE_CONTRACTS_VERSION,
      isAvailable: function () { return true; },
      getEvidencePolicyByWeaknessType: function (weaknessType) { return clone(policyByWeaknessType(weaknessType)); },
      getEvidencePolicyByTaskType: function (taskType) { return clone(policyByTaskType(taskType)); },
      getSupportedEvidenceWeaknessTypes: function () { return Object.keys(policies).sort(); },
      classifyWeaknessEvidence: function (event) { return clone(classifyWeaknessEvidence(event)); },
      buildWeaknessIdentity: function (event) { return clone(buildWeaknessIdentity(event)); },
      calibrateWeaknessEvidence: function (input) { return clone(calibrateWeaknessEvidence(input)); },
      validateResolutionEvidence: function (input) { return clone(validateResolutionEvidence(input || {})); },
      validateLearningEvidenceContracts: function () { return { valid: true, errors: [] }; }
    };
    return freezeDeep(api);
  }

  var defaultApi = {
    LEARNING_EVIDENCE_CONTRACTS_VERSION: LEARNING_EVIDENCE_CONTRACTS_VERSION,
    createLearningEvidenceContracts: createLearningEvidenceContracts,
    isAvailable: function () { return createLearningEvidenceContracts().isAvailable(); },
    getEvidencePolicyByWeaknessType: function (weaknessType) { return createLearningEvidenceContracts().getEvidencePolicyByWeaknessType(weaknessType); },
    getEvidencePolicyByTaskType: function (taskType) { return createLearningEvidenceContracts().getEvidencePolicyByTaskType(taskType); },
    getSupportedEvidenceWeaknessTypes: function () { return createLearningEvidenceContracts().getSupportedEvidenceWeaknessTypes(); },
    classifyWeaknessEvidence: function (event) { return createLearningEvidenceContracts().classifyWeaknessEvidence(event); },
    buildWeaknessIdentity: function (event) { return createLearningEvidenceContracts().buildWeaknessIdentity(event); },
    calibrateWeaknessEvidence: function (input) { return createLearningEvidenceContracts().calibrateWeaknessEvidence(input); },
    validateResolutionEvidence: function (input) { return createLearningEvidenceContracts().validateResolutionEvidence(input); },
    validateLearningEvidenceContracts: function () { return createLearningEvidenceContracts().validateLearningEvidenceContracts(); }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = defaultApi;
  if (typeof window !== "undefined") window.LearningEvidenceContracts = defaultApi;
})();
