(function () {
  "use strict";

  var HOME_LEARNING_STATE_VERSION = "1.0.0";
  var STATE_TYPE = "home_learning_state";
  var SNAPSHOT_TYPE = "home_learning_snapshot";
  var DEFAULT_USER_ID = "mock-user";
  var DEFAULT_LESSON_ID = "pre-a1-001";
  var DEFAULT_LESSON_TITLE = "Pre-A1 · 第一课";
  var DEFAULT_NEXT_LESSON_ID = "pre-a1-002";
  var DEFAULT_NEXT_LESSON_TITLE = "下一课占位";
  var COMPLETION_SOURCE = "lesson_completion_pipeline";
  var DEFAULT_XP_DELTA = 10;

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function nowISO() {
    return new Date().toISOString();
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && !isNaN(value) ? value : fallback;
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : fallback;
  }

  /* ── Default State ── */
  function getDefaultHomeLearningState() {
    return {
      stateType: STATE_TYPE,
      version: HOME_LEARNING_STATE_VERSION,
      userId: DEFAULT_USER_ID,
      today: {
        completedLessonCount: 0,
        xp: 0,
        studyMinutes: 0,
        speechMockCount: 0,
        averageSpeechScore: null,
      },
      currentCourse: {
        lessonId: DEFAULT_LESSON_ID,
        lessonTitle: DEFAULT_LESSON_TITLE,
        stageLabel: "Pre-A1 起步阶段",
        progressLabel: "准备开始",
        status: "ready",
      },
      nextLesson: {
        lessonId: DEFAULT_NEXT_LESSON_ID,
        lessonTitle: DEFAULT_NEXT_LESSON_TITLE,
        status: "placeholder",
      },
      recentCompletedLessons: [],
      growthSummary: {
        totalMockXp: 0,
        lastGrowthMessage: "尚未开始学习",
        status: "mock",
      },
      lastUpdatedAt: nowISO(),
    };
  }

  function createHomeLearningState(initialData) {
    var base = getDefaultHomeLearningState();
    if (!isPlainObject(initialData)) return base;
    if (typeof initialData.userId === "string") base.userId = initialData.userId;
    if (isPlainObject(initialData.today)) {
      base.today = {
        completedLessonCount: safeNumber(initialData.today.completedLessonCount, 0),
        xp: safeNumber(initialData.today.xp, 0),
        studyMinutes: safeNumber(initialData.today.studyMinutes, 0),
        speechMockCount: safeNumber(initialData.today.speechMockCount, 0),
        averageSpeechScore: typeof initialData.today.averageSpeechScore === "number"
          ? initialData.today.averageSpeechScore
          : null,
      };
    }
    if (isPlainObject(initialData.currentCourse)) {
      base.currentCourse = {
        lessonId: safeString(initialData.currentCourse.lessonId, DEFAULT_LESSON_ID),
        lessonTitle: safeString(initialData.currentCourse.lessonTitle, DEFAULT_LESSON_TITLE),
        stageLabel: safeString(initialData.currentCourse.stageLabel, "Pre-A1 起步阶段"),
        progressLabel: safeString(initialData.currentCourse.progressLabel, "准备开始"),
        status: safeString(initialData.currentCourse.status, "ready"),
      };
    }
    if (isPlainObject(initialData.nextLesson)) {
      base.nextLesson = {
        lessonId: safeString(initialData.nextLesson.lessonId, DEFAULT_NEXT_LESSON_ID),
        lessonTitle: safeString(initialData.nextLesson.lessonTitle, DEFAULT_NEXT_LESSON_TITLE),
        status: safeString(initialData.nextLesson.status, "placeholder"),
      };
    }
    if (Array.isArray(initialData.recentCompletedLessons)) {
      base.recentCompletedLessons = initialData.recentCompletedLessons.slice(0, 10);
    }
    if (isPlainObject(initialData.growthSummary)) {
      base.growthSummary = {
        totalMockXp: safeNumber(initialData.growthSummary.totalMockXp, 0),
        lastGrowthMessage: safeString(initialData.growthSummary.lastGrowthMessage, "尚未开始学习"),
        status: safeString(initialData.growthSummary.status, "mock"),
      };
    }
    base.lastUpdatedAt = safeString(initialData.lastUpdatedAt, nowISO());
    return base;
  }

  /* ── Validation ── */
  function validateHomeLearningState(state) {
    if (!isPlainObject(state)) return false;
    if (state.stateType !== STATE_TYPE) return false;
    if (typeof state.version !== "string" || !state.version) return false;
    if (typeof state.userId !== "string" || !state.userId) return false;
    if (!isPlainObject(state.today)) return false;
    if (typeof state.today.completedLessonCount !== "number") return false;
    if (typeof state.today.xp !== "number") return false;
    if (typeof state.today.studyMinutes !== "number") return false;
    if (typeof state.today.speechMockCount !== "number") return false;
    if (state.today.averageSpeechScore !== null && typeof state.today.averageSpeechScore !== "number") return false;
    if (!isPlainObject(state.currentCourse)) return false;
    if (typeof state.currentCourse.lessonId !== "string" || !state.currentCourse.lessonId) return false;
    if (!isPlainObject(state.nextLesson)) return false;
    if (typeof state.nextLesson.status !== "string") return false;
    if (!Array.isArray(state.recentCompletedLessons)) return false;
    if (!isPlainObject(state.growthSummary)) return false;
    if (typeof state.growthSummary.totalMockXp !== "number") return false;
    if (typeof state.lastUpdatedAt !== "string" || !state.lastUpdatedAt) return false;
    return true;
  }

  /* ── Snapshot ── */
  function createHomeLearningSnapshot(state) {
    if (!isPlainObject(state)) return null;
    var snap = {
      snapshotType: SNAPSHOT_TYPE,
      version: HOME_LEARNING_STATE_VERSION,
      takenAt: nowISO(),
      state: JSON.parse(JSON.stringify(state)),
    };
    return snap;
  }

  function validateHomeLearningSnapshot(snapshot) {
    if (!isPlainObject(snapshot)) return false;
    if (snapshot.snapshotType !== SNAPSHOT_TYPE) return false;
    if (typeof snapshot.takenAt !== "string" || !snapshot.takenAt) return false;
    if (!isPlainObject(snapshot.state)) return false;
    return validateHomeLearningState(snapshot.state);
  }

  /* ── Apply Lesson Completion ── */
  function applyLessonCompletionToHomeState(options) {
    var opts = isPlainObject(options) ? options : {};
    var state = isPlainObject(opts.state) ? opts.state : getCurrentHomeLearningState();
    var completionResult = opts.completionResult;
    var speechSummary = opts.speechSummary;

    if (!isPlainObject(completionResult)) return state;

    var event = isPlainObject(completionResult.event) ? completionResult.event : null;
    var summary = isPlainObject(completionResult.summary) ? completionResult.summary : null;
    var growthResult = isPlainObject(completionResult.growthResult) ? completionResult.growthResult : null;

    var lessonId = event ? safeString(event.lessonId, state.currentCourse.lessonId) : state.currentCourse.lessonId;
    var lessonTitle = event ? safeString(event.lessonTitle, state.currentCourse.lessonTitle) : state.currentCourse.lessonTitle;
    var completedStepCount = event ? safeNumber(event.completedStepCount, 0) : 0;
    var xpDelta = summary ? safeNumber(summary.xpDelta, DEFAULT_XP_DELTA) : DEFAULT_XP_DELTA;

    /* speech summary 安全降级 */
    var speechAverageScore = null;
    var speechCompletedCount = 0;
    if (isPlainObject(speechSummary)) {
      if (typeof speechSummary.averageScore === "number") {
        speechAverageScore = speechSummary.averageScore;
      }
      if (typeof speechSummary.completedCount === "number") {
        speechCompletedCount = speechSummary.completedCount;
      }
    }

    /* 构造 completion record */
    var record = {
      recordType: "home_lesson_completion_record",
      lessonId: lessonId,
      lessonTitle: lessonTitle,
      completedAt: event ? safeString(event.completedAt, nowISO()) : nowISO(),
      completedStepCount: completedStepCount,
      xpDelta: xpDelta,
      averageSpeechScore: speechAverageScore,
      source: COMPLETION_SOURCE,
    };

    /* 更新 today — studyMinutes 不再固定 +10，由 LearningActivityLedger 记录真实时间 */
    state.today = {
      completedLessonCount: safeNumber(state.today.completedLessonCount, 0) + 1,
      xp: safeNumber(state.today.xp, 0) + xpDelta,
      studyMinutes: safeNumber(state.today.studyMinutes, 0),
      speechMockCount: safeNumber(state.today.speechMockCount, 0) + speechCompletedCount,
      averageSpeechScore: speechAverageScore !== null
        ? speechAverageScore
        : state.today.averageSpeechScore,
    };

    /* 更新 recentCompletedLessons（最新在前，最多 10 条）*/
    state.recentCompletedLessons = [record].concat(state.recentCompletedLessons || []).slice(0, 10);

    /* 更新 growthSummary */
    var growthMessage = "完成 " + lessonTitle;
    if (growthResult && typeof growthResult.message === "string") {
      growthMessage = growthResult.message;
    }
    state.growthSummary = {
      totalMockXp: safeNumber(state.growthSummary.totalMockXp, 0) + xpDelta,
      lastGrowthMessage: growthMessage,
      status: "mock",
    };

    /* 更新 currentCourse 状态：今日已完成 */
    state.currentCourse.status = "completed_today";
    state.currentCourse.progressLabel = "今日已完成";

    state.lastUpdatedAt = nowISO();
    return state;
  }

  /* ── Query ── */
  function getHomeLearningSummary(state) {
    if (!isPlainObject(state)) return null;
    var today = state.today || {};
    return {
      summaryType: "home_learning_summary",
      todayCompletedLessonCount: safeNumber(today.completedLessonCount, 0),
      todayXp: safeNumber(today.xp, 0),
      todayStudyMinutes: safeNumber(today.studyMinutes, 0),
      todaySpeechMockCount: safeNumber(today.speechMockCount, 0),
      todayAverageSpeechScore: today.averageSpeechScore,
      growthStatus: (state.growthSummary && state.growthSummary.status) || "mock",
      takenAt: nowISO(),
    };
  }

  function getRecentCompletedLessons(state) {
    if (!isPlainObject(state) || !Array.isArray(state.recentCompletedLessons)) return [];
    return state.recentCompletedLessons.slice();
  }

  function getNextLessonPlaceholder(state) {
    if (!isPlainObject(state) || !isPlainObject(state.nextLesson)) {
      return {
        lessonId: DEFAULT_NEXT_LESSON_ID,
        lessonTitle: DEFAULT_NEXT_LESSON_TITLE,
        status: "placeholder",
      };
    }
    return {
      lessonId: state.nextLesson.lessonId,
      lessonTitle: state.nextLesson.lessonTitle,
      status: state.nextLesson.status,
    };
  }

  /* ── Memory Singleton ── */
  var memoryState = null;

  function getLearningStateRuntimeSummary(learningState) {
    var source = isPlainObject(learningState)
      ? learningState
      : (typeof window !== "undefined" && window.LearningState && typeof window.LearningState.getLearningState === "function"
        ? window.LearningState.getLearningState()
        : {});
    return {
      completedLessons: Array.isArray(source.completedLessons) ? source.completedLessons.slice() : [],
      weakChunks: Array.isArray(source.weakChunks) ? source.weakChunks.slice() : [],
      pendingRescuePacks: Array.isArray(source.pendingRescuePacks) ? source.pendingRescuePacks.slice() : [],
      reviewHistory: Array.isArray(source.reviewHistory) ? source.reviewHistory.slice() : [],
      evidenceEvents: Array.isArray(source.learningEvidenceEvents) ? source.learningEvidenceEvents.slice() : [],
      source: isPlainObject(learningState) || (typeof window !== "undefined" && window.LearningState) ? "learning_state" : "safe_fallback"
    };
  }

  function getCurrentHomeLearningState() {
    if (!memoryState) {
      memoryState = getDefaultHomeLearningState();
    }
    memoryState.learningStateSummary = getLearningStateRuntimeSummary();
    return memoryState;
  }

  function updateHomeLearningState(partial) {
    var current = getCurrentHomeLearningState();
    if (!isPlainObject(partial)) return current;
    if (typeof partial.userId === "string") current.userId = partial.userId;
    if (isPlainObject(partial.today)) {
      current.today = {
        completedLessonCount: safeNumber(partial.today.completedLessonCount, current.today.completedLessonCount),
        xp: safeNumber(partial.today.xp, current.today.xp),
        studyMinutes: safeNumber(partial.today.studyMinutes, current.today.studyMinutes),
        speechMockCount: safeNumber(partial.today.speechMockCount, current.today.speechMockCount),
        averageSpeechScore: typeof partial.today.averageSpeechScore === "number"
          ? partial.today.averageSpeechScore
          : current.today.averageSpeechScore,
      };
    }
    if (isPlainObject(partial.currentCourse)) {
      current.currentCourse = {
        lessonId: safeString(partial.currentCourse.lessonId, current.currentCourse.lessonId),
        lessonTitle: safeString(partial.currentCourse.lessonTitle, current.currentCourse.lessonTitle),
        stageLabel: safeString(partial.currentCourse.stageLabel, current.currentCourse.stageLabel),
        progressLabel: safeString(partial.currentCourse.progressLabel, current.currentCourse.progressLabel),
        status: safeString(partial.currentCourse.status, current.currentCourse.status),
      };
    }
    if (isPlainObject(partial.nextLesson)) {
      current.nextLesson = {
        lessonId: safeString(partial.nextLesson.lessonId, current.nextLesson.lessonId),
        lessonTitle: safeString(partial.nextLesson.lessonTitle, current.nextLesson.lessonTitle),
        status: safeString(partial.nextLesson.status, current.nextLesson.status),
      };
    }
    if (Array.isArray(partial.recentCompletedLessons)) {
      current.recentCompletedLessons = partial.recentCompletedLessons.slice(0, 10);
    }
    if (isPlainObject(partial.growthSummary)) {
      current.growthSummary = {
        totalMockXp: safeNumber(partial.growthSummary.totalMockXp, current.growthSummary.totalMockXp),
        lastGrowthMessage: safeString(partial.growthSummary.lastGrowthMessage, current.growthSummary.lastGrowthMessage),
        status: safeString(partial.growthSummary.status, current.growthSummary.status),
      };
    }
    current.lastUpdatedAt = nowISO();
    return current;
  }

  function resetHomeLearningState() {
    memoryState = getDefaultHomeLearningState();
    return memoryState;
  }

  /* ── Render（浏览器环境专用，Node.js 中安全降级） ── */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderHomeLearningState(container, state) {
    if (typeof document === "undefined" || typeof window === "undefined") return null;
    if (!container) return null;
    var s = isPlainObject(state) ? state : getCurrentHomeLearningState();

    /* 清空 */
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    var root = el("div", "home-learning-state");
    root.setAttribute("data-state-type", s.stateType || STATE_TYPE);

    var grid = el("div", "home-learning-state__grid");

    /* 今日学习状态卡片 */
    var todayCard = el("div", "home-learning-state__card");
    todayCard.appendChild(el("div", "home-learning-state__label", "今日学习状态"));
    var today = s.today || {};
    var todayCompleted = el("div", "home-learning-state__value",
      "今日完成：" + safeNumber(today.completedLessonCount, 0) + " 节");
    todayCard.appendChild(todayCompleted);
    var todayXp = el("div", "home-learning-state__value",
      "今日 XP：" + safeNumber(today.xp, 0));
    todayCard.appendChild(todayXp);
    var speechStatus = safeNumber(today.speechMockCount, 0) > 0 ? "已完成" : "未完成";
    todayCard.appendChild(el("div", "home-learning-state__value", "mock 语音：" + speechStatus));
    var avgScore = typeof today.averageSpeechScore === "number"
      ? String(today.averageSpeechScore)
      : "--";
    todayCard.appendChild(el("div", "home-learning-state__value", "平均分：" + avgScore));
    todayCard.appendChild(el("div", "home-learning-state__hint", "memory mock，不写存储"));
    grid.appendChild(todayCard);

    /* 当前课程状态卡片 */
    var courseCard = el("div", "home-learning-state__card");
    courseCard.appendChild(el("div", "home-learning-state__label", "当前课程状态"));
    var course = s.currentCourse || {};
    courseCard.appendChild(el("div", "home-learning-state__value", course.lessonTitle || ""));
    courseCard.appendChild(el("div", "home-learning-state__value", course.stageLabel || ""));
    var courseStatus = course.status === "completed_today" ? "今日已完成" : "准备开始";
    courseCard.appendChild(el("div", "home-learning-state__value", "当前状态：" + courseStatus));
    grid.appendChild(courseCard);

    /* 最近完成课程卡片 */
    var recentCard = el("div", "home-learning-state__card home-learning-state__recent");
    recentCard.appendChild(el("div", "home-learning-state__recent-title", "最近完成课程"));
    var recentList = Array.isArray(s.recentCompletedLessons) ? s.recentCompletedLessons : [];
    if (recentList.length === 0) {
      recentCard.appendChild(el("div", "home-learning-state__hint", "暂无完成记录"));
    } else {
      for (var i = 0; i < recentList.length && i < 5; i++) {
        var r = recentList[i];
        var row = el("div", "home-learning-state__recent-meta");
        row.appendChild(el("span", "home-learning-state__value", r.lessonTitle || r.lessonId || ""));
        row.appendChild(el("span", "home-learning-state__hint", " +" + safeNumber(r.xpDelta, 0) + " XP"));
        recentCard.appendChild(row);
      }
    }
    grid.appendChild(recentCard);

    /* 下一课占位卡片 */
    var nextCard = el("div", "home-learning-state__card home-learning-state__next");
    nextCard.appendChild(el("div", "home-learning-state__label", "下一课占位"));
    var next = s.nextLesson || {};
    nextCard.appendChild(el("div", "home-learning-state__value", next.lessonTitle || "下一课占位"));
    nextCard.appendChild(el("div", "home-learning-state__badge", "占位"));
    nextCard.appendChild(el("div", "home-learning-state__hint", "后续 Content Expansion v1 接入真实课程"));
    grid.appendChild(nextCard);

    root.appendChild(grid);

    /* mock XP / growth 摘要 */
    var growth = s.growthSummary || {};
    var growthDiv = el("div", "home-learning-state__card");
    growthDiv.appendChild(el("div", "home-learning-state__label", "mock XP / growth 摘要"));
    growthDiv.appendChild(el("div", "home-learning-state__value",
      "mock 总 XP：" + safeNumber(growth.totalMockXp, 0)));
    growthDiv.appendChild(el("div", "home-learning-state__hint", growth.lastGrowthMessage || ""));
    root.appendChild(growthDiv);

    root.appendChild(el("div", "home-learning-state__updated",
      "更新时间：" + safeString(s.lastUpdatedAt, "")));

    container.appendChild(root);
    return root;
  }

  var api = {
    HOME_LEARNING_STATE_VERSION: HOME_LEARNING_STATE_VERSION,
    STATE_TYPE: STATE_TYPE,
    SNAPSHOT_TYPE: SNAPSHOT_TYPE,
    DEFAULT_USER_ID: DEFAULT_USER_ID,
    COMPLETION_SOURCE: COMPLETION_SOURCE,
    createHomeLearningState: createHomeLearningState,
    getDefaultHomeLearningState: getDefaultHomeLearningState,
    createHomeLearningSnapshot: createHomeLearningSnapshot,
    applyLessonCompletionToHomeState: applyLessonCompletionToHomeState,
    getHomeLearningSummary: getHomeLearningSummary,
    getRecentCompletedLessons: getRecentCompletedLessons,
    getNextLessonPlaceholder: getNextLessonPlaceholder,
    renderHomeLearningState: renderHomeLearningState,
    updateHomeLearningState: updateHomeLearningState,
    getCurrentHomeLearningState: getCurrentHomeLearningState,
    getLearningStateRuntimeSummary: getLearningStateRuntimeSummary,
    resetHomeLearningState: resetHomeLearningState,
    validateHomeLearningState: validateHomeLearningState,
    validateHomeLearningSnapshot: validateHomeLearningSnapshot,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }

  if (typeof window !== "undefined") {
    window.HomeLearningState = api;
  }
})();
