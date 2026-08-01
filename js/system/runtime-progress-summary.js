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

  function clampPercent(value) {
    var number = safeNumber(value, 0);
    return Math.max(0, Math.min(100, Math.round(number)));
  }

  var ABILITY_DIMENSION_MAX = Object.freeze({
    course: 500,
    vocabulary: 180,
    grammar: 150,
    reinforcement: 120,
    stageChallenge: 50
  });

  function isRecentTimestamp(value, nowMs) {
    if (typeof value !== "string" || !value) return false;
    var timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return false;
    var age = nowMs - timestamp;
    return age >= 0 && age < 7 * 24 * 60 * 60 * 1000;
  }

  function getWeeklyActivityCounts() {
    var nowMs = Date.now();
    var lessonCount = 0;
    var practiceCount = 0;
    var readingCount = 0;

    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var lessonResults = isPlainObject(learningState.lessonResults) ? learningState.lessonResults : {};
      lessonCount = Object.keys(lessonResults).filter(function (lessonId) {
        var result = lessonResults[lessonId];
        return result && (result.status === "passed" || result.status === "mastered") &&
          isRecentTimestamp(result.completedAt, nowMs);
      }).length;
    } catch (e) {}

    try {
      var practiceState = window.PracticeModuleFramework?.getCurrentPracticeModuleFrameworkState?.() || {};
      var seenActivities = Object.create(null);
      safeArray(practiceState.recentActivities).forEach(function (activity, index) {
        if (!activity || !isRecentTimestamp(activity.createdAt || activity.completedAt || activity.timestamp, nowMs)) return;
        var id = safeString(activity.activityId || activity.attemptId || activity.id, "practice-" + index);
        seenActivities[id] = true;
      });
      practiceCount = Object.keys(seenActivities).length;
    } catch (e) {}

    try {
      var readingState = window.ReadingUserState?.loadReadingUserState?.() || {};
      var readingArticles = isPlainObject(readingState.articles) ? readingState.articles : {};
      readingCount = Object.keys(readingArticles).filter(function (articleId) {
        return isRecentTimestamp(readingArticles[articleId] && readingArticles[articleId].completedAt, nowMs);
      }).length;
    } catch (e) {}

    return {
      weeklyCourseCompletedCount: lessonCount,
      weeklyPracticeCompletedCount: practiceCount,
      weeklyReadingCompletedCount: readingCount
    };
  }

  function getLessonById(lessonId) {
    try {
      var domain = window.CourseContentDomain;
      if (domain && typeof domain.getLesson === "function") {
        return domain.getLesson(lessonId) || null;
      }
    } catch (e) {}
    return null;
  }

  function getLessonTaskCount(lessonId, fallback) {
    try {
      var lesson = getLessonById(lessonId);
      if (lesson && Array.isArray(lesson.microTasks) && lesson.microTasks.length > 0) {
        return lesson.microTasks.length;
      }
      var domain = window.CourseContentDomain;
      if (domain && typeof domain.getTasksByLesson === "function") {
        var tasks = domain.getTasksByLesson(lessonId);
        if (Array.isArray(tasks) && tasks.length > 0) return tasks.length;
      }
    } catch (e) {}
    return fallback;
  }

  function getLessonSessionProgress(lessonId, fallbackTotal) {
    var totalSteps = getLessonTaskCount(lessonId, fallbackTotal);
    var completedSteps = 0;
    var progressPercent = 0;
    try {
      var draft = window.LearningState && typeof window.LearningState.getLessonSessionDraft === "function"
        ? window.LearningState.getLessonSessionDraft(lessonId)
        : null;
      if (draft && draft.lessonId === lessonId && Number.isInteger(draft.currentTaskIndex)) {
        completedSteps = Math.max(0, Math.min(totalSteps, draft.currentTaskIndex));
        progressPercent = totalSteps > 0 ? clampPercent((completedSteps / totalSteps) * 100) : 0;
      }
    } catch (e) {}
    return {
      completedSteps: completedSteps,
      totalSteps: totalSteps,
      progressPercent: progressPercent,
    };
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

      var sessionProgress = getLessonSessionProgress(currentLessonId, currentLessonTotalSteps);
      currentLessonCompletedSteps = sessionProgress.completedSteps;
      currentLessonTotalSteps = sessionProgress.totalSteps;
      currentLessonProgressPercent = sessionProgress.progressPercent;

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
        currentLessonTotalSteps: getLessonTaskCount("pre-a1-001", 18),
      };
    }
  }

  /* ── Streak 计算（从 LearningActivityLedger 读取，不自动 +1）── */
  function getStreakDays() {
    try {
      var ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.getSummary === "function") {
        var summary = ledger.getSummary({ persistedOnly: true });
        return safeNumber(summary.streakDays, 0);
      }
    } catch (e) {}
    return 0;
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
  function getVocabularyConsumerProjection() {
    try {
      var projectionApi = window.VocabularyMemoryConsumerProjection;
      if (!projectionApi || typeof projectionApi.buildVocabularyMemoryConsumerProjection !== "function") return null;
      var learningState = window.LearningState?.getLearningState?.() || {};
      var legacyWords = window.STORE?.getJSON?.("yks_words", {}) || {};
      return projectionApi.buildVocabularyMemoryConsumerProjection({
        memoryItems: learningState.memoryItems || {},
        legacyWords: legacyWords,
        now: nowISO()
      });
    } catch (e) {
      return null;
    }
  }

  function getVocabularyStats() {
    try {
      var projection = getVocabularyConsumerProjection();
      var counts = projection?.counts || {};
      var capability = projection?.capability || {};
      var signals = projection?.recommendationSignals || {};
      return {
        vocabularyLearnedCount: safeNumber(counts.total, 0),
        vocabularyTotalCount: safeNumber(counts.total, 0),
        vocabularyNewCount: safeNumber(counts.new, 0),
        vocabularyDueCount: safeNumber(counts.due, 0),
        vocabularyFocusCount: safeNumber(counts.focus, 0),
        vocabularyLearningCount: safeNumber(counts.learning, 0),
        vocabularyMasteredCount: safeNumber(counts.mastered, 0),
        vocabularySuspendedCount: safeNumber(counts.suspended, 0),
        vocabularyAttemptedCount: safeNumber(counts.attempted, 0),
        vocabularyCapabilityScore: safeNumber(capability.score, 0),
        vocabularyRecommendationSignals: signals,
        vocabularyMemoryProjection: projection
      };
    } catch (e) {
      return {
        vocabularyLearnedCount: 0,
        vocabularyTotalCount: 0,
        vocabularyNewCount: 0,
        vocabularyDueCount: 0,
        vocabularyFocusCount: 0,
        vocabularyLearningCount: 0,
        vocabularyMasteredCount: 0,
        vocabularySuspendedCount: 0,
        vocabularyAttemptedCount: 0,
        vocabularyCapabilityScore: 0,
        vocabularyRecommendationSignals: {}
      };
    }
  }

  /* ── 阅读统计 ── */
  function getReadingStats() {
    try {
      var userStateApi = window.ReadingUserState;
      var contentRegistry = window.ReadingContentRegistry;
      if (userStateApi && contentRegistry && typeof userStateApi.getReadingStateProjection === "function") {
        var projection = userStateApi.getReadingStateProjection({
          state: userStateApi.loadReadingUserState(),
          articles: contentRegistry.getAllReadingArticles(),
          now: new Date().toISOString()
        });
        var unified = projection.summary || {};
        return {
          readingMinutes: safeNumber(unified.readingMinutes, 0),
          articlesRead: safeNumber(unified.completedCount, 0),
          wordsLookedUp: safeNumber(unified.todayNewWords, 0),
          readingStreak: safeNumber(unified.todayReadingMinutes, 0) > 0 ? 1 : 0,
          todayReadingMinutes: safeNumber(unified.todayReadingMinutes, 0),
          todayNewWords: safeNumber(unified.todayNewWords, 0),
          todayReadingProgressPercent: safeNumber(unified.todayProgressPercent, 0),
          readingCompletedCount: safeNumber(unified.completedCount, 0),
          readingProgressRecords: []
        };
      }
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

  /* ── 练习统计（不再从 linkageStats.todayMinutes 读取，避免课程/阅读被误算）── */
  function getPracticeStats() {
    try {
      var practiceState = window.PracticeModuleFramework?.getCurrentPracticeModuleFrameworkState?.() || {};
      var today = isPlainObject(practiceState.today) ? practiceState.today : {};
      var activities = safeArray(practiceState.recentActivities);
      var linkageStats = window.LearningContextLinker?.getActivityStats?.() || {};

      /* practiceMinutes 从 LearningActivityLedger 读取，不再从 linkageStats.todayMinutes 相加 */
      var ledgerPracticeMinutes = 0;
      try {
        var ledger = window.LearningActivityLedger;
        if (ledger && typeof ledger.getSummary === "function") {
          var ledgerSummary = ledger.getSummary({ persistedOnly: true });
          ledgerPracticeMinutes = Math.floor(safeNumber(ledgerSummary.todayPracticeSeconds, 0) / 60);
        }
      } catch (e) {}

      return {
        practiceCompletedCount: Math.max(safeNumber(today.completedPracticeCount, 0), safeNumber(linkageStats.practicesCompleted, 0)),
        practiceMinutes: ledgerPracticeMinutes,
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

  /* ── 徽章进度（完整 15 枚徽章体系，与 app.js badgeDefs 对齐）── */
  function getBadgeProgressList() {
    var streak = getStreakDays();
    var lsStats = getLearningStateStats();
    var readingStats = getReadingStats();
    var practiceStats = getPracticeStats();
    var mistakeStats = getMistakeStats();
    var vocabularyStats = getVocabularyStats();

    var xp = lsStats.xp;
    var courseCount = lsStats.courseCompletedCount;
    var wordCount = vocabularyStats.totalWords || 0;
    var speakCount = practiceStats.practiceCompletedCount;
    var readingCount = readingStats.readingCompletedCount;
    var reviewCount = lsStats.reviewHistoryCount;

    var earlyCount = safeNumber(parseInt(window.STORE?.get?.("yks_early_count") || "0"), 0);
    var nightCount = safeNumber(parseInt(window.STORE?.get?.("yks_night_count") || "0"), 0);
    var shareCount = safeNumber(parseInt(window.STORE?.get?.("yks_share_count") || "0"), 0);
    var comebackCount = safeNumber(parseInt(window.STORE?.get?.("yks_comeback_count") || "0"), 0);
    var challengeCount = safeNumber(parseInt(window.STORE?.get?.("yks_challenge_count") || "0"), 0);
    var pronounceScore = safeNumber(parseInt(window.STORE?.get?.("yks_pronounce_best") || "0"), 0);
    var comboCount = safeNumber(parseInt(window.STORE?.get?.("yks_combo_best") || "0"), 0);

    return [
      { id: "streak", title: "连续开口", description: "每天坚持开口说英语", progress: Math.min(streak, 3), target: 3, status: streak >= 3 ? "unlocked" : (streak > 0 ? "in_progress" : "locked") },
      { id: "words", title: "新词收集", description: "在课程和阅读中收集新词", progress: Math.min(wordCount, 10), target: 10, status: wordCount >= 10 ? "unlocked" : (wordCount > 0 ? "in_progress" : "locked") },
      { id: "habit", title: "习惯养成", description: "培养每日学习的良好习惯", progress: Math.min(streak, 7), target: 7, status: streak >= 7 ? "unlocked" : (streak > 0 ? "in_progress" : "locked") },
      { id: "speaking", title: "口语达人", description: "在口语陪练中勇敢开口", progress: Math.min(speakCount, 10), target: 10, status: speakCount >= 10 ? "unlocked" : (speakCount > 0 ? "in_progress" : "locked") },
      { id: "perfect", title: "满分高手", description: "课程练习获得满分评价", progress: Math.min(courseCount, 5), target: 5, status: courseCount >= 5 ? "unlocked" : (courseCount > 0 ? "in_progress" : "locked") },
      { id: "course", title: "课程达人", description: "完成课程单元学习", progress: Math.min(courseCount, 5), target: 5, status: courseCount >= 5 ? "unlocked" : (courseCount > 0 ? "in_progress" : "locked") },
      { id: "early", title: "早起鸟", description: "早上 8 点前完成学习", progress: Math.min(earlyCount, 1), target: 1, status: earlyCount >= 1 ? "unlocked" : "locked" },
      { id: "night", title: "夜猫子", description: "晚上 10 点后坚持练习", progress: Math.min(nightCount, 1), target: 1, status: nightCount >= 1 ? "unlocked" : "locked" },
      { id: "social", title: "分享达人", description: "分享学习记录给朋友", progress: Math.min(shareCount, 1), target: 1, status: shareCount >= 1 ? "unlocked" : "locked" },
      { id: "xp", title: "经验达人", description: "积累学习经验值", progress: Math.min(xp, 500), target: 500, status: xp >= 500 ? "unlocked" : (xp > 0 ? "in_progress" : "locked") },
      { id: "comeback", title: "卷土重来", description: "中断后重新开始学习", progress: Math.min(comebackCount, 1), target: 1, status: comebackCount >= 1 ? "unlocked" : "locked" },
      { id: "challenge", title: "挑战达人", description: "完成限时挑战活动", progress: Math.min(challengeCount, 1), target: 1, status: challengeCount >= 1 ? "unlocked" : "locked" },
      { id: "review", title: "复习先锋", description: "主动复习已学内容", progress: Math.min(reviewCount, 5), target: 5, status: reviewCount >= 5 ? "unlocked" : (reviewCount > 0 ? "in_progress" : "locked") },
      { id: "pronounce", title: "发音之星", description: "发音评分达到优秀", progress: Math.min(pronounceScore, 80), target: 80, status: pronounceScore >= 80 ? "unlocked" : (pronounceScore > 0 ? "in_progress" : "locked") },
      { id: "combo", title: "连击高手", description: "连续答对课程题目", progress: Math.min(comboCount, 10), target: 10, status: comboCount >= 10 ? "unlocked" : (comboCount > 0 ? "in_progress" : "locked") },
    ];
  }

  /* ── 今日分钟数（从 LearningActivityLedger 读取，只展示已持久化数据）── */
  function getTodayMinutes() {
    try {
      var ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.getSummary === "function") {
        var summary = ledger.getSummary({ persistedOnly: true });
        return safeNumber(summary.todayMinutes, 0);
      }
    } catch (e) {}
    return 0;
  }

  /* ── 本周分钟数（从 LearningActivityLedger 读取最近 7 个本地日期，只展示已持久化数据）── */
  function getWeeklyMinutes() {
    try {
      var ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.getSummary === "function") {
        var summary = ledger.getSummary({ persistedOnly: true });
        return safeNumber(summary.weeklyMinutes, 0);
      }
    } catch (e) {}
    return 0;
  }

  /* ── XP / 等级 / 阶段进度（legacy，保留兼容）── */
  function getXpLevelProgress() {
    var lsStats = getLearningStateStats();
    var xp = lsStats.xp + safeNumber(window.LearningContextLinker?.getActivityStats?.().xp, 0);
    try {
      var xpFromStore = parseInt(window.STORE?.get?.("yks_lesson_xp") || "0") || 0;
      xp = Math.max(xp, xpFromStore);
    } catch (e) {}

    var level = "Pre-A1";
    try {
      /* 优先从 LearningState.currentCefrStage 读取（唯一事实来源） */
      level = window.LearningState?.getCurrentCefrStage?.() || window.STORE?.get?.("yks_user_level") || "Pre-A1";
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
      isLegacy: true,
    };
  }

  /* ── 能力成长值：课程掌握分（500 分）── */
  function computeCourseScore() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var lessonResults = isPlainObject(learningState.lessonResults) ? learningState.lessonResults : {};
      var completedLessons = safeArray(learningState.completedLessons);
      var contributionSum = 0;
      var contributionCount = 0;
      Object.keys(lessonResults).forEach(function (lessonId) {
        var result = lessonResults[lessonId];
        if (!result || (result.status !== "passed" && result.status !== "mastered")) return;
        var contribution = safeNumber(result.abilityGrowthContribution, -1);
        if (contribution < 0) return;
        contributionSum += Math.max(0, Math.round(contribution));
        contributionCount += 1;
      });
      if (contributionCount > 0) {
        var contributionScore = Math.max(0, Math.min(500, Math.round(contributionSum)));
        return {
          score: contributionScore,
          maxScore: 500,
          confidence: Math.min(1, contributionCount / 5),
          evidenceCount: contributionCount,
          source: "provisional_course_growth_v1"
        };
      }

      var totalRequired = 5;
      try {
        var stageProgress = window.StageEngine?.getStageProgress?.(learningState);
        if (stageProgress && stageProgress.totalLessonCount) {
          totalRequired = stageProgress.totalLessonCount;
        }
      } catch (e) {}

      var completedCount = 0;
      var masterySum = 0;
      completedLessons.forEach(function (lessonId) {
        var result = lessonResults[lessonId];
        if (result && (result.status === "passed" || result.status === "mastered")) {
          completedCount++;
          var mastery = safeNumber(result.mastery, 0);
          if (mastery === 0) {
            if (result.status === "mastered") mastery = 0.95;
            else if (result.status === "passed") mastery = 0.80;
          }
          masterySum += mastery;
        }
      });

      var avgMastery = completedCount > 0 ? masterySum / completedCount : 0;
      var completionRatio = totalRequired > 0 ? completedCount / totalRequired : 0;
      var rawScore = completionRatio * avgMastery * 500;
      var score = Math.max(0, Math.min(500, Math.round(rawScore)));

      return {
        score: score,
        maxScore: 500,
        confidence: totalRequired > 0 ? Math.min(1, completedCount / totalRequired) : 0,
        evidenceCount: completedCount,
      };
    } catch (e) {
      return { score: 0, maxScore: 500, confidence: 0, evidenceCount: 0 };
    }
  }

  /* ── 能力成长值：词汇掌握分（180 分）── */
  function computeVocabularyScore() {
    try {
      var projection = getVocabularyConsumerProjection();
      var capability = projection?.capability || {};
      var capabilityRate = Math.max(0, Math.min(100, safeNumber(capability.score, 0)));
      return {
        score: Math.round(capabilityRate / 100 * ABILITY_DIMENSION_MAX.vocabulary),
        maxScore: ABILITY_DIMENSION_MAX.vocabulary,
        confidence: Math.min(1, safeNumber(capability.attemptedCount, 0) / 20),
        evidenceCount: safeNumber(capability.attemptedCount, 0),
        masteredRatio: safeNumber(capability.masteredRatio, 0),
        focusRatio: safeNumber(capability.focusRatio, 0),
        dueRatio: safeNumber(capability.dueRatio, 0),
        learningRatio: safeNumber(capability.learningRatio, 0)
      };
    } catch (e) {
      return { score: 0, maxScore: ABILITY_DIMENSION_MAX.vocabulary, confidence: 0, evidenceCount: 0 };
    }
  }

  /* ── 能力成长值：语法掌握分（150 分）── */
  function computeGrammarScore() {
    try {
      var grammarData = window.STORE?.getJSON?.("yks_grammar_training", { total: 0, correct: 0, weakPoints: [] }) || {};
      var total = safeNumber(grammarData.total, 0);
      var correct = safeNumber(grammarData.correct, 0);

      var accuracy = total > 0 ? correct / total : 0;

      var confidence = 1.0;
      if (total < 10) confidence = 0.3;
      else if (total < 30) confidence = 0.6;

      var cappedAccuracy = Math.min(accuracy, confidence);
      var score = Math.round(cappedAccuracy * 150);
      score = Math.max(0, Math.min(150, score));

      return {
        score: score,
        maxScore: 150,
        confidence: confidence,
        evidenceCount: total,
      };
    } catch (e) {
      return { score: 0, maxScore: 150, confidence: 0, evidenceCount: 0 };
    }
  }

  /* ── 能力成长值：弱点修复与复习稳定性（120 分）── */
  function computeReinforcementScore() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var weaknesses = safeArray(learningState.weaknesses);
      var activeWeaknesses = weaknesses.filter(function (w) { return w && w.status === "active"; });
      var pendingRescuePacks = safeArray(learningState.pendingRescuePacks);
      var completedRescuePacks = safeArray(learningState.completedRescuePacks);
      var reviewHistory = safeArray(learningState.reviewHistory);
      var completedReviews = reviewHistory.filter(function (r) { return r && r.status === "completed"; });

      var rescueBonus = Math.min(completedRescuePacks.length * 20, 100);
      var reviewBonus = Math.min(completedReviews.length * 10, 20);
      var penalty = activeWeaknesses.length * 20 + pendingRescuePacks.length * 15;

      var rawScore = rescueBonus + reviewBonus - penalty;
      var score = Math.max(0, Math.min(120, Math.round(rawScore)));

      var evidenceCount = completedRescuePacks.length + completedReviews.length;

      return {
        score: score,
        maxScore: 120,
        confidence: evidenceCount > 0 ? Math.min(1, evidenceCount / 5) : 0,
        evidenceCount: evidenceCount,
      };
    } catch (e) {
      return { score: 0, maxScore: 120, confidence: 0, evidenceCount: 0 };
    }
  }

  /* ── 能力成长值：阶段挑战维度（50 分）── */
  /* 从 LearningState.challengePassedAt 读取：通过=50/50，未通过=0/50 */
  function computeStageChallengeScore() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var challengePassedAt = learningState.challengePassedAt || null;
      var attempts = Array.isArray(learningState.challengeAttempts) ? learningState.challengeAttempts : [];
      var lastAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null;

      if (challengePassedAt) {
        return {
          score: 50,
          maxScore: 50,
          confidence: 1,
          evidenceCount: attempts.length,
          status: "passed",
          challengePassedAt: challengePassedAt,
          lastAttemptScore: lastAttempt ? lastAttempt.score : null
        };
      }

      if (lastAttempt && !lastAttempt.passed) {
        return {
          score: 0,
          maxScore: 50,
          confidence: 1,
          evidenceCount: attempts.length,
          status: "failed",
          lastAttemptScore: lastAttempt.score,
          weakDimensions: lastAttempt.weakDimensions || []
        };
      }

      if (lastAttempt && lastAttempt.passed) {
        // 有通过记录但 challengePassedAt 未设置（兼容异常）
        return {
          score: 50,
          maxScore: 50,
          confidence: 1,
          evidenceCount: attempts.length,
          status: "passed",
          lastAttemptScore: lastAttempt.score
        };
      }

      return {
        score: 0,
        maxScore: 50,
        confidence: 0,
        evidenceCount: 0,
        status: "not_available"
      };
    } catch (e) {
      return { score: 0, maxScore: 50, confidence: 0, evidenceCount: 0, status: "not_available" };
    }
  }

  /* ── 能力成长值：统一计算入口 ── */
  function getAbilityGrowth() {
    var course = computeCourseScore();
    var vocabulary = computeVocabularyScore();
    var grammar = computeGrammarScore();
    var reinforcement = computeReinforcementScore();
    var stageChallenge = computeStageChallengeScore();

    var totalScore = course.score + vocabulary.score + grammar.score + reinforcement.score + stageChallenge.score;
    totalScore = Math.max(0, Math.min(1000, Math.round(totalScore)));

    var dimensions = [
      { key: "course", score: course.score, maxScore: course.maxScore },
      { key: "vocabulary", score: vocabulary.score, maxScore: vocabulary.maxScore },
      { key: "grammar", score: grammar.score, maxScore: grammar.maxScore },
      { key: "reinforcement", score: reinforcement.score, maxScore: reinforcement.maxScore },
      { key: "stageChallenge", score: stageChallenge.score, maxScore: stageChallenge.maxScore },
    ];

    var weakestDimension = "course";
    var weakestRatio = 1;
    for (var i = 0; i < dimensions.length; i++) {
      var d = dimensions[i];
      if (d.maxScore > 0) {
        var ratio = d.score / d.maxScore;
        if (ratio < weakestRatio) {
          weakestRatio = ratio;
          weakestDimension = d.key;
        }
      }
    }

    /* 从 LearningState 读取当前 CEFR 阶段（优先），降级到 yks_user_level */
    var stage = "Pre-A1";
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      if (learningState.currentCefrStage) {
        stage = learningState.currentCefrStage;
      } else {
        var storedLevel = window.STORE?.get?.("yks_user_level");
        if (storedLevel) stage = storedLevel;
      }
    } catch (e) {}

    return {
      stage: stage,
      score: totalScore,
      maxScore: 1000,
      progressPercent: Math.round((totalScore / 1000) * 100),
      remainingScore: Math.max(0, 1000 - totalScore),
      dimensions: {
        course: course,
        vocabulary: vocabulary,
        grammar: grammar,
        reinforcement: reinforcement,
        stageChallenge: stageChallenge,
      },
      weakestDimension: weakestDimension,
      evidenceBoundary: {
        pronunciation: "mock_excluded",
        listening: "completion_only_excluded",
        speaking: "completion_only_excluded",
        reading: "comprehension_missing_excluded",
        vocabulary: "review_verified_only_lookup_excluded",
      },
    };
  }

  /* ── 阶段状态摘要（委托 StageEngine）── */
  function getStageStatusSummary() {
    try {
      var learningState = window.LearningState?.getLearningState?.() || {};
      var abilityGrowth = getAbilityGrowth();
      return window.StageEngine?.getStageStatusSummary?.(learningState, abilityGrowth) || null;
    } catch (e) {
      return null;
    }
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
    var abilityGrowth = getAbilityGrowth();
    var stageStatusSummary = getStageStatusSummary();
    var todayMinutes = getTodayMinutes();
    var weeklyMinutes = getWeeklyMinutes();
    var streakDays = getStreakDays();
    var weeklyActivity = getWeeklyActivityCounts();

    /* 从 LearningActivityLedger 获取分项数据（只展示已持久化数据） */
    var ledgerSummary = null;
    try {
      var ledger = window.LearningActivityLedger;
      if (ledger && typeof ledger.getSummary === "function") {
        ledgerSummary = ledger.getSummary({ persistedOnly: true });
      }
    } catch (e) {}
    if (!ledgerSummary) ledgerSummary = {};

    return {
      currentLessonId: lessonProgress.currentLessonId,
      currentLessonTitle: lessonProgress.currentLessonTitle,
      currentLessonProgressPercent: lessonProgress.currentLessonProgressPercent,
      currentLessonCompletedSteps: lessonProgress.currentLessonCompletedSteps,
      currentLessonTotalSteps: lessonProgress.currentLessonTotalSteps,
      todayMinutes: todayMinutes,
      weeklyMinutes: weeklyMinutes,
      streakDays: streakDays,
      todayLessonMinutes: Math.floor(safeNumber(ledgerSummary.todayLessonSeconds, 0) / 60),
      todayPracticeMinutes: Math.floor(safeNumber(ledgerSummary.todayPracticeSeconds, 0) / 60),
      todayReadingMinutes: Math.floor(safeNumber(ledgerSummary.todayReadingSeconds, 0) / 60),
      longestStreak: safeNumber(ledgerSummary.longestStreak, 0),
      courseCompletedCount: lsStats.courseCompletedCount,
      weeklyCourseCompletedCount: weeklyActivity.weeklyCourseCompletedCount,
      practiceCompletedCount: practiceStats.practiceCompletedCount,
      weeklyPracticeCompletedCount: weeklyActivity.weeklyPracticeCompletedCount,
      readingMinutes: readingStats.readingMinutes,
      articlesRead: readingStats.articlesRead,
      weeklyReadingCompletedCount: weeklyActivity.weeklyReadingCompletedCount,
      wordsLookedUp: readingStats.wordsLookedUp,
      todayNewWords: readingStats.todayNewWords,
      todayReadingProgressPercent: readingStats.todayReadingProgressPercent,
      vocabularyLearnedCount: vocabStats.vocabularyLearnedCount,
      vocabularyTotalCount: vocabStats.vocabularyTotalCount,
      vocabularyNewCount: vocabStats.vocabularyNewCount,
      vocabularyDueCount: vocabStats.vocabularyDueCount,
      vocabularyFocusCount: vocabStats.vocabularyFocusCount,
      vocabularyLearningCount: vocabStats.vocabularyLearningCount,
      vocabularyMasteredCount: vocabStats.vocabularyMasteredCount,
      vocabularySuspendedCount: vocabStats.vocabularySuspendedCount,
      vocabularyAttemptedCount: vocabStats.vocabularyAttemptedCount,
      vocabularyCapabilityScore: vocabStats.vocabularyCapabilityScore,
      vocabularyRecommendationSignals: vocabStats.vocabularyRecommendationSignals,
      vocabularyMemoryProjection: vocabStats.vocabularyMemoryProjection,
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
      abilityGrowth: abilityGrowth,
      stageStatusSummary: stageStatusSummary,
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
    getAbilityGrowth: getAbilityGrowth,
    getStageStatusSummary: getStageStatusSummary,
    computeStageChallengeScore: computeStageChallengeScore,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.RuntimeProgressSummary = api;
  }
})();
