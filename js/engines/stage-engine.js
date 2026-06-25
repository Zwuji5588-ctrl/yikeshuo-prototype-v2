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
    const rescuePassed = ["passed", "reinforced"].includes(state.practiceResults?.rescue_pack_pre_a1_001_im?.status);

    if (rescuePassed) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-002", reason: "rescue_pack_resolved", priority: "medium" });
    }

    if (pendingTask?.type === "rescue_pack") {
      return setRecommendation(state, { type: "practice", practiceId: pendingTask.taskId, task: pendingTask, reason: "chunk_im_needs_rescue", priority: "high" });
    }

    if (pendingTask?.type === "retry_lesson_simple") {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-001", variant: "simple_retry", reason: "lesson_failed_retry_simple", priority: "high" });
    }

    const lessonResult = state.lessonResults?.["pre-a1-001"];
    if (!lessonResult) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-001", reason: "start_pre_a1_path", priority: "medium" });
    }

    if (["mastered", "passed"].includes(lessonResult.completionStatus)) {
      return setRecommendation(state, { type: "lesson", lessonId: "pre-a1-002", reason: "core_lesson_passed", priority: "medium" });
    }

    if (lessonResult.completionStatus === "partial") {
      const task = window.MvpLearningData?.getTask?.("rescue_pack_pre_a1_001_im");
      return setRecommendation(state, { type: "practice", practiceId: "rescue_pack_pre_a1_001_im", task, reason: "chunk_im_needs_rescue", priority: "high" });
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
