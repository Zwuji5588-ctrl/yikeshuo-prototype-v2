(function () {
  const steps = [
    { id: "fill_im", title: "补上 I'm...", body: "I'm ___", action: "完成填空", inputType: "name" },
    { id: "repeat_im", title: "跟读 I'm", body: "I'm Zhang.", action: "完成跟读", inputType: "record" },
    { id: "combined_output", title: "合成输出", body: "试着完整说出来：Hello, I'm Zhang.", action: "完成强化", inputType: "text" }
  ];

  let state = null;

  function startPractice(task) {
    const source = typeof task === "string" ? window.MvpLearningData?.getTask(task) : task;
    const resolvedTask = source || window.MvpLearningData?.getTask("rescue_pack_pre_a1_001_im");
    state = {
      task: resolvedTask,
      stepIndex: 0,
      selectedName: "Zhang",
      stepResults: {},
      result: null
    };
    return getCurrentStep();
  }

  function ensureState() {
    if (!state) startPractice("rescue_pack_pre_a1_001_im");
    return state;
  }

  function getCurrentStep() {
    const current = ensureState();
    const step = steps[current.stepIndex] || steps[steps.length - 1];
    return { ...step, index: current.stepIndex, total: steps.length, task: current.task, selectedName: current.selectedName };
  }

  function submitStep(stepId, payload = {}) {
    const current = ensureState();
    if (stepId === "fill_im") {
      current.selectedName = payload.name || "Zhang";
      current.stepResults[stepId] = { status: "passed", name: current.selectedName };
      return { passed: true };
    }

    if (stepId === "repeat_im") {
      current.stepResults[stepId] = { status: payload.skipped ? "skipped" : "passed" };
      return { passed: !payload.skipped };
    }

    if (stepId === "combined_output") {
      const assessment = window.AssessmentEngine.evaluate({
        expectedChunks: ["chunk_hello", "chunk_im"],
        expectedExpression: "Hello, I'm Zhang.",
        userInputText: payload.userInputText,
        stepId
      });
      const text = String(payload.userInputText || "");
      const hasIm = /\b(i\s*'?m|i\s+am)\b/i.test(text);
      const hasName = (window.MvpLearningData?.names || ["Zhang"]).some((name) => text.toLowerCase().includes(name.toLowerCase()));
      current.stepResults[stepId] = { status: hasIm && hasName ? "passed" : "failed", assessment, userInputText: text };
      return { passed: hasIm && hasName, assessment };
    }

    current.stepResults[stepId] = { status: "passed" };
    return { passed: true };
  }

  function advance() {
    const current = ensureState();
    current.stepIndex = Math.min(current.stepIndex + 1, steps.length - 1);
    return getCurrentStep();
  }

  function complete() {
    const current = ensureState();
    const combined = current.stepResults.combined_output;
    const assessment = combined?.assessment;
    const status = assessment?.recallPassed ? "reinforced" : combined?.status === "passed" ? "passed" : "failed";
    current.result = {
      practiceId: current.task?.id || "rescue_pack_pre_a1_001_im",
      status,
      targetChunkIds: ["chunk_im"],
      sourceLessonId: "pre-a1-001",
      resolvedWeakChunks: ["passed", "reinforced"].includes(status) ? ["chunk_im"] : [],
      assessment
    };
    return current.result;
  }

  window.PracticeEngine = { startPractice, getCurrentStep, submitStep, advance, complete };
})();
