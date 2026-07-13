(function () {
  "use strict";

  var xpRules = {
    lesson_completed: 20,
    review_completed: 8,
    check_in_completed: 5,
    stage_completed: 50,
    pronunciation_improved: 10,
  };

  var levelRules = [
    { levelNumber: 1, tier: "seed", minXp: 0 },
    { levelNumber: 2, tier: "sprout", minXp: 100 },
    { levelNumber: 3, tier: "leaf", minXp: 250 },
    { levelNumber: 4, tier: "branch", minXp: 500 },
    { levelNumber: 5, tier: "fluent", minXp: 900 },
  ];

  var badgeDefinitions = [
    { badgeId: "streak_3", category: "streak", title: "Three Day Streak", description: "Complete check-ins for three consecutive days.", criteria: { currentStreak: 3 } },
    { badgeId: "streak_7", category: "streak", title: "Seven Day Streak", description: "Complete check-ins for seven consecutive days.", criteria: { currentStreak: 7 } },
    { badgeId: "first_lesson", category: "milestone", title: "First Lesson", description: "Complete the first lesson.", criteria: { lessonCount: 1 } },
    { badgeId: "first_review", category: "practice", title: "First Review", description: "Complete the first review.", criteria: { reviewCount: 1 } },
    { badgeId: "pre_a1_complete", category: "stage", title: "Pre-A1 Complete", description: "Complete the Pre-A1 stage.", criteria: { stageId: "pre-a1" } },
    { badgeId: "pronunciation_starter", category: "pronunciation", title: "Pronunciation Starter", description: "Record the first pronunciation improvement.", criteria: { improvementCount: 1 } },
  ];

  var achievementDefinitions = [
    { achievementId: "daily_starter", title: "Daily Starter", description: "Complete three check-ins.", target: 3, criteria: { eventType: "check_in_completed" } },
    { achievementId: "steady_learner", title: "Steady Learner", description: "Complete ten lessons.", target: 10, criteria: { eventType: "lesson_completed" } },
    { achievementId: "pronunciation_builder", title: "Pronunciation Builder", description: "Record five pronunciation improvements.", target: 5, criteria: { eventType: "pronunciation_improved" } },
    { achievementId: "stage_finisher", title: "Stage Finisher", description: "Complete one learning stage.", target: 1, criteria: { eventType: "stage_completed" } },
  ];

  function safeXp(totalXp) {
    return typeof totalXp === "number" && isFinite(totalXp) ? Math.max(0, totalXp) : 0;
  }

  function getXpForEventType(eventType) {
    return Object.prototype.hasOwnProperty.call(xpRules, eventType) ? xpRules[eventType] : 0;
  }

  function getLevelForXp(totalXp) {
    var xp = safeXp(totalXp);
    var matched = levelRules[0];
    for (var index = 0; index < levelRules.length; index += 1) {
      if (xp >= levelRules[index].minXp) matched = levelRules[index];
    }
    var nextRule = levelRules[matched.levelNumber] || null;
    return {
      tier: matched.tier,
      levelNumber: matched.levelNumber,
      minXp: matched.minXp,
      nextLevelMinXp: nextRule ? nextRule.minXp : null,
    };
  }

  function getNextLevelProgress(totalXp) {
    var xp = safeXp(totalXp);
    var level = getLevelForXp(xp);
    var nextThreshold = level.nextLevelMinXp;
    var levelSpan = nextThreshold === null ? 0 : nextThreshold - level.minXp;
    var currentXp = xp - level.minXp;
    var progress = nextThreshold === null ? 1 : Math.min(1, currentXp / levelSpan);
    return {
      totalXp: xp,
      levelNumber: level.levelNumber,
      tier: level.tier,
      currentXp: currentXp,
      nextLevelXp: levelSpan,
      nextLevelMinXp: nextThreshold,
      remainingXp: nextThreshold === null ? 0 : Math.max(0, nextThreshold - xp),
      progress: progress,
    };
  }

  function findById(items, key, value) {
    for (var index = 0; index < items.length; index += 1) {
      if (items[index][key] === value) return items[index];
    }
    return null;
  }

  function getBadgeDefinition(badgeId) {
    return findById(badgeDefinitions, "badgeId", badgeId);
  }

  function getAchievementDefinition(achievementId) {
    return findById(achievementDefinitions, "achievementId", achievementId);
  }

  var growthRulesV1 = {
    version: "1.0.0",
    xpRules: xpRules,
    levelRules: levelRules,
    badgeDefinitions: badgeDefinitions,
    achievementDefinitions: achievementDefinitions,
    getXpForEventType: getXpForEventType,
    getLevelForXp: getLevelForXp,
    getNextLevelProgress: getNextLevelProgress,
    getBadgeDefinition: getBadgeDefinition,
    getAchievementDefinition: getAchievementDefinition,
  };

  var api = {
    growthRulesV1: growthRulesV1,
    getXpForEventType: getXpForEventType,
    getLevelForXp: getLevelForXp,
    getNextLevelProgress: getNextLevelProgress,
    getBadgeDefinition: getBadgeDefinition,
    getAchievementDefinition: getAchievementDefinition,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.GrowthRulesV1 = api;
})();
