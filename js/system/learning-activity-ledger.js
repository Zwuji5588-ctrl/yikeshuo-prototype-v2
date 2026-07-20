/* ── LearningActivityLedger v1 ──
 * 真实、持久化、按本地日期计算的学习活动统计闭环。
 * 数据流：真实学习活动 → LearningActivityLedger → localStorage → RuntimeProgressSummary → 首页与"我的"页
 *
 * 设计要点：
 * - 所有内部时间使用秒，页面显示分钟时再向下取整
 * - 真实时间差累计：基于 lastAccountedAt 和 remainderMs，不使用固定 tick 秒数
 * - 日期使用用户本地日期 (getFullYear/getMonth/getDate)，禁止 toISOString().slice(0,10)
 * - localStorage 损坏时安全降级为空状态
 * - persistLedger 检查 STORE.setJSON 的布尔返回值
 * - 保存失败时不派发 progress-updated，保留 dirty 状态等待重试
 * - 读取 summary 不修改连续天数
 * - sessionId 在 session 生命周期内稳定，用于完成事件幂等
 * - 同一 completionId 重复提交时保持幂等
 * - 无稳定 ID 时不伪造，recordCompletion 返回 false
 */
(function () {
  "use strict";

  var VERSION = 1;
  var IDLE_TIMEOUT_MS = 120000;   /* 120 秒无交互停止累计 */
  var TICK_INTERVAL_MS = 15000;    /* 每 15 秒检查一次 */
  var FLUSH_EVERY_N_TICKS = 2;     /* 每 2 次 tick (30秒) 持久化一次 */
  var MAX_ELAPSED_MS = 120000;     /* 单次结算上限，防止休眠后补记；>= IDLE_TIMEOUT_MS 以允许 idleCutoff 生效 */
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

  /* ── sessionId 生成 ──
   * 使用全局递增序号 + startedAt + type + targetId 组合，保证同一次 session 内稳定。 */
  var sessionIdCounter = 0;
  function generateSessionId(session) {
    sessionIdCounter++;
    return [
      session.type || "unknown",
      session.targetId || "unknown",
      String(session.startedAt || 0),
      String(sessionIdCounter)
    ].join("|");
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
    dirty: false,                      /* 内存数据是否比持久化快照新 */
    lastPersistedSnapshot: null,       /* 最后一次成功持久化的快照 */
    nowFn: function () { return Date.now(); }
  };

  /* ── 持久化 ──
   * loadLedger 只在 state.ledger 为空时从 storage 加载，避免覆盖内存中尚未持久化的修改。
   * 加载成功后建立 lastPersistedSnapshot，用于 persistedOnly summary。 */
  function loadLedger() {
    if (state.ledger) return state.ledger;
    var storage = getStorage();
    if (!storage) {
      state.ledger = createEmptyLedger();
      state.lastPersistedSnapshot = createEmptyLedger();
      state.dirty = false;
      return state.ledger;
    }
    try {
      var raw = storage.getJSON(getStorageKey(), null);
      if (raw == null) {
        state.ledger = createEmptyLedger();
      } else {
        state.ledger = sanitizeLedger(raw);
      }
      state.lastPersistedSnapshot = JSON.parse(JSON.stringify(state.ledger));
      state.dirty = false;
    } catch (e) {
      state.ledger = createEmptyLedger();
      state.lastPersistedSnapshot = createEmptyLedger();
      state.dirty = false;
    }
    return state.ledger;
  }

  /* ── persistLedger 检查 setJSON 布尔返回值 ── */
  function persistLedger() {
    var storage = getStorage();
    if (!storage || !state.ledger) return false;
    try {
      state.ledger.updatedAt = nowISO();
      var saved = storage.setJSON(getStorageKey(), state.ledger);
      if (saved === true) {
        state.lastPersistedSnapshot = JSON.parse(JSON.stringify(state.ledger));
        state.dirty = false;
        return true;
      }
      /* 保存失败，保持 dirty = true，等待重试 */
      return false;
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

  /* ── 累加时间到 day entry（只累加完整秒）── */
  function addSecondsToDate(dateStr, activityType, seconds) {
    if (seconds <= 0) return getOrCreateDay(dateStr);
    var day = getOrCreateDay(dateStr);
    var field = getSecondsField(activityType);
    if (field) {
      day[field] = safeNumber(day[field], 0) + seconds;
    }
    day.totalActiveSeconds = safeNumber(day.totalActiveSeconds, 0) + seconds;
    day.updatedAt = nowISO();
    state.dirty = true;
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
      return;
    } else {
      streak.currentStreak = 1;
    }

    streak.longestStreak = Math.max(safeNumber(streak.longestStreak, 0), streak.currentStreak);
    streak.lastQualifiedDate = dateStr;
    state.dirty = true;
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
    return true;
  }

  function hasFocus() {
    if (_testOverrides && _testOverrides.focused !== null) return _testOverrides.focused;
    try {
      if (typeof document !== "undefined" && typeof document.hasFocus === "function") {
        return document.hasFocus();
      }
    } catch (e) {}
    return true;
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

  /* ── 真实时间差结算函数 ──
   * 单一结算入口，tick 和 stopActivity 共用。
   * 无论是否允许累计，都更新 lastAccountedAt，避免后台时间以后被补算。
   * 时间差 <= 0 时不累计。时间差设上限，避免休眠后一次补记数小时。
   * 使用 remainderMs 保留不足 1 秒的余数，只把完整秒写入 day entry。
   *
   * 结算模式：
   * - eligibility 为布尔（向后兼容）：等价于 { countPreviousForeground: eligibility, requireCurrentForeground: false }
   * - eligibility 为对象：
   *   - countPreviousForeground: 是否累计 [lastAccountedAt, now] 这段（受 idleCutoff 限制）
   *   - requireCurrentForeground: 是否要求当前前台可见有焦点（用于普通 tick）
   */
  function settleElapsed(nowMs, eligibility) {
    var session = state.currentSession;
    if (!session) return 0;
    if (!session.lastAccountedAt) {
      /* 首次结算，只设置锚点 */
      session.lastAccountedAt = nowMs;
      session.remainderMs = 0;
      return 0;
    }

    /* 解析结算模式 */
    var mode = eligibility;
    if (typeof eligibility === "boolean") {
      mode = { countPreviousForeground: eligibility, requireCurrentForeground: false };
    } else if (!isPlainObject(eligibility)) {
      mode = { countPreviousForeground: false, requireCurrentForeground: false };
    } else {
      if (mode.countPreviousForeground === undefined) mode.countPreviousForeground = false;
      if (mode.requireCurrentForeground === undefined) mode.requireCurrentForeground = false;
    }

    var intervalStart = session.lastAccountedAt;
    var intervalEnd = nowMs;

    /* 无论结果如何，都更新锚点，避免积压 */
    session.lastAccountedAt = nowMs;

    /* 时间未前进或回退：不累计 */
    if (intervalEnd <= intervalStart) {
      return 0;
    }

    /* requireCurrentForeground 模式：普通 tick，要求当前前台可见有焦点
     * 如果当前已不可见或失焦，不累计 */
    if (mode.requireCurrentForeground) {
      if (!isVisible() || !hasFocus()) {
        return 0;
      }
      if (!hasRecentInteraction()) {
        return 0;
      }
      if (state.isPaused) {
        return 0;
      }
    }

    /* 计算实际可累计结束时刻（受 idleCutoff 限制） */
    var countableEnd = intervalEnd;
    if (state.lastInteractionAt > 0) {
      var idleCutoff = state.lastInteractionAt + IDLE_TIMEOUT_MS;
      if (idleCutoff < countableEnd) {
        countableEnd = idleCutoff;
      }
    }

    var elapsedMs = Math.max(0, countableEnd - intervalStart);

    /* 单次结算上限，防止休眠后补记 */
    if (elapsedMs > MAX_ELAPSED_MS) {
      elapsedMs = MAX_ELAPSED_MS;
    }

    /* 不满足累计条件：不累计，但锚点已更新（后台时间不会被补算） */
    if (!mode.countPreviousForeground) {
      return 0;
    }

    /* 使用 remainderMs 保留不足 1 秒的余数 */
    session.remainderMs = safeNumber(session.remainderMs, 0) + elapsedMs;
    var seconds = Math.floor(session.remainderMs / 1000);
    if (seconds <= 0) {
      return 0;
    }
    session.remainderMs = session.remainderMs % 1000;

    var dateStr = getLocalDateString();
    addSecondsToDate(dateStr, session.type, seconds);
    checkAndMarkQualified(dateStr);
    return seconds;
  }

  /* ── tick：每 15 秒检查一次 ──
   * 普通 tick 使用 requireCurrentForeground 模式：要求当前前台可见有焦点有交互 */
  function tick() {
    if (!state.currentSession) return;
    state.tickCount++;

    var nowMs = state.nowFn();
    var eligible = canAccumulate();
    /* tick 使用 requireCurrentForeground 模式：如果当前前台满足条件，累计 [lastAccountedAt, now] */
    settleElapsed(nowMs, {
      countPreviousForeground: eligible,
      requireCurrentForeground: false  /* 已经通过 eligible 判断，避免重复检查 */
    });

    if (state.tickCount % FLUSH_EVERY_N_TICKS === 0) {
      /* flush 内部决定是否派发 progress-updated */
      flush("tick");
    }
  }

  /* ── 标记用户交互 ──
   * 处理空闲恢复和暂停恢复，保留合法 remainderMs */
  function markInteraction() {
    var nowMs = state.nowFn();
    var wasIdle = false;
    if (state.currentSession && state.lastInteractionAt > 0) {
      wasIdle = (nowMs - state.lastInteractionAt) >= IDLE_TIMEOUT_MS;
    }

    if (wasIdle && state.currentSession) {
      /* 空闲恢复：先用旧 lastInteractionAt 结算到 idleCutoff，空闲截止之后的时间不计 */
      settleElapsed(nowMs, { countPreviousForeground: true, requireCurrentForeground: false });
      /* 将 lastAccountedAt 设置为当前交互时刻，不补算空闲到点击之间的时间 */
      state.currentSession.lastAccountedAt = nowMs;
      state.lastInteractionAt = nowMs;
      /* 保留之前合法 remainderMs（已在 settleElapsed 中处理） */
      return;
    }

    if (state.currentSession && state.isPaused && isVisible() && hasFocus()) {
      /* 暂停恢复：设置 lastAccountedAt 为当前时刻，不补算暂停期间
       * 保留合法 remainderMs（不清零） */
      state.isPaused = false;
      state.pauseReason = null;
      state.currentSession.lastAccountedAt = nowMs;
      state.lastInteractionAt = nowMs;
      return;
    }

    /* 正常非空闲交互：只更新 lastInteractionAt */
    state.lastInteractionAt = nowMs;
  }

  /* ── 暂停 ──
   * 先结算之前仍有效的真实时间段，保留 remainderMs */
  function pauseActivity(reason) {
    if (!state.currentSession) return;
    /* 先结算之前仍有效的真实时间段（使用 canAccumulate 判断） */
    settleElapsed(state.nowFn(), {
      countPreviousForeground: canAccumulate(),
      requireCurrentForeground: false
    });
    state.isPaused = true;
    state.pauseReason = safeString(reason, "manual");
    flush("pause");
  }

  /* ── 恢复 ──
   * 保留 remainderMs，只重置时间锚点 */
  function resumeActivity() {
    if (!state.currentSession) return;
    /* 恢复后不立即计时，需要用户重新交互 */
    state.lastInteractionAt = 0;
    /* 重置时间锚点，禁止补算暂停期间，但保留 remainderMs */
    state.currentSession.lastAccountedAt = state.nowFn();
  }

  /* ── 开始活动 ──
   * 同目标防重：如果当前已有相同 type + targetId 的 session，只 markInteraction，
   * 不停止、不重启、不生成新 sessionId，避免重复导航把同一 session 切碎。 */
  function startActivity(options) {
    var opts = isPlainObject(options) ? options : {};
    var newType = safeString(opts.type, "lesson");
    var newTargetId = safeString(opts.targetId, "");

    /* 同一目标重复启动：只 markInteraction，sessionId 保持不变 */
    if (state.currentSession &&
        state.currentSession.type === newType &&
        state.currentSession.targetId === newTargetId) {
      markInteraction();
      ensureListenersBound();
      ensureTickRunning();
      return;
    }

    /* 如果已有不同 session，先准确结算旧 session */
    if (state.currentSession) {
      stopActivity({ completed: false });
    }
    loadLedger();
    var startedAt = state.nowFn();
    state.currentSession = {
      type: newType,
      targetId: newTargetId,
      sourceLessonId: safeString(opts.sourceLessonId, ""),
      startedAt: startedAt,
      lastAccountedAt: startedAt,
      remainderMs: 0,
      sessionId: ""
    };
    state.currentSession.sessionId = generateSessionId(state.currentSession);
    state.isPaused = false;
    state.pauseReason = null;
    state.lastInteractionAt = startedAt;
    state.tickCount = 0;
    ensureListenersBound();
    ensureTickRunning();
  }

  /* ── 停止活动 ──
   * 只结算尚未统计的真实余数，不固定补 15 秒。
   * 多次 stopActivity 安全幂等（currentSession 为 null 时直接返回）。 */
  function stopActivity(options) {
    if (!state.currentSession) return;
    var opts = isPlainObject(options) ? options : {};
    var session = state.currentSession;

    /* 最终结算真实余数 */
    var eligible = canAccumulate();
    settleElapsed(state.nowFn(), eligible);

    /* 记录 session（含 sessionId） */
    var sessionRecord = {
      sessionId: session.sessionId,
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
    state.dirty = true;

    state.currentSession = null;
    state.isPaused = false;
    state.pauseReason = null;

    flush("stop");
  }

  /* ── 解析完成 ID ──
   * 优先级：
   * 1. options.idempotencyKey
   * 2. options.completionId
   * 3. options.attemptId
   * 4. options.sessionId
   * 5. 当前匹配 type + targetId 的 sessionId
   * 6. 最近停止且匹配 type + targetId 的 sessionId
   * 上述都不存在时返回 null，不伪造稳定 ID。 */
  function resolveCompletionId(options) {
    var opts = isPlainObject(options) ? options : {};
    var activityType = safeString(opts.type, "lesson");
    var targetId = safeString(opts.targetId, "");

    if (opts.idempotencyKey) return String(opts.idempotencyKey);
    if (opts.completionId) return String(opts.completionId);
    if (opts.attemptId) return String(opts.attemptId);
    if (opts.sessionId) return String(opts.sessionId);

    /* 当前 session 匹配 */
    if (state.currentSession &&
        state.currentSession.type === activityType &&
        state.currentSession.targetId === targetId) {
      return state.currentSession.sessionId;
    }

    /* 最近停止且匹配的 session */
    if (state.ledger && Array.isArray(state.ledger.recentSessions)) {
      for (var i = state.ledger.recentSessions.length - 1; i >= 0; i--) {
        var s = state.ledger.recentSessions[i];
        if (s.type === activityType && s.targetId === targetId && s.sessionId) {
          return s.sessionId;
        }
      }
    }

    return null;
  }

  /* ── 记录完成 ──
   * 无稳定 ID 时返回 false，不使用当前时间伪造幂等键。 */
  function recordCompletion(options) {
    var opts = isPlainObject(options) ? options : {};
    loadLedger();

    var activityType = safeString(opts.type, "lesson");
    var targetId = safeString(opts.targetId, "");
    var idempotencyKey = resolveCompletionId(opts);

    if (!idempotencyKey) {
      /* 无稳定业务 ID 或 session ID，不得伪造 */
      return false;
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
    state.dirty = true;

    /* 完成也使当天达标 */
    checkAndMarkQualified(dateStr);

    flush("completion");
    return true;
  }

  /* ── 持久化并派发事件 ──
   * 保存成功才派发 progress-updated，失败不派发。
   * 返回真实布尔结果。 */
  function flush(reason) {
    pruneOldData();
    var saved = persistLedger();
    if (saved) {
      dispatchProgressUpdated(reason || "flush");
    }
    return saved;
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

  /* ── 读取 summary（不修改 streak）──
   * persistedOnly: true 时只返回已成功持久化的数据快照 */
  function buildSummaryFromLedger(ledger) {
    var todayStr = getLocalDateString();
    var today = ledger.days[todayStr] || {};

    var weeklySeconds = 0;
    for (var i = 0; i < 7; i++) {
      var dateStr = getDaysAgoDateString(i);
      var day = ledger.days[dateStr];
      if (day) {
        weeklySeconds += safeNumber(day.totalActiveSeconds, 0);
      }
    }

    var streak = ledger.streak || {};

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

  function getSummaryInternal() {
    loadLedger();
    return buildSummaryFromLedger(state.ledger);
  }

  function getSummary(options) {
    var opts = isPlainObject(options) ? options : {};
    if (opts.persistedOnly === true) {
      /* 只返回已成功持久化的数据 */
      var snapshot = state.lastPersistedSnapshot || loadLedger();
      if (!snapshot) snapshot = createEmptyLedger();
      var summary = buildSummaryFromLedger(snapshot);
      summary.dirty = false;
      summary.persisted = true;
      return summary;
    }
    var memSummary = getSummaryInternal();
    memSummary.dirty = !!state.dirty;
    memSummary.persisted = !state.dirty;
    return memSummary;
  }

  /* ── 获取当前 session（只读）── */
  function getCurrentSession() {
    if (!state.currentSession) return null;
    return {
      sessionId: state.currentSession.sessionId,
      type: state.currentSession.type,
      targetId: state.currentSession.targetId,
      sourceLessonId: state.currentSession.sourceLessonId,
      startedAt: state.currentSession.startedAt,
      lastAccountedAt: state.currentSession.lastAccountedAt,
      remainderMs: state.currentSession.remainderMs
    };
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

    /* 页面隐藏时立即结算前台时间并暂停 flush
     * visibilitychange hidden 事件代表"直到事件发生前仍在前台"，
     * 应按 countPreviousForeground 结算到事件时刻（受 idleCutoff 限制） */
    document.addEventListener("visibilitychange", function () {
      if (typeof document !== "undefined" && document.hidden) {
        if (state.currentSession && !state.isPaused) {
          settleElapsed(state.nowFn(), { countPreviousForeground: true, requireCurrentForeground: false });
          state.isPaused = true;
          state.pauseReason = "hidden";
          flush("hidden");
        }
      }
    });

    /* blur：结算前台时间、暂停、flush（即使 visibilityState 仍是 visible）
     * blur 事件代表"直到事件发生前仍有焦点"，应按 countPreviousForeground 结算 */
    if (typeof window !== "undefined") {
      window.addEventListener("blur", function () {
        if (state.currentSession && !state.isPaused) {
          settleElapsed(state.nowFn(), { countPreviousForeground: true, requireCurrentForeground: false });
          state.isPaused = true;
          state.pauseReason = "blur";
          flush("blur");
        }
      });

      /* focus：不立即恢复累计，需要用户重新交互
       * 保留合法 remainderMs，只重置时间锚点 */
      window.addEventListener("focus", function () {
        if (state.currentSession) {
          /* 重置时间锚点，禁止补算失焦期间，但保留 remainderMs */
          state.currentSession.lastAccountedAt = state.nowFn();
          state.lastInteractionAt = 0;
        }
      });

      /* pagehide 时 flush */
      window.addEventListener("pagehide", function () {
        flush("pagehide");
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
    state.dirty = false;
    state.lastPersistedSnapshot = createEmptyLedger();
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
      sessionId: state.currentSession ? state.currentSession.sessionId : null,
      isPaused: state.isPaused,
      pauseReason: state.pauseReason,
      lastInteractionAt: state.lastInteractionAt,
      dirty: state.dirty
    };
  }

  /* 用于测试：直接写入 ledger 数据 */
  function _setLedgerForTests(ledger) {
    state.ledger = sanitizeLedger(ledger);
    state.lastPersistedSnapshot = JSON.parse(JSON.stringify(state.ledger));
    state.dirty = false;
  }

  /* 用于测试：模拟交互 */
  function _markInteractionAt(timestamp) {
    state.lastInteractionAt = timestamp;
  }

  /* 用于测试：强制从 storage 重新加载（模拟页面刷新） */
  function _forceLoadFromStorage() {
    state.ledger = null;
    state.lastPersistedSnapshot = null;
    return loadLedger();
  }

  /* 用于测试：模拟 visibilitychange hidden 事件
   * 使用 countPreviousForeground 模式结算前台时间 */
  function _simulateVisibilityHidden(nowMs) {
    if (typeof nowMs === "number") {
      state.nowFn = function () { return nowMs; };
    }
    if (state.currentSession && !state.isPaused) {
      settleElapsed(state.nowFn(), { countPreviousForeground: true, requireCurrentForeground: false });
      state.isPaused = true;
      state.pauseReason = "hidden";
      flush("hidden");
    }
  }

  /* 用于测试：模拟 window blur 事件
   * 使用 countPreviousForeground 模式结算前台时间 */
  function _simulateBlur(nowMs) {
    if (typeof nowMs === "number") {
      state.nowFn = function () { return nowMs; };
    }
    if (state.currentSession && !state.isPaused) {
      settleElapsed(state.nowFn(), { countPreviousForeground: true, requireCurrentForeground: false });
      state.isPaused = true;
      state.pauseReason = "blur";
      flush("blur");
    }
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
    getCurrentSession: getCurrentSession,
    resolveCompletionId: resolveCompletionId,
    loadLedger: loadLedger,
    resetForTests: resetForTests,
    /* 测试辅助 */
    _setNowFn: _setNowFn,
    _tick: _tick,
    _getInternalState: _getInternalState,
    _setLedgerForTests: _setLedgerForTests,
    _markInteractionAt: _markInteractionAt,
    _forceLoadFromStorage: _forceLoadFromStorage,
    _simulateVisibilityHidden: _simulateVisibilityHidden,
    _simulateBlur: _simulateBlur,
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
