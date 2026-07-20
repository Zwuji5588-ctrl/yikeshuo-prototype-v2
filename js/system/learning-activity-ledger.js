/* ── LearningActivityLedger v1 ──
 * 真实、持久化、按本地日期计算的学习活动统计闭环。
 * 数据流：真实学习活动 → LearningActivityLedger → localStorage → RuntimeProgressSummary → 首页与"我的"页
 *
 * 设计要点：
 * - 所有内部时间使用秒，页面显示分钟时再向下取整
 * - 日期使用用户本地日期 (getFullYear/getMonth/getDate)，禁止 toISOString().slice(0,10)
 * - localStorage 损坏时安全降级为空状态
 * - 读取 summary 不修改连续天数
 * - 同一 completionId 重复提交时保持幂等
 */
(function () {
  "use strict";

  var VERSION = 1;
  var IDLE_TIMEOUT_MS = 120000;   /* 120 秒无交互停止累计 */
  var TICK_INTERVAL_MS = 15000;    /* 每 15 秒检查一次 */
  var FLUSH_EVERY_N_TICKS = 2;     /* 每 2 次 tick (30秒) 持久化一次 */
  var MAX_TICK_SECONDS = 60;       /* 单次 tick 累计上限，防止休眠后补记 */
  var MAX_DAYS = 90;               /* days 最多保留 90 天 */
  var MAX_SESSIONS = 100;          /* recentSessions 最多 100 条 */
  var MAX_COMPLETION_IDS = 50;     /* 每天 completionIds 上限 */
  var QUALIFY_SECONDS = 60;        /* 当天有效学习最低秒数 */

  /* ── 本地日期工具（禁止 UTC slice）──
   * 日期基于 state.nowFn() 计算，便于测试注入时钟。 */
  function getLocalDateString(date) {
    var d = date || new Date(state.nowFn());
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  function getYesterdayDateString(date) {
    var d = date || new Date(state.nowFn());
    var y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
    return getLocalDateString(y);
  }

  function getDaysAgoDateString(n, date) {
    var d = date || new Date(state.nowFn());
    var past = new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
    return getLocalDateString(past);
  }

  function nowISO() {
    try { return new Date().toISOString(); } catch (e) { return ""; }
  }

  function safeNumber(value, fallback) {
    return typeof value === "number" && isFinite(value) ? value : (fallback || 0);
  }

  function safeString(value, fallback) {
    return typeof value === "string" && value ? value : (fallback || "");
  }

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  /* ── 存储抽象 ── */
  function getStorage() {
    if (typeof window !== "undefined" && window.STORE) return window.STORE;
    if (typeof global !== "undefined" && global.STORE) return global.STORE;
    return null;
  }

  function getStorageKey() {
    var storage = getStorage();
    if (storage && storage.KEYS && storage.KEYS.ACTIVITY_LEDGER) {
      return storage.KEYS.ACTIVITY_LEDGER;
    }
    return "yks_learning_activity_ledger_v1";
  }

  /* ── 默认空账本 ── */
  function createEmptyLedger() {
    return {
      version: VERSION,
      days: {},
      streak: {
        currentStreak: 0,
        longestStreak: 0,
        lastQualifiedDate: null
      },
      recentSessions: [],
      updatedAt: ""
    };
  }

  /* ── 安全降级修复 ── */
  function sanitizeLedger(raw) {
    if (!isPlainObject(raw)) return createEmptyLedger();
    var ledger = createEmptyLedger();
    ledger.version = VERSION;

    /* days */
    if (isPlainObject(raw.days)) {
      Object.keys(raw.days).forEach(function (dateStr) {
        var day = raw.days[dateStr];
        if (!isPlainObject(day)) return;
        ledger.days[dateStr] = {
          lessonSeconds: safeNumber(day.lessonSeconds, 0),
          practiceSeconds: safeNumber(day.practiceSeconds, 0),
          readingSeconds: safeNumber(day.readingSeconds, 0),
          totalActiveSeconds: safeNumber(day.totalActiveSeconds, 0),
          completionIds: Array.isArray(day.completionIds) ? day.completionIds.slice(0, MAX_COMPLETION_IDS) : [],
          qualified: !!day.qualified,
          updatedAt: safeString(day.updatedAt, "")
        };
      });
    }

    /* streak */
    if (isPlainObject(raw.streak)) {
      ledger.streak = {
        currentStreak: safeNumber(raw.streak.currentStreak, 0),
        longestStreak: safeNumber(raw.streak.longestStreak, 0),
        lastQualifiedDate: raw.streak.lastQualifiedDate || null
      };
    }

    /* recentSessions */
    if (Array.isArray(raw.recentSessions)) {
      ledger.recentSessions = raw.recentSessions.slice(-MAX_SESSIONS);
    }

    ledger.updatedAt = safeString(raw.updatedAt, "");
    return ledger;
  }

  /* ── 内部状态 ── */
  var state = {
    ledger: null,
    currentSession: null,
    isPaused: false,
    pauseReason: null,
    lastInteractionAt: 0,
    tickInterval: null,
    tickCount: 0,
    listenersBound: false,
    nowFn: function () { return Date.now(); }
  };

  /* ── 持久化 ──
   * loadLedger 只在 state.ledger 为空时从 storage 加载，避免覆盖内存中尚未持久化的修改。
   * 如需强制从 storage 重新加载（例如模拟页面刷新），请先调用 resetForTests 或手动置空 state.ledger。 */
  function loadLedger() {
    if (state.ledger) return state.ledger;
    var storage = getStorage();
    if (!storage) {
      state.ledger = createEmptyLedger();
      return state.ledger;
    }
    try {
      var raw = storage.getJSON(getStorageKey(), null);
      if (raw == null) {
        state.ledger = createEmptyLedger();
      } else {
        state.ledger = sanitizeLedger(raw);
      }
    } catch (e) {
      state.ledger = createEmptyLedger();
    }
    return state.ledger;
  }

  function persistLedger() {
    var storage = getStorage();
    if (!storage || !state.ledger) return false;
    try {
      state.ledger.updatedAt = nowISO();
      storage.setJSON(getStorageKey(), state.ledger);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ── 裁剪旧数据 ── */
  function pruneOldData() {
    if (!state.ledger) return;
    var dayKeys = Object.keys(state.ledger.days);
    if (dayKeys.length <= MAX_DAYS) return;
    dayKeys.sort();
    while (dayKeys.length > MAX_DAYS) {
      var oldest = dayKeys.shift();
      delete state.ledger.days[oldest];
    }
  }

  /* ── 获取/创建某天的 day entry ── */
  function getOrCreateDay(dateStr) {
    if (!state.ledger) loadLedger();
    if (!state.ledger.days[dateStr]) {
      state.ledger.days[dateStr] = {
        lessonSeconds: 0,
        practiceSeconds: 0,
        readingSeconds: 0,
        totalActiveSeconds: 0,
        completionIds: [],
        qualified: false,
        updatedAt: ""
      };
    }
    return state.ledger.days[dateStr];
  }

  /* ── 活动类型映射 ── */
  function getSecondsField(activityType) {
    if (activityType === "lesson") return "lessonSeconds";
    if (activityType === "practice") return "practiceSeconds";
    if (activityType === "reading") return "readingSeconds";
    return null;
  }

  /* ── 累加时间到 day entry ── */
  function addSecondsToDate(dateStr, activityType, seconds) {
    var day = getOrCreateDay(dateStr);
    var field = getSecondsField(activityType);
    if (field) {
      day[field] = safeNumber(day[field], 0) + seconds;
    }
    day.totalActiveSeconds = safeNumber(day.totalActiveSeconds, 0) + seconds;
    day.updatedAt = nowISO();
    return day;
  }

  /* ── 检查当天是否达标并更新 streak（仅写入时调用，读取时不调用）── */
  function checkAndMarkQualified(dateStr) {
    var day = getOrCreateDay(dateStr);
    if (day.qualified) return true;

    var qualified = day.totalActiveSeconds >= QUALIFY_SECONDS || day.completionIds.length > 0;
    if (!qualified) return false;

    day.qualified = true;
    updateStreak(dateStr);
    return true;
  }

  /* ── 更新连续天数（仅在首次达标时调用）── */
  function updateStreak(dateStr) {
    var streak = state.ledger.streak;
    if (streak.lastQualifiedDate === dateStr) return; /* 同一天不重复 */

    var yesterdayStr = getYesterdayDateString();
    var prevStreak = safeNumber(streak.currentStreak, 0);

    if (streak.lastQualifiedDate === yesterdayStr) {
      streak.currentStreak = prevStreak + 1;
    } else if (streak.lastQualifiedDate === dateStr) {
      /* 已处理，不重复 */
      return;
    } else {
      streak.currentStreak = 1;
    }

    streak.longestStreak = Math.max(safeNumber(streak.longestStreak, 0), streak.currentStreak);
    streak.lastQualifiedDate = dateStr;
  }

  /* ── 可见性/焦点/交互检查（带测试覆盖支持）── */
  var _testOverrides = null;

  function isVisible() {
    if (_testOverrides && _testOverrides.visible !== null) return _testOverrides.visible;
    try {
      if (typeof document !== "undefined" && typeof document.visibilityState !== "undefined") {
        return document.visibilityState === "visible";
      }
    } catch (e) {}
    return true; /* 测试环境降级 */
  }

  function hasFocus() {
    if (_testOverrides && _testOverrides.focused !== null) return _testOverrides.focused;
    try {
      if (typeof document !== "undefined" && typeof document.hasFocus === "function") {
        return document.hasFocus();
      }
    } catch (e) {}
    return true; /* 测试环境降级 */
  }

  function hasRecentInteraction() {
    if (_testOverrides && _testOverrides.recentInteraction !== null) return _testOverrides.recentInteraction;
    if (_testOverrides && _testOverrides.lastInteractionAt !== null) {
      return (state.nowFn() - _testOverrides.lastInteractionAt) < IDLE_TIMEOUT_MS;
    }
    var now = state.nowFn();
    return (now - state.lastInteractionAt) < IDLE_TIMEOUT_MS;
  }

  function canAccumulate() {
    if (!state.currentSession) return false;
    if (state.isPaused) return false;
    if (!isVisible()) return false;
    if (!hasFocus()) return false;
    if (!hasRecentInteraction()) return false;
    return true;
  }

  /* ── tick：每 15 秒检查一次 ── */
  function tick() {
    if (!state.currentSession) return;
    state.tickCount++;

    if (canAccumulate()) {
      var elapsed = Math.min(TICK_INTERVAL_MS / 1000, MAX_TICK_SECONDS);
      var dateStr = getLocalDateString();
      addSecondsToDate(dateStr, state.currentSession.type, elapsed);
      checkAndMarkQualified(dateStr);
    }

    if (state.tickCount % FLUSH_EVERY_N_TICKS === 0) {
      flush();
      dispatchProgressUpdated("tick");
    }
  }

  /* ── 标记用户交互 ── */
  function markInteraction() {
    state.lastInteractionAt = state.nowFn();
    if (state.currentSession && state.isPaused && isVisible() && hasFocus()) {
      /* 恢复后需要用户重新交互才继续计时 */
      state.isPaused = false;
      state.pauseReason = null;
    }
  }

  /* ── 暂停 ── */
  function pauseActivity(reason) {
    if (!state.currentSession) return;
    state.isPaused = true;
    state.pauseReason = safeString(reason, "manual");
    flush();
  }

  /* ── 恢复 ── */
  function resumeActivity() {
    if (!state.currentSession) return;
    /* 恢复后不立即计时，需要用户重新交互 */
    state.lastInteractionAt = 0;
  }

  /* ── 开始活动 ── */
  function startActivity(options) {
    var opts = isPlainObject(options) ? options : {};
    /* 如果已有 session，先停止 */
    if (state.currentSession) {
      stopActivity({ completed: false });
    }
    loadLedger();
    state.currentSession = {
      type: safeString(opts.type, "lesson"),
      targetId: safeString(opts.targetId, ""),
      sourceLessonId: safeString(opts.sourceLessonId, ""),
      startedAt: state.nowFn()
    };
    state.isPaused = false;
    state.pauseReason = null;
    state.lastInteractionAt = state.nowFn();
    state.tickCount = 0;
    ensureListenersBound();
    ensureTickRunning();
  }

  /* ── 停止活动 ── */
  function stopActivity(options) {
    if (!state.currentSession) return;
    var opts = isPlainObject(options) ? options : {};
    var session = state.currentSession;

    /* 最终 tick 累计剩余时间 */
    if (canAccumulate()) {
      var elapsed = Math.min(TICK_INTERVAL_MS / 1000, MAX_TICK_SECONDS);
      var dateStr = getLocalDateString();
      addSecondsToDate(dateStr, session.type, elapsed);
      checkAndMarkQualified(dateStr);
    }

    /* 记录 session */
    var sessionRecord = {
      type: session.type,
      targetId: session.targetId,
      sourceLessonId: session.sourceLessonId,
      startedAt: session.startedAt,
      stoppedAt: state.nowFn(),
      completed: !!opts.completed
    };
    state.ledger.recentSessions.push(sessionRecord);
    if (state.ledger.recentSessions.length > MAX_SESSIONS) {
      state.ledger.recentSessions = state.ledger.recentSessions.slice(-MAX_SESSIONS);
    }

    state.currentSession = null;
    state.isPaused = false;
    state.pauseReason = null;

    flush();
    dispatchProgressUpdated("stop");
  }

  /* ── 记录完成 ── */
  function recordCompletion(options) {
    var opts = isPlainObject(options) ? options : {};
    loadLedger();

    var activityType = safeString(opts.type, "lesson");
    var targetId = safeString(opts.targetId, "");
    var idempotencyKey = safeString(opts.idempotencyKey, "");
    if (!idempotencyKey) {
      idempotencyKey = targetId + "|" + nowISO();
    }

    var dateStr = getLocalDateString();
    var day = getOrCreateDay(dateStr);

    /* 幂等检查 */
    if (day.completionIds.indexOf(idempotencyKey) >= 0) {
      return false; /* 重复完成，不计数 */
    }

    day.completionIds.push(idempotencyKey);
    if (day.completionIds.length > MAX_COMPLETION_IDS) {
      day.completionIds = day.completionIds.slice(-MAX_COMPLETION_IDS);
    }
    day.updatedAt = nowISO();

    /* 完成也使当天达标 */
    checkAndMarkQualified(dateStr);

    flush();
    dispatchProgressUpdated("completion");
    return true;
  }

  /* ── 持久化并派发事件 ── */
  function flush() {
    pruneOldData();
    return persistLedger();
  }

  /* ── 派发 progress-updated 事件 ── */
  function dispatchProgressUpdated(reason) {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
    try {
      var summary = getSummaryInternal();
      window.dispatchEvent(new CustomEvent("yikeshuo:progress-updated", {
        detail: {
          reason: reason,
          activityType: state.currentSession ? state.currentSession.type : null,
          localDate: getLocalDateString(),
          summary: summary
        }
      }));
    } catch (e) {}
  }

  /* ── 读取 summary（不修改 streak）── */
  function getSummaryInternal() {
    loadLedger();
    var todayStr = getLocalDateString();
    var today = state.ledger.days[todayStr] || {};

    /* 最近 7 个本地日期 */
    var weeklySeconds = 0;
    for (var i = 0; i < 7; i++) {
      var dateStr = getDaysAgoDateString(i);
      var day = state.ledger.days[dateStr];
      if (day) {
        weeklySeconds += safeNumber(day.totalActiveSeconds, 0);
      }
    }

    var streak = state.ledger.streak || {};

    return {
      todaySeconds: safeNumber(today.totalActiveSeconds, 0),
      todayMinutes: Math.floor(safeNumber(today.totalActiveSeconds, 0) / 60),
      todayLessonSeconds: safeNumber(today.lessonSeconds, 0),
      todayPracticeSeconds: safeNumber(today.practiceSeconds, 0),
      todayReadingSeconds: safeNumber(today.readingSeconds, 0),
      weeklySeconds: weeklySeconds,
      weeklyMinutes: Math.floor(weeklySeconds / 60),
      streakDays: safeNumber(streak.currentStreak, 0),
      longestStreak: safeNumber(streak.longestStreak, 0),
      lastQualifiedDate: streak.lastQualifiedDate || null,
      todayCompletedCount: Array.isArray(today.completionIds) ? today.completionIds.length : 0,
      todayQualified: !!today.qualified,
      localDate: todayStr
    };
  }

  function getSummary(options) {
    /* 读取时不修改 streak */
    return getSummaryInternal();
  }

  /* ── 定时器管理 ── */
  function ensureTickRunning() {
    if (state.tickInterval) return;
    if (typeof setInterval !== "function") return;
    state.tickInterval = setInterval(function () {
      try { tick(); } catch (e) {}
    }, TICK_INTERVAL_MS);
  }

  function stopTick() {
    if (state.tickInterval) {
      try { clearInterval(state.tickInterval); } catch (e) {}
      state.tickInterval = null;
    }
  }

  /* ── 全局事件监听 ── */
  function ensureListenersBound() {
    if (state.listenersBound) return;
    if (typeof document === "undefined") return;
    state.listenersBound = true;

    var interactionEvents = ["pointerdown", "keydown", "input", "touchstart"];
    var scrollThrottled = false;

    interactionEvents.forEach(function (evtName) {
      document.addEventListener(evtName, function () {
        markInteraction();
      }, { passive: true });
    });

    document.addEventListener("scroll", function () {
      if (scrollThrottled) return;
      scrollThrottled = true;
      setTimeout(function () { scrollThrottled = false; }, 1000);
      markInteraction();
    }, { passive: true });

    /* 页面隐藏时立即暂停并 flush */
    document.addEventListener("visibilitychange", function () {
      if (typeof document !== "undefined" && document.hidden) {
        if (state.currentSession && !state.isPaused) {
          state.isPaused = true;
          state.pauseReason = "hidden";
          flush();
          dispatchProgressUpdated("hidden");
        }
      }
    });

    /* pagehide 时 flush */
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", function () {
        flush();
      });
    }
  }

  /* ── 测试辅助 ── */
  function resetForTests() {
    state.ledger = createEmptyLedger();
    state.currentSession = null;
    state.isPaused = false;
    state.pauseReason = null;
    state.lastInteractionAt = 0;
    state.tickCount = 0;
    stopTick();
    var storage = getStorage();
    if (storage) {
      try { storage.remove(getStorageKey()); } catch (e) {}
    }
  }

  /* 用于测试：注入时钟和存储 */
  function _setNowFn(fn) {
    state.nowFn = typeof fn === "function" ? fn : function () { return Date.now(); };
  }

  /* 用于测试：手动 tick */
  function _tick(now, options) {
    var opts = isPlainObject(options) ? options : {};
    if (typeof now === "number") {
      state.nowFn = function () { return now; };
    }
    if (opts.visible !== undefined || opts.focused !== undefined || opts.recentInteraction !== undefined) {
      _testOverrides = {
        visible: opts.visible !== undefined ? opts.visible : null,
        focused: opts.focused !== undefined ? opts.focused : null,
        recentInteraction: opts.recentInteraction !== undefined ? opts.recentInteraction : null,
        lastInteractionAt: opts.lastInteractionAt !== undefined ? opts.lastInteractionAt : null
      };
    }
    tick();
    _testOverrides = null;
  }

  /* 用于测试：获取内部状态 */
  function _getInternalState() {
    return {
      hasSession: !!state.currentSession,
      sessionType: state.currentSession ? state.currentSession.type : null,
      sessionTargetId: state.currentSession ? state.currentSession.targetId : null,
      isPaused: state.isPaused,
      pauseReason: state.pauseReason,
      lastInteractionAt: state.lastInteractionAt
    };
  }

  /* 用于测试：直接写入 ledger 数据 */
  function _setLedgerForTests(ledger) {
    state.ledger = sanitizeLedger(ledger);
  }

  /* 用于测试：模拟交互 */
  function _markInteractionAt(timestamp) {
    state.lastInteractionAt = timestamp;
  }

  /* 用于测试：强制从 storage 重新加载（模拟页面刷新） */
  function _forceLoadFromStorage() {
    state.ledger = null;
    return loadLedger();
  }

  /* ── 导出 API ── */
  var api = {
    startActivity: startActivity,
    markInteraction: markInteraction,
    pauseActivity: pauseActivity,
    resumeActivity: resumeActivity,
    stopActivity: stopActivity,
    recordCompletion: recordCompletion,
    flush: flush,
    getSummary: getSummary,
    loadLedger: loadLedger,
    resetForTests: resetForTests,
    /* 测试辅助 */
    _setNowFn: _setNowFn,
    _tick: _tick,
    _getInternalState: _getInternalState,
    _setLedgerForTests: _setLedgerForTests,
    _markInteractionAt: _markInteractionAt,
    _forceLoadFromStorage: _forceLoadFromStorage,
    _getLocalDateString: getLocalDateString,
    _getYesterdayDateString: getYesterdayDateString,
    _getDaysAgoDateString: getDaysAgoDateString,
    _createEmptyLedger: createEmptyLedger,
    _sanitizeLedger: sanitizeLedger
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.LearningActivityLedger = api;
  }
})();
