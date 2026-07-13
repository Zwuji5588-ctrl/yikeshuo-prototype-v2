(function () {
  "use strict";

  var GROWTH_SYSTEM_VERSION = "1.0.0";

  var GROWTH_EVENT_TYPES = [
    "lesson_completed",
    "review_completed",
    "check_in_completed",
    "streak_updated",
    "xp_awarded",
    "level_changed",
    "badge_unlocked",
    "achievement_unlocked",
    "stage_completed",
    "pronunciation_improved",
  ];

  var GROWTH_REWARD_TYPES = [
    "xp",
    "badge",
    "achievement",
    "streak_increment",
    "level_up",
  ];

  var BADGE_CATEGORIES = [
    "streak",
    "stage",
    "practice",
    "pronunciation",
    "reading",
    "consistency",
    "milestone",
  ];

  var ACHIEVEMENT_STATUS = ["locked", "in_progress", "unlocked"];
  var LEVEL_TIERS = ["seed", "sprout", "leaf", "branch", "fluent"];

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

  function validateString(errors, path, value) {
    if (!isString(value)) errors.push(makeError(path, "must be a string"));
  }

  function validateNumber(errors, path, value, minimum) {
    if (!isNumber(value)) {
      errors.push(makeError(path, "must be a finite number"));
    } else if (minimum !== undefined && value < minimum) {
      errors.push(makeError(path, "must be at least " + minimum));
    }
  }

  function createDefaultGrowthState(userId) {
    var updatedAt = Date.now();
    var safeUserId = isString(userId) ? userId : "";
    return {
      version: GROWTH_SYSTEM_VERSION,
      userId: safeUserId,
      totalXp: 0,
      level: {
        tier: "seed",
        levelNumber: 1,
        currentXp: 0,
        nextLevelXp: 100,
        updatedAt: updatedAt,
      },
      streak: {
        currentStreak: 0,
        longestStreak: 0,
        lastCheckInDate: null,
        updatedAt: updatedAt,
      },
      unlockedBadgeIds: [],
      achievementProgress: [],
      growthEvents: [],
      updatedAt: updatedAt,
    };
  }

  function validateLevel(level, path) {
    var errors = [];
    var basePath = path || "level";
    if (!isPlainObject(level)) {
      return { valid: false, errors: [makeError(basePath, "must be an object")] };
    }
    if (!includes(LEVEL_TIERS, level.tier)) {
      errors.push(makeError(basePath + ".tier", "must be a known level tier"));
    }
    validateNumber(errors, basePath + ".levelNumber", level.levelNumber, 1);
    validateNumber(errors, basePath + ".currentXp", level.currentXp, 0);
    validateNumber(errors, basePath + ".nextLevelXp", level.nextLevelXp, 0);
    validateNumber(errors, basePath + ".updatedAt", level.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateStreak(streak, path) {
    var errors = [];
    var basePath = path || "streak";
    if (!isPlainObject(streak)) {
      return { valid: false, errors: [makeError(basePath, "must be an object")] };
    }
    validateNumber(errors, basePath + ".currentStreak", streak.currentStreak, 0);
    validateNumber(errors, basePath + ".longestStreak", streak.longestStreak, 0);
    if (streak.lastCheckInDate !== null && !isString(streak.lastCheckInDate)) {
      errors.push(makeError(basePath + ".lastCheckInDate", "must be a string or null"));
    }
    validateNumber(errors, basePath + ".updatedAt", streak.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateGrowthEvent(event) {
    var errors = [];
    var path = "event";
    if (!isPlainObject(event)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    validateString(errors, path + ".eventId", event.eventId);
    validateString(errors, path + ".userId", event.userId);
    if (!includes(GROWTH_EVENT_TYPES, event.type)) {
      errors.push(makeError(path + ".type", "must be a known growth event type"));
    }
    validateString(errors, path + ".source", event.source);
    validateString(errors, path + ".sourceId", event.sourceId);
    validateNumber(errors, path + ".xpDelta", event.xpDelta);
    if (!Array.isArray(event.rewards)) {
      errors.push(makeError(path + ".rewards", "must be an array"));
    } else {
      event.rewards.forEach(function (reward, index) {
        if (!isPlainObject(reward)) {
          errors.push(makeError(path + ".rewards[" + index + "]", "must be an object"));
        } else if (!includes(GROWTH_REWARD_TYPES, reward.type)) {
          errors.push(makeError(path + ".rewards[" + index + "].type", "must be a known reward type"));
        }
      });
    }
    if (!isPlainObject(event.metadata)) {
      errors.push(makeError(path + ".metadata", "must be an object"));
    }
    validateNumber(errors, path + ".createdAt", event.createdAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateBadgeDefinition(badge) {
    var errors = [];
    var path = "badge";
    if (!isPlainObject(badge)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    validateString(errors, path + ".badgeId", badge.badgeId);
    validateString(errors, path + ".title", badge.title);
    validateString(errors, path + ".description", badge.description);
    if (!includes(BADGE_CATEGORIES, badge.category)) {
      errors.push(makeError(path + ".category", "must be a known badge category"));
    }
    if (!isPlainObject(badge.criteria)) {
      errors.push(makeError(path + ".criteria", "must be an object"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateAchievementDefinition(achievement) {
    var errors = [];
    var path = "achievement";
    if (!isPlainObject(achievement)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    validateString(errors, path + ".achievementId", achievement.achievementId);
    validateString(errors, path + ".title", achievement.title);
    validateString(errors, path + ".description", achievement.description);
    validateNumber(errors, path + ".target", achievement.target, 1);
    if (!isPlainObject(achievement.criteria)) {
      errors.push(makeError(path + ".criteria", "must be an object"));
    }
    return { valid: errors.length === 0, errors: errors };
  }

  function validateAchievementProgress(progress, index) {
    var errors = [];
    var path = "growthState.achievementProgress[" + index + "]";
    if (!isPlainObject(progress)) {
      return [makeError(path, "must be an object")];
    }
    validateString(errors, path + ".achievementId", progress.achievementId);
    if (!includes(ACHIEVEMENT_STATUS, progress.status)) {
      errors.push(makeError(path + ".status", "must be a known achievement status"));
    }
    validateNumber(errors, path + ".progress", progress.progress, 0);
    validateNumber(errors, path + ".target", progress.target, 1);
    validateNumber(errors, path + ".updatedAt", progress.updatedAt, 0);
    return errors;
  }

  function validateGrowthState(growthState) {
    var errors = [];
    var path = "growthState";
    if (!isPlainObject(growthState)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    if (growthState.version !== GROWTH_SYSTEM_VERSION) {
      errors.push(makeError(path + ".version", "must be " + GROWTH_SYSTEM_VERSION));
    }
    validateString(errors, path + ".userId", growthState.userId);
    validateNumber(errors, path + ".totalXp", growthState.totalXp, 0);
    errors = errors.concat(validateLevel(growthState.level, path + ".level").errors);
    errors = errors.concat(validateStreak(growthState.streak, path + ".streak").errors);
    if (!Array.isArray(growthState.unlockedBadgeIds)) {
      errors.push(makeError(path + ".unlockedBadgeIds", "must be an array"));
    } else {
      growthState.unlockedBadgeIds.forEach(function (badgeId, index) {
        if (!isString(badgeId)) errors.push(makeError(path + ".unlockedBadgeIds[" + index + "]", "must be a string"));
      });
    }
    if (!Array.isArray(growthState.achievementProgress)) {
      errors.push(makeError(path + ".achievementProgress", "must be an array"));
    } else {
      growthState.achievementProgress.forEach(function (progress, index) {
        errors = errors.concat(validateAchievementProgress(progress, index));
      });
    }
    if (!Array.isArray(growthState.growthEvents)) {
      errors.push(makeError(path + ".growthEvents", "must be an array"));
    } else {
      growthState.growthEvents.forEach(function (event, index) {
        var result = validateGrowthEvent(event);
        result.errors.forEach(function (error) {
          errors.push(makeError(path + ".growthEvents[" + index + "]." + error.path, error.message));
        });
      });
    }
    validateNumber(errors, path + ".updatedAt", growthState.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  function validateGrowthSummary(summary) {
    var errors = [];
    var path = "summary";
    if (!isPlainObject(summary)) {
      return { valid: false, errors: [makeError(path, "must be an object")] };
    }
    validateString(errors, path + ".userId", summary.userId);
    validateNumber(errors, path + ".totalXp", summary.totalXp, 0);
    errors = errors.concat(validateLevel(summary.level, path + ".level").errors);
    errors = errors.concat(validateStreak(summary.streak, path + ".streak").errors);
    if (!Array.isArray(summary.badges)) errors.push(makeError(path + ".badges", "must be an array"));
    if (!Array.isArray(summary.achievements)) errors.push(makeError(path + ".achievements", "must be an array"));
    validateNumber(errors, path + ".growthEventCount", summary.growthEventCount, 0);
    validateNumber(errors, path + ".updatedAt", summary.updatedAt, 0);
    return { valid: errors.length === 0, errors: errors };
  }

  var api = {
    GROWTH_SYSTEM_VERSION: GROWTH_SYSTEM_VERSION,
    GROWTH_EVENT_TYPES: GROWTH_EVENT_TYPES,
    GROWTH_REWARD_TYPES: GROWTH_REWARD_TYPES,
    BADGE_CATEGORIES: BADGE_CATEGORIES,
    ACHIEVEMENT_STATUS: ACHIEVEMENT_STATUS,
    LEVEL_TIERS: LEVEL_TIERS,
    createDefaultGrowthState: createDefaultGrowthState,
    validateGrowthState: validateGrowthState,
    validateGrowthEvent: validateGrowthEvent,
    validateBadgeDefinition: validateBadgeDefinition,
    validateAchievementDefinition: validateAchievementDefinition,
    validateGrowthSummary: validateGrowthSummary,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GrowthSchema = api;
})();
