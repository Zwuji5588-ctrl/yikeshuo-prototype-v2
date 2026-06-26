(function () {
  const storeKey = "yks_mvp_stage";
  const defaultState = () => ({ currentStage: "Pre-A1", lessonResults: {}, practiceResults: {}, lastRecommendation: null });
  const read = () => ({ ...defaultState(), ...(window.STORE?.getJSON?.(storeKey) || {}) });
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

  function setRecommendation(state, recommendation) {
    state.lastRecommendation = { ...recommendation, createdAt: Date.now() };
    write(state);
    return recommendation;
  }

  function recommendNext() {
    const state = read();
    const pendingTask = window.ReinforcementEngine?.getPendingTask?.();
    const rescue001Passed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_001_im?.status);
    const rescue002Passed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_002_nice_to_meet_you?.status);
    const rescue003Passed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_003_i_like?.status);
    const rescue004Passed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_004_i_want?.status);
    const rescue005Passed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_005_thank_you?.status);

    if (pendingTask?.type === "rescue_pack") {
      return setRecommendation(state, { type: "practice", practiceId: pendingTask.taskId, task: pendingTask, reason: "chunk_needs_rescue", priority: "high" });
    }

    if (pendingTask?.type === "retry_lesson_simple") {
      return setRecommendation(state, { type: "lesson", lessonId: pendingTask.sourceLessonId || "pre-a1-001", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
    }

    const lesson001 = state.lessonResults?.["pre-a1-001"];
    const lesson002 = state.lessonResults?.["pre-a1-002"];
    const lesson003 = state.lessonResults?.["pre-a1-003"];
    const lesson004 = state.lessonResults?.["pre-a1-004"];
    const lesson005 = state.lessonResults?.["pre-a1-005"];

    if (!lesson001) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-001", reason: "start_pre_a1_path", priority: "medium" });
    }

    if (["mastered", "passed"].includes(lesson001.completionStatus) && !lesson002) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-002", reason: "core_lesson_passed", priority: "medium" });
    }

    if (lesson001.completionStatus === "partial" && !rescue001Passed) {
      const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_001_im");
      return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_001_im", task, reason: "chunk_im_needs_rescue", priority: "high" });
    }

    if (lesson001.completionStatus === "failed" && !lesson002) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-001", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
    }

    if (lesson002) {
      if (["mastered", "passed"].includes(lesson002.completionStatus) && !lesson003) {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-003", reason: "core_lesson_passed", priority: "medium" });
      }

      if (lesson002.completionStatus === "partial" && !rescue002Passed) {
        const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_002_nice_to_meet_you");
        return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_002_nice_to_meet_you", task, reason: "chunk_nice_to_meet_you_needs_rescue", priority: "high" });
      }

      if (lesson002.completionStatus === "failed") {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-002", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
      }
    }

    if (lesson003) {
      if (["mastered", "passed"].includes(lesson003.completionStatus) && !lesson004) {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-004", reason: "core_lesson_passed", priority: "medium" });
      }

      if (lesson003.completionStatus === "partial" && !rescue003Passed) {
        const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_003_i_like");
        return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_003_i_like", task, reason: "chunk_i_like_needs_rescue", priority: "high" });
      }

      if (lesson003.completionStatus === "failed") {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-003", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
      }
    }

    if (lesson004) {
      if (["mastered", "passed"].includes(lesson004.completionStatus) && !lesson005) {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-005", reason: "core_lesson_passed", priority: "medium" });
      }

      if (lesson004.completionStatus === "partial" && !rescue004Passed) {
        const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_004_i_want");
        return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_004_i_want", task, reason: "chunk_i_want_needs_rescue", priority: "high" });
      }

      if (lesson004.completionStatus === "failed") {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-004", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
      }
    }

    if (lesson005) {
      if (["mastered", "passed"].includes(lesson005.completionStatus)) {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-006", reason: "core_lesson_passed", priority: "medium" });
      }

      if (lesson005.completionStatus === "partial" && !rescue005Passed) {
        const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_005_thank_you");
        return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_005_thank_you", task, reason: "chunk_thank_you_needs_rescue", priority: "high" });
      }

      if (lesson005.completionStatus === "failed") {
        return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-005", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
      }
    }

    // rescue 兜底：对应 lesson 仍为 partial 但 rescue 已完成时，推进到下一课（从后往前，避免旧 rescue 覆盖新进度）
    if (rescue005Passed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-006", reason: "rescue_pack_resolved", priority: "medium" });
    }

    if (rescue004Passed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-005", reason: "rescue_pack_resolved", priority: "medium" });
    }

    if (rescue003Passed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-004", reason: "rescue_pack_resolved", priority: "medium" });
    }

    if (rescue002Passed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-003", reason: "rescue_pack_resolved", priority: "medium" });
    }

    if (rescue001Passed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-002", reason: "rescue_pack_resolved", priority: "medium" });
    }

    return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-001", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
  }

  function handleCourseResult(courseResult = {}) {
    const state = read();
    state.lessonResults = { ...(state.lessonResults || {}), [courseResult.lessonId]: courseResult };
    write(state);
    return recommendNext();
  }

  function handlePracticeResult(practiceResult = {}) {
    const state = read();
    state.practiceResults = { ...(state.practiceResults || {}), [practiceResult.practiceId]: practiceResult };
    write(state);
    return recommendNext();
  }

  // ── 阶段推进 MVP：基于 LearningState 的阶段/单元/进度/推荐 ──
  // 这些方法是 learningState 的纯函数，不读写 yks_mvp_stage 老存储，不影响老推荐流程。
  // Pre-A1 阶段课程（pre-a1-006 是 placeholder，不计入完成度）
  const STAGE_LESSONS = [
    { id: "pre-a1-001", title: "Hello, I'm Zhang." },
    { id: "pre-a1-002", title: "Nice to meet you." },
    { id: "pre-a1-003", title: "I like coffee." },
    { id: "pre-a1-004", title: "I want coffee." },
    { id: "pre-a1-005", title: "Thank you." }
  ];
  const STAGE_TOTAL = STAGE_LESSONS.length;
  const ADVANCE_MASTERY_THRESHOLD = 0.75;

  // 兼容旧 learningState：无 mastery 字段时按 status 兜底估算
  function masteryFromResult(result) {
    if (!result) return 0;
    if (typeof result.mastery === "number") return result.mastery;
    const status = result.completionStatus || result.status || "failed";
    if (status === "mastered") return 0.95;
    if (status === "passed") return 0.80;
    if (status === "partial") return 0.50;
    return 0.20;
  }

  function getStageProgress(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const results = ls.lessonResults || {};
    let completedLessonCount = 0;
    let masterySum = 0;
    let masteryCount = 0;
    for (const lesson of STAGE_LESSONS) {
      const isCompleted = completed.includes(lesson.id);
      const result = results[lesson.id];
      // completedLessons 里有的才算完成；lessonResults 有但未进 completedLessons 不算
      if (isCompleted) {
        completedLessonCount += 1;
        masterySum += masteryFromResult(result);
        masteryCount += 1;
      }
    }
    const progress = STAGE_TOTAL > 0 ? completedLessonCount / STAGE_TOTAL : 0;
    const averageMastery = masteryCount > 0 ? masterySum / masteryCount : 0;
    return {
      completedLessonCount,
      totalLessonCount: STAGE_TOTAL,
      progress,
      averageMastery
    };
  }

  function canAdvanceStage(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];
    const progress = getStageProgress(ls);
    const reasons = [];
    const allLessonsCompleted = STAGE_LESSONS.every((lesson) => completed.includes(lesson.id));
    if (!allLessonsCompleted) reasons.push("还有课程未完成");
    if (pendingRescuePacks.length > 0) reasons.push("还有强化任务需要完成");
    if (weakChunks.length > 0) reasons.push("还有薄弱表达需要复习");
    if (progress.averageMastery < ADVANCE_MASTERY_THRESHOLD) reasons.push("平均掌握度还不够");
    return { canAdvance: reasons.length === 0, reasons };
  }

  function getNextRecommendation(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];

    // 优先级 1：pendingRescuePacks 不为空 → 先完成强化
    if (pendingRescuePacks.length > 0) {
      return {
        type: "review_needed",
        lessonId: null,
        title: "继续强化",
        reason: "先完成强化，再继续新课",
        actionLabel: "去强化"
      };
    }

    // 优先级 2：weakChunks 不为空 → 先做轻复习
    if (weakChunks.length > 0) {
      return {
        type: "review_needed",
        lessonId: null,
        title: "轻复习",
        reason: "先做轻复习，巩固薄弱表达",
        actionLabel: "去复习"
      };
    }

    // 优先级 3：还有未完成课程 → 下一节未完成课
    const nextLesson = STAGE_LESSONS.find((lesson) => !completed.includes(lesson.id));
    if (nextLesson) {
      return {
        type: "next_lesson",
        lessonId: nextLesson.id,
        title: nextLesson.title,
        reason: "继续当前阶段的下一课",
        actionLabel: "开始学习"
      };
    }

    // 5 节课都完成：根据 canAdvance 决定
    const advance = canAdvanceStage(ls);
    if (advance.canAdvance) {
      return {
        type: "stage_complete",
        lessonId: null,
        title: "阶段完成",
        reason: "Pre-A1 基础表达已完成，可以进入下一阶段",
        actionLabel: "进入下一阶段"
      };
    }
    return {
      type: "review_needed",
      lessonId: null,
      title: "完成复习",
      reason: "完成复习后再进入下一阶段",
      actionLabel: "去复习"
    };
  }

  // 重载：无参数时返回老接口的字符串（兼容 app.js / 老调用方）；
  // 传 learningState 时返回结构化阶段信息。
  function getCurrentStage(learningState) {
    if (!learningState) {
      return read().currentStage || "Pre-A1";
    }
    const progress = getStageProgress(learningState);
    const advance = canAdvanceStage(learningState);
    const nextRec = getNextRecommendation(learningState);
    return {
      stageId: "pre-a1",
      stageName: "Pre-A1 入门阶段",
      unitId: "basic-expressions",
      unitName: "基础表达",
      completedLessonCount: progress.completedLessonCount,
      totalLessonCount: progress.totalLessonCount,
      progress: progress.progress,
      averageMastery: progress.averageMastery,
      canAdvance: advance.canAdvance,
      nextLessonId: nextRec.lessonId || null,
      recommendationReason: nextRec.reason || null
    };
  }

  window.StageEngine = {
    recommendNext,
    handleCourseResult,
    handlePracticeResult,
    getCurrentStage,
    getStageProgress,
    canAdvanceStage,
    getNextRecommendation
  };
})();
