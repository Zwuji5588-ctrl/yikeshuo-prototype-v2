/* ── 统一 Runtime Progress Summary ──
 * 所有页面展示的用户数据必须来自此 summary，禁止页面各自写死假数据。
 * 数据源：LearningState + STORE (localStorage) + 各模块框架 state
 * 不接真实后端 / ASR / AI / 支付。
 */
(function () {
  "use strict";

  function nowISO() {
    try { return new Date().toISOString(); } catch (e) { return ""; }
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && isFinite(value) ? value : (fallback || 0);
  }

  function safeArray(value) {
    return Array.isArray(value) ? value.slice() : [];
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : (fallback || "");
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  /* ── 获取当前课程进度 ── */
  function getCurrentLessonProgress() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var lessonResults = isPlainObject(learningState.lessonResults) ? learningState.lessonResults : {};
      var completedLessons = safeArray(learningState.completedLessons);
      var lessonIds = Object.keys(lessonResults).filter(function (id) {
        return lessonResults[id] && ["passed", "mastered"].indexOf(lessonResults[id].status) >= 0;
      }).sort(function (a, b) {
        return String(lessonResults[b].completedAt || "").localeCompare(String(lessonResults[a].completedAt || ""));
      });

      var currentLessonId = null;
      var currentLessonTitle = null;
      var currentLessonProgressPercent = 0;
      var currentLessonCompletedSteps = 0;
      var currentLessonTotalSteps = 18;

      try {
        var homeState = window.HomeLearningState?.getCurrentHomeLearningState?.() || {};
        var course = homeState.currentCourse || {};
        currentLessonId = course.lessonId || "pre-a1-001";
        currentLessonTitle = course.lessonTitle || "Pre-A1 · 第一课";
      } catch (e) {}

      if (completedLessons.length > 0) {
        var lastCompleted = lessonResults[completedLessons[completedLessons.length - 1]];
        if (lastCompleted && lastCompleted.status === "passed" && lastCompleted.nextLessonId) {
          currentLessonId = lastCompleted.nextLessonId;
        }
      }

      try {
        var storedProgress = window.STORE?.getJSON?.("yks_theme_progress", {}) || {};
        currentLessonProgressPercent = safeNumber(storedProgress.progress, 0);
      } catch (e) {}

      if (currentLessonProgressPercent >= 100) currentLessonProgressPercent = 100;

      return {
        currentLessonId: currentLessonId,
        currentLessonTitle: currentLessonTitle,
        currentLessonProgressPercent: currentLessonProgressPercent,
        currentLessonCompletedSteps: currentLessonCompletedSteps,
        currentLessonTotalSteps: currentLessonTotalSteps,
      };
    } catch (e) {
      return {
        currentLessonId: "pre-a1-001",
        currentLessonTitle: "Pre-A1 · 第一课",
        currentLessonProgressPercent: 0,
        currentLessonCompletedSteps: 0,
        currentLessonTotalSteps: 18,
      };
    }
  }

  /* ── Streak 计算（从 STORE 读取）── */
  function getStreakDays() {
    try {
      var data = window.STORE?.getJSON?.("yks_streak", { days: 0, lastDate: "" }) || {};
      var today = new Date().toISOString().slice(0, 10);
      if (data.lastDate === today) return safeNumber(data.days, 0);
      var yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      return data.lastDate === yesterday ? safeNumber(data.days, 0) + 1 : (data.lastDate ? 1 : 0);
    } catch (e) {
      return 0;
    }
  }

  /* ── 从 LearningState 获取 activity 统计 ── */
  function getLearningStateStats() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var lessonResults = isPlainObject(learningState.lessonResults) ? learningState.lessonResults : {};
      var completedLessons = safeArray(learningState.completedLessons);
      var reviewHistory = safeArray(learningState.reviewHistory);
      var pendingRescuePacks = safeArray(learningState.pendingRescuePacks);
      var weakChunks = safeArray(learningState.weakChunks);

      var courseCompletedCount = completedLessons.length;
      var lessonResultValues = Object.values(lessonResults).filter(function (r) { return r && r.status === "passed" || r && r.status === "mastered"; });
      var xp = lessonResultValues.reduce(function (sum, r) { return sum + safeNumber(r.score, 10); }, 0);
      xp += reviewHistory.length * 5;

      return {
        courseCompletedCount: courseCompletedCount,
        xp: xp,
        weakChunks: weakChunks,
        pendingRescuePacks: pendingRescuePacks,
        reviewHistoryCount: reviewHistory.length,
      };
    } catch (e) {
      return { courseCompletedCount: 0, xp: 0, weakChunks: [], pendingRescuePacks: [], reviewHistoryCount: 0 };
    }
  }

  /* ── 从 GrowthRecord 获取成长数据 ── */
  function getGrowthSeries() {
    try {
      var growthData = window.STORE?.getJSON?.("yks_growth_record", {
        firstSpeakDate: null,
        firstSpeakScore: 0,
        scores: { pronunciation: [], fluency: [], duration: [], vocabulary: [] },
      }) || {};

      var pronunciation = safeArray(growthData.scores?.pronunciation).map(function (item) {
        return { date: item.date, value: item.score };
      });

      return {
        pronunciation: pronunciation,
        fluency: safeArray(growthData.scores?.fluency).map(function (item) { return { date: item.date, value: item.score }; }),
        duration: safeArray(growthData.scores?.duration).map(function (item) { return { date: item.date, value: item.score }; }),
        vocabulary: safeArray(growthData.scores?.vocabulary).map(function (item) { return { date: item.date, value: item.score }; }),
        hasData: pronunciation.length > 0,
      };
    } catch (e) {
      return { pronunciation: [], fluency: [], duration: [], vocabulary: [], hasData: false };
    }
  }

  /* ── 词汇统计 ── */
  function getVocabularyStats() {
    try {
      var wordStore = window.STORE?.getJSON?.("yks_words", {}) || {};
      return {
        vocabularyLearnedCount: Object.keys(wordStore).length,
      };
    } catch (e) {
      return { vocabularyLearnedCount: 0 };
    }
  }

  /* ── 阅读统计 ── */
  function getReadingStats() {
    try {
      var readingState = window.ReadingModuleFramework?.getCurrentReadingModuleFrameworkState?.() || {};
      var items = safeArray(readingState.items);
      var completedItems = items.filter(function (item) { return item && item.isCompleted; });
      var progress = safeArray(readingState.progress);
      var today = new Date().toISOString().slice(0, 10);
      var todayProgress = progress.filter(function (record) {
        return record && String(record.readDate || "").slice(0, 10) === today;
      });
      var readingMinutes = progress.reduce(function (total, record) {
        return total + safeNumber(record && record.readMinutes, 0);
      }, 0);
      var wordsLookedUp = progress.reduce(function (total, record) {
        return total + safeNumber(record && record.newWordsCount, 0);
      }, 0);
      var todayReadingMinutes = todayProgress.reduce(function (total, record) {
        return total + safeNumber(record && record.readMinutes, 0);
      }, 0);
      var todayNewWords = todayProgress.reduce(function (total, record) {
        return total + safeNumber(record && record.newWordsCount, 0);
      }, 0);
      var todayReadingProgressPercent = todayProgress.reduce(function (highest, record) {
        return Math.max(highest, safeNumber(record && record.progress, 0));
      }, 0);

      return {
        readingMinutes: readingMinutes,
        articlesRead: completedItems.length,
        wordsLookedUp: wordsLookedUp,
        readingStreak: todayProgress.length ? 1 : 0,
        todayReadingMinutes: todayReadingMinutes,
        todayNewWords: todayNewWords,
        todayReadingProgressPercent: todayReadingProgressPercent,
        readingCompletedCount: completedItems.length,
        readingProgressRecords: progress,
      };
    } catch (e) {
      return { readingMinutes: 0, articlesRead: 0, wordsLookedUp: 0, readingStreak: 0, todayReadingMinutes: 0, todayNewWords: 0, todayReadingProgressPercent: 0, readingCompletedCount: 0, readingProgressRecords: [] };
    }
  }

  /* ── 练习统计 ── */
  function getPracticeStats() {
    try {
      var practiceState = window.PracticeModuleFramework?.getCurrentPracticeModuleFrameworkState?.() || {};
      var today = isPlainObject(practiceState.today) ? practiceState.today : {};
      var activities = safeArray(practiceState.recentActivities);
      var linkageStats = window.LearningContextLinker?.getActivityStats?.() || {};

      return {
        practiceCompletedCount: Math.max(safeNumber(today.completedPracticeCount, 0), safeNumber(linkageStats.practicesCompleted, 0)),
        practiceMinutes: safeNumber(today.practiceMinutes, 0) + safeNumber(linkageStats.todayMinutes, 0),
        practiceXp: safeNumber(today.mockXp, 0) + safeNumber(linkageStats.xp, 0),
        dailyChallengeCompletedCount: safeNumber(linkageStats.dailyChallengeCompletedCount, 0),
        wordMatchCompletedCount: safeNumber(linkageStats.wordMatchCompletedCount, 0),
        expressionChallengeCompletedCount: safeNumber(linkageStats.expressionChallengeCompletedCount, 0),
        wordRootPracticeCount: safeNumber(linkageStats.wordRootPracticeCount, 0),
        scenarioSpeakingCompletedCount: safeNumber(linkageStats.scenarioSpeakingCompletedCount, 0),
        accentChallengeCompletedCount: safeNumber(linkageStats.accentChallengeCompletedCount, 0),
        recentActivities: activities,
      };
    } catch (e) {
      return { practiceCompletedCount: 0, practiceMinutes: 0, practiceXp: 0, dailyChallengeCompletedCount: 0, wordMatchCompletedCount: 0, expressionChallengeCompletedCount: 0, wordRootPracticeCount: 0, scenarioSpeakingCompletedCount: 0, accentChallengeCompletedCount: 0, recentActivities: [] };
    }
  }

  /* ── 错题本统计 ── */
  function getMistakeStats() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var reviewHistory = safeArray(learningState.reviewHistory);
      var completedRescuePacks = safeArray(learningState.completedRescuePacks);
      var weaknessItems = safeArray(learningState.weaknesses).filter(function (w) { return w && w.status === "active"; });

      return {
        mistakeFixedCount: reviewHistory.filter(function (r) { return r && r.status === "completed"; }).length,
        mistakeTotalCount: weaknessItems.length + safeArray(learningState.pendingRescuePacks).length,
        completedRescuePacks: completedRescuePacks,
        activeWeaknesses: weaknessItems,
      };
    } catch (e) {
      return { mistakeFixedCount: 0, mistakeTotalCount: 0, completedRescuePacks: [], activeWeaknesses: [] };
    }
  }

  /* ── 徽章进度（从 activity stats 计算）── */
  function getBadgeProgressList() {
    var streak = getStreakDays();
    var lsStats = getLearningStateStats();
    var readingStats = getReadingStats();
    var practiceStats = getPracticeStats();
    var mistakeStats = getMistakeStats();

    return [
      { id: "streak-7", title: "坚持一周", description: "连续学习 7 天", progress: Math.min(streak, 7), target: 7, status: streak >= 7 ? "unlocked" : (streak > 0 ? "in_progress" : "locked") },
      { id: "streak-winner", title: "连胜达人", description: "连续完成 14 次学习任务", progress: Math.min(lsStats.courseCompletedCount + practiceStats.practiceCompletedCount, 14), target: 14, status: (lsStats.courseCompletedCount + practiceStats.practiceCompletedCount) >= 14 ? "unlocked" : ((lsStats.courseCompletedCount + practiceStats.practiceCompletedCount) > 0 ? "in_progress" : "locked") },
      { id: "lesson-starter", title: "闯关新星", description: "完成第一节课程", progress: Math.min(lsStats.courseCompletedCount, 1), target: 1, status: lsStats.courseCompletedCount >= 1 ? "unlocked" : (lsStats.courseCompletedCount > 0 ? "in_progress" : "locked") },
      { id: "reading-sprout", title: "阅读新芽", description: "完成第一篇阅读", progress: Math.min(readingStats.readingCompletedCount, 1), target: 1, status: readingStats.readingCompletedCount >= 1 ? "unlocked" : (readingStats.readingCompletedCount > 0 ? "in_progress" : "locked") },
      { id: "speaking-starter", title: "开口练习者", description: "完成 3 次开口练习", progress: Math.min(practiceStats.practiceCompletedCount, 3), target: 3, status: practiceStats.practiceCompletedCount >= 3 ? "unlocked" : (practiceStats.practiceCompletedCount > 0 ? "in_progress" : "locked") },
      { id: "review-master", title: "复盘达人", description: "完成 5 次复盘", progress: Math.min(mistakeStats.mistakeFixedCount, 5), target: 5, status: mistakeStats.mistakeFixedCount >= 5 ? "unlocked" : (mistakeStats.mistakeFixedCount > 0 ? "in_progress" : "locked") },
      { id: "daily-challenge", title: "每日挑战", description: "完成每日挑战", progress: Math.min(practiceStats.dailyChallengeCompletedCount, 1), target: 1, status: practiceStats.dailyChallengeCompletedCount >= 1 ? "unlocked" : "locked" },
      { id: "word-match", title: "单词消消乐", description: "完成单词消消乐", progress: Math.min(practiceStats.wordMatchCompletedCount, 1), target: 1, status: practiceStats.wordMatchCompletedCount >= 1 ? "unlocked" : "locked" },
    ];
  }

  /* ── 今日分钟数 ── */
  function getTodayMinutes() {
    try {
      var homeState = window.HomeLearningState?.getCurrentHomeLearningState?.() || {};
      var studyMinutes = safeNumber(homeState.today?.studyMinutes, 0);
      var readingStats = getReadingStats();
      var practiceStats = getPracticeStats();
      return studyMinutes + readingStats.todayReadingMinutes + practiceStats.practiceMinutes;
    } catch (e) {
      return 0;
    }
  }

  /* ── 本周分钟数 ── */
  function getWeeklyMinutes() {
    try {
      var homeState = window.HomeLearningState?.getCurrentHomeLearningState?.() || {};
      var studyMinutes = safeNumber(homeState.today?.studyMinutes, 0);
      return studyMinutes;
    } catch (e) {
      return 0;
    }
  }

  /* ── XP / 等级 / 阶段进度 ── */
  function getXpLevelProgress() {
    var lsStats = getLearningStateStats();
    var xp = lsStats.xp + safeNumber(window.LearningContextLinker?.getActivityStats?.().xp, 0);
    try {
      var xpFromStore = parseInt(window.STORE?.get?.("yks_lesson_xp") || "0") || 0;
      xp = Math.max(xp, xpFromStore);
    } catch (e) {}

    var level = "Pre-A1";
    try {
      level = window.STORE?.get?.("yks_user_level") || "Pre-A1";
    } catch (e) {}

    var levelXpMap = {
      "Pre-A1": { max: 500, label: "Pre-A1", next: "A1" },
      "A1": { max: 1000, label: "A1", next: "A2" },
      "A2": { max: 2000, label: "A2", next: "B1" },
      "B1": { max: 4000, label: "B1", next: "B2" },
    };
    var levelConfig = levelXpMap[level] || levelXpMap["Pre-A1"];
    var xpMax = levelConfig.max;
    var xpPercent = Math.min(Math.round((xp / xpMax) * 100), 100);

    return {
      xp: xp,
      currentLevel: level,
      currentStage: levelConfig.label,
      levelProgressPercent: xpPercent,
      xpMax: xpMax,
      nextLevel: levelConfig.next,
      gap: Math.max(0, xpMax - xp),
    };
  }

  /* ── 构建完整 progressSummary ── */
  function buildProgressSummary() {
    var lessonProgress = getCurrentLessonProgress();
    var lsStats = getLearningStateStats();
    var growthSeries = getGrowthSeries();
    var vocabStats = getVocabularyStats();
    var readingStats = getReadingStats();
    var practiceStats = getPracticeStats();
    var mistakeStats = getMistakeStats();
    var badgeProgressList = getBadgeProgressList();
    var xpLevel = getXpLevelProgress();
    var todayMinutes = getTodayMinutes();
    var weeklyMinutes = getWeeklyMinutes();
    var streakDays = getStreakDays();

    return {
      currentLessonId: lessonProgress.currentLessonId,
      currentLessonTitle: lessonProgress.currentLessonTitle,
      currentLessonProgressPercent: lessonProgress.currentLessonProgressPercent,
      currentLessonCompletedSteps: lessonProgress.currentLessonCompletedSteps,
      currentLessonTotalSteps: lessonProgress.currentLessonTotalSteps,
      todayMinutes: todayMinutes,
      weeklyMinutes: weeklyMinutes,
      streakDays: streakDays,
      courseCompletedCount: lsStats.courseCompletedCount,
      practiceCompletedCount: practiceStats.practiceCompletedCount,
      readingMinutes: readingStats.readingMinutes,
      articlesRead: readingStats.articlesRead,
      wordsLookedUp: readingStats.wordsLookedUp,
      todayNewWords: readingStats.todayNewWords,
      todayReadingProgressPercent: readingStats.todayReadingProgressPercent,
      vocabularyLearnedCount: vocabStats.vocabularyLearnedCount,
      mistakeFixedCount: mistakeStats.mistakeFixedCount,
      pronunciationPracticeCount: practiceStats.practiceCompletedCount,
      listeningPracticeCount: practiceStats.practiceCompletedCount,
      vocabularyReviewCount: practiceStats.practiceCompletedCount,
      dailyChallengeCompletedCount: practiceStats.dailyChallengeCompletedCount,
      wordMatchCompletedCount: practiceStats.wordMatchCompletedCount,
      expressionChallengeCompletedCount: practiceStats.expressionChallengeCompletedCount,
      wordRootPracticeCount: practiceStats.wordRootPracticeCount,
      scenarioSpeakingCompletedCount: practiceStats.scenarioSpeakingCompletedCount,
      accentChallengeCompletedCount: practiceStats.accentChallengeCompletedCount,
      xp: xpLevel.xp,
      currentLevel: xpLevel.currentLevel,
      currentStage: xpLevel.currentStage,
      levelProgressPercent: xpLevel.levelProgressPercent,
      badgeProgressList: badgeProgressList,
      growthSeries: growthSeries,
      weakChunks: lsStats.weakChunks,
      pendingRescuePacks: lsStats.pendingRescuePacks,
      reviewHistoryCount: lsStats.reviewHistoryCount,
      emptyState: (streakDays === 0 && todayMinutes === 0 && lsStats.courseCompletedCount === 0 && practiceStats.practiceCompletedCount === 0 && readingStats.articlesRead === 0),
    };
  }

  var api = {
    buildProgressSummary: buildProgressSummary,
    getCurrentLessonProgress: getCurrentLessonProgress,
    getStreakDays: getStreakDays,
    getLearningStateStats: getLearningStateStats,
    getGrowthSeries: getGrowthSeries,
    getVocabularyStats: getVocabularyStats,
    getReadingStats: getReadingStats,
    getPracticeStats: getPracticeStats,
    getMistakeStats: getMistakeStats,
    getBadgeProgressList: getBadgeProgressList,
    getTodayMinutes: getTodayMinutes,
    getWeeklyMinutes: getWeeklyMinutes,
    getXpLevelProgress: getXpLevelProgress,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.RuntimeProgressSummary = api;
  }
})();
