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
    ],
    "rescue_pack_pre_a1_004_i_want": [
      { id: "fill_want", title: "补全 I want...", body: "I ___ coffee.", action: "完成填空", inputType: "choice" },
      { id: "repeat_phrase", title: "跟读", body: "I want coffee.", action: "完成跟读", inputType: "record" },
      { id: "combined_output", title: "合成输出", body: "A: What do you want?\nB: ________", action: "完成强化", inputType: "text" }
    ],
    "rescue_pack_pre_a1_005_thank_you": [
      { id: "fill_thank", title: "补全 Thank you", body: "____ you.", action: "完成填空", inputType: "choice" },
      { id: "repeat_phrase", title: "跟读", body: "Thank you.", action: "完成跟读", inputType: "record" },
      { id: "combined_output", title: "合成输出", body: "A: Here you are.\nB: ________", action: "完成强化", inputType: "text" }
    ],
    // ── light_review MVP（2 步：快速识别 + 主动输出）──
    // 与 rescue_pack 区分：rescue_pack 是错题后立即强化（3 步），
    // light_review 是 weakChunks 中已学过表达的轻量复习（2 步）。
    "light_review_chunk_im": [
      { id: "lr_recall", title: "快速识别", body: "你好，我是张。", action: "完成选择", inputType: "choice" },
      { id: "lr_output", title: "主动输出", body: "A: Hi!\nB: ________", action: "完成复习", inputType: "text" }
    ],
    "light_review_chunk_nice_to_meet_you": [
      { id: "lr_recall", title: "快速识别", body: "很高兴认识你。", action: "完成选择", inputType: "choice" },
      { id: "lr_output", title: "主动输出", body: "A: Hello, I'm Zhang.\nB: ________", action: "完成复习", inputType: "text" }
    ],
    "light_review_chunk_i_like": [
      { id: "lr_recall", title: "快速识别", body: "我喜欢咖啡。", action: "完成选择", inputType: "choice" },
      { id: "lr_output", title: "主动输出", body: "A: What do you like?\nB: ________", action: "完成复习", inputType: "text" }
    ],
    "light_review_chunk_i_want": [
      { id: "lr_recall", title: "快速识别", body: "我想要咖啡。", action: "完成选择", inputType: "choice" },
      { id: "lr_output", title: "主动输出", body: "A: What do you want?\nB: ________", action: "完成复习", inputType: "text" }
    ],
    "light_review_chunk_thank_you": [
      { id: "lr_recall", title: "快速识别", body: "谢谢你。", action: "完成选择", inputType: "choice" },
      { id: "lr_output", title: "主动输出", body: "A: Here you are.\nB: ________", action: "完成复习", inputType: "text" }
    ]
  };

  function getSteps(taskId) {
    return stepSets[taskId] || stepSets["rescue_pack_pre_a1_001_im"];
  }

  let state = null;

  function startPractice(task) {
    let source;
    if (typeof task === "string") {
      if (task.startsWith("light_review_")) {
        // light_review 任务不在 MvpLearningData 里，按 chunkId 现场生成
        const chunkId = task.replace("light_review_", "");
        source = window.ReinforcementEngine?.createLightReviewTask?.({ chunkId });
      } else {
        source = window.MvpLearningData?.getTask(task);
      }
    } else {
      source = task;
    }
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
    const isPreA1004 = taskId === "rescue_pack_pre_a1_004_i_want";
    const isPreA1005 = taskId === "rescue_pack_pre_a1_005_thank_you";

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

    if (stepId === "fill_want") {
      const correct = payload.choice === "want";
      current.selectedChoice = payload.choice;
      current.stepResults[stepId] = { status: correct ? "passed" : "failed", choice: payload.choice };
      return { passed: correct };
    }

    if (stepId === "fill_thank") {
      const correct = payload.choice === "Thank";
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
      if (isPreA1005) {
        const hasThank = /\bthank\b/i.test(text);
        const hasYou = /\byou\b/i.test(text);
        current.stepResults[stepId] = { status: hasThank && hasYou ? "passed" : "failed", userInputText: text };
        return { passed: hasThank && hasYou };
      }
      if (isPreA1004) {
        const hasI = /\bi\b/i.test(text);
        const hasWant = /\bwant\b/i.test(text);
        current.stepResults[stepId] = { status: hasI && hasWant ? "passed" : "failed", userInputText: text };
        return { passed: hasI && hasWant };
      }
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

    // ── light_review MVP 步骤处理 ──
    if (stepId === "lr_recall") {
      const chunkId = current.task?.chunkId || current.task?.id?.replace("light_review_", "");
      const meta = window.ReinforcementEngine?.getLightReviewMeta?.(chunkId);
      const answer = meta?.recall?.answer;
      const correct = answer ? payload.choice === answer : true;
      current.selectedChoice = payload.choice;
      current.stepResults[stepId] = { status: correct ? "passed" : "failed", choice: payload.choice };
      return { passed: correct };
    }

    if (stepId === "lr_output") {
      const text = String(payload.userInputText || "").toLowerCase();
      const chunkId = current.task?.chunkId || current.task?.id?.replace("light_review_", "");
      const meta = window.ReinforcementEngine?.getLightReviewMeta?.(chunkId);
      const expected = meta?.output?.expected;
      const passed = expected ? expected.split("|").some((kw) => text.includes(kw.toLowerCase())) : true;
      current.stepResults[stepId] = { status: passed ? "passed" : "failed", userInputText: payload.userInputText || "" };
      return { passed };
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
    const isLightReview = taskId.startsWith("light_review_");
    const isPreA1002 = taskId === "rescue_pack_pre_a1_002_nice_to_meet_you";
    const isPreA1003 = taskId === "rescue_pack_pre_a1_003_i_like";
    const isPreA1004 = taskId === "rescue_pack_pre_a1_004_i_want";
    const isPreA1005 = taskId === "rescue_pack_pre_a1_005_thank_you";
    const combined = current.stepResults.combined_output;

    // ── light_review MVP 结算：基于 lr_output 步骤状态 ──
    // 与 rescue_pack 区分：type=light_review，status 用 passed/failed（非 reinforced），
    // resolvedWeakChunks 在 passed 时返回对应 chunkId，供 app.js 调用 resolveWeakChunk。
    if (isLightReview) {
      const chunkId = current.task?.chunkId || taskId.replace("light_review_", "");
      const output = current.stepResults.lr_output;
      const status = output?.status === "passed" ? "passed" : "failed";
      current.result = {
        practiceId: taskId,
        type: "light_review",
        status,
        chunkId,
        targetChunkIds: [chunkId],
        sourceLessonId: current.task?.lessonId || null,
        resolvedWeakChunks: status === "passed" ? [chunkId] : [],
        assessment: null
      };
      return current.result;
    }

    if (isPreA1005) {
      const status = combined?.status === "passed" ? "reinforced" : "failed";
      current.result = {
        practiceId: taskId,
        status,
        targetChunkIds: ["chunk_thank_you"],
        sourceLessonId: "pre-a1-005",
        resolvedWeakChunks: status === "reinforced" ? ["chunk_thank_you"] : [],
        assessment: null
      };
      return current.result;
    }

    if (isPreA1004) {
      const status = combined?.status === "passed" ? "reinforced" : "failed";
      current.result = {
        practiceId: taskId,
        status,
        targetChunkIds: ["chunk_i_want"],
        sourceLessonId: "pre-a1-004",
        resolvedWeakChunks: status === "reinforced" ? ["chunk_i_want"] : [],
        assessment: null
      };
      return current.result;
    }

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

  // ── 推荐能力预留（不新增独立 PracticeRecommendationEngine）
  // 仅做数据推荐：优先未完成强化 → 薄弱 chunk light_review → 默认口语练习
  const RESCUE_PACK_META = {
    "rescue_pack_pre_a1_001_im": { title: "I'm... 强化", chunkId: "chunk_im", lessonId: "pre-a1-001", reason: "刚才介绍自己时还不完整" },
    "rescue_pack_pre_a1_002_nice_to_meet_you": { title: "Nice to meet you 强化", chunkId: "chunk_nice_to_meet_you", lessonId: "pre-a1-002", reason: "刚才回应介绍时还不完整" },
    "rescue_pack_pre_a1_003_i_like": { title: "I like... 强化", chunkId: "chunk_i_like", lessonId: "pre-a1-003", reason: "刚才表达喜欢时还不完整" },
    "rescue_pack_pre_a1_004_i_want": { title: "I want... 强化", chunkId: "chunk_i_want", lessonId: "pre-a1-004", reason: "刚才表达想要时还不完整" },
    "rescue_pack_pre_a1_005_thank_you": { title: "Thank you 强化", chunkId: "chunk_thank_you", lessonId: "pre-a1-005", reason: "刚才表达感谢时还不完整" }
  };

  function getRecommendations(learningState) {
    const state = learningState || window.LearningState?.getLearningState?.() || { pendingRescuePacks: [], weakChunks: [] };
    const recs = [];

    // 优先级 1：未完成的 rescue_pack
    const pending = Array.isArray(state.pendingRescuePacks) ? state.pendingRescuePacks : [];
    pending.forEach((task) => {
      const taskId = task?.id || task?.taskId;
      if (!taskId) return;
      const meta = RESCUE_PACK_META[taskId] || {};
      recs.push({
        id: `recommend_${taskId}`,
        title: meta.title || task.title || "强化任务",
        reason: meta.reason || task.reason || "这个表达需要再练一次",
        type: "rescue_pack",
        lessonId: meta.lessonId || task.lessonId || null,
        taskId,
        chunkId: meta.chunkId || (task.chunkIds?.[0]) || null,
        actionLabel: "去强化"
      });
    });

    // 优先级 2：薄弱 chunk → light_review
    if (recs.length < 3) {
      const weak = Array.isArray(state.weakChunks) ? state.weakChunks : [];
      weak.forEach((chunkId) => {
        if (recs.length >= 3) return;
        const task = window.ReinforcementEngine?.createLightReviewTask?.({ chunkId });
        if (!task) return;
        // 跳过已经被 rescue_pack 推荐覆盖的 chunk
        if (recs.some((r) => r.chunkId === chunkId && r.type === "rescue_pack")) return;
        recs.push({
          id: task.id,
          title: task.title,
          reason: task.reason,
          type: "light_review",
          lessonId: task.lessonId,
          taskId: task.id,
          chunkId,
          actionLabel: task.actionLabel || "开始复习"
        });
      });
    }

    // 优先级 3：默认推荐
    if (recs.length === 0) {
      recs.push({
        id: "default_speaking_practice",
        title: "今日口语小练习",
        reason: "保持连续开口",
        type: "default",
        lessonId: null,
        taskId: null,
        chunkId: null,
        actionLabel: "开始练习"
      });
    }

    return recs.slice(0, 3);
  }

  window.PracticeEngine = { startPractice, getCurrentStep, submitStep, advance, complete, getRecommendations };
})();
