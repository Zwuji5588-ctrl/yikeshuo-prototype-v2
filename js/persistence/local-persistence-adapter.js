(function () {
  "use strict";

  var VERSION = "1.0.0";
  var ADAPTER_TYPE = "local_persistence_adapter";
  var SOURCE = "local_persistence_adapter_v1";

  var SUPPORTED_NAMESPACES = [
    "home_learning_state",
    "lesson_completion",
    "practice_activity",
    "reading_progress",
    "vocabulary_review",
    "profile_growth",
    "user_preferences",
    "app_runtime"
  ];

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : (fallback || "");
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && isFinite(value) ? value : (fallback || 0);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function nowISO() {
    try { return new Date().toISOString(); } catch (e) { return ""; }
  }

  function makeId(prefix) {
    return prefix + "-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
  }

  function getSupportedNamespaces() {
    return SUPPORTED_NAMESPACES.slice();
  }

  function getDefaultPersistenceConfig() {
    return {
      driver: "memory",
      enabled: false,
      namespaces: SUPPORTED_NAMESPACES.slice(),
      version: VERSION,
      source: SOURCE
    };
  }

  function createMemoryDriver(initialData) {
    return {
      type: "memory",
      status: "active",
      records: {},
      snapshots: {},
      initialData: isPlainObject(initialData) ? clone(initialData) : {}
    };
  }

  function createLocalStorageDriver(options) {
    var opt = isPlainObject(options) ? options : {};
    var available = (typeof localStorage !== "undefined");
    return {
      type: "localStorage",
      status: available ? "placeholder" : "unavailable",
      prefix: safeString(opt.prefix, "yikeshuo-persistence:"),
      available: available,
      records: {},
      snapshots: {},
      note: "localStorage driver placeholder; not enabled by default; never auto-writes"
    };
  }

  function createIndexedDBDriverPlaceholder(options) {
    var opt = isPlainObject(options) ? options : {};
    var available = (typeof indexedDB !== "undefined");
    return {
      type: "indexedDB",
      status: "placeholder",
      dbName: safeString(opt.dbName, "yikeshuo-persistence"),
      version: safeNumber(opt.version, 1),
      available: available,
      note: "IndexedDB driver placeholder; not implemented in v1; not enabled by default"
    };
  }

  function createPersistenceAdapter(config) {
    var cfg = isPlainObject(config) ? config : getDefaultPersistenceConfig();
    return {
      adapterType: ADAPTER_TYPE,
      version: VERSION,
      driver: safeString(cfg.driver, "memory"),
      status: "mock",
      enabled: cfg.enabled === true,
      namespaces: [],
      records: {},
      snapshots: {},
      summary: { totalRecords: 0, totalSnapshots: 0, enabledNamespaces: 0 },
      source: SOURCE,
      lastUpdatedAt: nowISO()
    };
  }

  function createPersistenceRecord(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("record")),
      key: safeString(value.key, makeId("record")),
      namespace: safeString(value.namespace, "app_runtime"),
      recordType: safeString(value.recordType, "default"),
      payload: isPlainObject(value.payload) ? clone(value.payload) : {},
      status: safeString(value.status, "active"),
      createdAt: safeString(value.createdAt, nowISO()),
      updatedAt: safeString(value.updatedAt, nowISO()),
      source: safeString(value.source, SOURCE)
    };
  }

  function createPersistenceSnapshot(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, makeId("snapshot")),
      namespace: safeString(value.namespace, "app_runtime"),
      snapshotType: safeString(value.snapshotType, "default"),
      payload: isPlainObject(value.payload) ? clone(value.payload) : {},
      recordCount: safeNumber(value.recordCount, 0),
      status: safeString(value.status, "active"),
      createdAt: safeString(value.createdAt, nowISO()),
      source: safeString(value.source, SOURCE)
    };
  }

  function recomputeSummary(adapter) {
    if (!isPlainObject(adapter)) return;
    if (!isPlainObject(adapter.records)) adapter.records = {};
    if (!isPlainObject(adapter.snapshots)) adapter.snapshots = {};
    if (!isPlainObject(adapter.summary)) adapter.summary = {};
    var recordKeys = Object.keys(adapter.records);
    var snapshotKeys = Object.keys(adapter.snapshots);
    var nsSet = {};
    recordKeys.forEach(function (k) {
      var rec = adapter.records[k];
      if (rec && rec.namespace) nsSet[rec.namespace] = true;
    });
    adapter.summary = {
      totalRecords: recordKeys.length,
      totalSnapshots: snapshotKeys.length,
      enabledNamespaces: Object.keys(nsSet).length
    };
  }

  function cloneAdapter(adapter) {
    if (!isPlainObject(adapter)) return createPersistenceAdapter(getDefaultPersistenceConfig());
    var ad = clone(adapter);
    if (!isPlainObject(ad.records)) ad.records = {};
    if (!isPlainObject(ad.snapshots)) ad.snapshots = {};
    if (!isPlainObject(ad.summary)) {
      ad.summary = { totalRecords: 0, totalSnapshots: 0, enabledNamespaces: 0 };
    }
    recomputeSummary(ad);
    return ad;
  }

  function saveRecord(adapter, record) {
    var ad = cloneAdapter(adapter);
    var rec = createPersistenceRecord(record);
    ad.records[rec.key] = rec;
    recomputeSummary(ad);
    ad.lastUpdatedAt = nowISO();
    return ad;
  }

  function loadRecord(adapter, key) {
    if (!isPlainObject(adapter) || !isPlainObject(adapter.records)) return null;
    var k = safeString(key, "");
    if (!k) return null;
    var rec = adapter.records[k];
    return rec ? clone(rec) : null;
  }

  function removeRecord(adapter, key) {
    var ad = cloneAdapter(adapter);
    var k = safeString(key, "");
    if (k && Object.prototype.hasOwnProperty.call(ad.records, k)) {
      delete ad.records[k];
      recomputeSummary(ad);
      ad.lastUpdatedAt = nowISO();
    }
    return ad;
  }

  function listRecords(adapter, namespace) {
    if (!isPlainObject(adapter) || !isPlainObject(adapter.records)) return [];
    var ns = safeString(namespace, "");
    return Object.keys(adapter.records)
      .filter(function (k) { return ns ? adapter.records[k].namespace === ns : true; })
      .map(function (k) { return clone(adapter.records[k]); });
  }

  function saveSnapshot(adapter, snapshot) {
    var ad = cloneAdapter(adapter);
    var snap = createPersistenceSnapshot(snapshot);
    ad.snapshots[snap.namespace] = snap;
    recomputeSummary(ad);
    ad.lastUpdatedAt = nowISO();
    return ad;
  }

  function loadSnapshot(adapter, namespace) {
    if (!isPlainObject(adapter) || !isPlainObject(adapter.snapshots)) return null;
    var ns = safeString(namespace, "");
    if (!ns) return null;
    var snap = adapter.snapshots[ns];
    return snap ? clone(snap) : null;
  }

  function clearNamespace(adapter, namespace) {
    var ad = cloneAdapter(adapter);
    var ns = safeString(namespace, "");
    Object.keys(ad.records).forEach(function (k) {
      if (ad.records[k].namespace === ns) delete ad.records[k];
    });
    if (Object.prototype.hasOwnProperty.call(ad.snapshots, ns)) {
      delete ad.snapshots[ns];
    }
    recomputeSummary(ad);
    ad.lastUpdatedAt = nowISO();
    return ad;
  }

  function exportPersistenceState(adapter) {
    var ad = isPlainObject(adapter) ? adapter : createPersistenceAdapter(getDefaultPersistenceConfig());
    return {
      adapterType: ad.adapterType,
      version: ad.version,
      driver: ad.driver,
      enabled: ad.enabled,
      records: clone(ad.records || {}),
      snapshots: clone(ad.snapshots || {}),
      summary: clone(ad.summary || {}),
      source: ad.source,
      exportedAt: nowISO()
    };
  }

  function importPersistenceState(adapter, data) {
    var ad = cloneAdapter(adapter);
    var value = isPlainObject(data) ? data : {};
    if (isPlainObject(value.records)) ad.records = clone(value.records);
    if (isPlainObject(value.snapshots)) ad.snapshots = clone(value.snapshots);
    recomputeSummary(ad);
    ad.lastUpdatedAt = nowISO();
    return ad;
  }

  function getPersistenceSummary(adapter) {
    if (!isPlainObject(adapter)) {
      return { totalRecords: 0, totalSnapshots: 0, enabledNamespaces: 0 };
    }
    recomputeSummary(adapter);
    return clone(adapter.summary);
  }

  function validatePersistenceConfig(config) {
    if (!isPlainObject(config)) return false;
    if (typeof config.driver !== "string" || !config.driver) return false;
    if (typeof config.enabled !== "boolean") return false;
    return true;
  }

  function validatePersistenceRecord(record) {
    if (!isPlainObject(record)) return false;
    var fields = ["id", "key", "namespace", "recordType", "status", "createdAt", "updatedAt", "source"];
    var ok = fields.every(function (f) { return typeof record[f] === "string" && record[f]; });
    return ok && isPlainObject(record.payload);
  }

  function validatePersistenceSnapshot(snapshot) {
    if (!isPlainObject(snapshot)) return false;
    var fields = ["id", "namespace", "snapshotType", "status", "createdAt", "source"];
    var ok = fields.every(function (f) { return typeof snapshot[f] === "string" && snapshot[f]; });
    return ok && isPlainObject(snapshot.payload) && typeof snapshot.recordCount === "number";
  }

  function validatePersistenceAdapter(adapter) {
    if (!isPlainObject(adapter)) return false;
    if (adapter.adapterType !== ADAPTER_TYPE) return false;
    if (typeof adapter.driver !== "string" || !adapter.driver) return false;
    if (typeof adapter.enabled !== "boolean") return false;
    if (!isPlainObject(adapter.records)) return false;
    if (!isPlainObject(adapter.snapshots)) return false;
    if (!isPlainObject(adapter.summary)) return false;
    if (typeof adapter.source !== "string" || !adapter.source) return false;
    return true;
  }

  var currentAdapter = createPersistenceAdapter(getDefaultPersistenceConfig());

  function getCurrentPersistenceAdapter() {
    return clone(currentAdapter);
  }

  function resetCurrentPersistenceAdapter() {
    currentAdapter = createPersistenceAdapter(getDefaultPersistenceConfig());
    return clone(currentAdapter);
  }

  var api = {
    VERSION: VERSION,
    ADAPTER_TYPE: ADAPTER_TYPE,
    SUPPORTED_NAMESPACES: SUPPORTED_NAMESPACES,
    getSupportedNamespaces: getSupportedNamespaces,
    getDefaultPersistenceConfig: getDefaultPersistenceConfig,
    createMemoryDriver: createMemoryDriver,
    createLocalStorageDriver: createLocalStorageDriver,
    createIndexedDBDriverPlaceholder: createIndexedDBDriverPlaceholder,
    createPersistenceAdapter: createPersistenceAdapter,
    createPersistenceRecord: createPersistenceRecord,
    createPersistenceSnapshot: createPersistenceSnapshot,
    saveRecord: saveRecord,
    loadRecord: loadRecord,
    removeRecord: removeRecord,
    listRecords: listRecords,
    saveSnapshot: saveSnapshot,
    loadSnapshot: loadSnapshot,
    clearNamespace: clearNamespace,
    exportPersistenceState: exportPersistenceState,
    importPersistenceState: importPersistenceState,
    getPersistenceSummary: getPersistenceSummary,
    validatePersistenceConfig: validatePersistenceConfig,
    validatePersistenceRecord: validatePersistenceRecord,
    validatePersistenceSnapshot: validatePersistenceSnapshot,
    validatePersistenceAdapter: validatePersistenceAdapter,
    getCurrentPersistenceAdapter: getCurrentPersistenceAdapter,
    resetCurrentPersistenceAdapter: resetCurrentPersistenceAdapter
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.LocalPersistenceAdapter = api;
})();
