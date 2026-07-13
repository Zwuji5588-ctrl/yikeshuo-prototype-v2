(function () {
  "use strict";

  var STORE_TYPE = "mock_entitlement_memory";
  var STORE_NAME = "MockEntitlementStore";
  var recordCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    if (value === null || value === undefined) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function loadSchema() {
    return typeof require !== "undefined"
      ? require("./entitlement-schema.js")
      : (typeof window !== "undefined" ? window.EntitlementSchema : null);
  }

  function nextRecordId(prefix) {
    recordCounter += 1;
    return prefix + "_" + Date.now() + "_" + recordCounter;
  }

  function createMockEntitlementStore(options) {
    var opts = isPlainObject(options) ? options : {};
    var storage = new Map();

    if (Array.isArray(opts.initialStates)) {
      opts.initialStates.forEach(function (state) {
        if (isPlainObject(state) && typeof state.userId === "string") storage.set(state.userId, clone(state));
      });
    }

    function getInternal(userId) {
      return storage.get(userId) || null;
    }

    function touch(state) {
      state.updatedAt = Date.now();
    }

    function createEntitlementState(userId) {
      return new Promise(function (resolve) {
        var existing = getInternal(userId);
        if (existing) {
          resolve(clone(existing));
          return;
        }
        var state = loadSchema().createDefaultEntitlementState(userId);
        storage.set(userId, state);
        resolve(clone(state));
      });
    }

    function getEntitlementState(userId) {
      return Promise.resolve(clone(getInternal(userId)));
    }

    function saveEntitlementState(entitlementState) {
      return new Promise(function (resolve) {
        if (!isPlainObject(entitlementState) || typeof entitlementState.userId !== "string") {
          resolve(null);
          return;
        }
        var state = clone(entitlementState);
        touch(state);
        storage.set(state.userId, state);
        resolve(clone(state));
      });
    }

    function applyPatch(target, patch) {
      var safePatch = isPlainObject(patch) ? patch : {};
      Object.keys(safePatch).forEach(function (key) {
        target[key] = clone(safePatch[key]);
      });
    }

    function updateTier(userId, tier, patch) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        state.tier = tier;
        applyPatch(state, patch);
        touch(state);
        resolve(clone(state));
      });
    }

    function updateStatus(userId, status, patch) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        state.status = status;
        applyPatch(state, patch);
        touch(state);
        resolve(clone(state));
      });
    }

    function updateFeatureLimits(userId, featureLimits) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        state.featureLimits = isPlainObject(featureLimits) ? clone(featureLimits) : {};
        touch(state);
        resolve(clone(state.featureLimits));
      });
    }

    function addOrderRecord(userId, order) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var now = Date.now();
        var record = isPlainObject(order) ? clone(order) : {};
        if (!record.orderId) record.orderId = nextRecordId("order_placeholder");
        record.userId = userId;
        if (!record.provider) record.provider = "mock";
        if (!record.status) record.status = "draft";
        if (!record.productId) record.productId = "";
        if (typeof record.amount !== "number") record.amount = 0;
        if (!record.currency) record.currency = "CNY";
        if (typeof record.createdAt !== "number") record.createdAt = now;
        record.updatedAt = now;
        state.orderRecords.push(record);
        touch(state);
        resolve(clone(record));
      });
    }

    function addSubscriptionRecord(userId, subscription) {
      return new Promise(function (resolve) {
        var state = getInternal(userId);
        if (!state) {
          resolve(null);
          return;
        }
        var now = Date.now();
        var record = isPlainObject(subscription) ? clone(subscription) : {};
        if (!record.subscriptionId) record.subscriptionId = nextRecordId("subscription_placeholder");
        record.userId = userId;
        if (!record.provider) record.provider = "mock";
        if (!record.status) record.status = "none";
        if (!record.tier) record.tier = state.tier;
        if (record.activeFrom === undefined) record.activeFrom = null;
        if (record.activeUntil === undefined) record.activeUntil = null;
        if (typeof record.createdAt !== "number") record.createdAt = now;
        record.updatedAt = now;
        state.subscriptionRecords.push(record);
        touch(state);
        resolve(clone(record));
      });
    }

    function clearEntitlementState(userId) {
      return Promise.resolve(storage.delete(userId));
    }

    return {
      storeType: STORE_TYPE,
      storeName: STORE_NAME,
      createEntitlementState: createEntitlementState,
      getEntitlementState: getEntitlementState,
      saveEntitlementState: saveEntitlementState,
      updateTier: updateTier,
      updateStatus: updateStatus,
      updateFeatureLimits: updateFeatureLimits,
      addOrderRecord: addOrderRecord,
      addSubscriptionRecord: addSubscriptionRecord,
      clearEntitlementState: clearEntitlementState,
    };
  }

  var api = {
    createMockEntitlementStore: createMockEntitlementStore,
    STORE_TYPE: STORE_TYPE,
    STORE_NAME: STORE_NAME,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MockEntitlementStore = api;
})();
