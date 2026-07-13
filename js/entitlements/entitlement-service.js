(function () {
  "use strict";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function loadRules() {
    var api = typeof require !== "undefined"
      ? require("./entitlement-rules-v1.js")
      : (typeof window !== "undefined" ? window.EntitlementRulesV1 : null);
    return api ? api.entitlementRulesV1 : null;
  }

  function loadPaymentAdapter() {
    var api = typeof require !== "undefined"
      ? require("./payment-adapter-placeholder.js")
      : (typeof window !== "undefined" ? window.PaymentAdapterPlaceholder : null);
    return api ? api.createPaymentAdapterPlaceholder() : null;
  }

  function ensureStore(store) {
    var methods = [
      "createEntitlementState", "getEntitlementState", "saveEntitlementState",
      "updateTier", "updateStatus", "updateFeatureLimits", "addOrderRecord",
      "addSubscriptionRecord", "clearEntitlementState",
    ];
    if (!isPlainObject(store)) throw new Error("EntitlementService requires a store object");
    methods.forEach(function (method) {
      if (typeof store[method] !== "function") throw new Error("Store missing " + method + " method");
    });
    return store;
  }

  function ensureRules(rules) {
    if (!isPlainObject(rules) || typeof rules.createEntitlementCheckResult !== "function") {
      throw new Error("EntitlementService requires entitlement rules");
    }
    return rules;
  }

  function ensurePaymentAdapter(adapter) {
    if (!isPlainObject(adapter) || typeof adapter.createOrder !== "function" || typeof adapter.queryOrder !== "function") {
      throw new Error("EntitlementService requires a payment adapter");
    }
    return adapter;
  }

  function createEntitlementService(store, rules, paymentAdapter) {
    var internalStore = ensureStore(store);
    var internalRules = ensureRules(rules || loadRules());
    var internalPaymentAdapter = ensurePaymentAdapter(paymentAdapter || loadPaymentAdapter());

    function getStoreInfo() {
      return {
        storeType: internalStore.storeType,
        storeName: internalStore.storeName,
        rulesVersion: internalRules.version,
        adapterType: internalPaymentAdapter.adapterType,
        paymentProvider: internalPaymentAdapter.provider,
      };
    }

    async function ensureState(userId) {
      var state = await internalStore.getEntitlementState(userId);
      return state || internalStore.createEntitlementState(userId);
    }

    function createEntitlementState(userId) {
      return internalStore.createEntitlementState(userId);
    }

    function getEntitlementState(userId) {
      return internalStore.getEntitlementState(userId);
    }

    function saveEntitlementState(entitlementState) {
      return internalStore.saveEntitlementState(entitlementState);
    }

    async function checkFeatureAccess(userId, feature, usage) {
      var state = await ensureState(userId);
      return internalRules.createEntitlementCheckResult({
        userId: userId,
        entitlementState: state,
        feature: feature,
        usage: usage,
      });
    }

    async function updateTier(userId, tier, patch) {
      await ensureState(userId);
      return internalStore.updateTier(userId, tier, patch);
    }

    async function activateTrial(userId, activeUntil) {
      return updateTier(userId, "trial", {
        status: "active",
        subscriptionStatus: "trialing",
        activeUntil: typeof activeUntil === "number" ? activeUntil : null,
      });
    }

    async function activateMember(userId, activeUntil) {
      return updateTier(userId, "member", {
        status: "active",
        subscriptionStatus: "active",
        activeUntil: typeof activeUntil === "number" ? activeUntil : null,
      });
    }

    async function activateLifetime(userId) {
      return updateTier(userId, "lifetime", {
        status: "active",
        subscriptionStatus: "lifetime",
        activeUntil: null,
      });
    }

    async function expireEntitlement(userId) {
      await ensureState(userId);
      return internalStore.updateStatus(userId, "expired", { subscriptionStatus: "expired" });
    }

    async function addOrder(userId, order) {
      await ensureState(userId);
      return internalStore.addOrderRecord(userId, order);
    }

    async function addSubscription(userId, subscription) {
      await ensureState(userId);
      return internalStore.addSubscriptionRecord(userId, subscription);
    }

    function createPaymentOrder(userId, orderInput) {
      var input = isPlainObject(orderInput) ? Object.assign({}, orderInput) : {};
      input.userId = userId;
      return internalPaymentAdapter.createOrder(input);
    }

    function queryPaymentOrder(orderId) {
      return internalPaymentAdapter.queryOrder(orderId);
    }

    function clearEntitlementState(userId) {
      return internalStore.clearEntitlementState(userId);
    }

    return {
      getStoreInfo: getStoreInfo,
      createEntitlementState: createEntitlementState,
      getEntitlementState: getEntitlementState,
      saveEntitlementState: saveEntitlementState,
      checkFeatureAccess: checkFeatureAccess,
      updateTier: updateTier,
      activateTrial: activateTrial,
      activateMember: activateMember,
      activateLifetime: activateLifetime,
      expireEntitlement: expireEntitlement,
      addOrder: addOrder,
      addSubscription: addSubscription,
      createPaymentOrder: createPaymentOrder,
      queryPaymentOrder: queryPaymentOrder,
      clearEntitlementState: clearEntitlementState,
    };
  }

  var api = { createEntitlementService: createEntitlementService };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.EntitlementService = api;
})();
