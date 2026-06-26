(function () {
  const storeKey = "yks_mvp_reinforcement";
  const read = () => (window.STORE?.getJSON?.(storeKey)) || { pendingTask: null, lightReviews: [], resolvedTasks: [] };
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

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
      if (isPreA1005) {
        return {
          taskId: "rescue_pack_pre_a1_005_thank_you",
          type: "rescue_pack",
          title: "Thank you 强化",
          targetChunkIds: ["chunk_thank_you"],
          sourceLessonId: "pre-a1-005",
          priority: "high"
        };
      }
      if (isPreA1004) {
        return {
          taskId: "rescue_pack_pre_a1_004_i_want",
          type: "rescue_pack",
          title: "I want... 强化",
          targetChunkIds: ["chunk_i_want"],
          sourceLessonId: "pre-a1-004",
          priority: "high"
        };
      }
      if (isPreA1003) {
        return {
          taskId: "rescue_pack_pre_a1_003_i_like",
          type: "rescue_pack",
          title: "I like... 强化",
          targetChunkIds: ["chunk_i_like"],
          sourceLessonId: "pre-a1-003",
          priority: "high"
        };
      }
      return isPreA1002 ? {
        taskId: "rescue_pack_pre_a1_002_nice_to_meet_you",
        type: "rescue_pack",
        title: "Nice to meet you. 强化",
        targetChunkIds: ["chunk_nice_to_meet_you"],
        sourceLessonId: "pre-a1-002",
        priority: "high"
      } : {
        taskId: "rescue_pack_pre_a1_001_im",
        type: "rescue_pack",
        title: "再练一次 I'm...",
        targetChunkIds: ["chunk_im"],
        sourceLessonId: "pre-a1-001",
        priority: "high"
      };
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

  // ── 轻复习任务预留（不新增独立 LightReviewEngine）
  // 不做 SM-2、不做日期间隔、不做完整复习页面；只生成 light_review 对象供 PracticeEngine 使用
  const LIGHT_REVIEW_META = {
    chunk_im: { title: "Hello, I'm... 复习", reason: "介绍自己还需要复现", lessonId: "pre-a1-001" },
    chunk_nice_to_meet_you: { title: "Nice to meet you 复习", reason: "回应介绍还需要复现", lessonId: "pre-a1-002" },
    chunk_i_like: { title: "I like... 复习", reason: "表达喜欢还需要复现", lessonId: "pre-a1-003" },
    chunk_i_want: { title: "I want... 复习", reason: "表达想要还需要复现", lessonId: "pre-a1-004" },
    chunk_thank_you: { title: "Thank you 复习", reason: "表达感谢还需要复现", lessonId: "pre-a1-005" }
  };

  function createLightReviewTask({ lessonId, chunkId } = {}) {
    if (!chunkId) return null;
    const meta = LIGHT_REVIEW_META[chunkId];
    if (!meta) return null;
    return {
      id: `light_review_${chunkId}`,
      type: "light_review",
      lessonId: lessonId || meta.lessonId,
      chunkId,
      title: meta.title,
      reason: meta.reason,
      actionLabel: "开始复习"
    };
  }

  window.ReinforcementEngine = { handleCourseResult, generateTask, getPendingTask, resolveTask, createLightReviewTask };
})();
