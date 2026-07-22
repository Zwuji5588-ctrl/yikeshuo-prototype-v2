(function profileDataViewModelModule(global) {
  "use strict";

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function asArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function asNumber(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : (fallback || 0);
  }

  function asString(value, fallback) {
    return typeof value === "string" && value.trim() ? value.trim() : (fallback || "");
  }

  function clone(value) {
    if (Array.isArray(value)) return value.map(clone);
    if (isObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (key) {
        out[key] = clone(value[key]);
      });
      return out;
    }
    return value;
  }

  function uniqueCount(values) {
    var seen = Object.create(null);
    asArray(values).forEach(function (value) {
      var key = String(value || "").trim();
      if (key) seen[key] = true;
    });
    return Object.keys(seen).length;
  }

  function badgeStatus(value) {
    return asString(value && (value.status || (value.unlocked ? "unlocked" : "")), "locked");
  }

  function buildProfileLearningSummary(input) {
    var runtime = isObject(input && input.runtimeProgressSummary) ? input.runtimeProgressSummary : {};
    var learningState = isObject(input && input.learningState) ? input.learningState : {};
    var streakState = isObject(input && input.streakState) ? input.streakState : {};
    var completedLessonCount = uniqueCount(learningState.completedLessons);
    if (completedLessonCount === 0) completedLessonCount = asNumber(runtime.courseCompletedCount, 0);
    var streakDays = asNumber(streakState.days, NaN);
    if (!Number.isFinite(streakDays)) streakDays = asNumber(runtime.streakDays, 0);
    var totalStudyMinutes = asNumber(runtime.totalStudyMinutes, 0);
    if (totalStudyMinutes === 0) {
      totalStudyMinutes = asNumber(runtime.weeklyMinutes, 0) + asNumber(runtime.readingMinutes, 0);
    }
    return {
      totalStudyMinutes: totalStudyMinutes,
      todayStudyMinutes: asNumber(runtime.todayMinutes, 0),
      weeklyStudyMinutes: asNumber(runtime.weeklyMinutes, 0),
      completedLessonCount: completedLessonCount,
      practiceCompletedCount: asNumber(runtime.practiceCompletedCount, 0),
      currentStage: asString(learningState.currentCefrStage, asString(runtime.currentLevel || runtime.currentStage, "Pre-A1")),
      currentCourseProgress: asNumber(runtime.currentLessonProgressPercent, 0),
      streakDays: streakDays,
      longestStreakDays: Math.max(streakDays, asNumber(streakState.longestDays || streakState.bestDays, 0))
    };
  }

  function buildVocabularySummary(input) {
    var projection = isObject(input && input.vocabularyProjection) ? input.vocabularyProjection : {};
    var counts = isObject(projection.counts) ? projection.counts : {};
    var capability = isObject(projection.capability) ? projection.capability : {};
    return {
      total: asNumber(counts.total, 0),
      new: asNumber(counts.new, 0),
      due: asNumber(counts.due, 0),
      focus: asNumber(counts.focus, 0),
      learning: asNumber(counts.learning, 0),
      mastered: asNumber(counts.mastered, 0),
      capabilityScore: asNumber(capability.score, 0)
    };
  }

  function buildReadingSummary(input) {
    var readingState = isObject(input && input.readingState) ? input.readingState : {};
    var runtime = isObject(input && input.runtimeProgressSummary) ? input.runtimeProgressSummary : {};
    var summary = isObject(readingState.summary) ? readingState.summary : readingState;
    return {
      completedArticleCount: asNumber(summary.completedCount, asNumber(runtime.articlesRead, 0)),
      readingMinutes: asNumber(summary.readingMinutes, asNumber(runtime.readingMinutes, 0)),
      savedArticleCount: asNumber(summary.savedArticleCount, asArray(readingState.readLaterIds).length),
      newWordCount: asNumber(summary.todayNewWords, asNumber(runtime.todayNewWords, 0))
    };
  }

  function buildProfileGrowthSummary(input) {
    var runtime = isObject(input && input.runtimeProgressSummary) ? input.runtimeProgressSummary : {};
    var growthState = isObject(input && input.growthState) ? input.growthState : {};
    var series = isObject(runtime.growthSeries) ? runtime.growthSeries : {};
    return {
      weeklyActivity: {
        totalMinutes: asNumber(runtime.weeklyMinutes, asNumber(growthState.weekly && growthState.weekly.totalMinutes, 0)),
        completedLessonCount: asNumber(runtime.weeklyCourseCompletedCount, asNumber(growthState.weekly && growthState.weekly.completedLessonCount, 0)),
        practiceCount: asNumber(runtime.weeklyPracticeCompletedCount, asNumber(growthState.weekly && growthState.weekly.practiceCount, 0)),
        readingCount: asNumber(runtime.weeklyReadingCompletedCount, asNumber(growthState.weekly && growthState.weekly.readingCount, 0))
      },
      vocabularyGrowth: clone(asArray(series.vocabulary)),
      pronunciationGrowth: clone(asArray(series.pronunciation)),
      listeningGrowth: clone(asArray(series.listening)),
      speakingGrowth: clone(asArray(series.fluency || series.speaking))
    };
  }

  function buildProfileBadgeGallery(input) {
    var value = isObject(input) ? input : {};
    var items = asArray(value.badges).map(function (badge) {
      var item = isObject(badge) ? badge : {};
      return {
        id: asString(item.id, ""),
        title: asString(item.title, ""),
        description: asString(item.description, ""),
        progress: asNumber(item.progress, 0),
        target: asNumber(item.target, 0),
        status: badgeStatus(item)
      };
    }).filter(function (badge) { return !!badge.id && !!badge.title; });
    return {
      items: items,
      unlockedCount: items.filter(function (badge) { return badge.status === "unlocked"; }).length,
      totalCount: items.length
    };
  }

  function buildProfileAchievementSummary(input) {
    var achievementState = isObject(input && input.achievementState) ? input.achievementState : {};
    var runtime = isObject(input && input.runtimeProgressSummary) ? input.runtimeProgressSummary : {};
    var badges = asArray(achievementState.badges && achievementState.badges.length ? achievementState.badges : runtime.badgeProgressList);
    var normalized = badges.map(function (badge) {
      return Object.assign({}, badge || {}, { status: badgeStatus(badge) });
    });
    var unlocked = normalized.filter(function (badge) { return badge.status === "unlocked"; });
    return {
      unlockedCount: unlocked.length,
      totalCount: normalized.length,
      recentBadges: normalized.slice(0, 3)
    };
  }

  function buildProfileServiceSummary(input) {
    var services = isObject(input && input.servicesState) ? input.servicesState : {};
    return {
      makeUpCheckInRemaining: asNumber(services.makeUpCheckInRemaining, 0),
      learningRecordShareAvailable: services.learningRecordShareAvailable !== false,
      settingsAvailable: services.settingsAvailable !== false
    };
  }

  function buildMembershipSummary(input) {
    var membership = isObject(input && input.membershipState) ? input.membershipState : {};
    var tier = asString(membership.tier, "free");
    return {
      tier: tier,
      isMember: membership.isMember === true || (tier !== "free" && tier !== "none"),
      expiryAt: asString(membership.expiryAt, null) || null,
      upgradeAvailable: membership.upgradeAvailable !== false,
      shareRewardAvailable: membership.shareRewardAvailable === true
    };
  }

  function buildProfileDataViewModel(input) {
    var value = isObject(input) ? input : {};
    var userProfile = isObject(value.userProfile) ? value.userProfile : {};
    var learning = buildProfileLearningSummary(value);
    return {
      user: {
        nickname: asString(userProfile.nickname, "可可"),
        avatar: asString(userProfile.avatar, ""),
        level: asString(userProfile.level, learning.currentStage),
        cefrStage: learning.currentStage
      },
      membership: buildMembershipSummary(value),
      learning: learning,
      vocabulary: buildVocabularySummary(value),
      reading: buildReadingSummary(value),
      growth: buildProfileGrowthSummary(value),
      achievements: buildProfileAchievementSummary(value),
      services: buildProfileServiceSummary(value)
    };
  }

  var api = {
    buildProfileDataViewModel: buildProfileDataViewModel,
    buildProfileLearningSummary: buildProfileLearningSummary,
    buildProfileGrowthSummary: buildProfileGrowthSummary,
    buildProfileBadgeGallery: buildProfileBadgeGallery,
    buildProfileAchievementSummary: buildProfileAchievementSummary,
    buildProfileServiceSummary: buildProfileServiceSummary
  };

  global.ProfileDataViewModel = api;
  if (typeof window !== "undefined") window.ProfileDataViewModel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
