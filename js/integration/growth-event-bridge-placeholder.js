(function () {
  "use strict";

  var BRIDGE_TYPE = "growth_event_bridge_placeholder";
  var BRIDGE_NAME = "GrowthEventBridgePlaceholder";
  var bridgeCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return value === null || value === undefined ? value : JSON.parse(JSON.stringify(value));
  }

  function createGrowthEventBridgePlaceholder() {
    function createGrowthBridgeResult(input) {
      var value = isPlainObject(input) ? input : {};
      var sourceEvent = isPlainObject(value.sourceEvent) ? clone(value.sourceEvent) : {};
      var xpDelta = typeof value.xpDelta === "number" && isFinite(value.xpDelta) ? value.xpDelta : 0;
      bridgeCounter += 1;
      return Promise.resolve({
        bridgeId: "growth_bridge_" + Date.now() + "_" + bridgeCounter,
        bridgeType: BRIDGE_TYPE,
        status: "placeholder",
        sourceEventId: sourceEvent.eventId || "",
        growthEvent: {
          type: value.growthEventType || "",
          sourceSystem: sourceEvent.sourceSystem || "",
          sourceId: sourceEvent.sourceId || "",
          xpDelta: xpDelta,
          rewards: Array.isArray(value.rewards) ? clone(value.rewards) : [],
          metadata: {
            integrationFlowType: sourceEvent.flowType || "",
            integrationPayload: clone(sourceEvent.payload || {}),
            rewardResolution: "pending_growth_rules",
          },
        },
        createdAt: Date.now(),
      });
    }

    function mapEvent(event, growthEventType) {
      var payload = event && isPlainObject(event.payload) ? event.payload : {};
      return createGrowthBridgeResult({
        sourceEvent: event,
        growthEventType: growthEventType,
        xpDelta: typeof payload.xpDelta === "number" ? payload.xpDelta : 0,
        rewards: Array.isArray(payload.rewards) ? payload.rewards : [],
      });
    }

    function mapLessonCompletedToGrowthEvent(event) {
      return mapEvent(event, "lesson_completed");
    }

    function mapReviewCompletedToGrowthEvent(event) {
      return mapEvent(event, "review_completed");
    }

    function mapCheckInCompletedToGrowthEvent(event) {
      return mapEvent(event, "check_in_completed");
    }

    function mapStageCompletedToGrowthEvent(event) {
      return mapEvent(event, "stage_completed");
    }

    function mapPronunciationImprovedToGrowthEvent(event) {
      return mapEvent(event, "pronunciation_improved");
    }

    return {
      bridgeType: BRIDGE_TYPE,
      bridgeName: BRIDGE_NAME,
      mapLessonCompletedToGrowthEvent: mapLessonCompletedToGrowthEvent,
      mapReviewCompletedToGrowthEvent: mapReviewCompletedToGrowthEvent,
      mapCheckInCompletedToGrowthEvent: mapCheckInCompletedToGrowthEvent,
      mapStageCompletedToGrowthEvent: mapStageCompletedToGrowthEvent,
      mapPronunciationImprovedToGrowthEvent: mapPronunciationImprovedToGrowthEvent,
      createGrowthBridgeResult: createGrowthBridgeResult,
    };
  }

  var api = { createGrowthEventBridgePlaceholder: createGrowthEventBridgePlaceholder };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GrowthEventBridgePlaceholder = api;
})();
