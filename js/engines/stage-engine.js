(function () {
  const storeKey = "yks_mvp_stage";
  const defaultState = () => ({ currentStage: "Pre-A1", lessonResults: {}, practiceResults: {}, lastRecommendation: null });
  const read = () => ({ ...defaultState(), ...(window.STORE?.getJSON?.(storeKey) || {}) });
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

  function getCurrentStage() {
    return read().currentStage || "Pre-A1";
  }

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

  window.StageEngine = { recommendNext, handleCourseResult, handlePracticeResult, getCurrentStage };
})();
