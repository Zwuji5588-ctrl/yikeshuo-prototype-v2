(function () {
  "use strict";

  /* ── Profile Runtime Wiring v1 ──
   * Aggregates Home / Practice / Reading / Vocabulary / Lesson Runtime Wiring
   * into a profile page ViewModel.
   * This is NOT Content Expansion v1.
   * This does NOT generate new content.
   * This does NOT add new courses / vocabulary / readings.
   * This does NOT implement membership / payment / share / makeup-checkin / settings.
   * This does NOT modify UI / DOM / layout.
   * This does NOT approve content.
   * canEnterContentExpansion stays false.
   * Mounted at window.ProfileRuntimeWiring.
   */

  var RUNTIME_NAME = "profile_runtime_wiring_v1";
  var VERSION = "1.0.0";
  var STATUS = "profile_wired_to_runtime";
  var SOURCE = "aggregated_runtime_wiring_v1";

  /* ── helpers ── */
  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }
  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }
  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }
  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }
  function safeBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function shallowClone(value) {
    if (Array.isArray(value)) return value.slice();
    if (isPlainObject(value)) {
      var out = {};
      Object.keys(value).forEach(function (k) { out[k] = value[k]; });
      return out;
    }
    return value;
  }

  /* ── source access ── */
  function getSource(name, relPath) {
    if (typeof window !== "undefined" && window[name]) {
      return window[name];
    }
    if (typeof module !== "undefined" && module.exports) {
      try {
        var mod = require(relPath);
        if (mod) return mod;
      } catch (e) { /* fall through */ }
    }
    return null;
  }

  function getHomeWiring() { return getSource("HomeRuntimeWiring", "../home/home-runtime-wiring.js"); }
  function getPracticeWiring() { return getSource("PracticeRuntimeWiring", "../practice/practice-runtime-wiring.js"); }
  function getReadingWiring() { return getSource("ReadingRuntimeWiring", "../reading/reading-runtime-wiring.js"); }
  function getVocabularyWiring() { return getSource("VocabularyRuntimeWiring", "../vocabulary/vocabulary-runtime-wiring.js"); }
  function getLessonWiring() { return getSource("LessonRuntimeWiring", "../lesson/lesson-runtime-wiring.js"); }
  function getProfileGrowthSummary() { return getSource("ProfileGrowthSummary", "./profile-growth-summary.js"); }
  function getUserDataBinding() { return getSource("UserDataBinding", "../persistence/user-data-binding.js"); }

  function call(src, name, args) {
    if (!src || typeof src[name] !== "function") return null;
    try {
      return src[name].apply(src, args || []);
    } catch (e) {
      return null;
    }
  }

  function hasAnySource() {
    return getHomeWiring() !== null || getPracticeWiring() !== null ||
           getReadingWiring() !== null || getVocabularyWiring() !== null ||
           getLessonWiring() !== null;
  }

  /* ── aggregated stats ── */
  function getHomeStats() {
    var home = getHomeWiring();
    var snapshot = call(home, "getHomeProgressSnapshot");
    if (isPlainObject(snapshot)) return snapshot;
    return { totalCourses: 0, totalVocabulary: 0, completedCourses: 0, learnedVocabulary: 0, streakDays: 0 };
  }

  function getPracticeStatsAgg() {
    var practice = getPracticeWiring();
    var stats = call(practice, "getPracticeStats");
    if (isPlainObject(stats)) return stats;
    return { totalPractice: 0, activePracticeCount: 0 };
  }

  function getReadingStatsAgg() {
    var reading = getReadingWiring();
    var stats = call(reading, "getReadingStats");
    if (isPlainObject(stats)) return stats;
    return { readingCount: 0 };
  }

  function getVocabularyStatsAgg() {
    var vocab = getVocabularyWiring();
    var stats = call(vocab, "getVocabularyStats");
    if (isPlainObject(stats)) return stats;
    return { totalVocabulary: 0, reviewVocabularyCount: 0 };
  }

  function getLessonStatsAgg() {
    var lesson = getLessonWiring();
    var stats = call(lesson, "getLessonStats");
    if (isPlainObject(stats)) return stats;
    return { totalLessons: 0, availableLessons: 0, completedLessons: 0, estimatedTotalMinutes: 0 };
  }

  /* ── approval state ── */
  function getProfileApprovalState() {
    var sources = [getHomeWiring(), getPracticeWiring(), getReadingWiring(), getVocabularyWiring(), getLessonWiring()];
    for (var i = 0; i < sources.length; i++) {
      var state = call(sources[i], "getHomeApprovalState") || call(sources[i], "getPracticeApprovalState") ||
                  call(sources[i], "getReadingApprovalState") || call(sources[i], "getVocabularyApprovalState") ||
                  call(sources[i], "getLessonApprovalState");
      if (isPlainObject(state)) {
        return {
          requiresUserReview: true,
          approvedForExpansion: false,
          contentExpansionEnabled: false,
          bulkGenerationEnabled: false,
          canEnterContentExpansion: false
        };
      }
    }
    return {
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ═══════════════════════════════════════════════
   *  Profile Runtime Data APIs
   * ═══════════════════════════════════════════════ */

  function getRuntimeProfileData() {
    var available = hasAnySource();
    var approvalState = getProfileApprovalState();
    var homeStats = getHomeStats();
    var practiceStats = getPracticeStatsAgg();
    var readingStats = getReadingStatsAgg();
    var vocabStats = getVocabularyStatsAgg();
    var lessonStats = getLessonStatsAgg();

    return {
      pageName: "profile",
      runtimeAvailable: available,
      partialRuntimeAvailable: available,
      homeStats: homeStats,
      practiceStats: practiceStats,
      readingStats: readingStats,
      vocabularyStats: vocabStats,
      lessonStats: lessonStats,
      approvalState: approvalState,
      fallbackUsed: !available
    };
  }

  /* ── profileHeader ── */
  function getProfileHeaderData() {
    var udb = getUserDataBinding();
    var displayName = "亦客说学习者";
    var level = "A1";
    if (udb) {
      var userName = call(udb, "getUserName") || call(udb, "getDisplayName");
      if (typeof userName === "string" && userName) displayName = userName;
    }
    return {
      displayName: displayName,
      subtitle: "继续今天的学习",
      avatarType: "default",
      level: level,
      source: SOURCE
    };
  }

  /* ── membershipCard (ViewModel only, no membership logic) ── */
  function getMembershipCardData() {
    return {
      planName: "free",
      status: "active",
      title: "免费版",
      subtitle: "升级会员解锁更多内容",
      actionLabel: "升级会员",
      enabled: false,
      source: SOURCE
    };
  }

  /* ── streakSummary ── */
  function getStreakSummary() {
    var homeStats = getHomeStats();
    return {
      streakDays: safeNumber(homeStats.streakDays, 0),
      todayCompleted: false,
      source: SOURCE
    };
  }

  /* ── weeklyLearningStats ── */
  function getWeeklyLearningStats() {
    var lessonStats = getLessonStatsAgg();
    var practiceStats = getPracticeStatsAgg();
    var readingStats = getReadingStatsAgg();
    var vocabStats = getVocabularyStatsAgg();
    return {
      totalMinutes: safeNumber(lessonStats.estimatedTotalMinutes, 0),
      lessonCount: safeNumber(lessonStats.totalLessons, 0),
      practiceCount: safeNumber(practiceStats.totalPractice, 0),
      readingCount: safeNumber(readingStats.readingCount, 0),
      vocabularyReviewCount: safeNumber(vocabStats.reviewVocabularyCount, 0),
      source: SOURCE
    };
  }

  /* ── growthSummary ── */
  function getGrowthSummary() {
    var homeStats = getHomeStats();
    var practiceStats = getPracticeStatsAgg();
    var readingStats = getReadingStatsAgg();
    var vocabStats = getVocabularyStatsAgg();
    var lessonStats = getLessonStatsAgg();

    var pgs = getProfileGrowthSummary();
    var pgsData = null;
    if (pgs) {
      pgsData = call(pgs, "getGrowthSummary") || call(pgs, "getProfileGrowthSummary");
    }

    return {
      completedLessons: safeNumber(lessonStats.completedLessons, 0),
      totalLessons: safeNumber(lessonStats.totalLessons, 0),
      totalPractice: safeNumber(practiceStats.totalPractice, 0),
      totalReading: safeNumber(readingStats.readingCount, 0),
      totalVocabulary: safeNumber(vocabStats.totalVocabulary, 0),
      reviewVocabularyCount: safeNumber(vocabStats.reviewVocabularyCount, 0),
      source: SOURCE
    };
  }

  /* ── badgeSummary ── */
  function getBadgeSummary() {
    var cards = getAchievementBadgeCards();
    var unlocked = 0;
    cards.forEach(function (c) { if (c.unlocked) unlocked++; });
    return {
      totalBadges: cards.length,
      unlockedBadges: unlocked,
      lockedBadges: cards.length - unlocked,
      source: SOURCE
    };
  }

  /* ── achievementBadgeCards (at least 3, based on runtime stats) ── */
  function getAchievementBadgeCards() {
    var growth = getGrowthSummary();
    var weekly = getWeeklyLearningStats();

    /* 坚持学习: unlocked when streakDays >= 3 */
    var streakDays = getStreakSummary().streakDays;
    /* 开口练习: unlocked when practiceCount >= 5 */
    var practiceCount = weekly.practiceCount;
    /* 阅读探索: unlocked when readingCount >= 2 */
    var readingCount = weekly.readingCount;

    return [
      {
        id: "badge-persistence",
        title: "坚持学习",
        description: "连续学习 3 天",
        unlocked: streakDays >= 3,
        progress: Math.min(streakDays, 3),
        target: 3,
        source: SOURCE
      },
      {
        id: "badge-speaking",
        title: "开口练习",
        description: "完成 5 次练习",
        unlocked: practiceCount >= 5,
        progress: Math.min(practiceCount, 5),
        target: 5,
        source: SOURCE
      },
      {
        id: "badge-reading",
        title: "阅读探索",
        description: "阅读 2 篇文章",
        unlocked: readingCount >= 2,
        progress: Math.min(readingCount, 2),
        target: 2,
        source: SOURCE
      }
    ];
  }

  /* ── learning service entries (ViewModel only, no logic) ── */
  function getVocabularyReviewEntry() {
    var vocabStats = getVocabularyStatsAgg();
    return {
      id: "entry-vocabulary-review",
      label: "单词复习",
      subtitle: "复习 " + safeNumber(vocabStats.reviewVocabularyCount, 0) + " 个单词",
      enabled: safeNumber(vocabStats.reviewVocabularyCount, 0) > 0,
      actionType: "navigate",
      actionTarget: "vocabulary",
      source: SOURCE
    };
  }

  function getSettingsEntry() {
    return {
      id: "entry-settings",
      label: "设置",
      subtitle: "",
      enabled: true,
      actionType: "navigate",
      actionTarget: "settings",
      source: SOURCE
    };
  }

  function getShareEntry() {
    return {
      id: "entry-share",
      label: "分享亦客说",
      subtitle: "",
      enabled: false,
      actionType: "share",
      actionTarget: "",
      source: SOURCE
    };
  }

  function getMakeupCheckinEntry() {
    return {
      id: "entry-makeup-checkin",
      label: "补签",
      subtitle: "",
      enabled: false,
      actionType: "makeup-checkin",
      actionTarget: "",
      source: SOURCE
    };
  }

  function getLearningServiceEntries() {
    return [
      getVocabularyReviewEntry(),
      getShareEntry(),
      getMakeupCheckinEntry(),
      getSettingsEntry()
    ];
  }

  /* ── fallback ── */
  function getProfileFallbackData() {
    var approvalState = getProfileApprovalState();
    return {
      pageName: "profile",
      runtimeAvailable: false,
      partialRuntimeAvailable: false,
      fallbackUsed: true,
      profileHeader: {
        displayName: "亦客说学习者",
        subtitle: "继续今天的学习",
        avatarType: "default",
        level: "A1",
        source: SOURCE
      },
      membershipCard: {
        planName: "free",
        status: "active",
        title: "免费版",
        subtitle: "升级会员解锁更多内容",
        actionLabel: "升级会员",
        enabled: false,
        source: SOURCE
      },
      streakSummary: { streakDays: 0, todayCompleted: false, source: SOURCE },
      weeklyLearningStats: { totalMinutes: 0, lessonCount: 0, practiceCount: 0, readingCount: 0, vocabularyReviewCount: 0, source: SOURCE },
      growthSummary: { completedLessons: 0, totalLessons: 0, totalPractice: 0, totalReading: 0, totalVocabulary: 0, reviewVocabularyCount: 0, source: SOURCE },
      badgeSummary: { totalBadges: 3, unlockedBadges: 0, lockedBadges: 3, source: SOURCE },
      achievementBadgeCards: [
        { id: "badge-persistence", title: "坚持学习", description: "连续学习 3 天", unlocked: false, progress: 0, target: 3, source: SOURCE },
        { id: "badge-speaking", title: "开口练习", description: "完成 5 次练习", unlocked: false, progress: 0, target: 5, source: SOURCE },
        { id: "badge-reading", title: "阅读探索", description: "阅读 2 篇文章", unlocked: false, progress: 0, target: 2, source: SOURCE }
      ],
      learningServiceEntries: [
        getVocabularyReviewEntry(),
        getShareEntry(),
        getMakeupCheckinEntry(),
        getSettingsEntry()
      ],
      vocabularyReviewEntry: getVocabularyReviewEntry(),
      settingsEntry: getSettingsEntry(),
      shareEntry: getShareEntry(),
      makeupCheckinEntry: getMakeupCheckinEntry(),
      approvalState: approvalState
    };
  }

  /* ── ViewModel mapping ── */
  function mapProfileRuntimeToViewModel() {
    var data = getRuntimeProfileData();
    var approvalState = getProfileApprovalState();

    return {
      pageName: "profile",
      runtimeAvailable: !!data.runtimeAvailable,
      partialRuntimeAvailable: !!data.partialRuntimeAvailable,
      fallbackUsed: !!data.fallbackUsed,
      profileHeader: getProfileHeaderData(),
      membershipCard: getMembershipCardData(),
      streakSummary: getStreakSummary(),
      weeklyLearningStats: getWeeklyLearningStats(),
      growthSummary: getGrowthSummary(),
      badgeSummary: getBadgeSummary(),
      achievementBadgeCards: getAchievementBadgeCards(),
      learningServiceEntries: getLearningServiceEntries(),
      vocabularyReviewEntry: getVocabularyReviewEntry(),
      settingsEntry: getSettingsEntry(),
      shareEntry: getShareEntry(),
      makeupCheckinEntry: getMakeupCheckinEntry(),
      approvalState: approvalState
    };
  }

  /* ── runtime state ── */
  function getProfileRuntimeWiringState() {
    var available = hasAnySource();
    var approvalState = getProfileApprovalState();
    var vm = mapProfileRuntimeToViewModel();
    return {
      runtimeName: RUNTIME_NAME,
      version: VERSION,
      status: STATUS,
      source: SOURCE,
      runtimeAvailable: available,
      partialRuntimeAvailable: available,
      homeWiringAvailable: getHomeWiring() !== null,
      practiceWiringAvailable: getPracticeWiring() !== null,
      readingWiringAvailable: getReadingWiring() !== null,
      vocabularyWiringAvailable: getVocabularyWiring() !== null,
      lessonWiringAvailable: getLessonWiring() !== null,
      totalBadges: vm.badgeSummary.totalBadges,
      unlockedBadges: vm.badgeSummary.unlockedBadges,
      approvalState: approvalState,
      requiresUserReview: true,
      approvedForExpansion: false,
      contentExpansionEnabled: false,
      bulkGenerationEnabled: false,
      canEnterContentExpansion: false
    };
  }

  /* ── validation ── */
  function validateProfileRuntimeWiring() {
    var errors = [];

    var mounted = (typeof window !== "undefined" && window.ProfileRuntimeWiring) ||
                  (typeof module !== "undefined" && module.exports);
    if (!mounted) {
      errors.push("ProfileRuntimeWiring not mounted");
    }

    var homeW = getHomeWiring();
    var practiceW = getPracticeWiring();
    var readingW = getReadingWiring();
    var vocabW = getVocabularyWiring();
    var lessonW = getLessonWiring();

    if (!homeW) errors.push("HomeRuntimeWiring not found");
    if (!practiceW) errors.push("PracticeRuntimeWiring not found");
    if (!readingW) errors.push("ReadingRuntimeWiring not found");
    if (!vocabW) errors.push("VocabularyRuntimeWiring not found");
    if (!lessonW) errors.push("LessonRuntimeWiring not found");

    var vm = mapProfileRuntimeToViewModel();
    if (!vm || vm.pageName !== "profile") {
      errors.push("profile view model not generatable");
    }

    if (!vm || !isPlainObject(vm.profileHeader)) errors.push("profileHeader missing");
    if (!vm || !isPlainObject(vm.membershipCard)) errors.push("membershipCard missing");
    if (!vm || !isPlainObject(vm.streakSummary)) errors.push("streakSummary missing");
    if (!vm || !isPlainObject(vm.weeklyLearningStats)) errors.push("weeklyLearningStats missing");
    if (!vm || !isPlainObject(vm.growthSummary)) errors.push("growthSummary missing");
    if (!vm || !isPlainObject(vm.badgeSummary)) errors.push("badgeSummary missing");
    if (!vm || !Array.isArray(vm.achievementBadgeCards) || vm.achievementBadgeCards.length < 3) {
      errors.push("achievementBadgeCards missing or count < 3");
    }
    if (!vm || !Array.isArray(vm.learningServiceEntries)) errors.push("learningServiceEntries missing");
    if (!vm || !isPlainObject(vm.vocabularyReviewEntry)) errors.push("vocabularyReviewEntry missing");
    if (!vm || !isPlainObject(vm.settingsEntry)) errors.push("settingsEntry missing");
    if (!vm || !isPlainObject(vm.shareEntry)) errors.push("shareEntry missing");
    if (!vm || !isPlainObject(vm.makeupCheckinEntry)) errors.push("makeupCheckinEntry missing");

    if (vm && vm.membershipCard && vm.membershipCard.enabled !== false) {
      errors.push("membershipCard should not be enabled");
    }

    if (vm && Array.isArray(vm.achievementBadgeCards)) {
      var hasPersistence = vm.achievementBadgeCards.some(function (c) { return c.title === "坚持学习"; });
      var hasSpeaking = vm.achievementBadgeCards.some(function (c) { return c.title === "开口练习"; });
      var hasReading = vm.achievementBadgeCards.some(function (c) { return c.title === "阅读探索"; });
      if (!hasPersistence) errors.push("badge 坚持学习 missing");
      if (!hasSpeaking) errors.push("badge 开口练习 missing");
      if (!hasReading) errors.push("badge 阅读探索 missing");
    }

    var approval = getProfileApprovalState();
    if (!approval || approval.requiresUserReview !== true) errors.push("requiresUserReview is not true");
    if (!approval || approval.approvedForExpansion !== false) errors.push("approvedForExpansion is not false");
    if (!approval || approval.canEnterContentExpansion !== false) errors.push("canEnterContentExpansion is not false");

    var fb = getProfileFallbackData();
    if (!fb || fb.fallbackUsed !== true) errors.push("profile fallback not generatable");
    if (fb && fb.approvalState && fb.approvalState.canEnterContentExpansion !== false) {
      errors.push("fallback approves content expansion");
    }
    if (fb && fb.membershipCard && fb.membershipCard.enabled !== false) {
      errors.push("fallback fakes membership status");
    }
    if (fb && fb.badgeSummary && fb.badgeSummary.unlockedBadges !== 0) {
      errors.push("fallback fakes unlocked badges");
    }

    return {
      passed: errors.length === 0,
      errors: errors
    };
  }

  function resetProfileRuntimeWiring() {
    return getProfileRuntimeWiringState();
  }

  /* ── export ── */
  var api = {
    getProfileRuntimeWiringState: getProfileRuntimeWiringState,
    getRuntimeProfileData: getRuntimeProfileData,
    getProfileHeaderData: getProfileHeaderData,
    getMembershipCardData: getMembershipCardData,
    getStreakSummary: getStreakSummary,
    getWeeklyLearningStats: getWeeklyLearningStats,
    getGrowthSummary: getGrowthSummary,
    getBadgeSummary: getBadgeSummary,
    getAchievementBadgeCards: getAchievementBadgeCards,
    getLearningServiceEntries: getLearningServiceEntries,
    getVocabularyReviewEntry: getVocabularyReviewEntry,
    getSettingsEntry: getSettingsEntry,
    getShareEntry: getShareEntry,
    getMakeupCheckinEntry: getMakeupCheckinEntry,
    getProfileApprovalState: getProfileApprovalState,
    getProfileFallbackData: getProfileFallbackData,
    mapProfileRuntimeToViewModel: mapProfileRuntimeToViewModel,
    validateProfileRuntimeWiring: validateProfileRuntimeWiring,
    resetProfileRuntimeWiring: resetProfileRuntimeWiring
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ProfileRuntimeWiring = api;
})();
