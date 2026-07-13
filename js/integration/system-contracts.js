(function () {
  "use strict";

  var INTEGRATION_SYSTEM_VERSION = "1.0.0";
  var SYSTEM_IDS = [
    "learning_decision",
    "course_content",
    "seven_step_runner",
    "speech_capability",
    "user_data",
    "content_resource",
    "growth_motivation",
    "entitlement_monetization",
  ];
  var INTEGRATION_FLOW_TYPES = [
    "lesson_start",
    "lesson_step_completed",
    "speech_assessment_completed",
    "lesson_completed",
    "review_completed",
    "check_in_completed",
    "stage_completed",
    "entitlement_checked",
    "user_data_recorded",
    "growth_event_created",
    "resource_requested",
  ];
  var CONTRACT_STATUS = ["placeholder", "active", "deprecated"];
  var INTEGRATION_DIRECTIONS = ["input", "output", "bidirectional"];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function includes(list, value) {
    return list.indexOf(value) >= 0;
  }

  function isString(value) {
    return typeof value === "string";
  }

  function createContractId(fromSystem, toSystem, flowType) {
    function normalize(value) {
      return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    }
    return normalize(fromSystem) + "_to_" + normalize(toSystem) + "_" + normalize(flowType);
  }

  function contract(contractId, fromSystem, toSystem, flowType, inputFields, outputFields, allowedData, forbiddenData, notes) {
    return {
      contractId: contractId,
      fromSystem: fromSystem,
      toSystem: toSystem,
      flowType: flowType,
      direction: "output",
      status: "placeholder",
      inputShape: { required: inputFields.slice() },
      outputShape: { required: outputFields.slice() },
      allowedData: allowedData.slice(),
      forbiddenData: forbiddenData.slice(),
      notes: notes,
    };
  }

  var appSystemContractsV1 = [
    contract(
      "course_content_to_lesson_runner",
      "course_content",
      "seven_step_runner",
      "lesson_start",
      ["userId", "lessonId"],
      ["lesson", "steps"],
      ["lesson metadata", "seven-step content", "resource references"],
      ["learning decision", "long-term user state"],
      "Course content supplies lesson data; the runner owns step progression."
    ),
    contract(
      "lesson_runner_to_speech_capability",
      "seven_step_runner",
      "speech_capability",
      "lesson_step_completed",
      ["userId", "lessonId", "stepId", "targetText"],
      ["speech task request"],
      ["target text", "task type", "step reference"],
      ["course completion decision", "persistent user data"],
      "The runner may request speech capability without delegating course completion."
    ),
    contract(
      "speech_capability_to_learning_decision",
      "speech_capability",
      "learning_decision",
      "speech_assessment_completed",
      ["assessment request", "speech input"],
      ["assessment result"],
      ["recognized text", "score", "feedback"],
      ["recommendation", "reward", "payment state"],
      "Speech results are evidence consumed by the learning decision system."
    ),
    contract(
      "learning_decision_to_user_data",
      "learning_decision",
      "user_data",
      "lesson_completed",
      ["lesson result", "weakness result", "next action"],
      ["user data write request"],
      ["completion status", "weaknesses", "review schedule"],
      ["UI state", "payment credentials"],
      "Learning decisions become persistence requests; User Data does not recompute them."
    ),
    contract(
      "user_data_to_growth_motivation",
      "user_data",
      "growth_motivation",
      "user_data_recorded",
      ["record type", "record id"],
      ["growth event input"],
      ["lesson", "review", "check-in", "stage records"],
      ["raw credentials", "payment details"],
      "Persisted learning facts can be bridged into growth events."
    ),
    contract(
      "entitlement_to_feature_gate",
      "entitlement_monetization",
      "learning_decision",
      "entitlement_checked",
      ["userId", "feature", "usage"],
      ["allowed", "reason", "remaining"],
      ["tier", "feature limit", "usage summary"],
      ["payment secret", "UI mutation", "business execution"],
      "The gate reports access only; the consuming feature decides presentation and control flow."
    ),
    contract(
      "content_resource_to_course_content",
      "content_resource",
      "course_content",
      "resource_requested",
      ["lessonId", "resource type"],
      ["resource references"],
      ["resource id", "status", "path placeholder"],
      ["binary generation", "course completion"],
      "Course content resolves resource references through the resource index."
    ),
    contract(
      "content_resource_to_growth_motivation",
      "content_resource",
      "growth_motivation",
      "resource_requested",
      ["badgeId", "resource type"],
      ["badge resource reference"],
      ["resource id", "badge mapping"],
      ["badge unlock decision", "real image generation"],
      "Growth owns unlock state while Content Resource owns badge resource references."
    ),
    contract(
      "growth_motivation_to_user_data",
      "growth_motivation",
      "user_data",
      "growth_event_created",
      ["growth event", "growth summary"],
      ["user data write request"],
      ["XP", "level", "streak", "badge ids", "achievement progress"],
      ["payment action", "learning recommendation"],
      "Growth output can be persisted later through a dedicated User Data adapter."
    ),
    contract(
      "entitlement_to_user_data",
      "entitlement_monetization",
      "user_data",
      "entitlement_checked",
      ["entitlement state"],
      ["entitlement data write request"],
      ["tier", "status", "subscription status", "feature limits"],
      ["payment credentials", "platform receipt"],
      "Entitlement state may be mirrored to User Data through a future adapter."
    ),
  ];

  function validateSystemContract(value) {
    var errors = [];
    var path = "contract";
    if (!isPlainObject(value)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!isString(value.contractId) || !value.contractId) errors.push(makeError(path + ".contractId", "must be a non-empty string"));
    if (!includes(SYSTEM_IDS, value.fromSystem)) errors.push(makeError(path + ".fromSystem", "must be a known system"));
    if (!includes(SYSTEM_IDS, value.toSystem)) errors.push(makeError(path + ".toSystem", "must be a known system"));
    if (!includes(INTEGRATION_FLOW_TYPES, value.flowType)) errors.push(makeError(path + ".flowType", "must be a known flow type"));
    if (!includes(INTEGRATION_DIRECTIONS, value.direction)) errors.push(makeError(path + ".direction", "must be a known direction"));
    if (!includes(CONTRACT_STATUS, value.status)) errors.push(makeError(path + ".status", "must be a known contract status"));
    if (!isPlainObject(value.inputShape)) errors.push(makeError(path + ".inputShape", "must be an object"));
    if (!isPlainObject(value.outputShape)) errors.push(makeError(path + ".outputShape", "must be an object"));
    if (!Array.isArray(value.allowedData)) errors.push(makeError(path + ".allowedData", "must be an array"));
    if (!Array.isArray(value.forbiddenData)) errors.push(makeError(path + ".forbiddenData", "must be an array"));
    if (!isString(value.notes)) errors.push(makeError(path + ".notes", "must be a string"));
    return { valid: errors.length === 0, errors: errors };
  }

  function validateSystemContracts(contracts) {
    var errors = [];
    if (!Array.isArray(contracts)) return { valid: false, errors: [makeError("contracts", "must be an array")] };
    var seen = {};
    contracts.forEach(function (value, index) {
      validateSystemContract(value).errors.forEach(function (error) {
        errors.push(makeError("contracts[" + index + "]." + error.path, error.message));
      });
      if (value && seen[value.contractId]) errors.push(makeError("contracts[" + index + "].contractId", "must be unique"));
      if (value) seen[value.contractId] = true;
    });
    return { valid: errors.length === 0, errors: errors };
  }

  function validateIntegrationEvent(event) {
    var errors = [];
    var path = "event";
    if (!isPlainObject(event)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!isString(event.eventId) || !event.eventId) errors.push(makeError(path + ".eventId", "must be a non-empty string"));
    if (!includes(INTEGRATION_FLOW_TYPES, event.flowType)) errors.push(makeError(path + ".flowType", "must be a known flow type"));
    if (!includes(SYSTEM_IDS, event.sourceSystem)) errors.push(makeError(path + ".sourceSystem", "must be a known system"));
    if (!includes(SYSTEM_IDS, event.targetSystem)) errors.push(makeError(path + ".targetSystem", "must be a known system"));
    if (!isString(event.sourceId)) errors.push(makeError(path + ".sourceId", "must be a string"));
    if (!isPlainObject(event.payload)) errors.push(makeError(path + ".payload", "must be an object"));
    if (!isPlainObject(event.metadata)) errors.push(makeError(path + ".metadata", "must be an object"));
    if (typeof event.createdAt !== "number" || !isFinite(event.createdAt)) errors.push(makeError(path + ".createdAt", "must be a finite number"));
    return { valid: errors.length === 0, errors: errors };
  }

  function validateFlowPlan(plan) {
    var errors = [];
    var path = "plan";
    if (!isPlainObject(plan)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!isString(plan.planId) || !plan.planId) errors.push(makeError(path + ".planId", "must be a non-empty string"));
    if (!includes(INTEGRATION_FLOW_TYPES, plan.flowType)) errors.push(makeError(path + ".flowType", "must be a known flow type"));
    if (!isString(plan.userId)) errors.push(makeError(path + ".userId", "must be a string"));
    if (!Array.isArray(plan.steps) || plan.steps.length === 0) {
      errors.push(makeError(path + ".steps", "must be a non-empty array"));
    } else {
      plan.steps.forEach(function (step, index) {
        var stepPath = path + ".steps[" + index + "]";
        if (!isPlainObject(step)) errors.push(makeError(stepPath, "must be an object"));
        else {
          if (!isString(step.stepId)) errors.push(makeError(stepPath + ".stepId", "must be a string"));
          if (!includes(SYSTEM_IDS, step.systemId)) errors.push(makeError(stepPath + ".systemId", "must be a known system"));
          if (!isString(step.action)) errors.push(makeError(stepPath + ".action", "must be a string"));
          if (!isPlainObject(step.input)) errors.push(makeError(stepPath + ".input", "must be an object"));
          if (!isPlainObject(step.expectedOutput)) errors.push(makeError(stepPath + ".expectedOutput", "must be an object"));
          if (!includes(CONTRACT_STATUS, step.status)) errors.push(makeError(stepPath + ".status", "must be a known status"));
        }
      });
    }
    if (!includes(CONTRACT_STATUS, plan.status)) errors.push(makeError(path + ".status", "must be a known status"));
    if (typeof plan.createdAt !== "number" || !isFinite(plan.createdAt)) errors.push(makeError(path + ".createdAt", "must be a finite number"));
    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    INTEGRATION_SYSTEM_VERSION: INTEGRATION_SYSTEM_VERSION,
    SYSTEM_IDS: SYSTEM_IDS,
    INTEGRATION_FLOW_TYPES: INTEGRATION_FLOW_TYPES,
    CONTRACT_STATUS: CONTRACT_STATUS,
    INTEGRATION_DIRECTIONS: INTEGRATION_DIRECTIONS,
    appSystemContractsV1: appSystemContractsV1,
    createContractId: createContractId,
    validateSystemContract: validateSystemContract,
    validateSystemContracts: validateSystemContracts,
    validateIntegrationEvent: validateIntegrationEvent,
    validateFlowPlan: validateFlowPlan,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.AppSystemContracts = api;
})();
