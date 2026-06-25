(function () {
  const stepSets = {
    "rescue_pack_pre_a1_001_im": [
      { id: "fill_im", title: "补上 I'm...", body: "I'm ___", action: "完成填空", inputType: "name" },
      { id: "repeat_im", title: "跟读 I'm", body: "I'm Zhang.", action: "完成跟读", inputType: "record" },
      { id: "combined_output", title: "合成输出", body: "试着完整说出来：Hello, I'm Zhang.", action: "完成强化", inputType: "text" }
    ],
    "rescue_pack_pre_a1_002_nice_to_meet_you": [
      { id: "select_meaning", title: "选择含义", body: "Nice to meet you. 是什么意思？", action: "完成选择", inputType: "choice" },
      { id: "repeat_phrase", title: "跟读", body: "Nice to meet you.", action: "完成跟读", inputType: "record" },
      { id: "combined_output", title: "合成输出", body: "A: Hello, I'm Zhang.\nB: ________", action: "完成强化", inputType: "text" }
    ],
    "rescue_pack_pre_a1_003_i_like": [
      { id: "fill_like", title: "补全 I like...", body: "I ___ coffee.", action: "完成填空", inputType: "choice" },
      { id: "repeat_phrase", title: "跟读", body: "I like coffee.", action: "完成跟读", inputType: "record" },
      { id: "combined_output", title: "合成输出", body: "A: What do you like?\nB: ________", action: "完成强化", inputType: "text" }
    ]
  };

  function getSteps(taskId) {
    return stepSets[taskId] || stepSets["rescue_pack_pre_a1_001_im"];
  }

  let state = null;

  function startPractice(task) {
    const source = typeof task === "string" ? window.MvpLearningData?.getTask(task) : task;
    const resolvedTask = source || window.MvpLearningData?.getTask("rescue_pack_pre_a1_001_im");
    // 兼容 reinforcement-engine 生成的 task 对象（用 taskId 字段）
    if (resolvedTask && !resolvedTask.id && resolvedTask.taskId) resolvedTask.id = resolvedTask.taskId;
    state = {
      task: resolvedTask,
      stepIndex: 0,
      selectedName: "Zhang",
      selectedChoice: null,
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
    const steps = getSteps(current.task?.id);
    const step = steps[current.stepIndex] || steps[steps.length - 1];
    return { ...step, index: current.stepIndex, total: steps.length, task: current.task, selectedName: current.selectedName, selectedChoice: current.selectedChoice };
  }

  function submitStep(stepId, payload = {}) {
    const current = ensureState();
    const taskId = current.task?.id || "rescue_pack_pre_a1_001_im";
    const isPreA1002 = taskId === "rescue_pack_pre_a1_002_nice_to_meet_you";
    const isPreA1003 = taskId === "rescue_pack_pre_a1_003_i_like";

    if (stepId === "fill_im") {
      current.selectedName = payload.name || "Zhang";
      current.stepResults[stepId] = { status: "passed", name: current.selectedName };
      return { passed: true };
    }

    if (stepId === "fill_like") {
      const correct = payload.choice === "like";
      current.selectedChoice = payload.choice;
      current.stepResults[stepId] = { status: correct ? "passed" : "failed", choice: payload.choice };
      return { passed: correct };
    }

    if (stepId === "select_meaning") {
      const correct = payload.choice === "很高兴认识你";
      current.selectedChoice = payload.choice;
      current.stepResults[stepId] = { status: correct ? "passed" : "failed", choice: payload.choice };
      return { passed: correct };
    }

    if (stepId === "repeat_im" || stepId === "repeat_phrase") {
      current.stepResults[stepId] = { status: payload.skipped ? "skipped" : "passed" };
      return { passed: !payload.skipped };
    }

    if (stepId === "combined_output") {
      const text = String(payload.userInputText || "");
      if (isPreA1003) {
        const hasI = /\bi\b/i.test(text);
        const hasLike = /\blike\b/i.test(text);
        current.stepResults[stepId] = { status: hasI && hasLike ? "passed" : "failed", userInputText: text };
        return { passed: hasI && hasLike };
      }
      if (isPreA1002) {
        const hasNice = /\bnice\b/i.test(text);
        const hasMeet = /\bmeet\b/i.test(text);
        current.stepResults[stepId] = { status: hasNice && hasMeet ? "passed" : "failed", userInputText: text };
        return { passed: hasNice && hasMeet };
      }
      const assessment = window.AssessmentEngine.evaluate({
        expectedChunks: ["chunk_hello", "chunk_im"],
        expectedExpression: "Hello, I'm Zhang.",
        userInputText: payload.userInputText,
        stepId
      });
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
    const steps = getSteps(current.task?.id);
    current.stepIndex = Math.min(current.stepIndex + 1, steps.length - 1);
    return getCurrentStep();
  }

  function complete() {
    const current = ensureState();
    const taskId = current.task?.id || "rescue_pack_pre_a1_001_im";
    const isPreA1002 = taskId === "rescue_pack_pre_a1_002_nice_to_meet_you";
    const isPreA1003 = taskId === "rescue_pack_pre_a1_003_i_like";
    const combined = current.stepResults.combined_output;

    if (isPreA1003) {
      const status = combined?.status === "passed" ? "reinforced" : "failed";
      current.result = {
        practiceId: taskId,
        status,
        targetChunkIds: ["chunk_i_like"],
        sourceLessonId: "pre-a1-003",
        resolvedWeakChunks: status === "reinforced" ? ["chunk_i_like"] : [],
        assessment: null
      };
      return current.result;
    }

    if (isPreA1002) {
      const status = combined?.status === "passed" ? "reinforced" : "failed";
      current.result = {
        practiceId: taskId,
        status,
        targetChunkIds: ["chunk_nice_to_meet_you"],
        sourceLessonId: "pre-a1-002",
        resolvedWeakChunks: status === "reinforced" ? ["chunk_nice_to_meet_you"] : [],
        assessment: null
      };
      return current.result;
    }

    const assessment = combined?.assessment;
    const status = assessment?.recallPassed ? "reinforced" : combined?.status === "passed" ? "passed" : "failed";
    current.result = {
      practiceId: taskId,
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
