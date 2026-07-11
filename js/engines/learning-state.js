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
    learningEvidenceEvents: [],
    lessonSessionDrafts: {},
    lastRecommendedLessonId: null,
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

  // 合并缺失字段，避免旧数据结构不完整
  function mergeDefaults(state) {
    const src = state && typeof state === "object" ? state : {};
    return {
      version: 1,
      completedLessons: Array.isArray(src.completedLessons) ? [...src.completedLessons] : [],
      lessonResults: src.lessonResults && typeof src.lessonResults === "object" ? { ...src.lessonResults } : {},
      weakChunks: Array.isArray(src.weakChunks) ? [...src.weakChunks] : [],
      weakLessons: Array.isArray(src.weakLessons) ? [...src.weakLessons] : [],
      pendingRescuePacks: Array.isArray(src.pendingRescuePacks) ? [...src.pendingRescuePacks] : [],
      completedRescuePacks: Array.isArray(src.completedRescuePacks) ? [...src.completedRescuePacks] : [],
      lightReviews: Array.isArray(src.lightReviews) ? [...src.lightReviews] : [],
      reviewHistory: Array.isArray(src.reviewHistory) ? src.reviewHistory.map((item) => ({ ...item })) : [],
      weaknesses: Array.isArray(src.weaknesses) ? src.weaknesses.map((w) => ({ ...w })) : [],
      learningEvidenceEvents: Array.isArray(src.learningEvidenceEvents) ? src.learningEvidenceEvents.map((e) => ({ ...e })) : [],
      lessonSessionDrafts: src.lessonSessionDrafts && typeof src.lessonSessionDrafts === "object" ? JSON.parse(JSON.stringify(src.lessonSessionDrafts)) : {},
      lastRecommendedLessonId: src.lastRecommendedLessonId ?? null,
      updatedAt: src.updatedAt ?? null
    };
  }

  function getLearningState() {
    const stored = readStorage();
    if (stored) {
      // storage 是真相来源；清空内存兜底
      memoryState = null;
      return mergeDefaults(stored);
    }
    if (!memoryState) memoryState = mergeDefaults({});
    // 返回副本，避免外部直接 mutate
    return JSON.parse(JSON.stringify(memoryState));
  }

  function saveLearningState(nextState) {
    const merged = mergeDefaults(nextState || {});
    merged.updatedAt = new Date().toISOString();
    if (localStorageAvailable()) {
      writeStorage(merged);
      memoryState = null;
    } else {
      memoryState = JSON.parse(JSON.stringify(merged));
    }
    return merged;
  }

  function resetLearningState() {
    memoryState = null;
    if (localStorageAvailable()) {
      try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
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

    // passed/mastered：清理本课相关的 weaknesses
    if (status === "passed" || status === "mastered") {
      state.weaknesses = state.weaknesses.filter((w) => w.relatedLessonId !== lessonId);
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

    // lessonResults[lessonId] 记录标准化字段 + 老字段兼容（scoreLevel / rescueTaskId / nextLessonId）
    const lessonResult = {
      lessonId,
      status,
      scoreLevel: status,
      score,
      mastery,
      weakChunks: patchWeakChunks,
      rescueTaskId: patch.pendingRescuePack || null,
      nextLessonId: courseResult.targetLessonId || null,
      nextAction: courseResult.nextAction || null,
      targetLessonId: courseResult.targetLessonId || null,
      targetPracticeId: courseResult.targetPracticeId || null,
      completedAt
    };
    state.lessonResults[lessonId] = lessonResult;

    if (isPass) {
      // passed / mastered：完成课程，清理本课弱点 / 强化 / 弱 chunk
      uniqPushString(state.completedLessons, lessonId);
      state.weakLessons = state.weakLessons.filter((id) => id !== lessonId);
      const rescueMap = getRescuePackForLesson(lessonId);
      const resolvedChunkIds = new Set([...previousWeakChunks, ...patchWeakChunks, rescueMap?.chunkId].filter(Boolean));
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
    const newEvent = {
      id: event.id || `evt-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      type: event.type,
      timestamp: event.timestamp || now,
      source: event.source || "learning_state",
      lessonId: event.lessonId || null,
      taskId: event.taskId || null,
      taskType: event.taskType || null,
      targetText: event.targetText || null,
      learningObjective: event.learningObjective || null,
      internalLearningPhase: event.internalLearningPhase || null,
      result: event.result || null,
      metadata: event.metadata || null,
      createdAt: now
    };
    state.learningEvidenceEvents.push(newEvent);
    saveLearningState(state);
    return newEvent;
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
    getLearningEvidenceEvents,
    getLearningEvidenceEventsByType,
    getLearningEvidenceEventsForLesson,
    deriveEvidenceFromEvents,
    getReviewIntervalMs,
    createReviewScheduleForType,
    REVIEW_INTERVALS
  };
})();
