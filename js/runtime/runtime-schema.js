(function () {
  "use strict";

  var APP_RUNTIME_VERSION = "1.0.0";
  var RUNTIME_SERVICE_IDS = [
    "course_content",
    "lesson_runner",
    "speech",
    "user_data",
    "content_resource",
    "growth",
    "entitlement",
    "integration_contracts",
    "app_flow_orchestrator",
    "learning_flow_adapter",
    "entitlement_gate",
    "growth_event_bridge",
  ];
  var RUNTIME_STATUS = ["created", "ready", "failed", "disposed"];
  var RUNTIME_ENVIRONMENT_TYPES = ["mock", "local_placeholder", "production_placeholder"];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function includes(list, value) {
    return list.indexOf(value) >= 0;
  }

  function createRuntimeServiceId(serviceId) {
    return "runtime_service_" + String(serviceId || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }

  function validateRuntimeConfig(config) {
    var errors = [];
    var path = "config";
    if (!isPlainObject(config)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!includes(RUNTIME_ENVIRONMENT_TYPES, config.environment)) errors.push(makeError(path + ".environment", "must be a known runtime environment"));
    if (typeof config.userId !== "string") errors.push(makeError(path + ".userId", "must be a string"));
    if (typeof config.enableMockSpeech !== "boolean") errors.push(makeError(path + ".enableMockSpeech", "must be a boolean"));
    if (typeof config.enableMockStores !== "boolean") errors.push(makeError(path + ".enableMockStores", "must be a boolean"));
    if (typeof config.createdAt !== "number" || !isFinite(config.createdAt)) errors.push(makeError(path + ".createdAt", "must be a finite number"));
    return { valid: errors.length === 0, errors: errors };
  }

  function validateRuntimeServiceEntry(entry) {
    var errors = [];
    var path = "entry";
    if (!isPlainObject(entry)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!includes(RUNTIME_SERVICE_IDS, entry.serviceId)) errors.push(makeError(path + ".serviceId", "must be a known runtime service id"));
    if (typeof entry.serviceName !== "string" || !entry.serviceName) errors.push(makeError(path + ".serviceName", "must be a non-empty string"));
    if (typeof entry.serviceType !== "string" || !entry.serviceType) errors.push(makeError(path + ".serviceType", "must be a non-empty string"));
    if (!includes(RUNTIME_STATUS, entry.status)) errors.push(makeError(path + ".status", "must be a known runtime status"));
    if (entry.instance === null || entry.instance === undefined || (typeof entry.instance !== "object" && typeof entry.instance !== "function")) {
      errors.push(makeError(path + ".instance", "must contain a service instance"));
    }
    if (typeof entry.createdAt !== "number" || !isFinite(entry.createdAt)) errors.push(makeError(path + ".createdAt", "must be a finite number"));
    return { valid: errors.length === 0, errors: errors };
  }

  function validateRuntimeHealth(health) {
    var errors = [];
    var path = "health";
    if (!isPlainObject(health)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (!includes(RUNTIME_STATUS, health.status)) errors.push(makeError(path + ".status", "must be a known runtime status"));
    if (typeof health.serviceCount !== "number" || health.serviceCount < 0) errors.push(makeError(path + ".serviceCount", "must be a non-negative number"));
    if (!Array.isArray(health.readyServiceIds)) errors.push(makeError(path + ".readyServiceIds", "must be an array"));
    if (!Array.isArray(health.failedServiceIds)) errors.push(makeError(path + ".failedServiceIds", "must be an array"));
    if (typeof health.checkedAt !== "number" || !isFinite(health.checkedAt)) errors.push(makeError(path + ".checkedAt", "must be a finite number"));
    return { valid: errors.length === 0, errors: errors };
  }

  function validateAppRuntime(runtime) {
    var errors = [];
    var path = "runtime";
    if (!isPlainObject(runtime)) return { valid: false, errors: [makeError(path, "must be an object")] };
    if (runtime.runtimeType !== "app_runtime") errors.push(makeError(path + ".runtimeType", "must be app_runtime"));
    if (typeof runtime.runtimeName !== "string" || !runtime.runtimeName) errors.push(makeError(path + ".runtimeName", "must be a non-empty string"));
    if (runtime.version !== APP_RUNTIME_VERSION) errors.push(makeError(path + ".version", "must match APP_RUNTIME_VERSION"));
    if (!includes(RUNTIME_ENVIRONMENT_TYPES, runtime.environment)) errors.push(makeError(path + ".environment", "must be a known runtime environment"));
    errors = errors.concat(validateRuntimeConfig(runtime.config).errors);
    if (!isPlainObject(runtime.registry)) errors.push(makeError(path + ".registry", "must be an object"));
    ["getRuntimeInfo", "getService", "hasService", "listServices", "getHealth", "dispose"].forEach(function (method) {
      if (typeof runtime[method] !== "function") errors.push(makeError(path + "." + method, "must be a function"));
    });
    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    APP_RUNTIME_VERSION: APP_RUNTIME_VERSION,
    RUNTIME_SERVICE_IDS: RUNTIME_SERVICE_IDS,
    RUNTIME_STATUS: RUNTIME_STATUS,
    RUNTIME_ENVIRONMENT_TYPES: RUNTIME_ENVIRONMENT_TYPES,
    createRuntimeServiceId: createRuntimeServiceId,
    validateRuntimeConfig: validateRuntimeConfig,
    validateRuntimeServiceEntry: validateRuntimeServiceEntry,
    validateAppRuntime: validateAppRuntime,
    validateRuntimeHealth: validateRuntimeHealth,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.AppRuntimeSchema = api;
})();
