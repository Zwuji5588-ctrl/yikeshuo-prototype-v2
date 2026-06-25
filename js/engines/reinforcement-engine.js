(function () {
  const storeKey = "yks_mvp_reinforcement";
  const read = () => (window.STORE?.getJSON?.(storeKey)) || { pendingTask: null, lightReviews: [], resolvedTasks: [] };
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

  function generateTask(courseResult = {}) {
    if (["mastered", "passed"].includes(courseResult.completionStatus)) {
      return {
        type: "light_review",
        targetChunkIds: ["chunk_hello", "chunk_im"],
        sourceLessonId: "pre-a1-001"
      };
    }

    if (courseResult.completionStatus === "partial") {
      return {
        taskId: "rescue_pack_pre_a1_001_im",
        type: "rescue_pack",
        title: "再练一次 I'm...",
        targetChunkIds: ["chunk_im"],
        sourceLessonId: "pre-a1-001",
        priority: "high"
      };
    }

    if (courseResult.completionStatus === "failed") {
      return {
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

  window.ReinforcementEngine = { handleCourseResult, generateTask, getPendingTask, resolveTask };
})();
