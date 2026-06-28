(function () {
  "use strict";

  function loadSchema() {
    return typeof require !== "undefined"
      ? require("./runtime-schema.js")
      : (typeof window !== "undefined" ? window.AppRuntimeSchema : null);
  }

  function copyEntry(entry) {
    if (!entry) return null;
    return {
      serviceId: entry.serviceId,
      serviceName: entry.serviceName,
      serviceType: entry.serviceType,
      status: entry.status,
      instance: entry.instance,
      createdAt: entry.createdAt,
    };
  }

  function createRuntimeServiceRegistry() {
    var schema = loadSchema();
    var services = new Map();

    function registerService(entry) {
      var validation = schema.validateRuntimeServiceEntry(entry);
      if (!validation.valid) return { registered: false, validation: validation, entry: null };
      var stored = copyEntry(entry);
      services.set(stored.serviceId, stored);
      return { registered: true, validation: validation, entry: copyEntry(stored) };
    }

    function getService(serviceId) {
      var entry = services.get(serviceId);
      return entry ? entry.instance : null;
    }

    function hasService(serviceId) {
      return services.has(serviceId);
    }

    function listServices() {
      return Array.from(services.values()).map(copyEntry);
    }

    function listServiceIds() {
      return Array.from(services.keys());
    }

    function removeService(serviceId) {
      return services.delete(serviceId);
    }

    function getHealth() {
      var entries = listServices();
      var readyServiceIds = entries.filter(function (entry) { return entry.status === "ready"; }).map(function (entry) { return entry.serviceId; });
      var failedServiceIds = entries.filter(function (entry) { return entry.status === "failed"; }).map(function (entry) { return entry.serviceId; });
      return {
        status: failedServiceIds.length ? "failed" : (entries.length && readyServiceIds.length === entries.length ? "ready" : "created"),
        serviceCount: entries.length,
        readyServiceIds: readyServiceIds,
        failedServiceIds: failedServiceIds,
        checkedAt: Date.now(),
      };
    }

    function clear() {
      services.clear();
      return true;
    }

    return {
      registryType: "runtime_service_registry",
      registryName: "RuntimeServiceRegistry",
      registerService: registerService,
      getService: getService,
      hasService: hasService,
      listServices: listServices,
      listServiceIds: listServiceIds,
      removeService: removeService,
      getHealth: getHealth,
      clear: clear,
    };
  }

  var api = { createRuntimeServiceRegistry: createRuntimeServiceRegistry };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.RuntimeServiceRegistry = api;
})();
