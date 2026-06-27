(function () {
  "use strict";

  var serviceEventCounter = 0;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function loadDefaultRules() {
    var moduleApi = typeof require !== "undefined"
      ? require("./growth-rules-v1.js")
      : (typeof window !== "undefined" ? window.GrowthRulesV1 : null);
    return moduleApi ? moduleApi.growthRulesV1 : null;
  }

  function ensureStore(store) {
    var requiredMethods = [
      "createGrowthState", "getGrowthState", "addGrowthEvent", "updateXp",
      "updateLevel", "updateStreak", "unlockBadge", "updateAchievementProgress",
      "getGrowthSummary", "clearGrowthState",
    ];
    if (!isPlainObject(store)) throw new Error("GrowthService requires a store object");
    requiredMethods.forEach(function (method) {
      if (typeof store[method] !== "function") throw new Error("Store missing " + method + " method");
    });
    return store;
  }

  function ensureRules(rules) {
    if (!isPlainObject(rules)) throw new Error("GrowthService requires growth rules");
    if (typeof rules.getXpForEventType !== "function" || typeof rules.getNextLevelProgress !== "function") {
      throw new Error("Growth rules missing required methods");
    }
    return rules;
  }

  function createServiceEventId() {
    serviceEventCounter += 1;
    return "growth_service_event_" + Date.now() + "_" + serviceEventCounter;
  }

  function createGrowthService(store, rules) {
    var internalStore = ensureStore(store);
    var internalRules = ensureRules(rules || loadDefaultRules());

    function getStoreInfo() {
      return {
        storeType: internalStore.storeType,
        storeName: internalStore.storeName,
        rulesVersion: internalRules.version,
      };
    }

    async function ensureState(userId) {
      var state = await internalStore.getGrowthState(userId);
      return state || internalStore.createGrowthState(userId);
    }

    function createGrowthState(userId) {
      return internalStore.createGrowthState(userId);
    }

    function getGrowthState(userId) {
      return internalStore.getGrowthState(userId);
    }

    function buildEvent(userId, type, source, sourceId, xpDelta, metadata, rewards) {
      return {
        eventId: createServiceEventId(),
        userId: userId,
        type: type,
        source: source || "growth_service",
        sourceId: sourceId || "",
        xpDelta: xpDelta,
        rewards: Array.isArray(rewards) ? rewards : [],
        metadata: isPlainObject(metadata) ? metadata : {},
        createdAt: Date.now(),
      };
    }

    async function syncLevel(userId, previousLevelNumber) {
      var state = await internalStore.getGrowthState(userId);
      var progress = internalRules.getNextLevelProgress(state.totalXp);
      var level = await internalStore.updateLevel(userId, {
        tier: progress.tier,
        levelNumber: progress.levelNumber,
        currentXp: progress.currentXp,
        nextLevelXp: progress.nextLevelXp,
      });
      var levelEvent = null;
      if (progress.levelNumber > previousLevelNumber) {
        levelEvent = await internalStore.addGrowthEvent(userId, buildEvent(
          userId,
          "level_changed",
          "xp_progress",
          String(progress.levelNumber),
          0,
          { previousLevelNumber: previousLevelNumber, levelNumber: progress.levelNumber, tier: progress.tier },
          [{ type: "level_up", levelNumber: progress.levelNumber, tier: progress.tier }]
        ));
      }
      return { level: level, levelEvent: levelEvent };
    }

    async function recordXpEvent(userId, type, source, sourceId, xpDelta, metadata, extraRewards) {
      var before = await ensureState(userId);
      var rewards = [{ type: "xp", value: xpDelta }].concat(Array.isArray(extraRewards) ? extraRewards : []);
      var event = await internalStore.addGrowthEvent(
        userId,
        buildEvent(userId, type, source, sourceId, xpDelta, metadata, rewards)
      );
      await internalStore.updateXp(userId, xpDelta);
      var levelResult = await syncLevel(userId, before.level.levelNumber);
      return {
        event: event,
        levelEvent: levelResult.levelEvent,
        growthState: await internalStore.getGrowthState(userId),
        summary: await internalStore.getGrowthSummary(userId),
      };
    }

    function recordLessonCompleted(userId, lessonResult) {
      var result = isPlainObject(lessonResult) ? lessonResult : {};
      return recordXpEvent(
        userId,
        "lesson_completed",
        "lesson",
        result.lessonId || "",
        internalRules.getXpForEventType("lesson_completed"),
        { status: result.status || "completed", score: result.score, mastery: result.mastery }
      );
    }

    function recordReviewCompleted(userId, reviewResult) {
      var result = isPlainObject(reviewResult) ? reviewResult : {};
      return recordXpEvent(
        userId,
        "review_completed",
        "review",
        result.reviewId || result.targetId || "",
        internalRules.getXpForEventType("review_completed"),
        { reviewType: result.reviewType, relatedLessonId: result.relatedLessonId }
      );
    }

    async function recordCheckInCompleted(userId, checkIn) {
      var input = isPlainObject(checkIn) ? checkIn : {};
      var state = await ensureState(userId);
      var currentStreak = typeof input.currentStreak === "number"
        ? input.currentStreak
        : (typeof input.streakDay === "number" ? input.streakDay : state.streak.currentStreak + 1);
      var streak = await internalStore.updateStreak(userId, {
        currentStreak: Math.max(0, currentStreak),
        longestStreak: Math.max(state.streak.longestStreak, currentStreak),
        lastCheckInDate: typeof input.date === "string" ? input.date : state.streak.lastCheckInDate,
      });
      var result = await recordXpEvent(
        userId,
        "check_in_completed",
        "check_in",
        input.date || "",
        internalRules.getXpForEventType("check_in_completed"),
        { currentStreak: streak.currentStreak },
        [{ type: "streak_increment", value: 1 }]
      );
      result.streak = streak;
      return result;
    }

    function recordStageCompleted(userId, stageResult) {
      var result = isPlainObject(stageResult) ? stageResult : {};
      return recordXpEvent(
        userId,
        "stage_completed",
        "stage",
        result.stageId || "",
        internalRules.getXpForEventType("stage_completed"),
        { status: result.status || "completed", completedLessonCount: result.completedLessonCount }
      );
    }

    function recordPronunciationImproved(userId, assessmentResult) {
      var result = isPlainObject(assessmentResult) ? assessmentResult : {};
      return recordXpEvent(
        userId,
        "pronunciation_improved",
        "pronunciation_assessment",
        result.assessmentId || result.chunkId || "",
        internalRules.getXpForEventType("pronunciation_improved"),
        { previousScore: result.previousScore, score: result.score, improvement: result.improvement }
      );
    }

    function awardXp(userId, source, sourceId, xpDelta) {
      var safeDelta = typeof xpDelta === "number" && isFinite(xpDelta) ? xpDelta : 0;
      return recordXpEvent(userId, "xp_awarded", source || "manual", sourceId || "", safeDelta, {});
    }

    async function unlockBadge(userId, badgeId) {
      await ensureState(userId);
      var badgeIds = await internalStore.unlockBadge(userId, badgeId);
      var event = await internalStore.addGrowthEvent(userId, buildEvent(
        userId,
        "badge_unlocked",
        "badge_rule",
        badgeId,
        0,
        {},
        [{ type: "badge", badgeId: badgeId }]
      ));
      return { badgeIds: badgeIds, event: event, summary: await internalStore.getGrowthSummary(userId) };
    }

    async function updateAchievement(userId, achievementId, patch) {
      await ensureState(userId);
      var definition = typeof internalRules.getAchievementDefinition === "function"
        ? internalRules.getAchievementDefinition(achievementId)
        : null;
      var safePatch = isPlainObject(patch) ? Object.assign({}, patch) : {};
      if (safePatch.target === undefined && definition) safePatch.target = definition.target;
      var progress = await internalStore.updateAchievementProgress(userId, achievementId, safePatch);
      var event = null;
      if (progress.status === "unlocked") {
        event = await internalStore.addGrowthEvent(userId, buildEvent(
          userId,
          "achievement_unlocked",
          "achievement_rule",
          achievementId,
          0,
          { progress: progress.progress, target: progress.target },
          [{ type: "achievement", achievementId: achievementId }]
        ));
      }
      return { achievement: progress, event: event, summary: await internalStore.getGrowthSummary(userId) };
    }

    function getGrowthSummary(userId) {
      return internalStore.getGrowthSummary(userId);
    }

    function clearGrowthState(userId) {
      return internalStore.clearGrowthState(userId);
    }

    return {
      getStoreInfo: getStoreInfo,
      createGrowthState: createGrowthState,
      getGrowthState: getGrowthState,
      recordLessonCompleted: recordLessonCompleted,
      recordReviewCompleted: recordReviewCompleted,
      recordCheckInCompleted: recordCheckInCompleted,
      recordStageCompleted: recordStageCompleted,
      recordPronunciationImproved: recordPronunciationImproved,
      awardXp: awardXp,
      unlockBadge: unlockBadge,
      updateAchievement: updateAchievement,
      getGrowthSummary: getGrowthSummary,
      clearGrowthState: clearGrowthState,
    };
  }

  var api = { createGrowthService: createGrowthService };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GrowthService = api;
})();
