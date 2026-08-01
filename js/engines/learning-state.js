/* ── 全局学习状态层 LearningState ──
 * 五个学习引擎（Stage/Course/Assessment/Reinforcement/Practice）共用的最小数据层。
 * - localStorage 持久化（key: yikeshuo_learning_state_v1，legacy key: yikeshow_learning_state_v1）
 * - localStorage 不可用时降级为内存状态，不报错
 * - 不依赖后端、不依赖登录用户
 * - 只做数据记录，不做算法，不影响 StageEngine 推荐规则
 */
(function () {
  const STORAGE_KEY = "yikeshuo_learning_state_v1";
  const LEGACY_STORAGE_KEY = "yikeshow_learning_state_v1";

  const DEFAULT_LEARNING_STATE = {
    version: 1,
    completedLessons: [],
    lessonResults: {},
    weakChunks: [],
    weakLessons: [],
    pendingRescuePacks: [],
    completedRescuePacks: [],
    lightReviews: [],
    reviewHistory: [],
    weaknesses: [],
    weaknessResolutionHistory: [],
    learningEvidenceEvents: [],
    memoryItems: {},
    memoryProjection: { version: 2, processedEvidenceIds: {}, legacyWordFingerprints: {}, legacyWordSnapshots: {}, legacyCutover: { version: 1, itemKeys: {} } },
    lessonSessionDrafts: {},
    lastRecommendedLessonId: null,
    // ── 阶段挑战持久化字段（只持久化不可推导的事实）──
    challengeAttempts: [],          // 所有挑战尝试记录数组
    challengePassedAt: null,        // 最近一次挑战通过时间 ISO
    stageAdvancedAt: null,          // 阶段切换到下一阶段的时间 ISO
    challengeWeakDimensions: [],    // 最近一次失败挑战的未达标维度
    challengeInProgress: null,      // 进行中挑战的快照（null 表示无进行中挑战）
    currentCefrStage: "Pre-A1",     // 当前 CEFR 阶段（Pre-A1 / A1 / A2 ...）
    updatedAt: null
  };

  // localStorage 不可用时的内存兜底
  let memoryState = null;
  let localStorageChecked = null;

  function localStorageAvailable() {
    if (localStorageChecked !== null) return localStorageChecked;
    try {
      const k = "__yls_probe__";
      window.localStorage.setItem(k, "1");
      window.localStorage.removeItem(k);
      localStorageChecked = true;
    } catch {
      localStorageChecked = false;
    }
    return localStorageChecked;
  }

  function readStorageValue(key) {
    if (!localStorageAvailable()) return null;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function writeStorageValue(key, value) {
    if (!localStorageAvailable()) return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // legacy key 安全迁移：新 key 无数据但旧 key 有数据时，复制到新 key，不删除旧 key
  function migrateLegacyStateIfNeeded() {
    const newData = readStorageValue(STORAGE_KEY);
    if (newData) return; // 新 key 有数据，不覆盖
    const legacyData = readStorageValue(LEGACY_STORAGE_KEY);
    if (legacyData) {
      writeStorageValue(STORAGE_KEY, legacyData); // 复制旧数据到新 key，不删除旧 key
    }
  }

  function readStorage() {
    if (!localStorageAvailable()) return null;
    migrateLegacyStateIfNeeded();
    return readStorageValue(STORAGE_KEY);
  }

  function writeStorage(state) {
    return writeStorageValue(STORAGE_KEY, state);
  }

  function deepClone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function getCourseContentDomain() {
    if (typeof window !== "undefined" && window.CourseContentDomain) return window.CourseContentDomain;
    if (typeof require === "function") {
      try {
        return require("../domain/course-content/course-content-domain.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getLearningEvidenceContracts() {
    try {
      var contractsModule = null;
      if (typeof window !== "undefined" && window.LearningEvidenceContracts) contractsModule = window.LearningEvidenceContracts;
      if (typeof window !== "undefined" &&
          Object.prototype.hasOwnProperty.call(window, "LearningEvidenceContracts") &&
          !window.LearningEvidenceContracts) {
        return null;
      }
      if (!contractsModule && typeof require === "function") {
        try { contractsModule = require("../domain/evidence/learning-evidence-contracts.js"); } catch (e) { contractsModule = null; }
      }
      if (!contractsModule) return null;
      if (typeof contractsModule.createLearningEvidenceContracts === "function") {
        var practiceContracts = null;
        if (typeof window !== "undefined" && window.PracticeModalityContracts) practiceContracts = window.PracticeModalityContracts;
        if (!practiceContracts && typeof require === "function") {
          try { practiceContracts = require("../domain/practice/practice-modality-contracts.js"); } catch (e) { practiceContracts = null; }
        }
        return contractsModule.createLearningEvidenceContracts({ practiceModalityContracts: practiceContracts });
      }
      return contractsModule;
    } catch (e) {
      return null;
    }
  }

  function getMemoryDomainModule(globalName, requirePath) {
    try {
      if (typeof window !== "undefined" && window[globalName]) return window[globalName];
      if (typeof require === "function") return require(requirePath);
    } catch (e) {
      return null;
    }
    return null;
  }

  function normalizeMemoryProjection(value) {
    var source = value && typeof value === "object" ? value : {};
    return {
      version: 2,
      processedEvidenceIds: source.processedEvidenceIds && typeof source.processedEvidenceIds === "object" ? deepClone(source.processedEvidenceIds) : {},
      legacyWordFingerprints: source.legacyWordFingerprints && typeof source.legacyWordFingerprints === "object" ? deepClone(source.legacyWordFingerprints) : {},
      legacyWordSnapshots: source.legacyWordSnapshots && typeof source.legacyWordSnapshots === "object" ? deepClone(source.legacyWordSnapshots) : {},
      legacyCutover: source.legacyCutover && typeof source.legacyCutover === "object"
        ? { version: 1, itemKeys: source.legacyCutover.itemKeys && typeof source.legacyCutover.itemKeys === "object" ? deepClone(source.legacyCutover.itemKeys) : {} }
        : { version: 1, itemKeys: {} }
    };
  }

  function stableStringify(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
    return "{" + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ":" + stableStringify(value[key]);
    }).join(",") + "}";
  }

  function hashStableValue(value) {
    var text = stableStringify(value);
    var hash = 2166136261;
    for (var index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function generateEvidenceEventId() {
    try {
      var cryptoApi = typeof globalThis !== "undefined" && globalThis.crypto;
      if (cryptoApi && typeof cryptoApi.randomUUID === "function") return "evt:" + cryptoApi.randomUUID();
    } catch (e) {}
    var random = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, "0");
    var time = Date.now().toString(16).padStart(12, "0");
    return "evt:" + time.slice(0, 8) + "-" + time.slice(8) + "-4" + random.slice(0, 3) + "-a" + random.slice(3, 6) + "-" + random + random.slice(0, 4);
  }

  function normalizeEvidenceEventIds(state) {
    var events = Array.isArray(state && state.learningEvidenceEvents) ? state.learningEvidenceEvents : [];
    var occurrenceByHash = {};
    var changed = false;
    events.forEach(function (event) {
      if (!event || typeof event !== "object") return;
      if (typeof event.eventId === "string" && event.eventId) {
        if (!event.id) {
          event.id = event.eventId;
          changed = true;
        }
        return;
      }
      var fingerprintSource = deepClone(event);
      delete fingerprintSource.eventId;
      delete fingerprintSource.id;
      var fingerprint = hashStableValue(fingerprintSource);
      var occurrenceIndex = occurrenceByHash[fingerprint] || 0;
      occurrenceByHash[fingerprint] = occurrenceIndex + 1;
      event.eventId = "legacy-evidence:" + fingerprint + ":" + occurrenceIndex;
      if (!event.id) event.id = event.eventId;
      changed = true;
    });
    return changed;
  }

  function projectMemoryState(state, now) {
    var projector = getMemoryDomainModule("MemoryStateProjector", "../domain/memory/memory-state-projector.js");
    if (!projector || typeof projector.projectMemoryState !== "function") return false;
    try {
      var projected = projector.projectMemoryState({
        state: { memoryItems: state.memoryItems, memoryProjection: state.memoryProjection },
        evidenceEvents: state.learningEvidenceEvents,
        now: now || new Date().toISOString()
      });
      if (!projected || !projected.memoryItems || !projected.memoryProjection) return false;
      var before = stableStringify({ memoryItems: state.memoryItems || {}, memoryProjection: state.memoryProjection || {} });
      state.memoryItems = projected.memoryItems;
      state.memoryProjection = projected.memoryProjection;
      return before !== stableStringify({ memoryItems: state.memoryItems, memoryProjection: state.memoryProjection });
    } catch (e) {
      return false;
    }
  }

  function resolveEvidenceContext(event) {
    const domain = getCourseContentDomain();
    if (!domain || typeof domain.resolveEvidenceContext !== "function") return null;
    return domain.resolveEvidenceContext({
      lessonId: event && event.lessonId,
      taskId: event && event.taskId
    });
  }

  // 合并缺失字段，避免旧数据结构不完整
  function mergeDefaults(state) {
    const src = state && typeof state === "object" ? state : {};
    return {
      version: 1,
      completedLessons: Array.isArray(src.completedLessons) ? [...src.completedLessons] : [],
      lessonResults: src.lessonResults && typeof src.lessonResults === "object" ? deepClone(src.lessonResults) : {},
      weakChunks: Array.isArray(src.weakChunks) ? [...src.weakChunks] : [],
      weakLessons: Array.isArray(src.weakLessons) ? [...src.weakLessons] : [],
      pendingRescuePacks: Array.isArray(src.pendingRescuePacks) ? deepClone(src.pendingRescuePacks) : [],
      completedRescuePacks: Array.isArray(src.completedRescuePacks) ? deepClone(src.completedRescuePacks) : [],
      lightReviews: Array.isArray(src.lightReviews) ? deepClone(src.lightReviews) : [],
      reviewHistory: Array.isArray(src.reviewHistory) ? deepClone(src.reviewHistory) : [],
      weaknesses: Array.isArray(src.weaknesses) ? deepClone(src.weaknesses) : [],
      weaknessResolutionHistory: Array.isArray(src.weaknessResolutionHistory) ? deepClone(src.weaknessResolutionHistory) : [],
      learningEvidenceEvents: Array.isArray(src.learningEvidenceEvents) ? deepClone(src.learningEvidenceEvents) : [],
      memoryItems: src.memoryItems && typeof src.memoryItems === "object" ? deepClone(src.memoryItems) : {},
      memoryProjection: normalizeMemoryProjection(src.memoryProjection),
      lessonSessionDrafts: src.lessonSessionDrafts && typeof src.lessonSessionDrafts === "object" ? deepClone(src.lessonSessionDrafts) : {},
      lastRecommendedLessonId: src.lastRecommendedLessonId ?? null,
      challengeAttempts: Array.isArray(src.challengeAttempts) ? deepClone(src.challengeAttempts) : [],
      challengePassedAt: src.challengePassedAt ?? null,
      stageAdvancedAt: src.stageAdvancedAt ?? null,
      challengeWeakDimensions: Array.isArray(src.challengeWeakDimensions) ? [...src.challengeWeakDimensions] : [],
      challengeInProgress: src.challengeInProgress && typeof src.challengeInProgress === "object" ? deepClone(src.challengeInProgress) : null,
      currentCefrStage: (function() {
        if (typeof src.currentCefrStage === "string" && src.currentCefrStage) return src.currentCefrStage;
        try {
          var legacyLevel = window.STORE?.get?.(window.STORE.KEYS?.USER_LEVEL);
          if (legacyLevel && typeof legacyLevel === "string") return legacyLevel;
        } catch (e) {}
        return "Pre-A1";
      })(),
      updatedAt: src.updatedAt ?? null
    };
  }

  function getLearningState() {
    const stored = readStorage();
    if (stored) {
      // storage 是真相来源；清空内存兜底
      memoryState = null;
      const merged = mergeDefaults(stored);
      var changed = normalizeEvidenceEventIds(merged);
      changed = projectMemoryState(merged) || changed;
      if (localStorageAvailable() && (!stored.currentCefrStage || changed)) {
        writeStorage(merged);
      }
      return merged;
    }
    if (!memoryState) memoryState = mergeDefaults({});
    normalizeEvidenceEventIds(memoryState);
    projectMemoryState(memoryState);
    // 返回副本，避免外部直接 mutate
    return deepClone(memoryState);
  }

  function getLearnerModelEngine() {
    if (typeof window !== "undefined" && window.LearnerModelEngine) return window.LearnerModelEngine;
    if (typeof require === "function") {
      try { return require("./learner-model-engine.js"); } catch (e) { return null; }
    }
    return null;
  }

  function getLearnerModelSnapshot(options = {}) {
    const engine = getLearnerModelEngine();
    if (!engine || typeof engine.createLearnerModelSnapshot !== "function") {
      return {
        version: "unavailable",
        generatedAt: new Date().toISOString(),
        dimensions: {},
        activeWeaknesses: [],
        memoryRisk: { dueCount: 0, overdueCount: 0, focusCount: 0, riskScore: 0, riskLevel: "low" },
        recommendedFocus: [],
        safety: {
          readOnlyProjection: true,
          mutatesLearningState: false,
          createsNewScoreAccount: false
        },
        unavailableReason: "learner_model_engine_unavailable"
      };
    }
    const state = options && options.state && typeof options.state === "object" ? options.state : getLearningState();
    return engine.createLearnerModelSnapshot(state, options);
  }

  function saveLearningState(nextState) {
    const merged = mergeDefaults(nextState || {});
    merged.updatedAt = new Date().toISOString();
    if (localStorageAvailable()) {
      writeStorage(merged);
      memoryState = null;
    } else {
      memoryState = deepClone(merged);
    }
    return merged;
  }

  function resetLearningState() {
    memoryState = null;
    if (localStorageAvailable()) {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
      try { window.localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* ignore */ }
    }
    return saveLearningState(mergeDefaults({}));
  }

  // ── 去重工具 ──
  function uniqPushString(arr, value) {
    if (!value || arr.includes(value)) return arr;
    arr.push(value);
    return arr;
  }

  function findTaskIndex(arr, taskId) {
    return arr.findIndex((t) => (t && (t.id === taskId || t.taskId === taskId)));
  }

  // 依据 lessonId 推断对应的 rescue_pack id / chunk id（与 CourseEngine 内部映射保持一致）
  function getRescuePackForLesson(lessonId) {
    if (lessonId === "pre-a1-001") return { taskId: "rescue_pack_pre_a1_001_im", chunkId: "chunk_im" };
    if (lessonId === "pre-a1-002") return { taskId: "rescue_pack_pre_a1_002_nice_to_meet_you", chunkId: "chunk_nice_to_meet_you" };
    if (lessonId === "pre-a1-003") return { taskId: "rescue_pack_pre_a1_003_i_like", chunkId: "chunk_i_like" };
    if (lessonId === "pre-a1-004") return { taskId: "rescue_pack_pre_a1_004_i_want", chunkId: "chunk_i_want" };
    if (lessonId === "pre-a1-005") return { taskId: "rescue_pack_pre_a1_005_thank_you", chunkId: "chunk_thank_you" };
    return null;
  }

  // rescue_pack id → 目标 chunkIds（light_review 路由时 rescue pack 不在 pending 里，
  // 需要此映射才能在 completeRescuePack 时清理对应 weakChunk）
  const RESCUE_PACK_CHUNKS = {
    "rescue_pack_pre_a1_001_im": ["chunk_im"],
    "rescue_pack_pre_a1_002_nice_to_meet_you": ["chunk_nice_to_meet_you"],
    "rescue_pack_pre_a1_003_i_like": ["chunk_i_like"],
    "rescue_pack_pre_a1_004_i_want": ["chunk_i_want"],
    "rescue_pack_pre_a1_005_thank_you": ["chunk_thank_you"]
  };

  // ── 完成调度 helper（MVP：固定间隔规则表，不做 SM-2 / easeFactor）──
  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  const TWO_DAYS_MS = 2 * ONE_DAY_MS;

  // 不同类型弱点使用不同间隔（毫秒）
  const REVIEW_INTERVALS = {
    expression: ONE_DAY_MS,
    pronunciation: SIX_HOURS_MS,
    vocabulary: ONE_DAY_MS,
    grammar: TWO_DAYS_MS,
    rescue_pack: ONE_DAY_MS,
    light_review: ONE_DAY_MS,
    default: ONE_DAY_MS
  };

  function getReviewIntervalMs(typeOrRecord) {
    const type =
      typeof typeOrRecord === "string"
        ? typeOrRecord
        : typeOrRecord?.type || typeOrRecord?.recommendationType || "default";
    return REVIEW_INTERVALS[type] || REVIEW_INTERVALS.default;
  }

  function createNextReviewSchedule(previous = {}, now = new Date(), typeOrRecord = previous) {
    const intervalMs = getReviewIntervalMs(typeOrRecord);
    const nowIso = now.toISOString();
    const nextIso = new Date(now.getTime() + intervalMs).toISOString();
    const previousAttemptCount = typeof previous?.attemptCount === "number" ? previous.attemptCount : 0;
    return {
      attemptCount: previousAttemptCount + 1,
      lastPracticedAt: nowIso,
      completedAt: nowIso,
      updatedAt: nowIso,
      nextReviewAt: nextIso,
      dueAt: nextIso,
      status: "completed",
      reviewIntervalMs: intervalMs
    };
  }

  // 公开 helper：按类型创建复习调度（供验证和后续扩展使用）
  function createReviewScheduleForType(type, previous = {}, now = new Date()) {
    return createNextReviewSchedule(previous, now, type);
  }

  // 升级旧字符串为对象（兼容老数据）
  function upgradeToStringlessRecord(item, defaultId) {
    if (typeof item === "string") return { id: item };
    if (item && typeof item === "object") return item;
    return defaultId ? { id: defaultId } : item;
  }

  // ── weaknesses 写入 helper ──
  // 去重规则：type + id + relatedLessonId
  // passed/mastered → 移除 relatedLessonId === lessonId 的弱点（避免旧弱点残留）
  // partial/failed  → 添加/更新 incomingWeaknesses，已存在则更新 severity / updatedAt / status=active
  function weaknessesKey(w) {
    return `${w.type}::${w.id}::${w.relatedLessonId || ""}`;
  }

  function applyWeaknesses(state, incomingWeaknesses, lessonId, status) {
    if (!Array.isArray(state.weaknesses)) state.weaknesses = [];

    // passed/mastered：清理本课课程输出弱点，但保留后台待巩固证据
    if (status === "passed" || status === "mastered") {
      state.weaknesses = state.weaknesses.filter((w) => {
        if (w.relatedLessonId !== lessonId) return true;
        return w.source === "lesson_listen_choice_wrong";
      });
      return;
    }

    // partial/failed：添加/更新 weaknesses（去重 type+id+relatedLessonId）
    const incoming = Array.isArray(incomingWeaknesses) ? incomingWeaknesses : [];
    const now = new Date().toISOString();
    const existingMap = new Map();
    state.weaknesses.forEach((w) => { existingMap.set(weaknessesKey(w), w); });

    incoming.forEach((w) => {
      if (!w || !w.type || !w.id) return;
      const key = weaknessesKey(w);
      const existing = existingMap.get(key);
      if (existing) {
        existing.severity = w.severity || existing.severity;
        existing.label = w.label || existing.label;
        existing.source = w.source || existing.source;
        existing.relatedChunkId = w.relatedChunkId || existing.relatedChunkId;
        existing.recommendationType = w.recommendationType || existing.recommendationType;
        existing.taskId = w.taskId || existing.taskId || null;
        existing.targetId = w.targetId || existing.targetId || null;
        existing.knowledgePointId = w.knowledgePointId || existing.knowledgePointId || null;
        existing.knowledgePointIds = Array.isArray(w.knowledgePointIds)
          ? w.knowledgePointIds.slice()
          : (Array.isArray(existing.knowledgePointIds) ? existing.knowledgePointIds : (existing.knowledgePointId ? [existing.knowledgePointId] : []));
        existing.modality = w.modality || existing.modality || null;
        existing.practiceType = w.practiceType || existing.practiceType || null;
        existing.targetText = w.targetText || existing.targetText || null;
        existing.errorType = w.errorType || existing.errorType || null;
        existing.firstAttemptCorrect = w.firstAttemptCorrect === false ? false : existing.firstAttemptCorrect;
        existing.attemptCount = typeof w.attemptCount === "number" ? w.attemptCount : existing.attemptCount;
        existing.evidenceCount = typeof w.evidenceCount === "number" ? w.evidenceCount : existing.evidenceCount;
        existing.confidence = typeof w.confidence === "number" ? w.confidence : existing.confidence;
        existing.nextReviewAt = w.nextReviewAt || existing.nextReviewAt || null;
        existing.status = "active";
        existing.updatedAt = now;
      } else {
        const newW = {
          type: w.type,
          id: w.id,
          label: w.label || "",
          severity: w.severity || "low",
          source: w.source || "course_output",
          relatedLessonId: w.relatedLessonId || lessonId,
          relatedChunkId: w.relatedChunkId || null,
          recommendationType: w.recommendationType || null,
          taskId: w.taskId || null,
          targetId: w.targetId || null,
          knowledgePointId: w.knowledgePointId || null,
          knowledgePointIds: Array.isArray(w.knowledgePointIds) ? w.knowledgePointIds.slice() : (w.knowledgePointId ? [w.knowledgePointId] : []),
          modality: w.modality || null,
          practiceType: w.practiceType || null,
          targetText: w.targetText || null,
          errorType: w.errorType || null,
          firstAttemptCorrect: w.firstAttemptCorrect === false ? false : true,
          attemptCount: typeof w.attemptCount === "number" ? w.attemptCount : 0,
          evidenceCount: typeof w.evidenceCount === "number" ? w.evidenceCount : 1,
          confidence: typeof w.confidence === "number" ? w.confidence : 0.5,
          nextReviewAt: w.nextReviewAt || null,
          status: "active",
          createdAt: now,
          updatedAt: now
        };
        existingMap.set(key, newW);
        state.weaknesses.push(newW);
      }
    });
  }

  // ── 课程结果写入 ──
  // 接受 CourseEngine.complete() 的输出，归一化后写入 learningState
  function recordLessonResult(result) {
    if (!result || !result.lessonId) return null;
    const state = getLearningState();
    const lessonId = result.lessonId;
    const status = result.completionStatus || result.status || "failed";
    const scoreLevel = result.scoreLevel || status;
    const weakChunks = Array.isArray(result.weakChunks) ? [...result.weakChunks] : [];

    // CourseEngine.nextRecommendationSignal 包含 targetPracticeId / targetLessonId
    const signal = result.nextRecommendationSignal || {};
    const rescueMap = getRescuePackForLesson(lessonId);

    // rescueTaskId：优先取信号里的 targetPracticeId；否则在 partial/failed 时按 lessonId 推断
    let rescueTaskId = signal.targetPracticeId || result.rescueTaskId || null;
    if (!rescueTaskId && rescueMap && ["partial", "failed"].includes(status)) {
      rescueTaskId = rescueMap.taskId;
    }

    // nextLessonId：优先取信号里的 targetLessonId
    const nextLessonId = signal.targetLessonId || result.nextLessonId || null;

    const lessonResult = {
      lessonId,
      status,
      scoreLevel,
      weakChunks,
      rescueTaskId,
      nextLessonId,
      completedAt: new Date().toISOString()
    };

    state.lessonResults[lessonId] = lessonResult;

    if (["passed", "mastered"].includes(status)) {
      uniqPushString(state.completedLessons, lessonId);
      state.weakLessons = state.weakLessons.filter((id) => id !== lessonId);
    } else {
      // partial / failed
      uniqPushString(state.weakLessons, lessonId);
      weakChunks.forEach((chunkId) => uniqPushString(state.weakChunks, chunkId));
      if (rescueTaskId && findTaskIndex(state.pendingRescuePacks, rescueTaskId) === -1) {
        state.pendingRescuePacks.push({
          id: rescueTaskId,
          type: "rescue_pack",
          lessonId,
          chunkIds: weakChunks.length ? weakChunks : (rescueMap ? [rescueMap.chunkId] : []),
          title: result.nextRecommendationSignal?.blockedBy?.practiceId === rescueTaskId ? null : null,
          createdAt: new Date().toISOString()
        });
      }
    }

    // 兼容：如果传入 result.weaknesses，也保存；passed/mastered 时清理本课 weaknesses
    if (Array.isArray(result.weaknesses) && result.weaknesses.length) {
      applyWeaknesses(state, result.weaknesses, lessonId, status);
    } else if (["passed", "mastered"].includes(status)) {
      applyWeaknesses(state, [], lessonId, status);
    }

    saveLearningState(state);
    return lessonResult;
  }

  // ── 应用 CourseEngine.complete() 标准结果 ──
  // 优先读取 courseResult.statePatch；无 statePatch 时降级到 recordLessonResult
  // 不破坏老接口；新接口统一更新 completedLessons / lessonResults / weakChunks / pendingRescuePacks
  function applyCourseResult(courseResult) {
    if (!courseResult || !courseResult.lessonId) return null;
    const patch = courseResult.statePatch;
    if (!patch) return recordLessonResult(courseResult);

    const state = getLearningState();
    const lessonId = courseResult.lessonId;
    const lr = patch.lessonResult || {};
    const status = lr.status || courseResult.status || courseResult.completionStatus || "failed";
    const score = typeof lr.score === "number" ? lr.score : (typeof courseResult.score === "number" ? courseResult.score : 0);
    const mastery = typeof lr.mastery === "number" ? lr.mastery : (typeof courseResult.mastery === "number" ? courseResult.mastery : 0);
    const completedAt = lr.completedAt || courseResult.completedAt || new Date().toISOString();
    const isPass = status === "passed" || status === "mastered";
    const patchWeakChunks = Array.isArray(patch.weakChunks) ? [...patch.weakChunks] : [];
    const previousResult = state.lessonResults[lessonId] || null;
    const previousWeakChunks = Array.isArray(previousResult?.weakChunks) ? previousResult.weakChunks : [];
    const previousListeningChunks = previousWeakChunks.filter((id) => String(id).startsWith("listening:"));

    // lessonResults[lessonId] 记录标准化字段 + 老字段兼容（scoreLevel / rescueTaskId / nextLessonId）
    const lessonResult = {
      lessonId,
      status,
      scoreLevel: status,
      score,
      mastery,
      weakChunks: Array.from(new Set([...patchWeakChunks, ...previousListeningChunks])),
      rescueTaskId: patch.pendingRescuePack || null,
      nextLessonId: courseResult.targetLessonId || null,
      nextAction: courseResult.nextAction || null,
      targetLessonId: courseResult.targetLessonId || null,
      targetPracticeId: courseResult.targetPracticeId || null,
      completedAt,
      listeningWrongAttempts: Array.isArray(previousResult?.listeningWrongAttempts) ? previousResult.listeningWrongAttempts.slice() : [],
      listeningWrongCount: typeof previousResult?.listeningWrongCount === "number" ? previousResult.listeningWrongCount : 0,
      firstListeningWrongAt: previousResult?.firstListeningWrongAt || null,
      hasListeningWeakness: previousResult?.hasListeningWeakness === true
    };
    state.lessonResults[lessonId] = lessonResult;

    if (isPass) {
      // passed / mastered：完成课程，清理本课弱点 / 强化 / 弱 chunk
      uniqPushString(state.completedLessons, lessonId);
      state.weakLessons = state.weakLessons.filter((id) => id !== lessonId);
      const rescueMap = getRescuePackForLesson(lessonId);
      const resolvedChunkIds = new Set([...previousWeakChunks, ...patchWeakChunks, rescueMap?.chunkId].filter(Boolean).filter((id) => !String(id).startsWith("listening:")));
      state.weakChunks = state.weakChunks.filter((id) => !resolvedChunkIds.has(id));
      state.pendingRescuePacks = state.pendingRescuePacks.filter((task) => task?.lessonId !== lessonId);
    } else {
      // partial / failed：不完成课程，记录弱点 + 强化任务（去重）
      uniqPushString(state.weakLessons, lessonId);
      patchWeakChunks.forEach((chunkId) => uniqPushString(state.weakChunks, chunkId));
      const rescueTaskId = patch.pendingRescuePack;
      if (rescueTaskId && findTaskIndex(state.pendingRescuePacks, rescueTaskId) === -1) {
        const rescueMap = getRescuePackForLesson(lessonId);
        state.pendingRescuePacks.push({
          id: rescueTaskId,
          type: "rescue_pack",
          lessonId,
          chunkIds: patchWeakChunks.length ? patchWeakChunks : (rescueMap ? [rescueMap.chunkId] : []),
          status: "pending",
          createdAt: new Date().toISOString()
        });
      }
    }

    // 保存 AssessmentEngine 输出的更细 weaknesses
    // 优先从 courseResult.assessmentResult.weaknesses 读取；兼容 courseResult.weaknesses
    const assessmentWeaknesses = courseResult.assessmentResult?.weaknesses || courseResult.weaknesses || [];
    applyWeaknesses(state, assessmentWeaknesses, lessonId, status);

    saveLearningState(state);
    return state.lessonResults[lessonId];
  }

  function markLessonCompleted(lessonId) {
    if (!lessonId) return;
    const state = getLearningState();
    uniqPushString(state.completedLessons, lessonId);
    state.weakLessons = state.weakLessons.filter((id) => id !== lessonId);
    saveLearningState(state);
  }

  function addWeakChunk(chunkId) {
    if (!chunkId) return;
    const state = getLearningState();
    uniqPushString(state.weakChunks, chunkId);
    saveLearningState(state);
  }

  function removeWeakChunk(chunkId) {
    if (!chunkId) return;
    const state = getLearningState();
    state.weakChunks = state.weakChunks.filter((id) => id !== chunkId);
    saveLearningState(state);
  }

  function addWeakLesson(lessonId) {
    if (!lessonId) return;
    const state = getLearningState();
    uniqPushString(state.weakLessons, lessonId);
    saveLearningState(state);
  }

  function removeWeakLesson(lessonId) {
    if (!lessonId) return;
    const state = getLearningState();
    state.weakLessons = state.weakLessons.filter((id) => id !== lessonId);
    saveLearningState(state);
  }

  function addPendingRescuePack(task) {
    if (!task) return;
    const taskId = task.id || task.taskId;
    if (!taskId) return;
    const state = getLearningState();
    if (findTaskIndex(state.pendingRescuePacks, taskId) === -1) {
      state.pendingRescuePacks.push({
        id: taskId,
        type: task.type || "rescue_pack",
        lessonId: task.lessonId || task.sourceLessonId || null,
        chunkIds: task.chunkIds || task.targetChunkIds || [],
        title: task.title || null,
        createdAt: new Date().toISOString()
      });
    }
    saveLearningState(state);
  }

  function completeRescuePack(taskId) {
    if (!taskId) return null;
    const state = getLearningState();
    const idx = findTaskIndex(state.pendingRescuePacks, taskId);
    let removed = null;
    if (idx >= 0) {
      removed = state.pendingRescuePacks[idx];
      state.pendingRescuePacks.splice(idx, 1);
    }

    // 完成强化/复习后清理对应 weakChunk，避免立刻又推荐同一 light_review
    // pending 里有 chunkIds 时用它；light_review 路由（不在 pending）用 RESCUE_PACK_CHUNKS 兜底
    const chunkIds = (removed?.chunkIds && removed.chunkIds.length) ? removed.chunkIds : (RESCUE_PACK_CHUNKS[taskId] || []);

    // 读取现有 completedRescuePacks 记录（用于 attemptCount 继承 + 旧字符串兼容）
    // 先把旧字符串升级为对象
    state.completedRescuePacks = state.completedRescuePacks.map((t) => upgradeToStringlessRecord(t, null));
    const existingIdx = findTaskIndex(state.completedRescuePacks, taskId);
    const existing = existingIdx >= 0 ? state.completedRescuePacks[existingIdx] : null;
    const schedule = createNextReviewSchedule(existing);

    const record = {
      id: taskId,
      type: removed?.type || existing?.type || "rescue_pack",
      lessonId: removed?.lessonId || existing?.lessonId || null,
      chunkIds: chunkIds.length ? chunkIds : (existing?.chunkIds || []),
      ...schedule
    };

    if (existingIdx >= 0) {
      state.completedRescuePacks[existingIdx] = record;
    } else {
      state.completedRescuePacks.push(record);
    }

    // A completed rescue pack settles the partial source lesson so StageEngine
    // can recommend the following lesson from the same LearningState snapshot.
    if (record.lessonId) {
      uniqPushString(state.completedLessons, record.lessonId);
      state.weakLessons = state.weakLessons.filter((id) => id !== record.lessonId);
    }

    if (chunkIds.length) {
      state.weakChunks = state.weakChunks.filter((id) => !chunkIds.includes(id));
      // 只清理 pending light_review（status !== "completed"），保留 completed 调度记录
      state.lightReviews = state.lightReviews.filter((t) => !(t && t.chunkId && chunkIds.includes(t.chunkId) && t.status !== "completed"));
      // 同步清理 weaknesses 中 relatedChunkId 对应的弱点
      state.weaknesses = state.weaknesses.filter((w) => !(w.relatedChunkId && chunkIds.includes(w.relatedChunkId)));
    }
    state.reviewHistory.push({
      id: `${taskId}_${Date.now()}`,
      practiceId: taskId,
      type: "rescue_pack",
      status: "completed",
      resolvedWeakChunks: [...chunkIds],
      completedAt: new Date().toISOString()
    });
    saveLearningState(state);
    return state.completedRescuePacks.find((t) => t && (t.id === taskId || t.taskId === taskId));
  }

  // 完成 light_review / 强化后清理单个 weakChunk（供 app.js 显式调用）
  // 同时写入/更新 lightReviews 调度记录（attemptCount +1，nextReviewAt = 1 天后）
  function resolveWeakChunk(chunkId) {
    if (!chunkId) return;
    const state = getLearningState();

    // 读取现有 lightReview 记录（用于 attemptCount 继承 + 旧字符串兼容）
    state.lightReviews = state.lightReviews.map((t) => upgradeToStringlessRecord(t, null));
    const existingIdx = state.lightReviews.findIndex((t) => t && t.chunkId === chunkId);
    const existing = existingIdx >= 0 ? state.lightReviews[existingIdx] : null;
    const previousAttemptCount = typeof existing?.attemptCount === "number" ? existing.attemptCount : 0;

    // 原有清理逻辑：清理 weakChunks / weaknesses / pending light_reviews
    state.weakChunks = state.weakChunks.filter((id) => id !== chunkId);
    // 只清理 pending light_review（status !== "completed"），保留 completed 调度记录
    state.lightReviews = state.lightReviews.filter((t) => !(t && t.chunkId === chunkId && t.status !== "completed"));
    state.weaknesses = state.weaknesses.filter((w) => w.relatedChunkId !== chunkId);

    // 写入/更新 completed light_review 调度记录
    const taskId = `light_review_${chunkId}`;
    const schedule = createNextReviewSchedule({ attemptCount: previousAttemptCount }, new Date(), "light_review");
    const record = {
      id: taskId,
      type: "light_review",
      chunkId,
      relatedChunkId: chunkId,
      ...schedule
    };

    // 重新查找（清理后可能已移除旧记录）
    const afterIdx = state.lightReviews.findIndex((t) => t && t.id === taskId);
    if (afterIdx >= 0) {
      state.lightReviews[afterIdx] = record;
    } else {
      state.lightReviews.push(record);
    }

    state.reviewHistory.push({
      id: `${taskId}_${Date.now()}`,
      practiceId: taskId,
      type: "light_review",
      status: "completed",
      resolvedWeakChunks: [chunkId],
      completedAt: new Date().toISOString()
    });
    saveLearningState(state);
  }

  function addLightReview(task) {
    if (!task) return;
    const taskId = task.id || task.taskId;
    if (!taskId) return;
    const state = getLearningState();
    if (findTaskIndex(state.lightReviews, taskId) === -1) {
      state.lightReviews.push({
        id: taskId,
        type: task.type || "light_review",
        lessonId: task.lessonId || null,
        chunkId: task.chunkId || null,
        title: task.title || null,
        reason: task.reason || null,
        createdAt: new Date().toISOString()
      });
    }
    saveLearningState(state);
  }

  function removeLightReview(taskId) {
    if (!taskId) return;
    const state = getLearningState();
    state.lightReviews = state.lightReviews.filter((t) => !(t && (t.id === taskId || t.taskId === taskId)));
    saveLearningState(state);
  }

  function setLastRecommendedLesson(lessonId) {
    const state = getLearningState();
    state.lastRecommendedLessonId = lessonId || null;
    saveLearningState(state);
  }

  // ── Learning Evidence Events ──
  function recordLearningEvidenceEvent(event) {
    if (!event || typeof event.type !== "string") return null;
    const state = getLearningState();
    const now = new Date().toISOString();
    const evidenceContext = resolveEvidenceContext(event) || {};
    const eventId = typeof event.eventId === "string" && event.eventId
      ? event.eventId
      : typeof event.id === "string" && event.id
        ? event.id
        : generateEvidenceEventId();
    const existingEvent = (state.learningEvidenceEvents || []).find(function (item) { return item && item.eventId === eventId; });
    if (existingEvent) return deepClone(existingEvent);
    const newEvent = {
      id: event.id || eventId,
      eventId: eventId,
      type: event.type,
      timestamp: event.timestamp || now,
      source: event.source || "learning_state",
      lessonId: event.lessonId || evidenceContext.lessonId || null,
      taskId: event.taskId || evidenceContext.taskId || null,
      taskType: event.taskType || evidenceContext.taskType || null,
      targetText: event.targetText || evidenceContext.targetText || null,
      knowledgePointIds: Array.isArray(event.knowledgePointIds) ? event.knowledgePointIds.slice() : (Array.isArray(evidenceContext.knowledgePointIds) ? evidenceContext.knowledgePointIds.slice() : []),
      suggestedPracticeType: event.suggestedPracticeType || evidenceContext.suggestedPracticeType || null,
      learningObjective: event.learningObjective || null,
      internalLearningPhase: event.internalLearningPhase || null,
      result: event.result || null,
      metadata: event.metadata || null,
      createdAt: now
    };
    state.learningEvidenceEvents.push(newEvent);
    try {
      const contracts = getLearningEvidenceContracts();
      const classification = contracts && typeof contracts.classifyWeaknessEvidence === "function"
        ? contracts.classifyWeaknessEvidence(newEvent)
        : null;
      if (classification &&
          classification.valid === true &&
          classification.canCreateAdaptiveWeakness === true &&
          contracts &&
          typeof contracts.buildWeaknessIdentity === "function" &&
          typeof contracts.calibrateWeaknessEvidence === "function") {
        const identity = contracts.buildWeaknessIdentity(newEvent);
        if (identity && identity.valid === true && identity.weaknessKey) {
          const calibration = contracts.calibrateWeaknessEvidence({
            weaknessIdentity: identity,
            evidenceEvents: state.learningEvidenceEvents || [],
            resolutionHistory: state.weaknessResolutionHistory || []
          });
          const lessonId = identity.lessonId;
          const taskId = identity.sourceTaskId;
          const chunkId = identity.weaknessKey;
          const kps = identity.knowledgePointIds || classification.knowledgePointIds || [];
          uniqPushString(state.weakChunks, chunkId);
          if (identity.modality === "listening") {
            const lessonResult = state.lessonResults[lessonId] || {
              lessonId,
              status: "in_progress",
              scoreLevel: "in_progress",
              weakChunks: [],
              completedAt: null
            };
            const attempts = Array.isArray(lessonResult.listeningWrongAttempts)
              ? lessonResult.listeningWrongAttempts.slice()
              : [];
            attempts.push({
              eventId: newEvent.id,
              taskId: newEvent.taskId,
              selected: newEvent.result && newEvent.result.selected,
              correct: newEvent.result && newEvent.result.correct,
              targetText: (newEvent.result && newEvent.result.targetText) || newEvent.targetText,
              timestamp: newEvent.timestamp
            });
            lessonResult.listeningWrongAttempts = attempts;
            lessonResult.listeningWrongCount = attempts.length;
            lessonResult.firstListeningWrongAt = lessonResult.firstListeningWrongAt || newEvent.timestamp;
            lessonResult.hasListeningWeakness = true;
            lessonResult.weakChunks = Array.isArray(lessonResult.weakChunks) ? lessonResult.weakChunks : [];
            uniqPushString(lessonResult.weakChunks, chunkId);
            state.lessonResults[lessonId] = lessonResult;
          }
          const labelByModality = {
            listening: "听辨容易混淆",
            vocabulary: "单词词义需要巩固",
            grammar: "语法点需要巩固"
          };
          const recommendationByModality = {
            listening: "listening_practice",
            vocabulary: "vocabulary",
            grammar: "grammar"
          };
          const errorTypeByModality = {
            listening: "listen_choice_first_wrong",
            vocabulary: "vocabulary_choice_wrong",
            grammar: "grammar_choice_wrong"
          };
          applyWeaknesses(state, [{
            type: identity.weaknessType,
            id: chunkId,
            label: labelByModality[identity.modality] || "练习项目需要巩固",
            severity: calibration.severity || "low",
            source: identity.modality === "listening" ? "lesson_listen_choice_wrong" : identity.practiceType + "_wrong",
            relatedLessonId: lessonId,
            relatedChunkId: chunkId,
            recommendationType: recommendationByModality[identity.modality] || identity.modality,
            taskId,
            targetId: identity.targetId || null,
            targetText: newEvent.targetText || (newEvent.result && newEvent.result.targetText) || null,
            knowledgePointId: kps[0] || null,
            knowledgePointIds: kps,
            modality: identity.modality,
            practiceType: identity.practiceType,
            errorType: errorTypeByModality[identity.modality] || identity.practiceType + "_wrong",
            firstAttemptCorrect: false,
            attemptCount: calibration.evidenceCount || 1,
            evidenceCount: calibration.evidenceCount || 1,
            confidence: calibration.confidence || 0.45,
            status: "active"
          }], lessonId, "partial");
        }
      }
    } catch (e) {
      // Evidence contracts fail closed for weakness mutation; the event itself remains recorded.
    }
    projectMemoryState(state, newEvent.timestamp);
    saveLearningState(state);
    return newEvent;
  }

  function recordVocabularyMemoryEvidence(input) {
    var vocabularyEvents = getMemoryDomainModule("MemoryVocabularyEvents", "../domain/memory/memory-vocabulary-events.js");
    if (!vocabularyEvents || typeof vocabularyEvents.createVocabularyMemoryEvidence !== "function") return null;
    var event = vocabularyEvents.createVocabularyMemoryEvidence(input);
    if (!event) return null;
    return recordLearningEvidenceEvent(event);
  }

  function syncLegacyWordMemory(words, options) {
    var adapter = getMemoryDomainModule("MemoryLegacyWordMigration", "../domain/memory/memory-legacy-word-migration.js");
    if (!adapter || typeof adapter.createLegacyWordEvidence !== "function") return { evidenceEvents: [], synced: false, reason: "memory_legacy_adapter_unavailable" };
    var state = getLearningState();
    try {
      var sync = adapter.createLegacyWordEvidence({
        words: words && typeof words === "object" ? words : {},
        syncState: state.memoryProjection,
        timestamp: options && options.timestamp || new Date().toISOString()
      });
      var emitted = Array.isArray(sync && sync.evidenceEvents) ? sync.evidenceEvents : [];
      var known = new Set((state.learningEvidenceEvents || []).map(function (event) { return event && event.eventId; }));
      emitted.forEach(function (event) {
        if (!event || !event.eventId || known.has(event.eventId)) return;
        state.learningEvidenceEvents.push(event);
        known.add(event.eventId);
      });
      state.memoryProjection = normalizeMemoryProjection(state.memoryProjection);
      state.memoryProjection.legacyWordFingerprints = sync && sync.syncState && sync.syncState.legacyWordFingerprints || {};
      state.memoryProjection.legacyWordSnapshots = sync && sync.syncState && sync.syncState.legacyWordSnapshots || {};
      state.memoryProjection.legacyCutover = sync && sync.syncState && sync.syncState.legacyCutover || state.memoryProjection.legacyCutover || { version: 1, itemKeys: {} };
      projectMemoryState(state, options && options.timestamp);
      saveLearningState(state);
      return { evidenceEvents: emitted, synced: true, memoryItems: deepClone(state.memoryItems || {}) };
    } catch (e) {
      return { evidenceEvents: [], synced: false, reason: "memory_legacy_sync_failed" };
    }
  }

  function getLearningEvidenceEvents() {
    return getLearningState().learningEvidenceEvents;
  }

  function getLearningEvidenceEventsByType(type) {
    const events = getLearningEvidenceEvents();
    return events.filter((e) => e.type === type);
  }

  function getLearningEvidenceEventsForLesson(lessonId) {
    const events = getLearningEvidenceEvents();
    return events.filter((e) => e.lessonId === lessonId);
  }

  function getWeaknessResolutionHistory() {
    return getLearningState().weaknessResolutionHistory || [];
  }

  function getReassessmentStateMachine() {
    if (typeof window !== "undefined" && window.ReinforcementReassessmentStateMachine) {
      return window.ReinforcementReassessmentStateMachine;
    }
    if (typeof require === "function") {
      try {
        return require("../domain/practice/reinforcement-reassessment-state-machine.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function getPracticeResourceRegistry() {
    if (typeof window !== "undefined" && window.PracticeResourceRegistry) return window.PracticeResourceRegistry;
    if (typeof require === "function") {
      try {
        return require("../domain/practice/practice-resource-registry.js");
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  function isValidIsoString(value) {
    return typeof value === "string" &&
      value.trim() !== "" &&
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString() === value;
  }

  function normalizeProofKnowledgePointIds(proof) {
    if (Array.isArray(proof?.knowledgePointIds)) return proof.knowledgePointIds.filter(Boolean);
    if (proof?.knowledgePointId) return [proof.knowledgePointId];
    return [];
  }

  function weaknessMatchesResolutionProof(weakness, proof) {
    if (!weakness || !proof) return false;
    const proofKps = new Set(normalizeProofKnowledgePointIds(proof));
    const weaknessKps = Array.isArray(weakness.knowledgePointIds)
      ? weakness.knowledgePointIds
      : (weakness.knowledgePointId ? [weakness.knowledgePointId] : []);
    const hasKpIntersection = weaknessKps.some((kp) => proofKps.has(kp));
    return weakness.type === "listening" &&
      weakness.source === "lesson_listen_choice_wrong" &&
      weakness.relatedLessonId === proof.lessonId &&
      weakness.relatedChunkId === proof.weaknessKey &&
      weakness.taskId === proof.taskId &&
      hasKpIntersection;
  }

  function weaknessMatchesGenericResolutionProof(weakness, proof) {
    if (!weakness || !proof) return false;
    const modality = proof.modality || weakness.modality || weakness.type;
    const proofKps = new Set(normalizeProofKnowledgePointIds(proof));
    const weaknessKps = Array.isArray(weakness.knowledgePointIds)
      ? weakness.knowledgePointIds
      : (weakness.knowledgePointId ? [weakness.knowledgePointId] : []);
    const hasKpIntersection = weaknessKps.some((kp) => proofKps.has(kp));
    if (modality === "vocabulary" || modality === "grammar") {
      return weakness.type === modality &&
        weakness.source === (modality === "vocabulary" ? "vocabulary_choice_wrong" : "grammar_choice_wrong") &&
        weakness.relatedLessonId === proof.lessonId &&
        weakness.relatedChunkId === proof.weaknessKey &&
        weakness.taskId === proof.taskId &&
        weakness.targetId === proof.targetId &&
        hasKpIntersection;
    }
    return weaknessMatchesResolutionProof(weakness, proof);
  }

  function makeResolutionId(proof) {
    const encode = (value) => encodeURIComponent(value == null ? "" : String(value));
    return [
      "resolution:v1",
      `weakness=${encode(proof.weaknessKey)}`,
      `reassessmentEvidence=${encode(proof.reassessmentEvidenceEventId)}`
    ].join(":");
  }

  function resolveListeningWeaknessAfterReassessment(proof) {
    if (!proof || typeof proof !== "object") {
      return { resolved: false, reason: "invalid_resolution_proof" };
    }
    const stateMachine = getReassessmentStateMachine();
    if (!stateMachine || typeof stateMachine.verifyListeningResolutionProof !== "function") {
      return { resolved: false, reason: "state_machine_unavailable" };
    }
    if (typeof stateMachine.projectListeningWeaknessState !== "function") {
      return { resolved: false, reason: "state_machine_unavailable" };
    }
    const registry = getPracticeResourceRegistry();
    if (!registry || typeof registry.getResourceById !== "function") {
      return { resolved: false, reason: "practice_resource_registry_unavailable" };
    }
    const state = getLearningState();
    const weaknessKey = proof.weaknessKey;
    const resolutionId = makeResolutionId(proof);
    state.weaknessResolutionHistory = Array.isArray(state.weaknessResolutionHistory) ? state.weaknessResolutionHistory : [];
    const existingByResolution = state.weaknessResolutionHistory.find((item) =>
      item.resolutionId === resolutionId ||
      item.reassessmentEvidenceEventId === proof.reassessmentEvidenceEventId
    );
    if (existingByResolution) {
      return { resolved: true, alreadyResolved: true, reason: "already_resolved", history: deepClone(existingByResolution) };
    }
    const activeWeakness = (state.weaknesses || []).find((weakness) => weaknessMatchesResolutionProof(weakness, proof));
    if (!activeWeakness) {
      const existing = (state.weaknessResolutionHistory || []).find((item) =>
        item.reassessmentEvidenceEventId === proof.reassessmentEvidenceEventId &&
        item.weaknessKey === weaknessKey
      );
      if (existing) return { resolved: true, alreadyResolved: true, reason: "already_resolved", history: deepClone(existing) };
      return { resolved: false, reason: "active_weakness_not_found" };
    }

    const projected = stateMachine.projectListeningWeaknessState({
      weakness: activeWeakness,
      evidenceEvents: state.learningEvidenceEvents || [],
      resolutionHistory: state.weaknessResolutionHistory || []
    });
    if (!projected || projected.status !== "resolved" || projected.resolutionEligible !== true) {
      return { resolved: false, reason: "projection_not_resolved", projected };
    }
    if (projected.reinforcementEvidenceEventId !== proof.reinforcementEvidenceEventId ||
        projected.reassessmentEvidenceEventId !== proof.reassessmentEvidenceEventId) {
      return { resolved: false, reason: "resolution_proof_projection_mismatch", projected };
    }

    const reinforcementEvent = (state.learningEvidenceEvents || []).find((event) => event.id === proof.reinforcementEvidenceEventId);
    const reassessmentEvent = (state.learningEvidenceEvents || []).find((event) => event.id === proof.reassessmentEvidenceEventId);
    if (!isValidIsoString(proof.resolvedAt) ||
        !reassessmentEvent ||
        !isValidIsoString(reassessmentEvent.timestamp) ||
        proof.resolvedAt !== reassessmentEvent.timestamp) {
      return { resolved: false, reason: "invalid_resolution_timestamp" };
    }
    const reinforcementResource = reinforcementEvent && reinforcementEvent.metadata
      ? registry.getResourceById(reinforcementEvent.metadata.resourceId)
      : null;
    const reassessmentResource = reassessmentEvent && reassessmentEvent.metadata
      ? registry.getResourceById(reassessmentEvent.metadata.resourceId)
      : null;
    const verification = stateMachine.verifyListeningResolutionProof({
      weakness: activeWeakness,
      weaknessKey,
      lessonId: proof.lessonId,
      taskId: proof.taskId,
      knowledgePointIds: normalizeProofKnowledgePointIds(proof),
      reinforcementEvidenceEvent: reinforcementEvent,
      reassessmentEvidenceEvent: reassessmentEvent,
      reinforcementResource,
      reassessmentResource,
      projectedState: projected
    });
    if (!verification || verification.verified !== true) {
      return { resolved: false, reason: verification?.reason || "resolution_proof_failed", verification };
    }

    const existingHistory = state.weaknessResolutionHistory.find((item) => item.resolutionId === resolutionId);
    if (existingHistory) {
      return { resolved: true, alreadyResolved: true, reason: "already_resolved", history: deepClone(existingHistory) };
    }

    state.weakChunks = (state.weakChunks || []).filter((chunkId) => chunkId !== weaknessKey);
    state.weaknesses = (state.weaknesses || []).filter((weakness) => !weaknessMatchesResolutionProof(weakness, proof));
    const lessonResult = state.lessonResults && state.lessonResults[proof.lessonId];
    if (lessonResult) {
      lessonResult.weakChunks = Array.isArray(lessonResult.weakChunks)
        ? lessonResult.weakChunks.filter((chunkId) => chunkId !== weaknessKey)
        : [];
      lessonResult.hasListeningWeakness = lessonResult.weakChunks.some((chunkId) => String(chunkId).startsWith("listening:"));
      state.lessonResults[proof.lessonId] = lessonResult;
    }

    const history = {
      resolutionId,
      weaknessKey,
      lessonId: proof.lessonId,
      taskId: proof.taskId,
      knowledgePointIds: normalizeProofKnowledgePointIds(proof),
      reinforcementEvidenceEventId: proof.reinforcementEvidenceEventId,
      reassessmentEvidenceEventId: proof.reassessmentEvidenceEventId,
      source: "reinforcement_reassessment_state_machine_v1",
      status: "resolved",
      resolvedAt: reassessmentEvent.timestamp
    };
    state.weaknessResolutionHistory.push(history);
    saveLearningState(state);
    return { resolved: true, alreadyResolved: false, reason: "resolved", history: deepClone(history) };
  }

  function resolveWeaknessAfterReassessment(proof) {
    if (!proof || typeof proof !== "object") return { resolved: false, reason: "invalid_resolution_proof" };
    const modality = proof.modality || (String(proof.weaknessKey || "").startsWith("vocabulary:") ? "vocabulary" : (String(proof.weaknessKey || "").startsWith("grammar:") ? "grammar" : "listening"));
    if (modality === "listening") return resolveListeningWeaknessAfterReassessment(proof);
    if (modality !== "vocabulary" && modality !== "grammar") return { resolved: false, reason: "unsupported_modality" };
    const stateMachine = getReassessmentStateMachine();
    if (!stateMachine || typeof stateMachine.verifyWeaknessResolutionProof !== "function" || typeof stateMachine.projectWeaknessState !== "function") {
      return { resolved: false, reason: "state_machine_unavailable" };
    }
    const registry = getPracticeResourceRegistry();
    if (!registry || typeof registry.getResourceById !== "function") return { resolved: false, reason: "practice_resource_registry_unavailable" };
    const state = getLearningState();
    const weaknessKey = proof.weaknessKey;
    const resolutionId = makeResolutionId(proof);
    state.weaknessResolutionHistory = Array.isArray(state.weaknessResolutionHistory) ? state.weaknessResolutionHistory : [];
    const existingByResolution = state.weaknessResolutionHistory.find((item) =>
      item.resolutionId === resolutionId ||
      item.reassessmentEvidenceEventId === proof.reassessmentEvidenceEventId
    );
    if (existingByResolution) return { resolved: true, alreadyResolved: true, reason: "already_resolved", history: deepClone(existingByResolution) };
    const activeWeakness = (state.weaknesses || []).find((weakness) => weaknessMatchesGenericResolutionProof(weakness, proof));
    if (!activeWeakness) return { resolved: false, reason: "active_weakness_not_found" };
    const projected = stateMachine.projectWeaknessState({
      weakness: activeWeakness,
      modality,
      evidenceEvents: state.learningEvidenceEvents || [],
      resolutionHistory: state.weaknessResolutionHistory || []
    });
    if (!projected || projected.status !== "resolved" || projected.resolutionEligible !== true) {
      return { resolved: false, reason: "projection_not_resolved", projected };
    }
    if (projected.reinforcementEvidenceEventId !== proof.reinforcementEvidenceEventId ||
        projected.reassessmentEvidenceEventId !== proof.reassessmentEvidenceEventId) {
      return { resolved: false, reason: "resolution_proof_projection_mismatch", projected };
    }
    const reinforcementEvent = (state.learningEvidenceEvents || []).find((event) => event.id === proof.reinforcementEvidenceEventId);
    const reassessmentEvent = (state.learningEvidenceEvents || []).find((event) => event.id === proof.reassessmentEvidenceEventId);
    if (!isValidIsoString(proof.resolvedAt) ||
        !reassessmentEvent ||
        !isValidIsoString(reassessmentEvent.timestamp) ||
        proof.resolvedAt !== reassessmentEvent.timestamp) {
      return { resolved: false, reason: "invalid_resolution_timestamp" };
    }
    const reinforcementResource = reinforcementEvent && reinforcementEvent.metadata ? registry.getResourceById(reinforcementEvent.metadata.resourceId) : null;
    const reassessmentResource = reassessmentEvent && reassessmentEvent.metadata ? registry.getResourceById(reassessmentEvent.metadata.resourceId) : null;
    const verification = stateMachine.verifyWeaknessResolutionProof({
      modality,
      weakness: activeWeakness,
      weaknessKey,
      lessonId: proof.lessonId,
      taskId: proof.taskId,
      targetId: proof.targetId,
      knowledgePointIds: normalizeProofKnowledgePointIds(proof),
      reinforcementEvidenceEvent: reinforcementEvent,
      reassessmentEvidenceEvent: reassessmentEvent,
      reinforcementResource,
      reassessmentResource,
      projectedState: projected
    });
    if (!verification || verification.verified !== true) {
      return { resolved: false, reason: verification?.reason || "resolution_proof_failed", verification };
    }
    state.weakChunks = (state.weakChunks || []).filter((chunkId) => chunkId !== weaknessKey);
    state.weaknesses = (state.weaknesses || []).filter((weakness) => !weaknessMatchesGenericResolutionProof(weakness, proof));
    const history = {
      resolutionId,
      weaknessKey,
      modality,
      lessonId: proof.lessonId,
      taskId: proof.taskId,
      targetId: proof.targetId,
      knowledgePointIds: normalizeProofKnowledgePointIds(proof),
      reinforcementEvidenceEventId: proof.reinforcementEvidenceEventId,
      reassessmentEvidenceEventId: proof.reassessmentEvidenceEventId,
      source: "reinforcement_reassessment_state_machine_v1",
      status: "resolved",
      resolvedAt: reassessmentEvent.timestamp
    };
    state.weaknessResolutionHistory.push(history);
    saveLearningState(state);
    return { resolved: true, alreadyResolved: false, reason: "resolved", history: deepClone(history) };
  }

  function resolveVocabularyWeaknessAfterReassessment(proof) {
    return resolveWeaknessAfterReassessment(Object.assign({}, proof || {}, { modality: "vocabulary" }));
  }

  function resolveGrammarWeaknessAfterReassessment(proof) {
    return resolveWeaknessAfterReassessment(Object.assign({}, proof || {}, { modality: "grammar" }));
  }

  function deriveEvidenceFromEvents(lessonId) {
    const events = lessonId ? getLearningEvidenceEventsForLesson(lessonId) : getLearningEvidenceEvents();
    const evidence = {
      speechCompletedCount: 0,
      listenChoiceCorrectCount: 0,
      listenChoiceWrongCount: 0,
      tapUnderstandingCompletedCount: 0,
      politenessChoiceCompletedCount: 0,
      substitutionCompletedCount: 0,
      scenarioCompletedCount: 0,
      lessonStartedCount: 0,
      lessonCompletedCount: 0,
      taskCompletedCount: 0,
      tasks: {}
    };

    events.forEach((event) => {
      switch (event.type) {
        case "lesson_started":
          evidence.lessonStartedCount++;
          break;
        case "lesson_completed":
          evidence.lessonCompletedCount++;
          break;
        case "task_completed":
          evidence.taskCompletedCount++;
          break;
        case "listen_choice_correct":
          evidence.listenChoiceCorrectCount++;
          break;
        case "listen_choice_wrong":
          evidence.listenChoiceWrongCount++;
          break;
        case "tap_understanding_completed":
          evidence.tapUnderstandingCompletedCount++;
          break;
        case "politeness_choice_completed":
          evidence.politenessChoiceCompletedCount++;
          break;
        case "speech_completed":
          evidence.speechCompletedCount++;
          break;
        case "substitution_completed":
          evidence.substitutionCompletedCount++;
          break;
        case "scenario_completed":
          evidence.scenarioCompletedCount++;
          break;
      }
      if (event.taskId) {
        evidence.tasks[event.taskId] = evidence.tasks[event.taskId] || { events: [], completed: false };
        evidence.tasks[event.taskId].events.push(event);
        if (event.type === "task_completed" || event.type === "speech_completed") {
          evidence.tasks[event.taskId].completed = true;
        }
      }
    });

    return evidence;
  }

  // ── 阶段挑战：持久化事实记录 ──
  // 记录一次挑战尝试（无论通过/失败）
  function recordChallengeAttempt(attempt) {
    if (!attempt || typeof attempt !== "object") return null;
    const state = getLearningState();
    const now = new Date().toISOString();
    const attemptNumber = (state.challengeAttempts?.length || 0) + 1;
    const record = {
      attemptId: attempt.attemptId || `challenge-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      stage: attempt.stage || "Pre-A1",
      attemptNumber,
      startedAt: attempt.startedAt || now,
      completedAt: attempt.completedAt || now,
      score: typeof attempt.score === "number" ? attempt.score : 0,
      passed: !!attempt.passed,
      dimensionScores: attempt.dimensionScores && typeof attempt.dimensionScores === "object" ? { ...attempt.dimensionScores } : {},
      weakDimensions: Array.isArray(attempt.weakDimensions) ? [...attempt.weakDimensions] : [],
      weakItems: Array.isArray(attempt.weakItems) ? attempt.weakItems.map((w) => ({ ...w })) : [],
      totalQuestions: typeof attempt.totalQuestions === "number" ? attempt.totalQuestions : 0,
      correctCount: typeof attempt.correctCount === "number" ? attempt.correctCount : 0
    };
    state.challengeAttempts = Array.isArray(state.challengeAttempts) ? state.challengeAttempts : [];
    state.challengeAttempts.push(record);
    // 更新最近失败维度
    if (!record.passed) {
      state.challengeWeakDimensions = record.weakDimensions.slice();
    } else {
      state.challengeWeakDimensions = [];
      state.challengePassedAt = now;
    }
    // 挑战完成时清理进行中快照
    state.challengeInProgress = null;
    saveLearningState(state);
    return record;
  }

  // 设置进行中挑战快照（用于刷新恢复）
  function setChallengeInProgress(snapshot) {
    const state = getLearningState();
    if (!snapshot || typeof snapshot !== "object") {
      state.challengeInProgress = null;
    } else {
      state.challengeInProgress = JSON.parse(JSON.stringify(snapshot));
    }
    saveLearningState(state);
    return state.challengeInProgress;
  }

  // 清理进行中挑战快照
  function clearChallengeInProgress() {
    const state = getLearningState();
    state.challengeInProgress = null;
    saveLearningState(state);
    return true;
  }

  // 同步 yks_user_level 作为历史兼容镜像（currentCefrStage 是唯一事实来源）
  function syncUserLevelMirror(stage) {
    try {
      if (window.STORE && window.STORE.KEYS && window.STORE.KEYS.USER_LEVEL) {
        window.STORE.set(window.STORE.KEYS.USER_LEVEL, stage);
      }
    } catch (e) { /* ignore */ }
  }

  // 设置当前 CEFR 阶段（供 onboarding quiz 等场景使用，同步 yks_user_level 镜像）
  function setCurrentCefrStage(stage) {
    if (typeof stage !== "string" || !stage) return;
    const state = getLearningState();
    if (state.currentCefrStage === stage) return;
    state.currentCefrStage = stage;
    saveLearningState(state);
    syncUserLevelMirror(stage);
  }

  // 阶段切换：写入 stageAdvancedAt + 更新 currentCefrStage + 同步 yks_user_level 镜像
  function advanceStage(nextStage) {
    const state = getLearningState();
    const now = new Date().toISOString();
    // 幂等：已切换过则不重复切换
    if (state.stageAdvancedAt && state.currentCefrStage === nextStage) {
      // 幂等情况下也确保镜像一致
      syncUserLevelMirror(state.currentCefrStage);
      return { advanced: false, reason: "already_advanced", stage: state.currentCefrStage, advancedAt: state.stageAdvancedAt };
    }
    state.stageAdvancedAt = now;
    state.currentCefrStage = nextStage || "A1";
    saveLearningState(state);
    // 同步 yks_user_level 作为历史兼容镜像
    syncUserLevelMirror(state.currentCefrStage);
    return { advanced: true, stage: state.currentCefrStage, advancedAt: now };
  }

  // 获取挑战尝试记录
  function getChallengeAttempts() {
    return getLearningState().challengeAttempts || [];
  }

  // 获取最近一次挑战尝试
  function getLastChallengeAttempt() {
    const attempts = getChallengeAttempts();
    return attempts.length > 0 ? attempts[attempts.length - 1] : null;
  }

  // 获取当前 CEFR 阶段（唯一事实来源）
  // 一致性修复：如果 yks_user_level 与 currentCefrStage 不一致，以 currentCefrStage 为准并同步镜像
  function getCurrentCefrStage() {
    var stage = getLearningState().currentCefrStage || "Pre-A1";
    try {
      var legacyLevel = window.STORE?.get?.(window.STORE.KEYS?.USER_LEVEL);
      if (legacyLevel && legacyLevel !== stage) {
        syncUserLevelMirror(stage);
      }
    } catch (e) { /* ignore */ }
    return stage;
  }

  // ── 只读访问器 ──
  function getPendingRescuePacks() { return getLearningState().pendingRescuePacks; }
  function getWeakChunks() { return getLearningState().weakChunks; }
  function getCompletedLessons() { return getLearningState().completedLessons; }
  function getReviewHistory() { return getLearningState().reviewHistory; }
  function getLessonResult(lessonId) {
    return getLearningState().lessonResults[lessonId] || null;
  }

  function getLessonSessionDraft(lessonId) {
    if (!lessonId) return null;
    const draft = getLearningState().lessonSessionDrafts[lessonId] || null;
    return draft ? JSON.parse(JSON.stringify(draft)) : null;
  }

  function saveLessonSessionDraft(lessonId, draft) {
    if (!lessonId || !draft || typeof draft !== "object") return null;
    const state = getLearningState();
    state.lessonSessionDrafts = state.lessonSessionDrafts && typeof state.lessonSessionDrafts === "object" ? state.lessonSessionDrafts : {};
    state.lessonSessionDrafts[lessonId] = JSON.parse(JSON.stringify({ ...draft, lessonId }));
    return saveLearningState(state).lessonSessionDrafts[lessonId] || null;
  }

  function clearLessonSessionDraft(lessonId) {
    if (!lessonId) return false;
    const state = getLearningState();
    state.lessonSessionDrafts = state.lessonSessionDrafts && typeof state.lessonSessionDrafts === "object" ? state.lessonSessionDrafts : {};
    if (!state.lessonSessionDrafts[lessonId]) return false;
    delete state.lessonSessionDrafts[lessonId];
    saveLearningState(state);
    return true;
  }

  window.LearningState = {
    STORAGE_KEY,
    LEGACY_STORAGE_KEY,
    DEFAULT_LEARNING_STATE,
    getLearningState,
    getLearnerModelSnapshot,
    saveLearningState,
    resetLearningState,
    recordLessonResult,
    applyCourseResult,
    markLessonCompleted,
    addWeakChunk,
    removeWeakChunk,
    addWeakLesson,
    removeWeakLesson,
    addPendingRescuePack,
    completeRescuePack,
    resolveWeakChunk,
    addLightReview,
    removeLightReview,
    setLastRecommendedLesson,
    getPendingRescuePacks,
    getWeakChunks,
    getCompletedLessons,
    getReviewHistory,
    getLessonResult,
    getLessonSessionDraft,
    saveLessonSessionDraft,
    clearLessonSessionDraft,
    recordLearningEvidenceEvent,
    recordVocabularyMemoryEvidence,
    syncLegacyWordMemory,
    getLearningEvidenceEvents,
    getLearningEvidenceEventsByType,
    getLearningEvidenceEventsForLesson,
    resolveWeaknessAfterReassessment,
    resolveListeningWeaknessAfterReassessment,
    resolveVocabularyWeaknessAfterReassessment,
    resolveGrammarWeaknessAfterReassessment,
    getWeaknessResolutionHistory,
    deriveEvidenceFromEvents,
    getReviewIntervalMs,
    createReviewScheduleForType,
    REVIEW_INTERVALS,
    recordChallengeAttempt,
    setChallengeInProgress,
    clearChallengeInProgress,
    advanceStage,
    setCurrentCefrStage,
    getChallengeAttempts,
    getLastChallengeAttempt,
    getCurrentCefrStage
  };
  if (typeof module !== "undefined" && module.exports) module.exports = window.LearningState;
})();
