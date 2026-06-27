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

  window.ReinforcementEngine = { handleCourseResult, generateTask, getPendingTask, resolveTask, createLightReviewTask, getLightReviewMeta };
})();
