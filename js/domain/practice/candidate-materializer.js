(function () {
  "use strict";

  var CANDIDATE_MATERIALIZER_VERSION = "candidate-materializer-v1";
  var SUPPORTED_PURPOSES = Object.freeze(["reinforcement", "reassessment"]);
  var REINFORCEMENT_SOURCE_TYPES = Object.freeze({
    weak_chunk: "reinforcement"
  });

  // legacy PracticeEngine runtime remains active; materialized sessions are not yet wired into live UI.

  function CandidateMaterializerInitializationError(code, message) {
    var error = new Error(message);
    error.name = "CandidateMaterializerInitializationError";
    error.code = code;
    return error;
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function asStringArray(values) {
    return asArray(values).filter(function (value) {
      return typeof value === "string" && value;
    });
  }

  function isPlainObject(value) {
    if (!value || Object.prototype.toString.call(value) !== "[object Object]") return false;
    var prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }

  function normalizePurpose(value) {
    return SUPPORTED_PURPOSES.indexOf(value) !== -1 ? value : null;
  }

  function hasOwn(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }

  function encodeIdPart(value) {
    return encodeURIComponent(value == null ? "" : String(value));
  }

  function stableKnowledgePointKey(values) {
    return Array.from(new Set(asStringArray(values))).sort().join("+");
  }

  function buildStableCandidateKey(candidate, matchedKnowledgePointIds) {
    if (getCandidateId(candidate)) return getCandidateId(candidate);
    if (candidate && typeof candidate.id === "string" && candidate.id) return candidate.id;
    if (candidate && typeof candidate.targetId === "string" && candidate.targetId) return candidate.targetId;
    return stableKnowledgePointKey(matchedKnowledgePointIds) || "none";
  }

  function getCandidateId(candidate) {
    if (!candidate || typeof candidate !== "object") return null;
    if (typeof candidate.candidateId === "string" && candidate.candidateId) return candidate.candidateId;
    if (typeof candidate.id === "string" && candidate.id) return candidate.id;
    return null;
  }

  function buildCandidateRef(candidate) {
    var source = candidate && typeof candidate === "object" ? candidate : {};
    return {
      candidateId: getCandidateId(source),
      sourceType: source.sourceType || null,
      targetId: source.targetId || null,
      lessonId: source.lessonId || null,
      priority: typeof source.priority === "number" ? source.priority : null
    };
  }

  function mergeExclusions(options) {
    var raw = options && typeof options === "object" ? options : {};
    return {
      excludeResourceIds: Array.from(new Set(asStringArray(raw.excludeResourceIds).concat(asStringArray(raw.usedResourceIds)))),
      excludeSurfaceVariantIds: Array.from(new Set(asStringArray(raw.excludeSurfaceVariantIds).concat(asStringArray(raw.usedSurfaceVariantIds))))
    };
  }

  function validateCandidate(candidate) {
    var errors = [];
    if (!isPlainObject(candidate)) {
      errors.push({ field: "candidate", code: "invalid_candidate", message: "candidate must be a plain object" });
    }
    if (candidate && typeof candidate === "object" && hasRuntimeObject(candidate, new Set())) {
      errors.push({ field: "candidate", code: "runtime_object", message: "candidate must not contain functions or runtime objects" });
    }
    return { valid: errors.length === 0, errors: errors };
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

  function readExplicitPurpose(source, fieldName) {
    if (!source || !hasOwn(source, fieldName)) return { present: false };
    var suppliedValue = source[fieldName];
    if (suppliedValue == null) return { present: false };
    var purpose = normalizePurpose(suppliedValue);
    if (purpose) return { present: true, resolved: true, purpose: purpose };
    return { present: true, resolved: false, purpose: null, suppliedValue: suppliedValue };
  }

  function resolveCandidatePurpose(candidate, options) {
    var rawOptions = isPlainObject(options) ? options : {};
    var optionPurpose = readExplicitPurpose(rawOptions, "purpose");
    if (optionPurpose.present) {
      return optionPurpose.resolved
        ? { resolved: true, purpose: optionPurpose.purpose, source: "options.purpose" }
        : { resolved: false, purpose: null, reason: "unsupported_explicit_purpose", source: "options.purpose", suppliedValue: optionPurpose.suppliedValue };
    }
    if (!isPlainObject(candidate)) return { resolved: false, purpose: null, reason: "missing_or_unsupported_purpose", source: null };

    var directPurpose = readExplicitPurpose(candidate, "purpose");
    if (directPurpose.present) {
      return directPurpose.resolved
        ? { resolved: true, purpose: directPurpose.purpose, source: "candidate.purpose" }
        : { resolved: false, purpose: null, reason: "unsupported_explicit_purpose", source: "candidate.purpose", suppliedValue: directPurpose.suppliedValue };
    }

    var practicePurpose = readExplicitPurpose(candidate, "practicePurpose");
    if (practicePurpose.present) {
      return practicePurpose.resolved
        ? { resolved: true, purpose: practicePurpose.purpose, source: "candidate.practicePurpose" }
        : { resolved: false, purpose: null, reason: "unsupported_explicit_purpose", source: "candidate.practicePurpose", suppliedValue: practicePurpose.suppliedValue };
    }

    var metadata = isPlainObject(candidate.metadata) ? candidate.metadata : {};
    var metadataPracticePurpose = readExplicitPurpose(metadata, "practicePurpose");
    if (metadataPracticePurpose.present) {
      return metadataPracticePurpose.resolved
        ? { resolved: true, purpose: metadataPracticePurpose.purpose, source: "candidate.metadata.practicePurpose" }
        : { resolved: false, purpose: null, reason: "unsupported_explicit_purpose", source: "candidate.metadata.practicePurpose", suppliedValue: metadataPracticePurpose.suppliedValue };
    }

    var metadataPurpose = readExplicitPurpose(metadata, "purpose");
    if (metadataPurpose.present) {
      return metadataPurpose.resolved
        ? { resolved: true, purpose: metadataPurpose.purpose, source: "candidate.metadata.purpose" }
        : { resolved: false, purpose: null, reason: "unsupported_explicit_purpose", source: "candidate.metadata.purpose", suppliedValue: metadataPurpose.suppliedValue };
    }

    if (REINFORCEMENT_SOURCE_TYPES[candidate.sourceType]) {
      return { resolved: true, purpose: REINFORCEMENT_SOURCE_TYPES[candidate.sourceType], source: "sourceType" };
    }
    return { resolved: false, purpose: null, reason: "missing_or_unsupported_purpose", source: "sourceType" };
  }

  function createBlueprint(candidate, purpose, materializationId, resource) {
    return {
      taskTemplateId: "practice-task-template:" + materializationId,
      schemaVersion: 1,
      taskVersion: "practice-task-blueprint-v1",
      resourceId: resource.resourceId,
      contentVersion: resource.contentVersion,
      targetId: resource.targetId || null,
      targetKind: resource.targetKind || null,
      candidateId: getCandidateId(candidate),
      materializationId: materializationId,
      purpose: purpose,
      modality: resource.modality,
      practiceType: resource.practiceType,
      knowledgePointIds: clone(resource.knowledgePointIds || []),
      sourceLessonIds: clone(resource.sourceLessonIds || []),
      sourceTaskIds: clone(resource.sourceTaskIds || []),
      targetText: resource.targetText,
      prompt: resource.prompt,
      instruction: resource.instruction,
      options: clone(resource.options || []),
      correctAnswer: resource.correctAnswer,
      difficulty: resource.difficulty,
      estimatedSeconds: resource.estimatedSeconds,
      evidenceRule: clone(resource.evidenceRule),
      completionRule: clone(resource.completionRule),
      scorable: resource.scorable,
      reassessmentEligible: resource.reassessmentEligible,
      variantGroupId: resource.variantGroupId,
      surfaceVariantId: resource.surfaceVariantId,
      status: "ready"
    };
  }

  function createFailure(candidate, reason, purpose, resourceResolution) {
    var resolution = resourceResolution || {};
    return {
      materialized: false,
      reason: reason,
      materializationId: null,
      candidateRef: buildCandidateRef(candidate),
      purpose: purpose || null,
      requestedKnowledgePointIds: clone(resolution.requestedKnowledgePointIds || []),
      knowledgePointIds: [],
      selectedResourceId: null,
      selectedSurfaceVariantId: null,
      taskBlueprint: null
    };
  }

  function createCandidateMaterializer(config) {
    var registry = config && config.practiceResourceRegistry;
    var modalityContracts = config && config.practiceModalityContracts;
    if (!registry) {
      throw CandidateMaterializerInitializationError(
        "candidate_materializer_registry_missing",
        "practiceResourceRegistry is required"
      );
    }
    if (!modalityContracts || typeof modalityContracts.getPracticeModalityContract !== "function") {
      modalityContracts = loadModalityContracts(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null));
    }
    if (typeof registry.resolveResourcesForCandidate !== "function" || typeof registry.selectResource !== "function") {
      throw CandidateMaterializerInitializationError(
        "candidate_materializer_registry_invalid",
        "practiceResourceRegistry must expose resolveResourcesForCandidate and selectResource"
      );
    }

    function materializeCandidate(candidate, options) {
      var validation = validateCandidate(candidate);
      if (!validation.valid) return createFailure(candidate, "invalid_candidate", null, null);

      var purposeResult = resolveCandidatePurpose(candidate, options);
      if (!purposeResult.resolved) return createFailure(candidate, "missing_or_unsupported_purpose", null, null);
      var purpose = purposeResult.purpose;

      var exclusions = mergeExclusions(options);
      var registryOptions = Object.assign({}, options || {}, exclusions, {
        purpose: purpose,
        modality: options && options.modality,
        practiceType: options && options.practiceType
      });
      var resourceResolution = registry.resolveResourcesForCandidate(candidate, registryOptions);
      if (!resourceResolution || !resourceResolution.matched) {
        return createFailure(candidate, resourceResolution?.reason || "no_matching_resource", purpose, resourceResolution);
      }

      var resources = asArray(resourceResolution.resources).filter(function (resource) {
        if (!resource || resource.purpose !== purpose) return false;
        if (purpose === "reassessment" && resource.reassessmentEligible !== true) return false;
        if (resource.modality === "vocabulary" && candidate.targetId !== resource.targetId) return false;
        return true;
      });
      if (!resources.length) {
        return createFailure(candidate, "no_matching_resource", purpose, resourceResolution);
      }

      var selected = registry.selectResource(resources, Object.assign({}, options || {}, exclusions, { purpose: purpose }));
      if (!selected) return createFailure(candidate, "resource_selection_failed", purpose, resourceResolution);
      var contract = modalityContracts && modalityContracts.getPracticeModalityContract(selected.modality);
      if (!contract || contract.practiceType !== selected.practiceType ||
          selected.evidenceRule.correct !== contract.correctEvidenceType ||
          selected.evidenceRule.wrong !== contract.wrongEvidenceType) {
        return createFailure(candidate, "unsupported_resource_type", purpose, resourceResolution);
      }

      var stableCandidateKey = buildStableCandidateKey(candidate, resourceResolution.knowledgePointIds);
      var materializationId = [
        "materialization:v1",
        "candidate=" + encodeIdPart(stableCandidateKey),
        "purpose=" + encodeIdPart(purpose),
        "resource=" + encodeIdPart(selected.resourceId)
      ].join(":");
      var blueprint = createBlueprint(candidate, purpose, materializationId, selected);

      return clone({
        materialized: true,
        reason: "materialized",
        materializationId: materializationId,
        candidateRef: buildCandidateRef(candidate),
        purpose: purpose,
        requestedKnowledgePointIds: clone(resourceResolution.requestedKnowledgePointIds || []),
        knowledgePointIds: clone(resourceResolution.knowledgePointIds || []),
        selectedResourceId: selected.resourceId,
        selectedSurfaceVariantId: selected.surfaceVariantId,
        taskBlueprint: blueprint
      });
    }

    return {
      CANDIDATE_MATERIALIZER_VERSION: CANDIDATE_MATERIALIZER_VERSION,
      createCandidateMaterializer: createCandidateMaterializer,
      validateCandidate: validateCandidate,
      resolveCandidatePurpose: resolveCandidatePurpose,
      materializeCandidate: materializeCandidate
    };
  }

  function loadRegistry(root) {
    if (root && root.PracticeResourceRegistry) return root.PracticeResourceRegistry;
    if (typeof require === "function") return require("./practice-resource-registry.js");
    return null;
  }

  function loadModalityContracts(root) {
    if (root && root.PracticeModalityContracts) return root.PracticeModalityContracts;
    if (typeof require === "function") return require("./practice-modality-contracts.js");
    return null;
  }

  var root = typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : null);
  var defaultRegistry = loadRegistry(root);
  var defaultContracts = loadModalityContracts(root);
  var api = createCandidateMaterializer({ practiceResourceRegistry: defaultRegistry, practiceModalityContracts: defaultContracts });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CandidateMaterializer = api;
})();
