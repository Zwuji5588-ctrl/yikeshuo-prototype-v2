(function () {
  "use strict";

  function unlimited() {
    return { type: "unlimited", allowed: true };
  }

  function count(limit, period, unit) {
    return { type: "count", allowed: true, limit: limit, period: period || "total", unit: unit || "uses" };
  }

  function levels(values) {
    return { type: "levels", allowed: true, values: values.slice() };
  }

  function mode(value, allowed) {
    return { type: "mode", allowed: allowed !== false, value: value };
  }

  function enabled(value) {
    return { type: "boolean", allowed: value === true, value: value === true };
  }

  var freeRules = {
    daily_core_lessons: unlimited(),
    pronunciation_assessment: count(5, "day", "assessments"),
    speaking_practice: count(3, "total", "scenes"),
    phoneme_training: count(12, "total", "phonemes"),
    graded_reading: levels(["L1", "L2"]),
    vocabulary_bank: count(500, "total", "words"),
    review_training: mode("basic"),
    growth_replay: enabled(false),
    badge_collection: mode("basic"),
    offline_resources: enabled(false),
  };

  var memberRules = {
    daily_core_lessons: unlimited(),
    pronunciation_assessment: count(50, "day", "assessments"),
    speaking_practice: unlimited(),
    phoneme_training: count(48, "total", "phonemes"),
    graded_reading: mode("all_levels_placeholder"),
    vocabulary_bank: unlimited(),
    review_training: mode("full"),
    growth_replay: enabled(true),
    badge_collection: mode("full"),
    offline_resources: mode("placeholder"),
  };

  var trialRules = {
    daily_core_lessons: unlimited(),
    pronunciation_assessment: count(50, "day", "assessments"),
    speaking_practice: unlimited(),
    phoneme_training: count(48, "total", "phonemes"),
    graded_reading: mode("all_levels_placeholder"),
    vocabulary_bank: unlimited(),
    review_training: mode("full"),
    growth_replay: enabled(true),
    badge_collection: mode("full"),
    offline_resources: mode("placeholder"),
  };

  function clone(value) {
    return value === null || value === undefined ? value : JSON.parse(JSON.stringify(value));
  }

  var tierRules = {
    free: freeRules,
    trial: trialRules,
    member: memberRules,
    lifetime: clone(memberRules),
  };

  function getTierRule(tier) {
    return tierRules[tier] ? clone(tierRules[tier]) : null;
  }

  function getFeatureRule(tier, feature) {
    return tierRules[tier] && tierRules[tier][feature] ? clone(tierRules[tier][feature]) : null;
  }

  function isFeatureAllowedForTier(tier, feature) {
    var rule = getFeatureRule(tier, feature);
    return !!rule && rule.allowed === true;
  }

  function getDefaultLimitForFeature(tier, feature) {
    var rule = getFeatureRule(tier, feature);
    if (!rule) return null;
    if (rule.type === "count") return rule.limit;
    if (rule.type === "levels") return clone(rule.values);
    if (rule.type === "mode" || rule.type === "boolean") return rule.value;
    return null;
  }

  function normalizeUsage(usage) {
    var value = usage && typeof usage === "object" ? usage : {};
    return {
      usedToday: typeof value.usedToday === "number" ? Math.max(0, value.usedToday) : 0,
      usedTotal: typeof value.usedTotal === "number" ? Math.max(0, value.usedTotal) : 0,
    };
  }

  function createEntitlementCheckResult(input) {
    var options = input && typeof input === "object" ? input : {};
    var state = options.entitlementState && typeof options.entitlementState === "object"
      ? options.entitlementState
      : { userId: options.userId || "", tier: "free", status: "expired", activeUntil: null, featureLimits: {} };
    var feature = options.feature || "";
    var usage = normalizeUsage(options.usage);
    var rule = getFeatureRule(state.tier, feature);
    var override = state.featureLimits && state.featureLimits[feature];
    if (override && typeof override === "object") rule = clone(override);

    var allowed = !!rule && rule.allowed === true;
    var reason = allowed ? "allowed" : "feature_disabled";
    var limit = getDefaultLimitForFeature(state.tier, feature);
    var remaining = null;

    if (override && typeof override === "object") {
      if (override.type === "count") limit = override.limit;
      else if (override.type === "levels") limit = clone(override.values);
      else if (override.type === "mode" || override.type === "boolean") limit = override.value;
      else limit = null;
    }

    if (!rule) reason = "unknown_feature";
    if (state.status !== "active" && state.status !== "grace_period") {
      allowed = false;
      reason = "entitlement_inactive";
    }
    if (state.tier === "trial" && typeof state.activeUntil === "number" && state.activeUntil <= Date.now()) {
      allowed = false;
      reason = "trial_expired";
    }
    if (allowed && rule.type === "count") {
      var used = rule.period === "day" ? usage.usedToday : usage.usedTotal;
      remaining = Math.max(0, rule.limit - used);
      if (used >= rule.limit) {
        allowed = false;
        reason = "limit_reached";
      }
    }

    return {
      userId: state.userId || options.userId || "",
      feature: feature,
      allowed: allowed,
      tier: state.tier || "free",
      reason: reason,
      limit: limit,
      usage: usage,
      remaining: remaining,
      checkedAt: Date.now(),
    };
  }

  var entitlementRulesV1 = {
    version: "1.0.0",
    tierRules: tierRules,
    getTierRule: getTierRule,
    getFeatureRule: getFeatureRule,
    isFeatureAllowedForTier: isFeatureAllowedForTier,
    getDefaultLimitForFeature: getDefaultLimitForFeature,
    createEntitlementCheckResult: createEntitlementCheckResult,
  };

  var api = {
    entitlementRulesV1: entitlementRulesV1,
    getTierRule: getTierRule,
    getFeatureRule: getFeatureRule,
    isFeatureAllowedForTier: isFeatureAllowedForTier,
    getDefaultLimitForFeature: getDefaultLimitForFeature,
    createEntitlementCheckResult: createEntitlementCheckResult,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.EntitlementRulesV1 = api;
})();
