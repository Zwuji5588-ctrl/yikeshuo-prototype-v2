(function () {
  "use strict";

  var PROFILE_GROWTH_SUMMARY_VERSION = "1.0.0";
  var STATE_TYPE = "profile_growth_summary";
  var SOURCE = "profile_growth_summary_v1";
  var DEFAULT_USER_ID = "mock-user";

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && isFinite(value) ? value : (fallback || 0);
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : (fallback || "");
  }

  function safeArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function nowISO() {
    try {
      return new Date().toISOString();
    } catch (e) {
      return "";
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function createBadge(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, "badge-placeholder"),
      title: safeString(value.title, "成长徽章"),
      description: safeString(value.description, "完成成长目标后解锁"),
      status: safeString(value.status, "locked"),
      progress: safeNumber(value.progress, 0),
      target: Math.max(1, safeNumber(value.target, 1)),
      linkedSystem: safeString(value.linkedSystem, "growth"),
      source: safeString(value.source, SOURCE),
    };
  }

  function getDefaultBadges() {
    return [
      createBadge({ id: "streak-7", title: "坚持一周", description: "连续学习 7 天", status: "in_progress", progress: 0, target: 7, linkedSystem: "home" }),
      createBadge({ id: "streak-winner", title: "连胜达人", description: "连续完成 14 次学习任务", status: "locked", progress: 0, target: 14, linkedSystem: "growth" }),
      createBadge({ id: "lesson-starter", title: "闯关新星", description: "完成第一节课程", status: "in_progress", progress: 0, target: 1, linkedSystem: "home" }),
      createBadge({ id: "reading-sprout", title: "阅读新芽", description: "完成第一篇阅读", status: "in_progress", progress: 0, target: 1, linkedSystem: "reading" }),
      createBadge({ id: "speaking-starter", title: "开口练习者", description: "完成 3 次开口练习", status: "in_progress", progress: 0, target: 3, linkedSystem: "practice" }),
      createBadge({ id: "review-master", title: "复盘达人", description: "完成 5 次复盘", status: "locked", progress: 0, target: 5, linkedSystem: "growth" }),
    ];
  }

  function createWeeklyLearningSummary(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      learningDays: safeNumber(value.learningDays, 0),
      totalMinutes: safeNumber(value.totalMinutes, 0),
      completedLessons: safeNumber(value.completedLessons, 0),
      practiceCount: safeNumber(value.practiceCount, 0),
      readingCount: safeNumber(value.readingCount, 0),
    };
  }

  function createGrowthStatsSummary(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      totalLearningMinutes: safeNumber(value.totalLearningMinutes, 0),
      totalCompletedLessons: safeNumber(value.totalCompletedLessons, 0),
      totalPracticeCount: safeNumber(value.totalPracticeCount, 0),
      totalReadingCount: safeNumber(value.totalReadingCount, 0),
      totalMockXp: safeNumber(value.totalMockXp, 0),
    };
  }

  function createBadgeSummary(input) {
    var badges = Array.isArray(input) ? input.map(createBadge) : [];
    var unlocked = badges.filter(function (badge) { return badge.status === "unlocked"; }).length;
    return {
      total: badges.length,
      unlocked: unlocked,
      inProgress: badges.filter(function (badge) { return badge.status === "in_progress"; }).length,
      badges: badges,
    };
  }

  function createStreakSummary(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      currentDays: safeNumber(value.currentDays, 0),
      bestDays: safeNumber(value.bestDays, safeNumber(value.currentDays, 0)),
      status: safeString(value.status, "mock"),
    };
  }

  function createMilestoneSummary(input) {
    var value = isPlainObject(input) ? input : {};
    return {
      id: safeString(value.id, "milestone-start"),
      title: safeString(value.title, "开始学习"),
      description: safeString(value.description, "完成第一项成长记录"),
      status: safeString(value.status, "pending"),
      progress: safeNumber(value.progress, 0),
      target: Math.max(1, safeNumber(value.target, 1)),
      linkedSystem: safeString(value.linkedSystem, "growth"),
      source: safeString(value.source, SOURCE),
    };
  }

  function getDefaultProfileGrowthSummary() {
    return {
      stateType: STATE_TYPE,
      version: PROFILE_GROWTH_SUMMARY_VERSION,
      userId: DEFAULT_USER_ID,
      profile: {
        nickname: "张同学",
        levelTitle: "成长中的学习者",
        avatarStatus: "placeholder",
      },
      today: {
        learningMinutes: 0,
        completedLessons: 0,
        practiceCount: 0,
        readingCount: 0,
        mockXp: 0,
      },
      streak: createStreakSummary(),
      weekly: createWeeklyLearningSummary(),
      growthStats: createGrowthStatsSummary(),
      badges: getDefaultBadges(),
      milestones: [
        createMilestoneSummary({ id: "first-lesson", title: "第一节课", description: "完成第一节课程", linkedSystem: "home" }),
        createMilestoneSummary({ id: "first-practice", title: "第一次强化", description: "完成第一次强化练习", linkedSystem: "practice" }),
        createMilestoneSummary({ id: "first-reading", title: "第一篇阅读", description: "完成第一篇阅读", linkedSystem: "reading" }),
      ],
      linkedSystems: ["home", "practice", "reading", "growth"],
      source: SOURCE,
      lastUpdatedAt: nowISO(),
    };
  }

  function createProfileGrowthSummaryState(initialData) {
    var base = getDefaultProfileGrowthSummary();
    var value = isPlainObject(initialData) ? initialData : {};
    base.userId = safeString(value.userId, base.userId);
    if (isPlainObject(value.profile)) {
      base.profile.nickname = safeString(value.profile.nickname, base.profile.nickname);
      base.profile.levelTitle = safeString(value.profile.levelTitle, base.profile.levelTitle);
      base.profile.avatarStatus = safeString(value.profile.avatarStatus, base.profile.avatarStatus);
    }
    if (isPlainObject(value.today)) {
      base.today = {
        learningMinutes: safeNumber(value.today.learningMinutes, 0),
        completedLessons: safeNumber(value.today.completedLessons, 0),
        practiceCount: safeNumber(value.today.practiceCount, 0),
        readingCount: safeNumber(value.today.readingCount, 0),
        mockXp: safeNumber(value.today.mockXp, 0),
      };
    }
    if (isPlainObject(value.streak)) base.streak = createStreakSummary(value.streak);
    if (isPlainObject(value.weekly)) base.weekly = createWeeklyLearningSummary(value.weekly);
    if (isPlainObject(value.growthStats)) base.growthStats = createGrowthStatsSummary(value.growthStats);
    if (Array.isArray(value.badges) && value.badges.length) base.badges = value.badges.map(createBadge);
    if (Array.isArray(value.milestones)) base.milestones = value.milestones.map(createMilestoneSummary);
    if (Array.isArray(value.linkedSystems)) base.linkedSystems = safeArray(value.linkedSystems);
    base.lastUpdatedAt = nowISO();
    return base;
  }

  function updateBadgeProgress(state, id, progress) {
    state.badges = state.badges.map(function (badge) {
      if (badge.id !== id) return badge;
      var next = createBadge(badge);
      next.progress = Math.min(next.target, Math.max(0, safeNumber(progress, 0)));
      next.status = next.progress >= next.target ? "unlocked" : "in_progress";
      return next;
    });
  }

  function mergeHomeLearningState(state, homeState) {
    var next = createProfileGrowthSummaryState(state);
    if (!isPlainObject(homeState)) return next;
    var today = isPlainObject(homeState.today) ? homeState.today : {};
    var growth = isPlainObject(homeState.growthSummary) ? homeState.growthSummary : {};
    next.today.learningMinutes = safeNumber(today.studyMinutes, next.today.learningMinutes);
    next.today.completedLessons = safeNumber(today.completedLessonCount, next.today.completedLessons);
    next.today.mockXp = safeNumber(today.xp, next.today.mockXp);
    next.growthStats.totalCompletedLessons = Math.max(next.growthStats.totalCompletedLessons, next.today.completedLessons);
    next.growthStats.totalLearningMinutes = Math.max(next.growthStats.totalLearningMinutes, next.today.learningMinutes);
    next.growthStats.totalMockXp = Math.max(next.growthStats.totalMockXp, safeNumber(growth.totalMockXp, next.today.mockXp));
    next.weekly.completedLessons = Math.max(next.weekly.completedLessons, next.today.completedLessons);
    next.weekly.totalMinutes = Math.max(next.weekly.totalMinutes, next.today.learningMinutes);
    updateBadgeProgress(next, "lesson-starter", next.growthStats.totalCompletedLessons);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function mergePracticeSummary(state, practiceSummary) {
    var next = createProfileGrowthSummaryState(state);
    if (!isPlainObject(practiceSummary)) return next;
    var today = isPlainObject(practiceSummary.today) ? practiceSummary.today : practiceSummary;
    next.today.practiceCount = safeNumber(today.completedPracticeCount, safeNumber(today.practiceCount, next.today.practiceCount));
    next.today.learningMinutes += safeNumber(today.practiceMinutes, 0);
    next.today.mockXp += safeNumber(today.mockXp, 0);
    next.growthStats.totalPracticeCount = Math.max(next.growthStats.totalPracticeCount, next.today.practiceCount);
    next.weekly.practiceCount = Math.max(next.weekly.practiceCount, next.today.practiceCount);
    updateBadgeProgress(next, "speaking-starter", next.growthStats.totalPracticeCount);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function mergeReadingSummary(state, readingSummary) {
    var next = createProfileGrowthSummaryState(state);
    if (!isPlainObject(readingSummary)) return next;
    var stats = isPlainObject(readingSummary.stats) ? readingSummary.stats : readingSummary;
    next.today.readingCount = safeNumber(stats.todayCompletedCount, next.today.readingCount);
    next.today.learningMinutes += safeNumber(stats.todayMinutes, 0);
    next.growthStats.totalReadingCount = Math.max(next.growthStats.totalReadingCount, safeNumber(stats.totalArticles, next.today.readingCount));
    next.growthStats.totalLearningMinutes = Math.max(next.growthStats.totalLearningMinutes, safeNumber(stats.totalMinutes, next.today.learningMinutes));
    next.weekly.readingCount = Math.max(next.weekly.readingCount, next.today.readingCount);
    next.streak.currentDays = Math.max(next.streak.currentDays, safeNumber(stats.streak, 0));
    next.streak.bestDays = Math.max(next.streak.bestDays, next.streak.currentDays);
    updateBadgeProgress(next, "reading-sprout", next.growthStats.totalReadingCount);
    updateBadgeProgress(next, "streak-7", next.streak.currentDays);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function mergeLearningState(state, learningState) {
    var next = createProfileGrowthSummaryState(state);
    if (!isPlainObject(learningState)) return next;
    var completedLessons = safeArray(learningState.completedLessons);
    var lessonResults = isPlainObject(learningState.lessonResults) ? learningState.lessonResults : {};
    var completedReviews = safeArray(learningState.reviewHistory).filter(function (item) {
      return item && item.status === "completed";
    });
    var activityDates = Object.keys(lessonResults).map(function (id) { return lessonResults[id] && lessonResults[id].completedAt; })
      .concat(completedReviews.map(function (item) { return item.completedAt; }))
      .filter(Boolean)
      .map(function (value) { return String(value).slice(0, 10); });
    var uniqueDates = Array.from(new Set(activityDates));
    var today = new Date();
    var streakDays = 0;
    for (var dayOffset = 0; dayOffset <= uniqueDates.length; dayOffset += 1) {
      var expected = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dayOffset).toISOString().slice(0, 10);
      if (uniqueDates.indexOf(expected) >= 0) streakDays += 1;
      else if (dayOffset > 0 || uniqueDates.indexOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).toISOString().slice(0, 10)) < 0) break;
    }
    var derivedMockXp = (completedLessons.length * 10) + (completedReviews.length * 5);
    next.today.completedLessons = Math.max(next.today.completedLessons, completedLessons.length);
    next.today.practiceCount = Math.max(next.today.practiceCount, completedReviews.length);
    next.today.mockXp = Math.max(next.today.mockXp, derivedMockXp);
    next.streak.currentDays = Math.max(next.streak.currentDays, streakDays);
    next.streak.bestDays = Math.max(next.streak.bestDays, next.streak.currentDays);
    next.growthStats.totalMockXp = Math.max(next.growthStats.totalMockXp, derivedMockXp);
    next.growthStats.totalCompletedLessons = Math.max(next.growthStats.totalCompletedLessons, completedLessons.length);
    next.growthStats.totalPracticeCount = Math.max(next.growthStats.totalPracticeCount, completedReviews.length);
    next.weekly.completedLessons = Math.max(next.weekly.completedLessons, completedLessons.length);
    next.weekly.practiceCount = Math.max(next.weekly.practiceCount, completedReviews.length);
    updateBadgeProgress(next, "lesson-starter", next.growthStats.totalCompletedLessons);
    updateBadgeProgress(next, "speaking-starter", next.growthStats.totalPracticeCount);
    updateBadgeProgress(next, "streak-7", next.streak.currentDays);
    next.lastUpdatedAt = nowISO();
    return next;
  }

  function createProfileGrowthSnapshot(context) {
    var value = isPlainObject(context) ? context : {};
    var state = createProfileGrowthSummaryState(value.state);
    state = mergeHomeLearningState(state, value.homeState);
    state = mergePracticeSummary(state, value.practiceSummary);
    state = mergeReadingSummary(state, value.readingSummary);
    state = mergeLearningState(state, value.learningState);
    return state;
  }

  function getProfileGrowthSummary(state) {
    var value = createProfileGrowthSummaryState(state);
    return {
      userId: value.userId,
      profile: clone(value.profile),
      today: clone(value.today),
      streak: clone(value.streak),
      weekly: clone(value.weekly),
      growthStats: clone(value.growthStats),
      badgeSummary: createBadgeSummary(value.badges),
      milestoneCount: value.milestones.length,
      lastUpdatedAt: value.lastUpdatedAt,
    };
  }

  function validateProfileGrowthState(state) {
    if (!isPlainObject(state) || state.stateType !== STATE_TYPE) return false;
    if (!isPlainObject(state.profile) || !isPlainObject(state.today)) return false;
    if (!isPlainObject(state.streak) || !isPlainObject(state.weekly)) return false;
    if (!isPlainObject(state.growthStats)) return false;
    if (!Array.isArray(state.badges) || state.badges.length < 6) return false;
    if (!Array.isArray(state.milestones) || !Array.isArray(state.linkedSystems)) return false;
    return state.badges.every(function (badge) {
      return badge && typeof badge.id === "string" && typeof badge.title === "string" &&
        typeof badge.description === "string" && typeof badge.status === "string" &&
        typeof badge.progress === "number" && typeof badge.target === "number" &&
        typeof badge.linkedSystem === "string" && typeof badge.source === "string";
    });
  }

  function textElement(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }

  function renderProfileGrowthSummary(container, state) {
    if (!container || typeof document === "undefined") return null;
    var value = createProfileGrowthSummaryState(state);
    container.innerHTML = "";
    var root = document.createElement("section");
    root.className = "profile-growth";
    root.setAttribute("aria-label", "成长摘要");

    var heading = document.createElement("div");
    heading.className = "profile-growth__summary";
    var headingCopy = document.createElement("div");
    headingCopy.appendChild(textElement("h2", "profile-growth__title", "成长摘要"));
    headingCopy.appendChild(textElement("p", "profile-growth__hint", "本周学习 " + value.weekly.totalMinutes + " 分钟 · 连续 " + value.streak.currentDays + " 天"));
    heading.appendChild(headingCopy);
    heading.appendChild(textElement("strong", "profile-growth__streak", value.today.mockXp + " XP"));
    root.appendChild(heading);

    var stats = document.createElement("div");
    stats.className = "profile-growth__stats";
    [
      [value.today.completedLessons, "课程"],
      [value.today.practiceCount, "练习"],
      [value.today.readingCount, "阅读"],
      [value.today.learningMinutes, "分钟"],
    ].forEach(function (item) {
      var stat = document.createElement("div");
      stat.className = "profile-growth__stat";
      stat.appendChild(textElement("strong", "", String(item[0])));
      stat.appendChild(textElement("span", "", item[1]));
      stats.appendChild(stat);
    });
    root.appendChild(stats);

    var badges = document.createElement("div");
    badges.className = "profile-growth__badges";
    value.badges.slice(0, 3).forEach(function (badge) {
      var item = document.createElement("div");
      item.className = "profile-growth__badge";
      item.appendChild(textElement("strong", "", badge.title));
      item.appendChild(textElement("span", "", badge.progress + "/" + badge.target));
      badges.appendChild(item);
    });
    root.appendChild(badges);
    container.appendChild(root);
    return root;
  }

  var currentState = getDefaultProfileGrowthSummary();

  function updateProfileGrowthSummaryState(partial) {
    currentState = createProfileGrowthSummaryState(isPlainObject(partial) ? partial : currentState);
    return clone(currentState);
  }

  function getCurrentProfileGrowthSummaryState() {
    return clone(currentState);
  }

  function resetProfileGrowthSummaryState() {
    currentState = getDefaultProfileGrowthSummary();
    return clone(currentState);
  }

  var api = {
    PROFILE_GROWTH_SUMMARY_VERSION: PROFILE_GROWTH_SUMMARY_VERSION,
    getDefaultProfileGrowthSummary: getDefaultProfileGrowthSummary,
    createProfileGrowthSummaryState: createProfileGrowthSummaryState,
    createWeeklyLearningSummary: createWeeklyLearningSummary,
    createGrowthStatsSummary: createGrowthStatsSummary,
    createBadgeSummary: createBadgeSummary,
    createStreakSummary: createStreakSummary,
    createMilestoneSummary: createMilestoneSummary,
    createProfileGrowthSnapshot: createProfileGrowthSnapshot,
    mergeHomeLearningState: mergeHomeLearningState,
    mergePracticeSummary: mergePracticeSummary,
    mergeReadingSummary: mergeReadingSummary,
    mergeLearningState: mergeLearningState,
    getProfileGrowthSummary: getProfileGrowthSummary,
    validateProfileGrowthState: validateProfileGrowthState,
    renderProfileGrowthSummary: renderProfileGrowthSummary,
    updateProfileGrowthSummaryState: updateProfileGrowthSummaryState,
    getCurrentProfileGrowthSummaryState: getCurrentProfileGrowthSummaryState,
    resetProfileGrowthSummaryState: resetProfileGrowthSummaryState,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.ProfileGrowthSummary = api;
})();
