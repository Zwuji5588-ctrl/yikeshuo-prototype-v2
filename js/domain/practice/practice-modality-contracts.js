(function () {
  "use strict";

  var PRACTICE_MODALITY_CONTRACTS_VERSION = "practice-modality-contracts-v1";

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function freezeDeep(value) {
    if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
    Object.keys(value).forEach(function (key) {
      freezeDeep(value[key]);
    });
    return Object.freeze(value);
  }

  function isPlainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== "[object Object]") return false;
    var prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }

  var CONTRACTS = freezeDeep({
    listening: {
      modality: "listening",
      practiceType: "listen_choice",
      weaknessType: "listening",
      correctEvidenceType: "listen_choice_correct",
      wrongEvidenceType: "listen_choice_wrong",
      suggestedPracticeType: "listening",
      requiresPlayback: true
    },
    vocabulary: {
      modality: "vocabulary",
      practiceType: "vocabulary_choice",
      weaknessType: "vocabulary",
      correctEvidenceType: "vocabulary_choice_correct",
      wrongEvidenceType: "vocabulary_choice_wrong",
      suggestedPracticeType: "vocabulary",
      requiresPlayback: false
    },
    grammar: {
      modality: "grammar",
      practiceType: "grammar_choice",
      weaknessType: "grammar",
      correctEvidenceType: "grammar_choice_correct",
      wrongEvidenceType: "grammar_choice_wrong",
      suggestedPracticeType: "grammar",
      requiresPlayback: false
    }
  });

  function validatePracticeModalityContract(contract) {
    var errors = [];
    if (!isPlainObject(contract)) {
      return { valid: false, errors: [{ field: "contract", code: "invalid", message: "contract must be a plain object" }] };
    }
    [
      "modality", "practiceType", "weaknessType", "correctEvidenceType",
      "wrongEvidenceType", "suggestedPracticeType", "requiresPlayback"
    ].forEach(function (field) {
      if (!(field in contract)) errors.push({ field: field, code: "required", message: field + " is required" });
    });
    ["modality", "practiceType", "weaknessType", "correctEvidenceType", "wrongEvidenceType", "suggestedPracticeType"].forEach(function (field) {
      if (typeof contract[field] !== "string" || !contract[field]) {
        errors.push({ field: field, code: "invalid", message: field + " must be a non-empty string" });
      }
    });
    if (typeof contract.requiresPlayback !== "boolean") {
      errors.push({ field: "requiresPlayback", code: "invalid", message: "requiresPlayback must be boolean" });
    }
    var known = CONTRACTS[contract.modality];
    if (!known || known.practiceType !== contract.practiceType) {
      errors.push({ field: "modality", code: "unsupported", message: "unsupported modality contract" });
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function getPracticeModalityContract(modality) {
    return CONTRACTS[modality] ? clone(CONTRACTS[modality]) : null;
  }

  function getPracticeModalityContractByPracticeType(practiceType) {
    var found = Object.keys(CONTRACTS).map(function (key) { return CONTRACTS[key]; }).find(function (contract) {
      return contract.practiceType === practiceType;
    });
    return found ? clone(found) : null;
  }

  function getSupportedPracticeModalities() {
    return Object.keys(CONTRACTS).sort();
  }

  function getSupportedPracticeTypes() {
    return getSupportedPracticeModalities().map(function (modality) {
      return CONTRACTS[modality].practiceType;
    }).sort();
  }

  var api = freezeDeep({
    PRACTICE_MODALITY_CONTRACTS_VERSION: PRACTICE_MODALITY_CONTRACTS_VERSION,
    getPracticeModalityContract: getPracticeModalityContract,
    getPracticeModalityContractByPracticeType: getPracticeModalityContractByPracticeType,
    validatePracticeModalityContract: validatePracticeModalityContract,
    getSupportedPracticeModalities: getSupportedPracticeModalities,
    getSupportedPracticeTypes: getSupportedPracticeTypes
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.PracticeModalityContracts = api;
})();
