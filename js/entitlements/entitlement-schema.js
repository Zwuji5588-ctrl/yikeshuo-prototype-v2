(function () {
  "use strict";

  var ENTITLEMENT_SYSTEM_VERSION = "1.0.0";
  var ENTITLEMENT_TIERS = ["free", "trial", "member", "lifetime"];
  var ENTITLEMENT_FEATURES = [
    "daily_core_lessons",
    "pronunciation_assessment",
    "speaking_practice",
    "phoneme_training",
    "graded_reading",
    "vocabulary_bank",
    "review_training",
    "growth_replay",
    "badge_collection",
    "offline_resources",
  ];
  var ENTITLEMENT_STATUS = ["active", "expired", "canceled", "pending", "grace_period"];
  var PAYMENT_PROVIDERS = ["mock", "wechat_placeholder", "alipay_placeholder", "apple_iap_placeholder"];
  var ORDER_STATUS = ["draft", "pending_payment", "paid", "canceled", "refunded", "failed"];
  var SUBSCRIPTION_STATUS = ["none", "trialing", "active", "expired", "canceled", "lifetime"];
  var FEATURE_LIMIT_TYPES = ["unlimited", "count", "levels", "mode", "boolean"];

  function makeError(path, message) {
    return { path: path, message: message };
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function isString(value) {
    return typeof value === "string";
  }

  function isNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function includes(list, value) {
    return list.indexOf(value) >= 0;
  }

  function requiredString(errors, path, value) {
    if (!isString(value)) errors.push(makeError(path, "must be a string"));
  }

  function requiredNumber(errors, path, value, minimum) {
    if (!isNumber(value)) {
      errors.push(makeError(path, "must be a finite number"));
    } else if (minimum !== undefined && value < minimum) {
      errors.push(makeError(path, "must be at least " + minimum));
    }
  }

  function createDefaultEntitlementState(userId) {
    return {
      version: ENTITLEMENT_SYSTEM_VERSION,
      userId: isString(userId) ? userId : "",
      tier: "free",
      status: "active",
      subscriptionStatus: "none",
      activeUntil: null,
      featureLimits: {},
      orderRecords: [],
      subscriptionRecords: [],
      updatedAt: Date.now(),
    };
  }

  function validateFeatureLimit(limit) {
    var errors = [];
    var path = "limit";
    if (!isPlainObject(limit)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    if (!includes(FEATURE_LIMIT_TYPES, limit.type)) {
      errors.push(makeError(path + ".type", "must be a known feature limit type"));
    }
    if (typeof limit.allowed !== "boolean") {
      errors.push(makeError(path + ".allowed", "must be a boolean"));
    }
    if (limit.type === "count") {
      requiredNumber(errors, path + ".limit", limit.limit, 0);
      if (limit.period !== undefined && !isString(limit.period)) {
        errors.push(makeError(path + ".period", "must be a string"));
      }
    }
    if (limit.type === "levels" && !Array.isArray(limit.values)) {
      errors.push(makeError(path + ".values", "must be an array"));
    }
    if (limit.type === "mode" && !isString(limit.value)) {
      errors.push(makeError(path + ".value", "must be a string"));
    }
    if (limit.type === "boolean" && typeof limit.value !== "boolean") {
      errors.push(makeError(path + ".value", "must be a boolean"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateOrderRecord(order) {
    var errors = [];
    var path = "order";
    if (!isPlainObject(order)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    requiredString(errors, path + ".orderId", order.orderId);
    requiredString(errors, path + ".userId", order.userId);
    if (!includes(PAYMENT_PROVIDERS, order.provider)) {
      errors.push(makeError(path + ".provider", "must be a known payment provider"));
    }
    if (!includes(ORDER_STATUS, order.status)) {
      errors.push(makeError(path + ".status", "must be a known order status"));
    }
    requiredString(errors, path + ".productId", order.productId);
    requiredNumber(errors, path + ".amount", order.amount, 0);
    requiredString(errors, path + ".currency", order.currency);
    requiredNumber(errors, path + ".createdAt", order.createdAt, 0);
    requiredNumber(errors, path + ".updatedAt", order.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateSubscriptionRecord(subscription) {
    var errors = [];
    var path = "subscription";
    if (!isPlainObject(subscription)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    requiredString(errors, path + ".subscriptionId", subscription.subscriptionId);
    requiredString(errors, path + ".userId", subscription.userId);
    if (!includes(PAYMENT_PROVIDERS, subscription.provider)) {
      errors.push(makeError(path + ".provider", "must be a known payment provider"));
    }
    if (!includes(SUBSCRIPTION_STATUS, subscription.status)) {
      errors.push(makeError(path + ".status", "must be a known subscription status"));
    }
    if (!includes(ENTITLEMENT_TIERS, subscription.tier)) {
      errors.push(makeError(path + ".tier", "must be a known entitlement tier"));
    }
    if (subscription.activeFrom !== null && !isNumber(subscription.activeFrom)) {
      errors.push(makeError(path + ".activeFrom", "must be a number or null"));
    }
    if (subscription.activeUntil !== null && !isNumber(subscription.activeUntil)) {
      errors.push(makeError(path + ".activeUntil", "must be a number or null"));
    }
    requiredNumber(errors, path + ".createdAt", subscription.createdAt, 0);
    requiredNumber(errors, path + ".updatedAt", subscription.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateEntitlementState(entitlementState) {
    var errors = [];
    var path = "entitlementState";
    if (!isPlainObject(entitlementState)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    if (entitlementState.version !== ENTITLEMENT_SYSTEM_VERSION) {
      errors.push(makeError(path + ".version", "must be " + ENTITLEMENT_SYSTEM_VERSION));
    }
    requiredString(errors, path + ".userId", entitlementState.userId);
    if (!includes(ENTITLEMENT_TIERS, entitlementState.tier)) {
      errors.push(makeError(path + ".tier", "must be a known entitlement tier"));
    }
    if (!includes(ENTITLEMENT_STATUS, entitlementState.status)) {
      errors.push(makeError(path + ".status", "must be a known entitlement status"));
    }
    if (!includes(SUBSCRIPTION_STATUS, entitlementState.subscriptionStatus)) {
      errors.push(makeError(path + ".subscriptionStatus", "must be a known subscription status"));
    }
    if (entitlementState.activeUntil !== null && !isNumber(entitlementState.activeUntil)) {
      errors.push(makeError(path + ".activeUntil", "must be a number or null"));
    }
    if (!isPlainObject(entitlementState.featureLimits)) {
      errors.push(makeError(path + ".featureLimits", "must be an object"));
    } else {
      Object.keys(entitlementState.featureLimits).forEach(function (feature) {
        if (!includes(ENTITLEMENT_FEATURES, feature)) {
          errors.push(makeError(path + ".featureLimits." + feature, "must target a known entitlement feature"));
          return;
        }
        validateFeatureLimit(entitlementState.featureLimits[feature]).errors.forEach(function (error) {
          errors.push(makeError(path + ".featureLimits." + feature + "." + error.path, error.message));
        });
      });
    }
    if (!Array.isArray(entitlementState.orderRecords)) {
      errors.push(makeError(path + ".orderRecords", "must be an array"));
    } else {
      entitlementState.orderRecords.forEach(function (order, index) {
        validateOrderRecord(order).errors.forEach(function (error) {
          errors.push(makeError(path + ".orderRecords[" + index + "]." + error.path, error.message));
        });
      });
    }
    if (!Array.isArray(entitlementState.subscriptionRecords)) {
      errors.push(makeError(path + ".subscriptionRecords", "must be an array"));
    } else {
      entitlementState.subscriptionRecords.forEach(function (subscription, index) {
        validateSubscriptionRecord(subscription).errors.forEach(function (error) {
          errors.push(makeError(path + ".subscriptionRecords[" + index + "]." + error.path, error.message));
        });
      });
    }
    requiredNumber(errors, path + ".updatedAt", entitlementState.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateEntitlementCheckResult(result) {
    var errors = [];
    var path = "result";
    if (!isPlainObject(result)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    requiredString(errors, path + ".userId", result.userId);
    if (!includes(ENTITLEMENT_FEATURES, result.feature)) {
      errors.push(makeError(path + ".feature", "must be a known entitlement feature"));
    }
    if (typeof result.allowed !== "boolean") errors.push(makeError(path + ".allowed", "must be a boolean"));
    if (!includes(ENTITLEMENT_TIERS, result.tier)) errors.push(makeError(path + ".tier", "must be a known entitlement tier"));
    requiredString(errors, path + ".reason", result.reason);
    if (!isPlainObject(result.usage)) errors.push(makeError(path + ".usage", "must be an object"));
    if (result.remaining !== null && !isNumber(result.remaining)) {
      errors.push(makeError(path + ".remaining", "must be a number or null"));
    }
    requiredNumber(errors, path + ".checkedAt", result.checkedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    ENTITLEMENT_SYSTEM_VERSION: ENTITLEMENT_SYSTEM_VERSION,
    ENTITLEMENT_TIERS: ENTITLEMENT_TIERS,
    ENTITLEMENT_FEATURES: ENTITLEMENT_FEATURES,
    ENTITLEMENT_STATUS: ENTITLEMENT_STATUS,
    PAYMENT_PROVIDERS: PAYMENT_PROVIDERS,
    ORDER_STATUS: ORDER_STATUS,
    SUBSCRIPTION_STATUS: SUBSCRIPTION_STATUS,
    createDefaultEntitlementState: createDefaultEntitlementState,
    validateEntitlementState: validateEntitlementState,
    validateFeatureLimit: validateFeatureLimit,
    validateEntitlementCheckResult: validateEntitlementCheckResult,
    validateOrderRecord: validateOrderRecord,
    validateSubscriptionRecord: validateSubscriptionRecord,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.EntitlementSchema = api;
})();
