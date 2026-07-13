(function () {
  "use strict";

  var GATE_TYPE = "entitlement_gate_placeholder";
  var GATE_NAME = "EntitlementGatePlaceholder";
  var checkCounter = 0;

  var FEATURE_SYSTEM_MAP = {
    pronunciation_assessment: "speech_capability",
    speaking_practice: "speech_capability",
    graded_reading: "course_content",
    vocabulary_bank: "user_data",
    growth_replay: "growth_motivation",
    badge_collection: "growth_motivation",
    offline_resources: "content_resource",
  };

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return value === null || value === undefined ? value : JSON.parse(JSON.stringify(value));
  }

  function createEntitlementGatePlaceholder() {
    function mapFeatureToSystem(feature) {
      return Promise.resolve(FEATURE_SYSTEM_MAP[feature] || null);
    }

    async function createGateCheck(input) {
      var value = isPlainObject(input) ? input : {};
      checkCounter += 1;
      return {
        checkId: "entitlement_gate_check_" + Date.now() + "_" + checkCounter,
        userId: value.userId || "",
        feature: value.feature || "",
        sourceSystem: value.sourceSystem || "learning_decision",
        sourceId: value.sourceId || "",
        targetSystem: await mapFeatureToSystem(value.feature),
        usage: isPlainObject(value.usage) ? clone(value.usage) : {},
        status: "placeholder",
        createdAt: Date.now(),
      };
    }

    function resultFromCheck(check, allowed, reason) {
      var value = isPlainObject(check) ? check : {};
      return {
        checkId: value.checkId || "",
        userId: value.userId || "",
        feature: value.feature || "",
        sourceSystem: value.sourceSystem || "",
        sourceId: value.sourceId || "",
        targetSystem: value.targetSystem || null,
        allowed: allowed,
        reason: reason,
        status: "placeholder",
        checkedAt: Date.now(),
      };
    }

    function createAllowedResult(check) {
      return Promise.resolve(resultFromCheck(check, true, "allowed_placeholder"));
    }

    function createBlockedResult(check, reason) {
      return Promise.resolve(resultFromCheck(check, false, reason || "blocked_placeholder"));
    }

    return {
      gateType: GATE_TYPE,
      gateName: GATE_NAME,
      createGateCheck: createGateCheck,
      createAllowedResult: createAllowedResult,
      createBlockedResult: createBlockedResult,
      mapFeatureToSystem: mapFeatureToSystem,
    };
  }

  var api = { createEntitlementGatePlaceholder: createEntitlementGatePlaceholder };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.EntitlementGatePlaceholder = api;
})();
