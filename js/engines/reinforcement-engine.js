(function () {
  const storeKey = "yks_mvp_reinforcement";
  const read = () => (window.STORE?.getJSON?.(storeKey)) || { pendingTask: null, lightReviews: [], resolvedTasks: [] };
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

  // ── 调度字段 helper（MVP：不做 SM-2，只提供基础字段）──
  // rescue_pack: priority=100 / light_review: priority=80
  // dueAt / nextReviewAt 立即到期（now），attemptCount 初始 0，lastPracticedAt 初始 null
  function withSchedulingFields(task, type) {
    if (!task) return task;
    const now = new Date().toISOString();
    const schedulingPriority = type === "rescue_pack" ? 100 : type === "light_review" ? 80 : 0;
    return {
      ...task,
      dueAt: now,
      nextReviewAt: now,
      priority: schedulingPriority,
      attemptCount: 0,
      lastPracticedAt: null,
      createdAt: now,
      updatedAt: now
    };
  }

  function generateTask(courseResult = {}) {
    const lessonId = courseResult.lessonId || "pre-a1-001";
    const isPreA1002 = lessonId === "pre-a1-002";
    const isPreA1003 = lessonId === "pre-a1-003";
    const isPreA1004 = lessonId === "pre-a1-004";
    const isPreA1005 = lessonId === "pre-a1-005";

    if (["mastered", "passed"].includes(courseResult.completionStatus)) {
      return {
        type: "light_review",
        targetChunkIds: isPreA1005 ? ["chunk_thank_you"] : isPreA1004 ? ["chunk_i_want", "chunk_coffee"] : isPreA1003 ? ["chunk_i_like", "chunk_coffee"] : isPreA1002 ? ["chunk_nice_to_meet_you"] : ["chunk_hello", "chunk_im"],
        sourceLessonId: lessonId
      };
    }

    if (courseResult.completionStatus === "partial") {
      let task;
      if (isPreA1005) {
        task = {
          taskId: "rescue_pack_pre_a1_005_thank_you",
          type: "rescue_pack",
          title: "Thank you 强化",
          targetChunkIds: ["chunk_thank_you"],
          sourceLessonId: "pre-a1-005"
        };
      } else if (isPreA1004) {
        task = {
          taskId: "rescue_pack_pre_a1_004_i_want",
          type: "rescue_pack",
          title: "I want... 强化",
          targetChunkIds: ["chunk_i_want"],
          sourceLessonId: "pre-a1-004"
        };
      } else if (isPreA1003) {
        task = {
          taskId: "rescue_pack_pre_a1_003_i_like",
          type: "rescue_pack",
          title: "I like... 强化",
          targetChunkIds: ["chunk_i_like"],
          sourceLessonId: "pre-a1-003"
        };
      } else if (isPreA1002) {
        task = {
          taskId: "rescue_pack_pre_a1_002_nice_to_meet_you",
          type: "rescue_pack",
          title: "Nice to meet you. 强化",
          targetChunkIds: ["chunk_nice_to_meet_you"],
          sourceLessonId: "pre-a1-002"
        };
      } else {
        task = {
          taskId: "rescue_pack_pre_a1_001_im",
          type: "rescue_pack",
          title: "再练一次 I'm...",
          targetChunkIds: ["chunk_im"],
          sourceLessonId: "pre-a1-001"
        };
      }
      return withSchedulingFields(task, "rescue_pack");
    }

    if (courseResult.completionStatus === "failed") {
      if (isPreA1005) {
        return {
          taskId: "retry_pre_a1_005_simple",
          type: "retry_lesson_simple",
          title: "从 Thank you 开始再来一次",
          targetChunkIds: ["chunk_thank_you"],
          sourceLessonId: "pre-a1-005",
          priority: "high"
        };
      }
      if (isPreA1004) {
        return {
          taskId: "retry_pre_a1_004_simple",
          type: "retry_lesson_simple",
          title: "从 I want... 开始再来一次",
          targetChunkIds: ["chunk_i_want", "chunk_coffee"],
          sourceLessonId: "pre-a1-004",
          priority: "high"
        };
      }
      if (isPreA1003) {
        return {
          taskId: "retry_pre_a1_003_simple",
          type: "retry_lesson_simple",
          title: "从 I like... 开始再来一次",
          targetChunkIds: ["chunk_i_like", "chunk_coffee"],
          sourceLessonId: "pre-a1-003",
          priority: "high"
        };
      }
      return isPreA1002 ? {
        taskId: "retry_pre_a1_002_simple",
        type: "retry_lesson_simple",
        title: "从 Nice to meet you 开始再来一次",
        targetChunkIds: ["chunk_nice_to_meet_you"],
        sourceLessonId: "pre-a1-002",
        priority: "high"
      } : {
        taskId: "retry_pre_a1_001_simple",
        type: "retry_lesson_simple",
        title: "从 Hello 开始再来一次",
        targetChunkIds: ["chunk_hello", "chunk_im"],
        sourceLessonId: "pre-a1-001",
        priority: "high"
      };
    }

    return null;
  }

  function handleCourseResult(courseResult) {
    const state = read();
    const task = generateTask(courseResult);
    if (!task) return null;

    if (task.type === "light_review") {
      state.lightReviews = [...(state.lightReviews || []), { ...task, createdAt: Date.now() }].slice(-20);
      if (state.pendingTask?.sourceLessonId === courseResult.lessonId) state.pendingTask = null;
    } else {
      state.pendingTask = { ...task, createdAt: Date.now() };
    }
    write(state);
    return task;
  }

  function getPendingTask() {
    return read().pendingTask || null;
  }

  function resolveTask(taskId, practiceResult = {}) {
    const state = read();
    const passed = ["passed", "reinforced"].includes(practiceResult.status);
    if (state.pendingTask?.taskId === taskId && passed) state.pendingTask = null;
    state.resolvedTasks = [...(state.resolvedTasks || []), { taskId, practiceResult, resolvedAt: Date.now() }].slice(-20);
    write(state);
    return passed;
  }

  // ── 轻复习任务 MVP（不新增独立 LightReviewEngine）
  // 不做 SM-2、不做日期间隔、不做完整复习页面；只生成 light_review 对象供 PracticeEngine 使用
  // light_review 与 rescue_pack 区分：
  //   rescue_pack = 错题后的立即强化（3 步：填空 + 跟读 + 合成输出）
  //   light_review = 已学过但仍在 weakChunks 中的轻量复习（2 步：快速识别 + 主动输出）
  const LIGHT_REVIEW_META = {
    chunk_im: {
      title: "Hello, I'm... 轻复习",
      reason: "介绍自己还需要复现",
      lessonId: "pre-a1-001",
      recall: {
        question: "你好，我是张。",
        choices: ["Hello, I'm Zhang.", "Nice to meet you.", "Thank you."],
        answer: "Hello, I'm Zhang."
      },
      output: {
        dialogue: ["A: Hi!", "B: ________"],
        placeholder: "输入你的回答，例如：Hello, I'm Zhang.",
        expected: "hello|i'm|im|i am"
      }
    },
    chunk_nice_to_meet_you: {
      title: "Nice to meet you 轻复习",
      reason: "回应介绍还需要复现",
      lessonId: "pre-a1-002",
      recall: {
        question: "很高兴认识你。",
        choices: ["Nice to meet you.", "Hello.", "See you."],
        answer: "Nice to meet you."
      },
      output: {
        dialogue: ["A: Hello, I'm Zhang.", "B: ________"],
        placeholder: "输入你的回答，例如：Nice to meet you.",
        expected: "nice|meet"
      }
    },
    chunk_i_like: {
      title: "I like... 轻复习",
      reason: "表达喜欢还需要复现",
      lessonId: "pre-a1-003",
      recall: {
        question: "我喜欢咖啡。",
        choices: ["I like coffee.", "I want coffee.", "I have coffee."],
        answer: "I like coffee."
      },
      output: {
        dialogue: ["A: What do you like?", "B: ________"],
        placeholder: "输入你的回答，例如：I like coffee.",
        expected: "i like|like"
      }
    },
    chunk_i_want: {
      title: "I want... 轻复习",
      reason: "表达想要还需要复现",
      lessonId: "pre-a1-004",
      recall: {
        question: "我想要咖啡。",
        choices: ["I want coffee.", "I like coffee.", "I have coffee."],
        answer: "I want coffee."
      },
      output: {
        dialogue: ["A: What do you want?", "B: ________"],
        placeholder: "输入你的回答，例如：I want coffee.",
        expected: "i want|want"
      }
    },
    chunk_thank_you: {
      title: "Thank you 轻复习",
      reason: "表达感谢还需要复现",
      lessonId: "pre-a1-005",
      recall: {
        question: "谢谢你。",
        choices: ["Thank you.", "Sorry.", "Hello."],
        answer: "Thank you."
      },
      output: {
        dialogue: ["A: Here you are.", "B: ________"],
        placeholder: "输入你的回答，例如：Thank you.",
        expected: "thank"
      }
    }
  };

  // 返回 light_review 任务对象，包含 2 步 MVP 结构
  // step1 lr_recall：看中文选英文表达（inputType=choice）
  // step2 lr_output：主动输出核心表达（inputType=text）
  function createLightReviewTask({ lessonId, chunkId } = {}) {
    if (!chunkId) return null;
    const meta = LIGHT_REVIEW_META[chunkId];
    if (!meta) return null;
    return withSchedulingFields({
      id: `light_review_${chunkId}`,
      type: "light_review",
      lessonId: lessonId || meta.lessonId,
      chunkId,
      title: meta.title,
      reason: meta.reason,
      actionLabel: "开始复习",
      steps: [
        { id: "lr_recall", title: "快速识别", body: meta.recall.question, action: "完成选择", inputType: "choice" },
        { id: "lr_output", title: "主动输出", body: meta.output.dialogue.join("\n"), action: "完成复习", inputType: "text" }
      ]
    }, "light_review");
  }

  // 供 PracticeEngine 内部使用的元数据访问器
  function getLightReviewMeta(chunkId) {
    return chunkId ? LIGHT_REVIEW_META[chunkId] || null : null;
  }

  /* ── Memory Scheduling v1（第 13 步）──────────────────────────────────
   * 目标：在 ReinforcementEngine 内建立 Memory Scheduling 能力。
   * - 从 LearningState / Evidence Events 中读取学习事实
   * - 从 weakChunks / pendingRescuePacks 中读取弱点
   * - 从 Course Content Domain 中读取 reviewHooks / expressions / lessons / series
   * - 生成 review candidates，每个 candidate 包含 priority / reason / suggestedSurface
   * - 输出 budget / summary
   *
   * 注意：本能力只输出"该复习什么"的候选项，不插入课程、不改 UI、不实现完整 FSRS。
   * Leitner / SM-2 / FSRS 字段只做预留，不做真实计算。
   */
  var ALLOWED_SOURCE_TYPES = ["learning_event", "weak_chunk", "review_hook", "expression", "lesson", "memory_schedule"];
  var ALLOWED_TARGET_TYPES = ["expression", "word", "grammar_pattern", "scenario", "phoneme", "microtask_skill"];
  var ALLOWED_SURFACES = ["practice", "in_lesson", "light_review"];
  var ALLOWED_REASONS = [
    "recent_wrong",
    "weak_chunk",
    "due_review",
    "high_value_expression",
    "scenario_related",
    "review_hook",
    "cross_lesson_recall",
    "same_pattern",
    "scenario_transfer",
    "not_due"
  ];

  var DEFAULT_BUDGET = {
    maxPracticeItems: 5,
    maxInLessonItems: 2,
    maxLightReviewItems: 3
  };

  // chunkId → 推荐 lessonId 映射（与 LIGHT_REVIEW_META 保持一致）
  var CHUNK_LESSON_MAP = {
    chunk_im: "pre-a1-001",
    chunk_nice_to_meet_you: "pre-a1-002",
    chunk_i_like: "pre-a1-003",
    chunk_i_want: "pre-a1-004",
    chunk_thank_you: "pre-a1-005"
  };

  function clone(obj) {
    return obj ? JSON.parse(JSON.stringify(obj)) : obj;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function isDue(dueAt, now) {
    if (!dueAt || typeof dueAt !== "string") return false;
    var t = Date.parse(dueAt);
    if (Number.isNaN(t)) return false;
    return t <= now.getTime();
  }

  // 创建 candidate（带字段校验与默认值）
  function createCandidate(spec) {
    if (!spec || typeof spec !== "object") return null;
    var sourceType = spec.sourceType;
    var targetType = spec.targetType;
    var reason = spec.reason;
    var suggestedSurface = spec.suggestedSurface;
    if (ALLOWED_SOURCE_TYPES.indexOf(sourceType) === -1) return null;
    if (ALLOWED_TARGET_TYPES.indexOf(targetType) === -1) return null;
    if (ALLOWED_REASONS.indexOf(reason) === -1) return null;
    if (ALLOWED_SURFACES.indexOf(suggestedSurface) === -1) return null;

    var id = spec.id || `cand-${sourceType}-${targetType}-${spec.sourceId || "x"}-${spec.targetId || "x"}-${Date.now()}`;
    return {
      id: id,
      sourceType: sourceType,
      sourceId: spec.sourceId || null,
      targetType: targetType,
      targetId: spec.targetId || null,
      lessonId: spec.lessonId || null,
      seriesId: spec.seriesId || null,
      scenarioId: spec.scenarioId || null,
      expressionId: spec.expressionId || null,
      wordIds: Array.isArray(spec.wordIds) ? [...spec.wordIds] : [],
      knowledgePointIds: Array.isArray(spec.knowledgePointIds) ? [...spec.knowledgePointIds] : [],
      weakChunkId: spec.weakChunkId || null,
      reviewHookId: spec.reviewHookId || null,
      priority: typeof spec.priority === "number" ? spec.priority : 0,
      reason: reason,
      suggestedSurface: suggestedSurface,
      difficultyWeight: typeof spec.difficultyWeight === "number" ? spec.difficultyWeight : 0.5,
      lastSeenAt: spec.lastSeenAt || null,
      dueAt: spec.dueAt || null,
      // Leitner / SM-2 / FSRS 预留字段（不实现真实计算）
      leitnerBox: spec.leitnerBox || null,
      sm2EaseFactor: spec.sm2EaseFactor || null,
      fsrsParameters: spec.fsrsParameters || null,
      metadata: spec.metadata || null
    };
  }

  // 从 weakChunks 生成 candidate（优先级最高）
  function candidatesFromWeakChunks(state, now) {
    var candidates = [];
    var weakChunks = Array.isArray(state?.weakChunks) ? state.weakChunks : [];
    var weaknesses = Array.isArray(state?.weaknesses) ? state.weaknesses : [];
    for (var i = 0; i < weakChunks.length; i++) {
      var chunkId = weakChunks[i];
      var matchingWeakness = weaknesses.find(function (weakness) {
        return weakness && (weakness.relatedChunkId === chunkId || weakness.id === chunkId);
      }) || null;
      var matchingType = matchingWeakness && (matchingWeakness.weaknessType || matchingWeakness.type);
      if (matchingType === "vocabulary") {
        continue;
      }
      if (matchingWeakness && matchingWeakness.type === "grammar" && matchingWeakness.targetId) {
        candidates.push(createCandidate({
          sourceType: "weak_chunk",
          sourceId: chunkId,
          targetType: "grammar_pattern",
          targetId: matchingWeakness.targetId,
          weakChunkId: chunkId,
          lessonId: matchingWeakness.relatedLessonId || null,
          priority: 100,
          reason: "weak_chunk",
          suggestedSurface: "practice",
          difficultyWeight: 0.7,
          lastSeenAt: nowIso(),
          dueAt: now.toISOString(),
          knowledgePointIds: matchingWeakness.knowledgePointIds || (matchingWeakness.knowledgePointId ? [matchingWeakness.knowledgePointId] : []),
          metadata: {
            weaknessType: "grammar",
            taskId: matchingWeakness.taskId || null,
            modality: "grammar",
            practiceType: "grammar_choice"
          }
        }));
        continue;
      }
      var lessonId = CHUNK_LESSON_MAP[chunkId] || null;
      candidates.push(createCandidate({
        sourceType: "weak_chunk",
        sourceId: chunkId,
        targetType: String(chunkId).startsWith("listening:") ? "microtask_skill" : "expression",
        targetId: chunkId,
        weakChunkId: chunkId,
        lessonId: lessonId,
        priority: 100,
        reason: "weak_chunk",
        suggestedSurface: "practice",
        difficultyWeight: 0.7,
        lastSeenAt: nowIso(),
        dueAt: now.toISOString(),
        knowledgePointIds: matchingWeakness && matchingWeakness.knowledgePointIds || []
      }));
    }
    return candidates;
  }

  // 从 pendingRescuePacks 生成 candidate
  function candidatesFromVocabularyMemoryProjection(projection, now) {
    var source = projection && Array.isArray(projection.reinforcementCandidates)
      ? projection.reinforcementCandidates
      : [];
    return source.map(function (item) {
      return createCandidate({
        id: item.id,
        sourceType: "memory_schedule",
        sourceId: item.itemKey || item.sourceId,
        targetType: "word",
        targetId: item.targetId || item.text,
        lessonId: item.lessonId || null,
        priority: Number(item.priority) || (item.memoryReason === "focus" ? 95 : 75),
        reason: item.reason === "due_review" ? "due_review" : "weak_chunk",
        suggestedSurface: "practice",
        difficultyWeight: item.memoryReason === "focus" ? 0.8 : 0.55,
        dueAt: item.nextReviewAt || (now && now.toISOString ? now.toISOString() : null),
        knowledgePointIds: item.itemKey ? [item.itemKey] : [],
        metadata: Object.assign({}, item.metadata || {}, {
          vocabularyMemoryProjection: true,
          modality: "vocabulary",
          practiceType: "vocabulary_choice",
          itemKey: item.itemKey || null,
          memoryReason: item.memoryReason || item.reason || null
        })
      });
    }).filter(Boolean);
  }

  function candidatesFromPendingRescuePacks(state, now) {
    var candidates = [];
    var pending = Array.isArray(state?.pendingRescuePacks) ? state.pendingRescuePacks : [];
    for (var i = 0; i < pending.length; i++) {
      var task = pending[i];
      var taskId = task?.id || task?.taskId || (typeof task === "string" ? task : null);
      if (!taskId) continue;
      var chunkIds = Array.isArray(task?.chunkIds) ? task.chunkIds : [];
      var primaryChunk = chunkIds[0] || null;
      candidates.push(createCandidate({
        sourceType: "weak_chunk",
        sourceId: taskId,
        targetType: "expression",
        targetId: taskId,
        weakChunkId: primaryChunk,
        lessonId: task?.lessonId || null,
        priority: 100,
        reason: "weak_chunk",
        suggestedSurface: "practice",
        difficultyWeight: 0.8,
        lastSeenAt: nowIso(),
        dueAt: now.toISOString()
      }));
    }
    return candidates;
  }

  // 从 Learning Evidence Events 生成 candidate
  // listen_choice_wrong → 听辨相关；speech_completed 缺失或弱口语 → 口语相关
  function candidatesFromEvidenceEvents(state, now) {
    var candidates = [];
    var events = Array.isArray(state?.learningEvidenceEvents) ? state.learningEvidenceEvents : [];
    // 按 lessonId 聚合 wrong / speech 统计
    var lessonStats = {};
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev || !ev.lessonId) continue;
      var key = ev.lessonId;
      if (!lessonStats[key]) {
        lessonStats[key] = { listenWrong: 0, speechCompleted: 0, lastSeenAt: null };
      }
      if (ev.type === "listen_choice_wrong") {
        lessonStats[key].listenWrong++;
      }
      if (ev.type === "speech_completed") {
        lessonStats[key].speechCompleted++;
      }
      if (ev.timestamp) {
        var ts = Date.parse(ev.timestamp);
        if (!Number.isNaN(ts)) {
          if (!lessonStats[key].lastSeenAt || ts > Date.parse(lessonStats[key].lastSeenAt)) {
            lessonStats[key].lastSeenAt = ev.timestamp;
          }
        }
      }
    }
    Object.keys(lessonStats).forEach(function (lessonId) {
      var stats = lessonStats[lessonId];
      // listen_choice_wrong 提高听辨相关优先级
      if (stats.listenWrong > 0) {
        candidates.push(createCandidate({
          sourceType: "learning_event",
          sourceId: `listen_wrong:${lessonId}`,
          targetType: "microtask_skill",
          targetId: `listen_comprehension:${lessonId}`,
          lessonId: lessonId,
          priority: 70,
          reason: "recent_wrong",
          suggestedSurface: "practice",
          difficultyWeight: 0.6,
          lastSeenAt: stats.lastSeenAt || nowIso(),
          dueAt: now.toISOString()
        }));
      }
      // speech_completed 缺失 → 口语相关候选
      if (stats.speechCompleted === 0) {
        candidates.push(createCandidate({
          sourceType: "learning_event",
          sourceId: `speech_missing:${lessonId}`,
          targetType: "expression",
          targetId: `speaking:${lessonId}`,
          lessonId: lessonId,
          priority: 60,
          reason: "recent_wrong",
          suggestedSurface: "light_review",
          difficultyWeight: 0.5,
          lastSeenAt: stats.lastSeenAt || nowIso(),
          dueAt: now.toISOString()
        }));
      }
    });
    return candidates;
  }

  // 从 ReviewHooks 生成 candidate（只为已学过 lesson 的 hook 生成，避免超前推荐）
  function candidatesFromReviewHooks(domain, now, state) {
    var candidates = [];
    if (!domain || !Array.isArray(domain.reviewHooks)) return candidates;
    var completedLessons = Array.isArray(state?.completedLessons) ? state.completedLessons : [];
    for (var i = 0; i < domain.reviewHooks.length; i++) {
      var hook = domain.reviewHooks[i];
      if (!hook || !hook.reviewHookId) continue;
      // 只为已学过 sourceLessonId 的 hook 生成候选
      if (hook.sourceLessonId && completedLessons.indexOf(hook.sourceLessonId) === -1) continue;
      var weight = typeof hook.difficultyWeight === "number" ? hook.difficultyWeight : 0.5;
      candidates.push(createCandidate({
        sourceType: "review_hook",
        sourceId: hook.reviewHookId,
        targetType: "expression",
        targetId: hook.targetExpressionId || hook.reviewHookId,
        expressionId: hook.targetExpressionId || null,
        lessonId: hook.sourceLessonId || null,
        reviewHookId: hook.reviewHookId,
        wordIds: Array.isArray(hook.targetWordIds) ? [...hook.targetWordIds] : [],
        priority: 50,
        reason: "review_hook",
        suggestedSurface: "light_review",
        difficultyWeight: weight,
        lastSeenAt: nowIso(),
        dueAt: now.toISOString()
      }));
    }
    return candidates;
  }

  // 从 Expressions 生成 candidate（high value expression）
  function candidatesFromExpressions(domain, now, state) {
    var candidates = [];
    if (!domain || !Array.isArray(domain.expressions)) return candidates;
    var completedLessons = Array.isArray(state?.completedLessons) ? state.completedLessons : [];
    for (var i = 0; i < domain.expressions.length; i++) {
      var expr = domain.expressions[i];
      if (!expr || !expr.expressionId) continue;
      // 只为已学过 lesson 关联的 expression 生成候选（避免超前推荐）
      var relatedLessons = Array.isArray(expr.relatedLessonIds) ? expr.relatedLessonIds : [];
      var learned = relatedLessons.some(function (lid) { return completedLessons.indexOf(lid) !== -1; });
      if (!learned) continue;

      var seriesId = Array.isArray(expr.relatedSeriesIds) && expr.relatedSeriesIds.length ? expr.relatedSeriesIds[0] : null;
      var scenarioId = null;
      if (seriesId && domain.getScenarioSeries) {
        var series = domain.getScenarioSeries(seriesId);
        if (series) scenarioId = series.scenarioId || null;
      }

      candidates.push(createCandidate({
        sourceType: "expression",
        sourceId: expr.expressionId,
        targetType: "expression",
        targetId: expr.expressionId,
        expressionId: expr.expressionId,
        seriesId: seriesId,
        scenarioId: scenarioId,
        priority: 40,
        reason: "high_value_expression",
        suggestedSurface: "light_review",
        difficultyWeight: 0.4,
        lastSeenAt: nowIso(),
        dueAt: now.toISOString()
      }));
    }
    return candidates;
  }

  // 从 ScenarioSeries 生成 candidate（scenario related）
  function candidatesFromSeries(domain, now, state) {
    var candidates = [];
    if (!domain || !Array.isArray(domain.scenarioSeries)) return candidates;
    var completedLessons = Array.isArray(state?.completedLessons) ? state.completedLessons : [];
    for (var i = 0; i < domain.scenarioSeries.length; i++) {
      var series = domain.scenarioSeries[i];
      if (!series || !series.seriesId) continue;
      // 只为至少学过一课的 series 生成候选
      var lessonIds = Array.isArray(series.lessonIds) ? series.lessonIds : [];
      var learnedSome = lessonIds.some(function (lid) { return completedLessons.indexOf(lid) !== -1; });
      if (!learnedSome) continue;
      candidates.push(createCandidate({
        sourceType: "lesson",
        sourceId: series.seriesId,
        targetType: "scenario",
        targetId: series.scenarioId || series.seriesId,
        seriesId: series.seriesId,
        scenarioId: series.scenarioId || null,
        priority: 35,
        reason: "scenario_related",
        suggestedSurface: "in_lesson",
        difficultyWeight: 0.5,
        lastSeenAt: nowIso(),
        dueAt: now.toISOString()
      }));
    }
    return candidates;
  }

  // 从 completedRescuePacks / lightReviews 中读取到期项（due review）
  // Recall links remain content relationships; scheduling and budgets stay here.
  function candidatesFromRecallNetwork(domain, now, state) {
    var candidates = [];
    if (!domain || typeof domain.getRecallLinksForLesson !== "function") return candidates;
    var completedLessons = Array.isArray(state?.completedLessons) ? state.completedLessons : [];
    var seenEdges = new Set();

    for (var i = 0; i < completedLessons.length; i++) {
      var sourceLessonId = completedLessons[i];
      var links = domain.getRecallLinksForLesson(sourceLessonId);
      var nodes = Array.isArray(links?.nodes) ? links.nodes : [];
      var edges = Array.isArray(links?.edges) ? links.edges : [];
      var nodeById = {};
      nodes.forEach(function (node) { nodeById[node.nodeId] = node; });

      for (var j = 0; j < edges.length; j++) {
        var edge = edges[j];
        if (!edge || seenEdges.has(edge.edgeId) || edge.sourceLessonId !== sourceLessonId) continue;
        seenEdges.add(edge.edgeId);
        var targetNode = nodeById[edge.toNodeId] || null;
        if (!targetNode) continue;
        var seriesId = Array.isArray(targetNode.relatedSeriesIds) ? targetNode.relatedSeriesIds[0] : null;
        var series = seriesId && typeof domain.getScenarioSeries === "function"
          ? domain.getScenarioSeries(seriesId)
          : null;
        var targetType = targetNode.nodeType === "scenario_skill" ? "scenario" : targetNode.nodeType;
        var reason = edge.reason === "same_pattern"
          ? "same_pattern"
          : edge.relationType === "scenario_transfer" || edge.relationType === "intent_transfer"
            ? "scenario_transfer"
            : "cross_lesson_recall";

        candidates.push(createCandidate({
          id: `cand-recall-${edge.edgeId}`,
          sourceType: "review_hook",
          sourceId: edge.edgeId,
          targetType: targetType,
          targetId: targetNode.targetId,
          lessonId: edge.targetLessonId || null,
          seriesId: seriesId,
          scenarioId: series?.scenarioId || null,
          expressionId: targetNode.nodeType === "expression" ? targetNode.targetId : null,
          priority: edge.strength >= 0.9 ? 65 : 55,
          reason: reason,
          suggestedSurface: "in_lesson",
          difficultyWeight: Math.max(0.2, 1 - (Number(edge.strength) || 0.5)),
          lastSeenAt: nowIso(),
          dueAt: now.toISOString(),
          metadata: {
            recallNetwork: true,
            recallEdgeId: edge.edgeId,
            relationType: edge.relationType,
            sourceLessonId: edge.sourceLessonId,
            targetLessonId: edge.targetLessonId
          }
        }));
      }
    }
    return candidates;
  }

  function candidatesFromDueCompleted(state, now) {
    var candidates = [];
    var completedRescuePacks = Array.isArray(state?.completedRescuePacks) ? state.completedRescuePacks : [];
    var lightReviews = Array.isArray(state?.lightReviews) ? state.lightReviews : [];

    for (var i = 0; i < completedRescuePacks.length; i++) {
      var rec = completedRescuePacks[i];
      if (!rec || typeof rec !== "object") continue;
      if (!isDue(rec.dueAt, now)) continue;
      candidates.push(createCandidate({
        sourceType: "learning_event",
        sourceId: rec.id,
        targetType: "expression",
        targetId: rec.id,
        weakChunkId: Array.isArray(rec.chunkIds) && rec.chunkIds.length ? rec.chunkIds[0] : null,
        lessonId: rec.lessonId || null,
        priority: 90,
        reason: "due_review",
        suggestedSurface: "practice",
        difficultyWeight: 0.6,
        lastSeenAt: rec.lastPracticedAt || rec.completedAt || null,
        dueAt: rec.dueAt || null
      }));
    }
    for (var j = 0; j < lightReviews.length; j++) {
      var lr = lightReviews[j];
      if (!lr || typeof lr !== "object") continue;
      if (!isDue(lr.dueAt, now)) continue;
      var lrChunkId = lr.chunkId || lr.relatedChunkId || null;
      var isListeningReview = String(lrChunkId || "").startsWith("listening:");
      candidates.push(createCandidate({
        sourceType: "learning_event",
        sourceId: lr.id,
        targetType: isListeningReview ? "microtask_skill" : "expression",
        targetId: lrChunkId || lr.id,
        weakChunkId: lrChunkId,
        lessonId: lr.lessonId || null,
        priority: 70,
        reason: "due_review",
        suggestedSurface: "light_review",
        difficultyWeight: 0.4,
        lastSeenAt: lr.lastPracticedAt || lr.completedAt || null,
        dueAt: lr.dueAt || null
      }));
    }
    return candidates;
  }

  // 候选项去重（按 sourceType + targetId + weakChunkId + expressionId 复合键）
  function dedupeCandidates(candidates) {
    var seen = new Map();
    var result = [];
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (!c) continue;
      var key = `${c.sourceType}::${c.targetType}::${c.targetId || ""}::${c.weakChunkId || ""}::${c.expressionId || ""}::${c.reviewHookId || ""}`;
      var existing = seen.get(key);
      if (existing) {
        // 保留 priority 更高的
        if (c.priority > existing.priority) {
          existing.priority = c.priority;
          existing.reason = c.reason;
          existing.suggestedSurface = c.suggestedSurface;
        }
      } else {
        seen.set(key, c);
        result.push(c);
      }
    }
    return result;
  }

  // 主 API：getMemorySchedule(state, options)
  // options.domain: CourseContentDomain 实例（用于读取 reviewHooks / expressions / series）
  // options.now: 自定义当前时间（用于测试）
  // options.budget: 自定义 budget 覆盖默认值
  function getMemorySchedule(state, options) {
    var opts = options || {};
    var now = opts.now instanceof Date ? opts.now : new Date();
    var domain = opts.domain || (typeof window !== "undefined" ? window.CourseContentDomain : null);
    var budget = Object.assign({}, DEFAULT_BUDGET, opts.budget || {});

    state = state || {};
    var all = [];
    all = all.concat(candidatesFromVocabularyMemoryProjection(opts.vocabularyMemoryProjection || state.vocabularyMemoryProjection, now));
    // 1. weakChunks 优先级最高
    all = all.concat(candidatesFromWeakChunks(state, now));
    // 2. pendingRescuePacks
    all = all.concat(candidatesFromPendingRescuePacks(state, now));
    // 3. Learning Evidence Events
    all = all.concat(candidatesFromEvidenceEvents(state, now));
    // 4. due completed rescue_pack / light_review
    all = all.concat(candidatesFromDueCompleted(state, now));
    // 5. reviewHooks
    all = all.concat(candidatesFromReviewHooks(domain, now, state));
    // 6. expressions（high value）
    all = all.concat(candidatesFromExpressions(domain, now, state));
    // 7. scenarioSeries（scenario related）
    all = all.concat(candidatesFromSeries(domain, now, state));
    // 8. cross-lesson recall relationships
    all = all.concat(candidatesFromRecallNetwork(domain, now, state));

    // 过滤无效候选
    all = all.filter(function (c) { return c !== null; });
    // 去重
    all = dedupeCandidates(all);
    // 按 priority 降序排序
    all.sort(function (a, b) { return b.priority - a.priority; });

    // 按 budget 切分候选
    var practiceItems = all.filter(function (c) { return c.suggestedSurface === "practice"; }).slice(0, budget.maxPracticeItems);
    var inLessonItems = all.filter(function (c) { return c.suggestedSurface === "in_lesson"; }).slice(0, budget.maxInLessonItems);
    var lightReviewItems = all.filter(function (c) { return c.suggestedSurface === "light_review"; }).slice(0, budget.maxLightReviewItems);

    // 合并保留优先级排序（practice > light_review > in_lesson）
    var selected = []
      .concat(practiceItems)
      .concat(lightReviewItems)
      .concat(inLessonItems);

    // 去重 selected（同一 candidate 不重复出现）
    var selectedIds = new Set();
    var finalCandidates = [];
    for (var i = 0; i < selected.length; i++) {
      if (!selectedIds.has(selected[i].id)) {
        selectedIds.add(selected[i].id);
        finalCandidates.push(selected[i]);
      }
    }
    finalCandidates.sort(function (a, b) { return b.priority - a.priority; });

    // 计算摘要
    var dueCount = 0;
    var weakCount = 0;
    var highPriorityCount = 0;
    for (var j = 0; j < finalCandidates.length; j++) {
      var c = finalCandidates[j];
      if (c.reason === "due_review" || (c.dueAt && isDue(c.dueAt, now))) dueCount++;
      if (c.sourceType === "weak_chunk" || c.reason === "weak_chunk") weakCount++;
      if (c.priority >= 80) highPriorityCount++;
    }

    var summary = {
      totalCandidates: finalCandidates.length,
      dueCount: dueCount,
      weakCount: weakCount,
      highPriorityCount: highPriorityCount,
      sources: {
        weakChunk: finalCandidates.filter(function (c) { return c.sourceType === "weak_chunk"; }).length,
        learningEvent: finalCandidates.filter(function (c) { return c.sourceType === "learning_event"; }).length,
        reviewHook: finalCandidates.filter(function (c) { return c.sourceType === "review_hook"; }).length,
        expression: finalCandidates.filter(function (c) { return c.sourceType === "expression"; }).length,
        lesson: finalCandidates.filter(function (c) { return c.sourceType === "lesson"; }).length
      }
    };

    return {
      candidates: finalCandidates,
      budget: budget,
      summary: summary,
      generatedAt: now.toISOString()
    };
  }

  /* Curriculum-aware Reinforcement v1: planning only, never mutates live lesson tasks. */
  var CURRICULUM_REINFORCEMENT_DEFAULT_BUDGET = {
    maxEnhancements: 3,
    maxInsertions: 2,
    maxReviewSeconds: 90,
    preferEnhancement: true
  };

  var CURRICULUM_ENHANCEMENT_STRATEGIES = [
    "option_enrichment",
    "target_text_variant",
    "prompt_hint",
    "micro_recall",
    "scenario_substitution"
  ];

  var CURRICULUM_INSERTION_TYPES = ["light_review", "quick_recall", "mini_substitution"];

  function uniqueStrings(values) {
    return Array.from(new Set((Array.isArray(values) ? values : []).filter(function (value) {
      return typeof value === "string" && value.length > 0;
    })));
  }

  function buildCurriculumLessonContext(lessonContext, domain) {
    var input = lessonContext || {};
    var lesson = domain && typeof domain.getLesson === "function" && input.lessonId
      ? domain.getLesson(input.lessonId)
      : null;
    var domainTasks = domain && typeof domain.getTasksByLesson === "function" && input.lessonId
      ? domain.getTasksByLesson(input.lessonId)
      : [];
    var suppliedTasks = Array.isArray(input.tasks) ? input.tasks : [];
    var tasks = suppliedTasks.length ? suppliedTasks : domainTasks;

    return {
      lessonId: input.lessonId || lesson?.lessonId || null,
      seriesId: input.seriesId || lesson?.seriesId || null,
      scenarioId: input.scenarioId || lesson?.scenarioId || null,
      coreExpressionIds: uniqueStrings([].concat(input.coreExpressionIds || [], lesson?.coreExpressionIds || [])),
      taskTypes: uniqueStrings([].concat(input.taskTypes || [], tasks.map(function (task) { return task?.taskType; }))),
      learningObjectives: uniqueStrings([].concat(input.learningObjectives || [], tasks.map(function (task) { return task?.learningObjective; }))),
      existingOptions: uniqueStrings(input.existingOptions),
      existingTargetTexts: uniqueStrings(input.existingTargetTexts),
      tasks: tasks.filter(Boolean).map(function (task) {
        return {
          taskId: task.taskId || task.id || null,
          taskType: task.taskType || task.type || null,
          learningObjective: task.learningObjective || null
        };
      })
    };
  }

  function resolveCandidateCurriculumContext(candidate, domain) {
    var lesson = domain && typeof domain.getLesson === "function" && candidate.lessonId
      ? domain.getLesson(candidate.lessonId)
      : null;
    var expression = domain && typeof domain.getExpression === "function" && candidate.expressionId
      ? domain.getExpression(candidate.expressionId)
      : null;
    var expressionSeriesId = Array.isArray(expression?.relatedSeriesIds) ? expression.relatedSeriesIds[0] : null;
    var seriesId = candidate.seriesId || lesson?.seriesId || expressionSeriesId || null;
    var series = domain && typeof domain.getScenarioSeries === "function" && seriesId
      ? domain.getScenarioSeries(seriesId)
      : null;
    return {
      lessonId: candidate.lessonId || lesson?.lessonId || null,
      seriesId: seriesId,
      scenarioId: candidate.scenarioId || lesson?.scenarioId || series?.scenarioId || null,
      expressionId: candidate.expressionId || null
    };
  }

  function scoreCurriculumCandidate(candidate, context, domain) {
    var resolved = resolveCandidateCurriculumContext(candidate, domain);
    var scenarioMatched = Boolean(context.scenarioId && resolved.scenarioId === context.scenarioId);
    var seriesMatched = Boolean(context.seriesId && resolved.seriesId === context.seriesId);
    var expressionMatched = Boolean(resolved.expressionId && context.coreExpressionIds.indexOf(resolved.expressionId) !== -1);
    var lessonMatched = Boolean(context.lessonId && resolved.lessonId === context.lessonId);
    var unrelatedScenario = Boolean(context.scenarioId && resolved.scenarioId && context.scenarioId !== resolved.scenarioId);
    var score = candidate.priority || 0;

    if (scenarioMatched) score += 45;
    if (seriesMatched) score += 25;
    if (expressionMatched) score += 40;
    if (lessonMatched) score += 20;
    if (candidate.reason === "weak_chunk") score += 80;
    if (candidate.reason === "recent_wrong") score += 30;
    if (candidate.reason === "high_value_expression") score += 20;
    if (unrelatedScenario) score -= 120;

    return {
      score: score,
      scenarioMatched: scenarioMatched,
      seriesMatched: seriesMatched,
      expressionMatched: expressionMatched,
      lessonMatched: lessonMatched,
      unrelatedScenario: unrelatedScenario,
      resolved: resolved
    };
  }

  function chooseTargetTask(context, preferredTypes) {
    var types = Array.isArray(preferredTypes) ? preferredTypes : [];
    for (var i = 0; i < types.length; i++) {
      var task = context.tasks.find(function (item) { return item.taskType === types[i]; });
      if (task) return task;
      if (context.taskTypes.indexOf(types[i]) !== -1) return { taskId: null, taskType: types[i] };
    }
    return context.tasks[0] || { taskId: null, taskType: context.taskTypes[0] || "recall_prompt" };
  }

  function buildCurriculumEnhancement(candidate, ranked, context, index) {
    var strategy;
    var preferredTypes;
    if (candidate.reason === "weak_chunk" || candidate.reason === "recent_wrong") {
      strategy = "micro_recall";
      preferredTypes = ["recall_prompt", "scenario_output", "substitution"];
    } else if (candidate.reason === "high_value_expression") {
      strategy = context.existingOptions.length ? "option_enrichment" : "target_text_variant";
      preferredTypes = ["substitution", "scenario_output", "recall_prompt"];
    } else if (ranked.scenarioMatched || candidate.reason === "scenario_related") {
      strategy = "scenario_substitution";
      preferredTypes = ["scenario_output", "substitution"];
    } else {
      strategy = "prompt_hint";
      preferredTypes = ["recall_prompt", "listen_choice", "scenario_output"];
    }
    var targetTask = chooseTargetTask(context, preferredTypes);

    return {
      id: `curr-enh-${index + 1}-${candidate.id}`,
      candidateId: candidate.id,
      targetTaskId: targetTask.taskId || null,
      targetTaskType: targetTask.taskType || "recall_prompt",
      strategy: strategy,
      reason: candidate.reason,
      priority: ranked.score,
      suggestedChange: {
        mode: strategy,
        targetId: candidate.expressionId || candidate.weakChunkId || candidate.targetId,
        planningOnly: true
      },
      safety: {
        planningOnly: true,
        mutatesLiveLesson: false,
        requiresReviewBeforeApply: true
      },
      metadata: {
        scenarioMatched: ranked.scenarioMatched,
        seriesMatched: ranked.seriesMatched,
        expressionMatched: ranked.expressionMatched,
        sourceType: candidate.sourceType,
        fromRecallNetwork: candidate.metadata?.recallNetwork === true,
        recallEdgeId: candidate.metadata?.recallEdgeId || null
      }
    };
  }

  function buildCurriculumInsertion(candidate, ranked, index) {
    var taskType = candidate.reason === "high_value_expression"
      ? "mini_substitution"
      : candidate.reason === "weak_chunk" || candidate.reason === "recent_wrong"
        ? "quick_recall"
        : "light_review";
    var seconds = taskType === "light_review" ? 30 : 25;
    return {
      id: `curr-ins-${index + 1}-${candidate.id}`,
      candidateId: candidate.id,
      positionHint: "after_related_task",
      taskType: taskType,
      reason: candidate.reason,
      priority: ranked.score,
      estimatedSeconds: seconds,
      safety: {
        planningOnly: true,
        insertedIntoLiveLesson: false,
        requiresReviewBeforeApply: true
      },
      metadata: {
        scenarioMatched: ranked.scenarioMatched,
        sourceType: candidate.sourceType,
        fromRecallNetwork: candidate.metadata?.recallNetwork === true,
        recallEdgeId: candidate.metadata?.recallEdgeId || null
      }
    };
  }

  function getCurriculumAwareReinforcementPlan(state, lessonContext, options) {
    var opts = options || {};
    var domain = opts.domain || (typeof window !== "undefined" ? window.CourseContentDomain : null);
    var budget = Object.assign({}, CURRICULUM_REINFORCEMENT_DEFAULT_BUDGET, opts.budget || {});
    budget.maxEnhancements = Math.max(0, Math.min(3, Number(budget.maxEnhancements) || 0));
    budget.maxInsertions = Math.max(0, Math.min(2, Number(budget.maxInsertions) || 0));
    budget.maxReviewSeconds = Math.max(0, Math.min(90, Number(budget.maxReviewSeconds) || 0));
    budget.preferEnhancement = budget.preferEnhancement !== false;

    var context = buildCurriculumLessonContext(lessonContext, domain);
    var schedule = getMemorySchedule(state || {}, {
      domain: domain,
      now: opts.now,
      budget: opts.scheduleBudget
    });
    var ranked = schedule.candidates.map(function (candidate) {
      return { candidate: candidate, match: scoreCurriculumCandidate(candidate, context, domain) };
    }).filter(function (item) {
      if (item.match.unrelatedScenario) return false;
      return item.match.scenarioMatched || item.match.seriesMatched || item.match.expressionMatched ||
        item.match.lessonMatched || item.candidate.reason === "weak_chunk" ||
        item.candidate.reason === "recent_wrong" || item.candidate.reason === "high_value_expression";
    }).sort(function (a, b) {
      return b.match.score - a.match.score;
    });

    var enhancements = [];
    var insertions = [];
    var selectedIds = new Set();
    for (var i = 0; i < ranked.length && enhancements.length < budget.maxEnhancements; i++) {
      enhancements.push(buildCurriculumEnhancement(ranked[i].candidate, ranked[i].match, context, enhancements.length));
      selectedIds.add(ranked[i].candidate.id);
    }
    var hasWeakEnhancement = enhancements.some(function (item) { return item.reason === "weak_chunk"; });
    if (!hasWeakEnhancement) {
      var weakRanked = ranked.find(function (item) { return item.candidate.reason === "weak_chunk"; });
      if (!weakRanked) {
        var weakChunks = Array.isArray(state?.weakChunks) ? state.weakChunks : [];
        var weakChunkId = weakChunks[0] || null;
        if (weakChunkId) {
          var weakCandidate = createCandidate({
            sourceType: "weak_chunk",
            sourceId: weakChunkId,
            targetType: String(weakChunkId).startsWith("listening:") ? "microtask_skill" : "expression",
            targetId: weakChunkId,
            weakChunkId: weakChunkId,
            lessonId: context.lessonId,
            priority: 100,
            reason: "weak_chunk",
            suggestedSurface: "practice",
            difficultyWeight: 0.7,
            lastSeenAt: nowIso(),
            dueAt: (opts.now instanceof Date ? opts.now : new Date()).toISOString()
          });
          weakRanked = { candidate: weakCandidate, match: scoreCurriculumCandidate(weakCandidate, context, domain) };
        }
      }
      if (weakRanked) {
        var replaceIndex = enhancements.length > 0 ? Math.max(0, enhancements.length - 1) : 0;
        if (enhancements[replaceIndex]) selectedIds.delete(enhancements[replaceIndex].candidateId);
        var weakEnhancement = buildCurriculumEnhancement(weakRanked.candidate, weakRanked.match, context, replaceIndex);
        if (enhancements.length > 0) enhancements[replaceIndex] = weakEnhancement;
        else enhancements.push(weakEnhancement);
        selectedIds.add(weakRanked.candidate.id);
      }
    }

    var reviewSeconds = 0;
    if (!budget.preferEnhancement || enhancements.length >= budget.maxEnhancements) {
      for (var j = 0; j < ranked.length && insertions.length < budget.maxInsertions; j++) {
        if (selectedIds.has(ranked[j].candidate.id)) continue;
        var insertion = buildCurriculumInsertion(ranked[j].candidate, ranked[j].match, insertions.length);
        if (reviewSeconds + insertion.estimatedSeconds > budget.maxReviewSeconds) continue;
        insertions.push(insertion);
        selectedIds.add(ranked[j].candidate.id);
        reviewSeconds += insertion.estimatedSeconds;
      }
    }
    var scenarioMatchedCount = ranked.filter(function (item) { return item.match.scenarioMatched; }).length;
    return {
      lessonId: context.lessonId,
      seriesId: context.seriesId,
      scenarioId: context.scenarioId,
      sourceScheduleSummary: clone(schedule.summary),
      enhancements: enhancements,
      insertions: insertions,
      budget: budget,
      summary: {
        totalCandidates: schedule.candidates.length,
        selectedEnhancements: enhancements.length,
        selectedInsertions: insertions.length,
        skippedCount: Math.max(0, schedule.candidates.length - selectedIds.size),
        highPriorityCount: ranked.filter(function (item) { return item.candidate.priority >= 80; }).length,
        scenarioMatchedCount: scenarioMatchedCount
      }
    };
  }

  function getLearnerModelEngine() {
    if (typeof window !== "undefined" && window.LearnerModelEngine) return window.LearnerModelEngine;
    if (typeof require === "function") {
      try { return require("./learner-model-engine.js"); } catch (e) { return null; }
    }
    return null;
  }

  function resolveCandidateDimension(candidate) {
    if (!candidate) return "expression";
    if (candidate.targetType === "microtask_skill" || String(candidate.targetId || candidate.weakChunkId || "").startsWith("listening:")) return "listening";
    if (candidate.targetType === "word") return "vocabulary";
    if (candidate.targetType === "grammar_pattern") return "grammar";
    if (candidate.targetType === "phoneme") return "pronunciation";
    if (candidate.targetType === "scenario") return "speaking";
    return "expression";
  }

  function getExplainableReinforcementPlan(state, options = {}) {
    const safeState = state || {};
    const learnerModel = options.learnerModelSnapshot ||
      getLearnerModelEngine()?.createLearnerModelSnapshot?.(safeState, { now: options.now }) ||
      { recommendedFocus: [], dimensions: {}, memoryRisk: { riskLevel: "low" } };
    const schedule = getMemorySchedule(safeState, {
      domain: options.domain,
      now: options.now,
      budget: options.scheduleBudget,
      vocabularyMemoryProjection: options.vocabularyMemoryProjection || safeState.vocabularyMemoryProjection
    });
    const curriculumPlan = getCurriculumAwareReinforcementPlan(
      safeState,
      options.lessonContext || {},
      { domain: options.domain, now: options.now, scheduleBudget: options.scheduleBudget }
    );
    const focusByDimension = {};
    (learnerModel.recommendedFocus || []).forEach(function (focus) {
      focusByDimension[focus.dimension] = focus;
    });
    const candidates = (schedule.candidates || []).map(function (candidate) {
      const dimension = resolveCandidateDimension(candidate);
      const focus = focusByDimension[dimension] || null;
      return Object.assign({}, candidate, {
        diagnosticBasis: {
          dimension,
          riskLevel: focus ? focus.riskLevel : "low",
          reasonCodes: focus ? focus.reasonCodes.slice() : [candidate.reason],
          evidenceEventIds: focus ? focus.evidenceEventIds.slice(0, 4) : [],
          knowledgePointIds: focus ? focus.knowledgePointIds.slice(0, 6) : (candidate.knowledgePointIds || [])
        },
        learnerModelPriority: (focus ? focus.priority : 0) + (candidate.priority || 0),
        explanation: focus
          ? `根据 ${dimension} 的 ${focus.riskLevel} 风险安排练习`
          : "根据当前课程和复习计划安排练习",
        safety: {
          mutatesLearningState: false,
          insertsLiveLessonTask: false,
          planningOnly: true
        }
      });
    }).sort(function (a, b) {
      return b.learnerModelPriority - a.learnerModelPriority;
    });
    return {
      modelVersion: "learning_intelligence_core_v1",
      generatedAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
      learnerFocus: (learnerModel.recommendedFocus || []).map(clone),
      candidates,
      curriculumPlan,
      sourceScheduleSummary: clone(schedule.summary),
      safety: {
        readOnlyPlan: true,
        mutatesLearningState: false,
        createsPracticeResult: false
      }
    };
  }

  window.ReinforcementEngine = {
    handleCourseResult,
    generateTask,
    getPendingTask,
    resolveTask,
    createLightReviewTask,
    getLightReviewMeta,
    /* Memory Scheduling v1 */
    getMemorySchedule,
    getCurriculumAwareReinforcementPlan,
    getExplainableReinforcementPlan,
    createCandidate,
    DEFAULT_BUDGET,
    CURRICULUM_REINFORCEMENT_DEFAULT_BUDGET,
    CURRICULUM_ENHANCEMENT_STRATEGIES,
    CURRICULUM_INSERTION_TYPES,
    ALLOWED_SOURCE_TYPES,
    ALLOWED_TARGET_TYPES,
    ALLOWED_SURFACES,
    ALLOWED_REASONS
  };
})();
