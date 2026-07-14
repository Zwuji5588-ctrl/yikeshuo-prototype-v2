(function () {
  "use strict";

  var PRACTICE_RESOURCE_SCHEMA_VERSION = 1;
  var PRACTICE_RESOURCE_REGISTRY_VERSION = "practice-resource-registry-v1";
  var ALLOWED_MODALITIES = Object.freeze(["listening", "vocabulary", "grammar"]);
  var ALLOWED_PRACTICE_TYPES = Object.freeze(["listen_choice", "vocabulary_choice", "grammar_choice"]);
  var ALLOWED_PURPOSES = Object.freeze(["reinforcement", "reassessment"]);
  var ALLOWED_STATUSES = Object.freeze(["active", "disabled"]);

  function PracticeResourceRegistryInitializationError(code, message, details) {
    var error = new Error(message);
    error.name = "PracticeResourceRegistryInitializationError";
    error.code = code;
    if (details) {
      Object.keys(details).forEach(function (key) {
        error[key] = details[key];
      });
    }
    return error;
  }

  function loadListeningResources(root) {
    if (root && root.ListeningPracticeResources) {
      if (!Array.isArray(root.ListeningPracticeResources.LISTENING_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Listening practice resources must be an array"
        );
      }
      return root.ListeningPracticeResources.LISTENING_PRACTICE_RESOURCES;
    }
    if (typeof require !== "function") {
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_missing",
        "Listening practice resources are not available"
      );
    }
    try {
      var mod = require("./listening-practice-resources.js");
      if (!mod || !("LISTENING_PRACTICE_RESOURCES" in mod)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_missing",
          "Listening practice resource export is missing"
        );
      }
      if (!Array.isArray(mod.LISTENING_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Listening practice resources must be an array"
        );
      }
      return mod.LISTENING_PRACTICE_RESOURCES;
    } catch (error) {
      if (error && error.name === "PracticeResourceRegistryInitializationError") throw error;
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_missing",
        "Listening practice resource module could not be loaded",
        { cause: error && error.message ? error.message : String(error) }
      );
    }
  }

  function loadVocabularyResources(root) {
    if (root && root.VocabularyPracticeResources) {
      if (!Array.isArray(root.VocabularyPracticeResources.VOCABULARY_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Vocabulary practice resources must be an array"
        );
      }
      return root.VocabularyPracticeResources.VOCABULARY_PRACTICE_RESOURCES;
    }
    if (typeof require !== "function") return [];
    try {
      var mod = require("./vocabulary-practice-resources.js");
      if (!mod || !("VOCABULARY_PRACTICE_RESOURCES" in mod)) return [];
      if (!Array.isArray(mod.VOCABULARY_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Vocabulary practice resources must be an array"
        );
      }
      return mod.VOCABULARY_PRACTICE_RESOURCES;
    } catch (error) {
      if (error && error.name === "PracticeResourceRegistryInitializationError") throw error;
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_missing",
        "Vocabulary practice resource module could not be loaded",
        { cause: error && error.message ? error.message : String(error) }
      );
    }
  }

  function loadGrammarResources(root) {
    if (root && root.GrammarPracticeResources) {
      if (!Array.isArray(root.GrammarPracticeResources.GRAMMAR_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Grammar practice resources must be an array"
        );
      }
      return root.GrammarPracticeResources.GRAMMAR_PRACTICE_RESOURCES;
    }
    if (typeof require !== "function") return [];
    try {
      var mod = require("./grammar-practice-resources.js");
      if (!mod || !("GRAMMAR_PRACTICE_RESOURCES" in mod)) return [];
      if (!Array.isArray(mod.GRAMMAR_PRACTICE_RESOURCES)) {
        throw PracticeResourceRegistryInitializationError(
          "practice_resource_seed_invalid_type",
          "Grammar practice resources must be an array"
        );
      }
      return mod.GRAMMAR_PRACTICE_RESOURCES;
    } catch (error) {
      if (error && error.name === "PracticeResourceRegistryInitializationError") throw error;
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_missing",
        "Grammar practice resource module could not be loaded",
        { cause: error && error.message ? error.message : String(error) }
      );
    }
  }

  function loadModalityContracts(root) {
    if (root && root.PracticeModalityContracts) return root.PracticeModalityContracts;
    if (typeof require === "function") {
      try {
        return require("./practice-modality-contracts.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

  function loadCourseContentDomain(root) {
    if (root && root.CourseContentDomain) return root.CourseContentDomain;
    if (typeof require === "function") {
      try {
        return require("../course-content/course-content-domain.js");
      } catch (error) {
        return null;
      }
    }
    return null;
  }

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

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function asStringSet(values) {
    return new Set(asArray(values).filter(function (value) {
      return value != null;
    }).map(function (value) {
      return String(value);
    }).filter(Boolean));
  }

  function finiteNumber(value) {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  function addError(errors, field, code, message) {
    errors.push({ field: field, code: code, message: message });
  }

  function hasRuntimeObject(value) {
    if (typeof value === "function") return true;
    if (!value || typeof value !== "object") return false;
    if (typeof Node !== "undefined" && value instanceof Node) return true;
    if (value === (typeof window !== "undefined" ? window : null)) return true;
    for (var key in value) {
      if (Object.prototype.hasOwnProperty.call(value, key) && hasRuntimeObject(value[key])) return true;
    }
    return false;
  }

  function validatePracticeResource(resource, contracts) {
    var errors = [];
    if (!resource || typeof resource !== "object" || Array.isArray(resource)) {
      addError(errors, "resource", "invalid_resource", "resource must be an object");
      return { valid: false, errors: errors };
    }

    [
      "resourceId", "schemaVersion", "contentVersion", "knowledgePointIds",
      "sourceLessonIds", "sourceTaskIds", "modality", "practiceType", "purpose",
      "targetText", "prompt", "instruction", "options", "correctAnswer",
      "difficulty", "estimatedSeconds", "evidenceRule", "completionRule",
      "scorable", "reassessmentEligible", "variantGroupId", "surfaceVariantId", "status"
    ].forEach(function (field) {
      if (!(field in resource)) addError(errors, field, "required", field + " is required");
    });

    if (typeof resource.resourceId !== "string" || !resource.resourceId) addError(errors, "resourceId", "invalid", "resourceId must be a stable string");
    if (!Number.isInteger(resource.schemaVersion) || resource.schemaVersion < 1) addError(errors, "schemaVersion", "invalid", "schemaVersion must be a positive integer");
    if (typeof resource.contentVersion !== "string" || !resource.contentVersion) addError(errors, "contentVersion", "invalid", "contentVersion must be a non-empty string");
    if (!Array.isArray(resource.knowledgePointIds) || resource.knowledgePointIds.length < 1 || resource.knowledgePointIds.some(function (id) { return typeof id !== "string" || !id; })) addError(errors, "knowledgePointIds", "invalid", "knowledgePointIds must be a non-empty string array");
    if (!Array.isArray(resource.sourceLessonIds)) addError(errors, "sourceLessonIds", "invalid", "sourceLessonIds must be an array");
    if (!Array.isArray(resource.sourceTaskIds)) addError(errors, "sourceTaskIds", "invalid", "sourceTaskIds must be an array");
    if (!ALLOWED_MODALITIES.includes(resource.modality)) addError(errors, "modality", "unsupported", "unsupported modality");
    if (!ALLOWED_PRACTICE_TYPES.includes(resource.practiceType)) addError(errors, "practiceType", "unsupported", "unsupported practiceType");
    if (!ALLOWED_PURPOSES.includes(resource.purpose)) addError(errors, "purpose", "unsupported", "unsupported purpose");
    var contract = contracts && typeof contracts.getPracticeModalityContract === "function"
      ? contracts.getPracticeModalityContract(resource.modality)
      : null;
    if (!contract || contract.practiceType !== resource.practiceType) {
      addError(errors, "modality", "unsupported_contract", "resource modality/practiceType must match a supported contract");
    }
    if (resource.modality === "vocabulary") {
      if (typeof resource.targetId !== "string" || !resource.targetId) addError(errors, "targetId", "invalid", "vocabulary resource targetId is required");
      if (resource.targetKind !== "word") addError(errors, "targetKind", "invalid", "vocabulary targetKind must be word");
    }
    if (resource.modality === "grammar") {
      if (typeof resource.targetId !== "string" || !resource.targetId) addError(errors, "targetId", "invalid", "grammar resource targetId is required");
      if (resource.targetKind !== "grammar_point") addError(errors, "targetKind", "invalid", "grammar targetKind must be grammar_point");
    }
    if (!Array.isArray(resource.options) || resource.options.length < 2) addError(errors, "options", "too_few", "options must contain at least two values");
    if (Array.isArray(resource.options)) {
      var optionSet = new Set(resource.options);
      if (optionSet.size !== resource.options.length) addError(errors, "options", "duplicate", "options must not contain duplicates");
      if (resource.options.some(function (option) { return typeof option !== "string" || !option; })) addError(errors, "options", "invalid_type", "options must contain non-empty strings");
      if (!optionSet.has(resource.correctAnswer)) addError(errors, "correctAnswer", "missing_from_options", "correctAnswer must exist in options");
    }
    if (resource.scorable !== true) addError(errors, "scorable", "invalid", "scorable must be true");
    if (resource.purpose === "reassessment" && resource.reassessmentEligible !== true) addError(errors, "reassessmentEligible", "invalid", "reassessment resources must be reassessment eligible");
    if (!Number.isFinite(resource.difficulty) || resource.difficulty < 1 || resource.difficulty > 5) addError(errors, "difficulty", "invalid", "difficulty must be a stable 1-5 number");
    if (!Number.isFinite(resource.estimatedSeconds) || resource.estimatedSeconds <= 0) addError(errors, "estimatedSeconds", "invalid", "estimatedSeconds must be positive");
    if (!resource.evidenceRule || typeof resource.evidenceRule !== "object" ||
        !contract ||
        resource.evidenceRule.correct !== contract.correctEvidenceType ||
        resource.evidenceRule.wrong !== contract.wrongEvidenceType) {
      addError(errors, "evidenceRule", "invalid", "evidenceRule must match modality contract");
    }
    if (!resource.completionRule || typeof resource.completionRule !== "object") addError(errors, "completionRule", "invalid", "completionRule must be structured");
    if (typeof resource.variantGroupId !== "string" || !resource.variantGroupId) addError(errors, "variantGroupId", "invalid", "variantGroupId must be a non-empty string");
    if (typeof resource.surfaceVariantId !== "string" || !resource.surfaceVariantId) addError(errors, "surfaceVariantId", "invalid", "surfaceVariantId must be a non-empty string");
    if (!ALLOWED_STATUSES.includes(resource.status)) addError(errors, "status", "unsupported", "unsupported status");
    if (hasRuntimeObject(resource)) addError(errors, "resource", "runtime_object", "resource must not contain functions or runtime objects");

    return { valid: errors.length === 0, errors: errors };
  }

  function validatePracticeResources(resources, contracts) {
    var errors = [];
    var resourceIds = new Set();
    var surfaceByGroup = new Map();
    if (!Array.isArray(resources)) {
      return { valid: false, errors: [{ field: "resources", code: "invalid", message: "resources must be an array" }] };
    }

    resources.forEach(function (resource, index) {
      var result = validatePracticeResource(resource, contracts);
      result.errors.forEach(function (error) {
        errors.push(Object.assign({ index: index }, error));
      });
      if (resource && resource.resourceId) {
        if (resourceIds.has(resource.resourceId)) addError(errors, "resourceId", "duplicate", "duplicate resourceId " + resource.resourceId);
        resourceIds.add(resource.resourceId);
      }
      if (resource && resource.variantGroupId && resource.surfaceVariantId) {
        var group = resource.variantGroupId;
        if (!surfaceByGroup.has(group)) surfaceByGroup.set(group, new Set());
        if (surfaceByGroup.get(group).has(resource.surfaceVariantId)) addError(errors, "surfaceVariantId", "duplicate_in_group", "duplicate surfaceVariantId in variantGroupId " + group);
        surfaceByGroup.get(group).add(resource.surfaceVariantId);
      }
    });
    return { valid: errors.length === 0, errors: errors };
  }

  function normalizeOptions(options) {
    var raw = options && typeof options === "object" ? options : {};
    var difficultyMin = finiteNumber(raw.difficultyMin);
    var difficultyMax = finiteNumber(raw.difficultyMax);
    return {
      purpose: raw.purpose || null,
      modality: raw.modality || null,
      practiceType: raw.practiceType || null,
      difficultyMin: difficultyMin,
      difficultyMax: difficultyMax,
      hasInvalidDifficultyRange: difficultyMin != null && difficultyMax != null && difficultyMin > difficultyMax,
      targetDifficulty: finiteNumber(raw.targetDifficulty),
      excludeResourceIds: asStringSet(raw.excludeResourceIds),
      excludeSurfaceVariantIds: asStringSet(raw.excludeSurfaceVariantIds),
      activeOnly: raw.activeOnly !== false,
      limit: Number.isInteger(raw.limit) && raw.limit > 0 ? raw.limit : null
    };
  }

  function applyFilters(resources, options) {
    var opts = normalizeOptions(options);
    if (opts.hasInvalidDifficultyRange) return [];
    var filtered = resources.filter(function (resource) {
      if (opts.activeOnly && resource.status !== "active") return false;
      if (opts.purpose && resource.purpose !== opts.purpose) return false;
      if (opts.modality && resource.modality !== opts.modality) return false;
      if (opts.practiceType && resource.practiceType !== opts.practiceType) return false;
      if (opts.difficultyMin != null && resource.difficulty < opts.difficultyMin) return false;
      if (opts.difficultyMax != null && resource.difficulty > opts.difficultyMax) return false;
      if (opts.excludeResourceIds.has(String(resource.resourceId))) return false;
      if (opts.excludeSurfaceVariantIds.has(String(resource.surfaceVariantId))) return false;
      return true;
    });
    filtered = sortResources(filtered, opts);
    if (opts.limit) filtered = filtered.slice(0, opts.limit);
    return filtered.map(clone);
  }

  function sortResources(resources, opts) {
    var options = opts || normalizeOptions({});
    return resources.slice().sort(function (a, b) {
      if ((a.status === "active") !== (b.status === "active")) return a.status === "active" ? -1 : 1;
      if (options.purpose && (a.purpose === options.purpose) !== (b.purpose === options.purpose)) return a.purpose === options.purpose ? -1 : 1;
      if (options.modality && (a.modality === options.modality) !== (b.modality === options.modality)) return a.modality === options.modality ? -1 : 1;
      if (options.practiceType && (a.practiceType === options.practiceType) !== (b.practiceType === options.practiceType)) return a.practiceType === options.practiceType ? -1 : 1;
      if (options.targetDifficulty != null) {
        var da = Math.abs(a.difficulty - options.targetDifficulty);
        var db = Math.abs(b.difficulty - options.targetDifficulty);
        if (da !== db) return da - db;
      }
      return String(a.resourceId).localeCompare(String(b.resourceId));
    });
  }

  function assertSeedResources(resources, contracts) {
    if (resources == null) {
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_missing",
        "Practice resources are required"
      );
    }
    if (!Array.isArray(resources)) {
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_invalid_type",
        "Practice resources must be an array"
      );
    }
    if (resources.length === 0) {
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_empty",
        "Practice resources must not be empty"
      );
    }
    var validation = validatePracticeResources(resources, contracts || null);
    if (!validation.valid) {
      throw PracticeResourceRegistryInitializationError(
        "practice_resource_seed_invalid",
        "Practice resources failed schema validation",
        { validationErrors: validation.errors }
      );
    }
  }

  function createPracticeResourceRegistry(config) {
    var rawConfig = config || {};
    var resources = rawConfig.resources;
    var contractApi = rawConfig.modalityContracts || modalityContracts || loadModalityContracts(root);
    assertSeedResources(resources, contractApi);
    var registry = freezeDeep(resources.map(function (resource) { return clone(resource); }));
    var contentDomain = rawConfig.courseContentDomain || null;

    function getAllResources(options) {
      return applyFilters(registry, options);
    }

    function getResourceById(resourceId) {
      var found = registry.find(function (resource) { return resource.resourceId === resourceId; });
      return clone(found || null);
    }

    function getResourcesByKnowledgePoint(knowledgePointId, options) {
      if (!knowledgePointId) return [];
      return applyFilters(registry.filter(function (resource) {
        return resource.knowledgePointIds.includes(knowledgePointId);
      }), options);
    }

    function getResourcesByModality(modality, options) {
      return applyFilters(registry.filter(function (resource) { return resource.modality === modality; }), options);
    }

    function getResourcesByPracticeType(practiceType, options) {
      return applyFilters(registry.filter(function (resource) { return resource.practiceType === practiceType; }), options);
    }

    function getReinforcementResources(knowledgePointId, options) {
      return getResourcesByKnowledgePoint(knowledgePointId, Object.assign({}, options || {}, { purpose: "reinforcement" }));
    }

    function getReassessmentResources(knowledgePointId, options) {
      return getResourcesByKnowledgePoint(knowledgePointId, Object.assign({}, options || {}, { purpose: "reassessment" }));
    }

    function resolveKnowledgePointIdsFromCandidate(candidate) {
      // Strict priority: an explicit higher-priority field is authoritative even if it has no resources.
      if (!candidate || typeof candidate !== "object") return [];
      if (Array.isArray(candidate.knowledgePointIds) && candidate.knowledgePointIds.length) {
        return candidate.knowledgePointIds.filter(function (id) { return typeof id === "string" && id; });
      }
      if (typeof candidate.knowledgePointId === "string" && candidate.knowledgePointId) {
        return [candidate.knowledgePointId];
      }
      if (typeof candidate.targetId === "string" && candidate.targetId && contentDomain) {
        if (typeof contentDomain.getKnowledgePoint === "function" && contentDomain.getKnowledgePoint(candidate.targetId)) {
          return [candidate.targetId];
        }
        if (typeof contentDomain.resolveTaskContext === "function") {
          var context = contentDomain.resolveTaskContext(candidate.targetId);
          if (context && Array.isArray(context.knowledgePoints) && context.knowledgePoints.length) {
            return context.knowledgePoints.map(function (kp) { return kp.id; }).filter(Boolean);
          }
        }
      }
      return [];
    }

    function resolveResourcesForCandidate(candidate, options) {
      var requestedKnowledgePointIds = Array.from(new Set(resolveKnowledgePointIdsFromCandidate(candidate)));
      if (!requestedKnowledgePointIds.length) {
        return { matched: false, reason: "missing_or_unresolvable_knowledge_point", requestedKnowledgePointIds: [], knowledgePointIds: [], resources: [] };
      }
      var resources = [];
      var matchedKnowledgePointIds = [];
      requestedKnowledgePointIds.forEach(function (knowledgePointId) {
        var matches = getResourcesByKnowledgePoint(knowledgePointId, options);
        if (matches.length) {
          matchedKnowledgePointIds.push(knowledgePointId);
          resources = resources.concat(matches);
        }
      });
      var seen = new Set();
      resources = resources.filter(function (resource) {
        if (seen.has(resource.resourceId)) return false;
        seen.add(resource.resourceId);
        return true;
      });
      resources = applyFilters(resources, options);
      if (!resources.length) {
        return { matched: false, reason: "no_matching_resource", requestedKnowledgePointIds: requestedKnowledgePointIds, knowledgePointIds: [], resources: [] };
      }
      matchedKnowledgePointIds = matchedKnowledgePointIds.filter(function (knowledgePointId) {
        return resources.some(function (resource) {
          return resource.knowledgePointIds.includes(knowledgePointId);
        });
      });
      return {
        matched: true,
        reason: "matched_by_knowledge_point",
        requestedKnowledgePointIds: requestedKnowledgePointIds,
        knowledgePointIds: Array.from(new Set(matchedKnowledgePointIds)),
        resources: resources
      };
    }

    function selectResource(resources, options) {
      var selected = applyFilters(asArray(resources), options);
      return selected.length ? selected[0] : null;
    }

    return {
      PRACTICE_RESOURCE_SCHEMA_VERSION: PRACTICE_RESOURCE_SCHEMA_VERSION,
      PRACTICE_RESOURCE_REGISTRY_VERSION: PRACTICE_RESOURCE_REGISTRY_VERSION,
      createPracticeResourceRegistry: createPracticeResourceRegistry,
      validatePracticeResource: function (resource) { return validatePracticeResource(resource, modalityContracts); },
      validatePracticeResources: function (items) { return validatePracticeResources(items, modalityContracts); },
      getAllResources: getAllResources,
      getResourceById: getResourceById,
      getResourcesByKnowledgePoint: getResourcesByKnowledgePoint,
      getResourcesByModality: getResourcesByModality,
      getResourcesByPracticeType: getResourcesByPracticeType,
      getReinforcementResources: getReinforcementResources,
      getReassessmentResources: getReassessmentResources,
      resolveResourcesForCandidate: resolveResourcesForCandidate,
      selectResource: selectResource
    };
  }

  var root = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
  var modalityContracts = loadModalityContracts(root);
  var resources = loadListeningResources(root).concat(loadVocabularyResources(root), loadGrammarResources(root));
  var domain = loadCourseContentDomain(root);
  var api = createPracticeResourceRegistry({ resources: resources, courseContentDomain: domain, modalityContracts: modalityContracts });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.PracticeResourceRegistry = api;
})();
