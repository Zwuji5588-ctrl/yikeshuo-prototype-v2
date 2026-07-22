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

  // ── 多来源推荐池 MVP ──
  // 不新增独立 PracticeRecommendationEngine。在 PracticeEngine 内部构建一个可扩展的推荐池：
  //   rescue_pack(100) > light_review(80) > pronunciation(60) > vocabulary(50) > grammar(40) > default(10)
  // UI 兼容：有 pending → 第一条 rescue_pack；无 pending 有 weakChunks → 第一条 light_review；
  //         无弱点 → 第一条 default（强制提到最前，避免 vocab/grammar 排在 default 前影响 UI）。
  // 旧字段 taskId / lessonId / chunkId 保留，新字段 targetId / relatedLessonId / relatedChunkId 等补全。

  // ── 调度字段 helper（MVP：不做 SM-2，只识别 dueAt / priority）──
  // 无 dueAt / 解析失败 → 视为 due（兼容旧数据，避免老任务被错误隐藏）
  function isDue(item, now = new Date()) {
    if (!item || !item.dueAt) return true;
    const time = Date.parse(item.dueAt);
    if (Number.isNaN(time)) return true;
    return time <= now.getTime();
  }

  // priority 读取：任务自身数字优先，否则用 fallback
  function getSchedulePriority(item, fallbackPriority) {
    return typeof item?.priority === "number" ? item.priority : fallbackPriority;
  }

  const RESCUE_PACK_META = {
    "rescue_pack_pre_a1_001_im": {
      title: "I'm... 强化", subtitle: "刚才这句还不完整",
      chunkId: "chunk_im", lessonId: "pre-a1-001",
      reason: "你刚才在 I'm... 表达中还不完整，建议再练一次。",
      expectedOutcome: "完成后会清理 I'm... 的强化任务。"
    },
    "rescue_pack_pre_a1_002_nice_to_meet_you": {
      title: "Nice to meet you 强化", subtitle: "刚才这句还不完整",
      chunkId: "chunk_nice_to_meet_you", lessonId: "pre-a1-002",
      reason: "你刚才在 Nice to meet you 表达中还不完整，建议再练一次。",
      expectedOutcome: "完成后会清理 Nice to meet you 的强化任务。"
    },
    "rescue_pack_pre_a1_003_i_like": {
      title: "I like... 强化", subtitle: "刚才这句还不完整",
      chunkId: "chunk_i_like", lessonId: "pre-a1-003",
      reason: "你刚才在 I like... 表达中还不完整，建议再练一次。",
      expectedOutcome: "完成后会清理 I like... 的强化任务。"
    },
    "rescue_pack_pre_a1_004_i_want": {
      title: "I want... 强化", subtitle: "刚才这句还不完整",
      chunkId: "chunk_i_want", lessonId: "pre-a1-004",
      reason: "你刚才在 I want... 表达中还不完整，建议再练一次。",
      expectedOutcome: "完成后会清理 I want... 的强化任务。"
    },
    "rescue_pack_pre_a1_005_thank_you": {
      title: "Thank you 强化", subtitle: "刚才这句还不完整",
      chunkId: "chunk_thank_you", lessonId: "pre-a1-005",
      reason: "你刚才在 Thank you 表达中还不完整，建议再练一次。",
      expectedOutcome: "完成后会清理 Thank you 的强化任务。"
    }
  };

  function buildRescuePackRec(task) {
    const taskId = task?.id || task?.taskId;
    const meta = RESCUE_PACK_META[taskId] || {};
    const relatedLessonId = meta.lessonId || task?.lessonId || task?.sourceLessonId || null;
    const relatedChunkId = meta.chunkId || (task?.chunkIds?.[0]) || task?.chunkId || null;
    const due = isDue(task);
    const priority = getSchedulePriority(task, 100);
    return {
      id: `recommend_${taskId}`,
      type: "rescue_pack",
      title: meta.title || task?.title || "强化任务",
      subtitle: meta.subtitle || "刚才这句还不完整",
      reason: meta.reason || task?.reason || "这个表达需要再练一次。",
      priority,
      source: "pending_rescue_pack",
      actionLabel: "继续练习",
      targetType: "practice",
      targetId: taskId,
      relatedLessonId,
      relatedChunkId,
      expectedOutcome: meta.expectedOutcome || "完成后会清理该强化任务。",
      dueAt: task?.dueAt || null,
      nextReviewAt: task?.nextReviewAt || null,
      scheduleStatus: due ? "due" : "not_due",
      // 兼容旧字段
      taskId,
      lessonId: relatedLessonId,
      chunkId: relatedChunkId
    };
  }

  function buildLightReviewRec(task, chunkId) {
    const due = isDue(task);
    const priority = getSchedulePriority(task, 80);
    return {
      id: task.id,
      type: "light_review",
      title: task.title,
      subtitle: "巩固刚学过的表达",
      reason: task.reason,
      priority,
      source: "weak_chunk",
      actionLabel: task.actionLabel || "开始复习",
      targetType: "practice",
      targetId: task.id,
      relatedLessonId: task.lessonId || null,
      relatedChunkId: chunkId,
      expectedOutcome: "完成后会清理该表达的薄弱点。",
      dueAt: task?.dueAt || null,
      nextReviewAt: task?.nextReviewAt || null,
      scheduleStatus: due ? "due" : "not_due",
      // 兼容旧字段
      taskId: task.id,
      lessonId: task.lessonId || null,
      chunkId
    };
  }

  function buildDefaultRec() {
    return {
      id: "default_speaking_practice",
      type: "default",
      title: "今日发音小练习",
      subtitle: "练一个重点元音",
      reason: "今天没有明显弱点，可以做一个轻松练习。",
      priority: 10,
      source: "default_daily",
      actionLabel: "开始练习",
      targetType: "phonetics",
      targetId: "default_pronunciation",
      relatedLessonId: null,
      relatedChunkId: null,
      expectedOutcome: "完成后保持今日练习节奏。"
    };
  }

  // ── 到期 completed 记录重新推荐 helper ──
  // 注意：completed 记录是历史记录，不是 pending 任务
  // 只有有合法 dueAt 且到期的 completed 记录才进入推荐队列
  // 没有 dueAt / invalid dueAt 的旧数据不重新推荐

  function getDueCompletedRescuePacks(learningState, now = new Date()) {
    const completed = Array.isArray(learningState?.completedRescuePacks) ? learningState.completedRescuePacks : [];
    const pendingIds = (Array.isArray(learningState?.pendingRescuePacks) ? learningState.pendingRescuePacks : [])
      .map((t) => (typeof t === "string" ? t : t?.id || t?.taskId))
      .filter(Boolean);
    return completed.filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (item.status !== "completed") return false;
      if (!item.id || !item.dueAt) return false;
      const dueTime = Date.parse(item.dueAt);
      if (Number.isNaN(dueTime)) return false;
      if (dueTime > now.getTime()) return false;
      if (pendingIds.includes(item.id)) return false; // 不与 pending 重复
      return true;
    });
  }

  function getDueCompletedLightReviews(learningState, now = new Date()) {
    const reviews = Array.isArray(learningState?.lightReviews) ? learningState.lightReviews : [];
    const weak = Array.isArray(learningState?.weakChunks) ? learningState.weakChunks : [];
    return reviews.filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (item.status !== "completed") return false;
      if (!item.dueAt) return false;
      const dueTime = Date.parse(item.dueAt);
      if (Number.isNaN(dueTime)) return false;
      if (dueTime > now.getTime()) return false;
      const chunkId = item.chunkId || item.relatedChunkId;
      if (chunkId && weak.includes(chunkId)) return false; // 已由 active light_review 处理
      return true;
    });
  }

  function buildCompletedRescuePackRec(record) {
    const taskId = record.id;
    const meta = RESCUE_PACK_META[taskId] || {};
    const relatedLessonId = meta.lessonId || record.lessonId || null;
    const relatedChunkId = meta.chunkId || (record.chunkIds?.[0]) || record.chunkId || null;
    const priority = getSchedulePriority(record, 90);
    return {
      id: `recommend_completed_${taskId}`,
      type: "rescue_pack",
      title: meta.title || record.title || "到期强化复习",
      subtitle: meta.subtitle || "到期强化复习",
      reason: "这个强化任务已经到复习时间了，建议再练一次。",
      priority,
      source: "completed_schedule",
      actionLabel: "继续练习",
      targetType: "practice",
      targetId: taskId,
      relatedLessonId,
      relatedChunkId,
      dueAt: record.dueAt || null,
      nextReviewAt: record.nextReviewAt || null,
      scheduleStatus: "due",
      expectedOutcome: "完成后会更新下一次复习时间。",
      // 兼容旧字段
      taskId,
      lessonId: relatedLessonId,
      chunkId: relatedChunkId
    };
  }

  function buildCompletedLightReviewRec(record) {
    const chunkId = record.chunkId || record.relatedChunkId;
    const taskId = record.id || (`light_review_${chunkId}`);
    const isListeningReview = String(chunkId || "").startsWith("listening:");
    // 复用 ReinforcementEngine 的元数据获取 title / lessonId
    const task = window.ReinforcementEngine?.createLightReviewTask?.({ chunkId });
    const priority = getSchedulePriority(record, 70);
    return {
      id: `recommend_completed_${taskId}`,
      type: "light_review",
      title: task?.title || record.title || "到期轻复习",
      subtitle: "到期轻复习",
      reason: "这个表达已经到复习时间了，建议轻量复习一次。",
      priority,
      source: "completed_schedule",
      actionLabel: "开始复习",
      targetType: isListeningReview ? "listening" : "practice",
      targetId: isListeningReview ? chunkId : taskId,
      relatedLessonId: task?.lessonId || record.lessonId || null,
      relatedChunkId: chunkId,
      dueAt: record.dueAt || null,
      nextReviewAt: record.nextReviewAt || null,
      scheduleStatus: "due",
      expectedOutcome: "完成后会更新下一次复习时间。",
      // 兼容旧字段
      taskId,
      lessonId: task?.lessonId || record.lessonId || null,
      chunkId
    };
  }

  // ── weaknesses → 真实推荐 helper ──
  // 读取 learningState.weaknesses 中 status !== "resolved" 的弱点
  // status 缺失视为 active（兼容旧数据）
  function getActiveWeaknesses(learningState) {
    const list = Array.isArray(learningState?.weaknesses) ? learningState.weaknesses : [];
    return list.filter((w) => !w.status || w.status === "active");
  }

  // 根据 weakness.type 生成 pronunciation / vocabulary / grammar 推荐
  // expression 类型不在这里生成，保留给 weakChunks → light_review 逻辑
  function createWeaknessRecommendation(weakness) {
    if (!weakness) return null;
    const type = weakness.type;
    const id = weakness.id;
    const label = weakness.label || id;
    const relatedLessonId = weakness.relatedLessonId || null;
    const relatedChunkId = weakness.relatedChunkId || null;

    if (type === "pronunciation") {
      return {
        id: `pronunciation_${id}`,
        type: "pronunciation",
        title: `${label}专项`,
        subtitle: `练一下 ${label}`,
        reason: `检测到 ${label} 还需要加强。`,
        priority: 60,
        source: "weakness",
        actionLabel: "开始练习",
        targetType: "pronunciation",
        targetId: id,
        relatedLessonId,
        relatedChunkId,
        expectedOutcome: `完成后会帮助你改善 ${label}。`
      };
    }

    if (type === "vocabulary" && false) {
      return {
        id: `vocabulary_${id}`,
        type: "vocabulary",
        title: `${label} 单词复习`,
        subtitle: `复习 ${label} 的意思和用法`,
        reason: `检测到 ${label} 这个词还需要巩固。`,
        priority: 50,
        source: "weakness",
        actionLabel: "开始复习",
        targetType: "vocabulary",
        targetId: id,
        relatedLessonId,
        relatedChunkId,
        expectedOutcome: `完成后会帮助你巩固 ${label} 的理解和使用。`
      };
    }

    if (type === "grammar") {
      return {
        id: `grammar_${id}`,
        type: "grammar",
        title: label,
        subtitle: `练习 ${label} 的表达结构`,
        reason: `检测到 ${label} 这个结构还需要巩固。`,
        priority: 40,
        source: "weakness",
        actionLabel: "开始练习",
        targetType: "grammar",
        targetId: id,
        relatedLessonId,
        relatedChunkId,
        expectedOutcome: `完成后会帮助你更稳定地使用 ${label}。`
      };
    }

    // expression 或未知类型：不生成 typed 推荐
    if (type === "listening") {
      const listeningReason = weakness.targetText
        ? `\u521a\u624d\u8fd9\u53e5\u542c\u8fa8\u51fa\u9519\uff1a${weakness.targetText}`
        : "\u521a\u624d\u7684\u542c\u8fa8\u9898\u7b2c\u4e00\u6b21\u9009\u62e9\u9519\u8bef\uff0c\u5efa\u8bae\u505a\u4e00\u6b21\u542c\u529b\u5f3a\u5316\u3002";
      return {
        id: `listening_${id}`,
        type: "listening",
        title: label || "听辨强化",
        subtitle: "针对刚才听辨容易混淆的内容",
        reason: weakness.targetText
          ? `刚才这句听辨出错：${weakness.targetText}`
          : "刚才的听辨题第一次选择错误，建议做一次听力强化。",
        reason: listeningReason,
        priority: 65,
        source: "weakness",
        actionLabel: "去听力训练",
        targetType: "listening",
        targetId: id,
        relatedLessonId,
        relatedChunkId,
        taskId: weakness.taskId || null,
        targetText: weakness.targetText || null,
        nextReviewAt: weakness.nextReviewAt || null,
        expectedOutcome: "完成后会更新听辨弱点和复习时间。"
      };
    }

    return null;
  }

  function buildVocabularyRecommendationFromSignals(signals) {
    if (!signals || signals.hasVocabularyWork !== true) return null;
    const reason = signals.primaryReason || "none";
    if (!["focus", "due", "new"].includes(reason)) return null;
    const item = Array.isArray(signals.recommendedItems) ? signals.recommendedItems[0] : null;
    const itemKey = Array.isArray(signals.recommendedItemKeys) ? signals.recommendedItemKeys[0] : (item && item.itemKey);
    const targetId = item && (item.text || item.targetId) || (itemKey ? String(itemKey).replace(/^word:/, "") : null);
    if (!targetId) return null;
    const titleByReason = {
      focus: "词汇加强",
      due: "单词复习",
      new: "新词判断"
    };
    return {
      id: `vocabulary_memory_${reason}_${String(itemKey || targetId).replace(/[^a-zA-Z0-9_-]+/g, "_")}`,
      type: "vocabulary",
      title: titleByReason[reason],
      subtitle: targetId,
      reason: reason === "focus" ? "当前有需要加强的单词" : reason === "due" ? "当前有到期复习的单词" : "当前有待判断的新词",
      priority: reason === "focus" ? 75 : reason === "due" ? 65 : 35,
      source: "vocabulary_memory_consumer_projection",
      actionLabel: reason === "new" ? "开始判断" : "开始复习",
      targetType: "vocabulary",
      targetId,
      relatedLessonId: item && item.lessonId || null,
      relatedChunkId: itemKey || null,
      memoryItemKey: itemKey || null,
      expectedOutcome: "完成后会更新正式记忆调度。"
    };
  }

  function getRecommendations(learningState) {
    const state = learningState || window.LearningState?.getLearningState?.() || { pendingRescuePacks: [], weakChunks: [] };
    const pending = Array.isArray(state.pendingRescuePacks) ? state.pendingRescuePacks : [];
    const weak = Array.isArray(state.weakChunks) ? state.weakChunks : [];
    const recs = [];
    const vocabularyRec = buildVocabularyRecommendationFromSignals(
      state.vocabularyRecommendationSignals ||
      (state.vocabularyMemoryProjection && state.vocabularyMemoryProjection.recommendationSignals)
    );
    if (vocabularyRec) recs.push(vocabularyRec);

    // 1) pending rescue_pack（priority 100；最高优先级主推荐；仅 due 的加入推荐）
    // 兼容字符串 id（老数据无 dueAt，视为 due）和对象（读取 dueAt / priority）
    const dueRescuePacks = pending
      .map((task) => (typeof task === "string" ? { id: task } : task))
      .filter((task) => {
        const taskId = task?.id || task?.taskId;
        if (!taskId) return false;
        return isDue(task);
      });
    dueRescuePacks.forEach((task) => recs.push(buildRescuePackRec(task)));
    const hasDueRescuePack = dueRescuePacks.length > 0;

    // 2) due completed rescue_pack（priority 90；到期复习，仅当无 due pending rescue_pack）
    let hasDueCompletedRescuePack = false;
    if (!hasDueRescuePack) {
      const dueCompleted = getDueCompletedRescuePacks(state);
      dueCompleted.forEach((record) => recs.push(buildCompletedRescuePackRec(record)));
      hasDueCompletedRescuePack = dueCompleted.length > 0;
    }

    // 3) active weakChunks light_review（priority 80；仅当无 due pending rescue_pack）
    if (!hasDueRescuePack) {
      weak.forEach((chunkId) => {
        const task = window.ReinforcementEngine?.createLightReviewTask?.({ chunkId });
        if (!task) return;
        if (!isDue(task)) return; // 未到期不加入
        if (recs.some((r) => r.relatedChunkId === chunkId && r.type === "rescue_pack")) return;
        recs.push(buildLightReviewRec(task, chunkId));
      });
    }

    // 4) due completed light_review（priority 70；到期复习，仅当无 due pending rescue_pack）
    let dueCompletedLightCount = 0;
    if (!hasDueRescuePack) {
      const dueCompletedLight = getDueCompletedLightReviews(state);
      dueCompletedLight.forEach((record) => {
        const chunkId = record.chunkId || record.relatedChunkId;
        const taskId = record.id || (`light_review_${chunkId}`);
        // 跳过已生成的同 taskId
        if (recs.some((r) => r.taskId === taskId)) return;
        recs.push(buildCompletedLightReviewRec(record));
        dueCompletedLightCount++;
      });
    }

    // 5) pronunciation / vocabulary / grammar（priority 60/50/40；来自 active weaknesses，仅当无 due pending rescue_pack）
    if (!hasDueRescuePack) {
      const weaknesses = getActiveWeaknesses(state);
      weaknesses.forEach((w) => {
        const rec = createWeaknessRecommendation(w);
        if (rec) recs.push(rec);
      });
    }

    // 6) default（priority 10；仅当无 due pending rescue_pack 且无 weakChunks）
    if (!hasDueRescuePack && weak.length === 0) {
      recs.push(buildDefaultRec());
    }

    // 按 priority 降序稳定排序
    recs.sort((a, b) => b.priority - a.priority);

    // 无弱点场景：无 due rescue_pack、无 due completed rescue_pack、无 weakChunks、
    // 无 due completed light_review、无 active typed weaknesses 时，强制 default 第一
    // 有真实 pronunciation/vocabulary/grammar weaknesses 或到期 completed 记录时，它们排在 default 前面
    if (!hasDueRescuePack && !hasDueCompletedRescuePack && weak.length === 0 && dueCompletedLightCount === 0) {
      const typedWeaknesses = getActiveWeaknesses(state).filter((w) =>
        w.type === "pronunciation" || w.type === "vocabulary" || w.type === "grammar" || w.type === "listening"
      );
      if (!vocabularyRec && typedWeaknesses.length === 0) {
        const defaultIdx = recs.findIndex((r) => r.type === "default");
        if (defaultIdx > 0) {
          const [defaultRec] = recs.splice(defaultIdx, 1);
          recs.unshift(defaultRec);
        }
      }
    }

    return recs;
  }

  function getTopRecommendation(learningState) {
    return getRecommendations(learningState)[0] || null;
  }

  /* Practice Resource Pool Binding v1: data-only, never renders UI. */
  const PRACTICE_RESOURCE_SOURCE_TYPES = ["course_content", "memory_schedule", "curriculum_plan", "recall_network", "weak_chunk", "learning_event"];
  const PRACTICE_RESOURCE_TYPES = ["expression_practice", "word_practice", "grammar_pattern_practice", "scenario_skill_practice", "phoneme_practice", "microtask_skill_practice"];
  const PRACTICE_RESOURCE_TARGET_TYPES = ["expression", "word", "grammar_pattern", "scenario_skill", "phoneme", "microtask_skill"];
  const PRACTICE_TYPES = ["speaking", "listening", "choice", "substitution", "quick_recall", "light_review", "mistake_repair"];
  const PRACTICE_RESOURCE_REASONS = ["weakness_repair", "due_review", "cross_lesson_recall", "same_pattern", "communicative_function_reuse", "scenario_flow_reuse", "politeness_strategy_reuse", "grammar_transformation", "intent_transfer", "high_value_expression", "recent_wrong", "course_related"];
  const DEFAULT_PRACTICE_RESOURCE_BUDGET = { maxResources: 8, maxSpeaking: 3, maxListening: 2, maxChoice: 3, maxLightReview: 3 };

  function normalizeResourceTargetType(type) {
    if (type === "scenario") return "scenario_skill";
    if (type === "listening") return "microtask_skill";
    return PRACTICE_RESOURCE_TARGET_TYPES.includes(type) ? type : "expression";
  }

  function resourceTypeForTarget(type) {
    return {
      expression: "expression_practice",
      word: "word_practice",
      grammar_pattern: "grammar_pattern_practice",
      scenario_skill: "scenario_skill_practice",
      phoneme: "phoneme_practice",
      microtask_skill: "microtask_skill_practice"
    }[type] || "expression_practice";
  }

  function normalizeResourceReason(reason, metadata = {}) {
    if (metadata.recallNetwork) {
      if (PRACTICE_RESOURCE_REASONS.includes(metadata.relationType)) return metadata.relationType;
      return reason === "same_pattern" ? "same_pattern" : "cross_lesson_recall";
    }
    return {
      weak_chunk: "weakness_repair",
      due_review: "due_review",
      recent_wrong: "recent_wrong",
      high_value_expression: "high_value_expression",
      same_pattern: "same_pattern",
      cross_lesson_recall: "cross_lesson_recall",
      scenario_transfer: "cross_lesson_recall"
    }[reason] || (PRACTICE_RESOURCE_REASONS.includes(reason) ? reason : "course_related");
  }

  function chooseResourcePracticeType(targetType, reason, surface) {
    if (reason === "weakness_repair" || reason === "recent_wrong") return "mistake_repair";
    if (reason === "due_review" || surface === "light_review") return "light_review";
    if (reason === "same_pattern" || reason === "grammar_transformation") return "substitution";
    if (targetType === "word") return "choice";
    if (targetType === "phoneme" || targetType === "microtask_skill") return "listening";
    if (targetType === "scenario_skill") return "speaking";
    if (reason === "cross_lesson_recall") return "quick_recall";
    return "speaking";
  }

  function createPracticeResource(spec = {}) {
    if (!spec.id || !spec.targetId) return null;
    const targetType = normalizeResourceTargetType(spec.targetType);
    const reason = normalizeResourceReason(spec.reason, spec.metadata);
    const suggestedPracticeType = PRACTICE_TYPES.includes(spec.suggestedPracticeType)
      ? spec.suggestedPracticeType
      : chooseResourcePracticeType(targetType, reason, spec.suggestedSurface);
    return {
      id: spec.id,
      sourceType: PRACTICE_RESOURCE_SOURCE_TYPES.includes(spec.sourceType) ? spec.sourceType : "course_content",
      sourceId: spec.sourceId || spec.id,
      resourceType: resourceTypeForTarget(targetType),
      targetType,
      targetId: spec.targetId,
      lessonId: spec.lessonId || null,
      seriesId: spec.seriesId || null,
      scenarioId: spec.scenarioId || null,
      priority: Number.isFinite(spec.priority) ? spec.priority : 0,
      reason,
      suggestedPracticeType,
      difficultyWeight: Number.isFinite(spec.difficultyWeight) ? spec.difficultyWeight : 0.5,
      metadata: spec.metadata || null
    };
  }

  function resourceFromCandidate(candidate) {
    const metadata = candidate.metadata || {};
    return createPracticeResource({
      id: "practice-resource-memory-" + candidate.id,
      sourceType: metadata.recallNetwork ? "recall_network" : candidate.sourceType === "learning_event" ? "learning_event" : "memory_schedule",
      sourceId: candidate.id,
      targetType: candidate.targetType,
      targetId: candidate.targetId || candidate.weakChunkId || candidate.expressionId,
      lessonId: candidate.lessonId,
      seriesId: candidate.seriesId,
      scenarioId: candidate.scenarioId,
      priority: candidate.priority,
      reason: candidate.reason,
      suggestedSurface: candidate.suggestedSurface,
      difficultyWeight: candidate.difficultyWeight,
      metadata: { ...metadata, memoryCandidateId: candidate.id }
    });
  }

  function resourcesFromCourseDomain(domain, lessonId, seriesId) {
    if (!domain) return [];
    const lesson = lessonId ? domain.getLesson?.(lessonId) : null;
    const expressionIds = new Set(lesson?.coreExpressionIds || []);
    if (seriesId) domain.getExpressionsBySeries?.(seriesId).forEach((item) => expressionIds.add(item.expressionId));
    const resources = [];
    expressionIds.forEach((targetId) => resources.push(createPracticeResource({
      id: "practice-resource-content-expression-" + targetId, sourceType: "course_content", sourceId: targetId,
      targetType: "expression", targetId, lessonId, seriesId, scenarioId: lesson?.scenarioId,
      priority: 45, reason: "high_value_expression", suggestedPracticeType: "speaking", difficultyWeight: 0.4
    })));
    (lesson?.wordIds || []).forEach((targetId) => resources.push(createPracticeResource({
      id: "practice-resource-content-word-" + targetId, sourceType: "course_content", sourceId: targetId,
      targetType: "word", targetId, lessonId, seriesId, scenarioId: lesson?.scenarioId,
      priority: 35, reason: "course_related", suggestedPracticeType: "choice", difficultyWeight: 0.3
    })));
    const links = lessonId ? domain.getRecallLinksForLesson?.(lessonId) : domain.getRecallLinksForSeries?.(seriesId);
    (links?.nodes || []).filter((node) => ["grammar_pattern", "scenario_skill"].includes(node.nodeType)).forEach((node) => {
      resources.push(createPracticeResource({
        id: "practice-resource-content-" + node.nodeId, sourceType: "course_content", sourceId: node.nodeId,
        targetType: node.nodeType, targetId: node.targetId, lessonId,
        seriesId: node.relatedSeriesIds?.[0] || seriesId, scenarioId: lesson?.scenarioId,
        priority: node.nodeType === "scenario_skill" ? 50 : 40, reason: "course_related",
        suggestedPracticeType: node.nodeType === "grammar_pattern" ? "substitution" : "speaking",
        difficultyWeight: 0.4
      }));
    });
    return resources.filter(Boolean);
  }

  function resourcesFromRecallDomain(domain, lessonId, seriesId) {
    const links = lessonId ? domain?.getRecallLinksForLesson?.(lessonId) : domain?.getRecallLinksForSeries?.(seriesId);
    const nodes = new Map((links?.nodes || []).map((node) => [node.nodeId, node]));
    return (links?.edges || []).map((edge) => {
      const node = nodes.get(edge.toNodeId);
      if (!node) return null;
      const reason = PRACTICE_RESOURCE_REASONS.includes(edge.relationType)
        ? edge.relationType : edge.reason === "same_pattern" ? "same_pattern" : "cross_lesson_recall";
      return createPracticeResource({
        id: "practice-resource-recall-" + edge.edgeId, sourceType: "recall_network", sourceId: edge.edgeId,
        targetType: node.nodeType, targetId: node.targetId, lessonId: edge.targetLessonId,
        seriesId: node.relatedSeriesIds?.[0] || seriesId, priority: 55 + Math.round(edge.strength * 10),
        reason, difficultyWeight: Math.max(0.2, 1 - edge.strength),
        metadata: { recallNetwork: true, relationType: edge.relationType, recallEdgeId: edge.edgeId }
      });
    }).filter(Boolean);
  }

  function dedupeAndBudgetResources(resources, budget) {
    const deduped = new Map();
    resources.filter(Boolean).forEach((resource) => {
      const key = resource.targetId + "::" + resource.resourceType + "::" + resource.suggestedPracticeType;
      const current = deduped.get(key);
      if (!current || resource.priority > current.priority) deduped.set(key, resource);
    });
    const sorted = Array.from(deduped.values()).sort((a, b) => b.priority - a.priority);
    const counts = { speaking: 0, listening: 0, choice: 0, light_review: 0 };
    const limits = { speaking: budget.maxSpeaking, listening: budget.maxListening, choice: budget.maxChoice, light_review: budget.maxLightReview };
    const selected = [];
    for (const resource of sorted) {
      if (selected.length >= budget.maxResources) break;
      const type = resource.suggestedPracticeType;
      if (type in limits && counts[type] >= limits[type]) continue;
      selected.push(resource);
      if (type in counts) counts[type]++;
    }
    return selected;
  }

  function getPracticeResourcePool(learningState, options = {}) {
    const state = learningState || window.LearningState?.getLearningState?.() || {};
    const domain = options.domain || window.CourseContentDomain;
    const reinforcement = options.reinforcementEngine || window.ReinforcementEngine;
    const lessonId = options.lessonId || state.currentLessonId || null;
    const lesson = lessonId ? domain?.getLesson?.(lessonId) : null;
    const seriesId = options.seriesId || lesson?.seriesId || null;
    const scenarioId = options.scenarioId || lesson?.scenarioId || null;
    const requestedBudget = { ...DEFAULT_PRACTICE_RESOURCE_BUDGET, ...(options.budget || {}) };
    const budget = {
      maxResources: Math.max(0, Math.min(8, Number(options.maxResources ?? requestedBudget.maxResources) || 0)),
      maxSpeaking: Math.max(0, Math.min(3, Number(requestedBudget.maxSpeaking) || 0)),
      maxListening: Math.max(0, Math.min(2, Number(requestedBudget.maxListening) || 0)),
      maxChoice: Math.max(0, Math.min(3, Number(requestedBudget.maxChoice) || 0)),
      maxLightReview: Math.max(0, Math.min(3, Number(requestedBudget.maxLightReview) || 0))
    };
    let resources = (state.weakChunks || []).map((chunkId) => createPracticeResource({
      id: "practice-resource-weak-" + chunkId, sourceType: "weak_chunk", sourceId: chunkId,
      targetType: String(chunkId).startsWith("listening:") ? "microtask_skill" : "expression",
      targetId: chunkId, priority: 100, reason: "weakness_repair",
      suggestedPracticeType: String(chunkId).startsWith("listening:") ? "listening" : "mistake_repair",
      difficultyWeight: 0.8, metadata: { fallbackTarget: true }
    }));
    let schedule = null;
    if (options.includeMemorySchedule !== false && reinforcement?.getMemorySchedule) {
      schedule = reinforcement.getMemorySchedule(state, { domain, now: options.now, budget: options.scheduleBudget, vocabularyMemoryProjection: options.vocabularyMemoryProjection || state.vocabularyMemoryProjection });
      resources = resources.concat((schedule.candidates || []).map(resourceFromCandidate));
    }
    if (options.includeCurriculumPlan !== false && reinforcement?.getCurriculumAwareReinforcementPlan) {
      const plan = reinforcement.getCurriculumAwareReinforcementPlan(state, {
        lessonId, seriesId, scenarioId, coreExpressionIds: lesson?.coreExpressionIds || [],
        taskTypes: domain?.getTasksByLesson?.(lessonId).map((task) => task.taskType) || []
      }, { domain, now: options.now, scheduleBudget: options.scheduleBudget });
      resources = resources.concat((plan.enhancements || []).map((item) => createPracticeResource({
        id: "practice-resource-curriculum-" + item.id, sourceType: "curriculum_plan", sourceId: item.id,
        targetType: item.strategy === "scenario_substitution" ? "scenario_skill" : "expression",
        targetId: item.suggestedChange?.targetId, lessonId, seriesId, scenarioId, priority: item.priority,
        reason: item.reason, suggestedPracticeType: item.strategy === "scenario_substitution" ? "substitution" : "quick_recall",
        metadata: { curriculumStrategy: item.strategy, recallNetwork: item.metadata?.fromRecallNetwork === true }
      })));
    }
    if (options.includeRecall !== false) resources = resources.concat(resourcesFromRecallDomain(domain, lessonId, seriesId));
    if (options.includeCourseContent !== false) resources = resources.concat(resourcesFromCourseDomain(domain, lessonId, seriesId));
    const selected = dedupeAndBudgetResources(resources, budget);
    return {
      resources: selected,
      budget,
      summary: {
        totalResources: selected.length,
        weaknessCount: selected.filter((item) => item.sourceType === "weak_chunk" || item.reason === "weakness_repair").length,
        dueReviewCount: selected.filter((item) => item.reason === "due_review").length,
        recallCount: selected.filter((item) => item.sourceType === "recall_network" || item.reason === "cross_lesson_recall").length,
        courseRelatedCount: selected.filter((item) => item.sourceType === "course_content" || item.reason === "course_related").length,
        highPriorityCount: selected.filter((item) => item.priority >= 80).length
      },
      sourceScheduleSummary: schedule?.summary || null
    };
  }

  function getLearnerModelEngine() {
    if (typeof window !== "undefined" && window.LearnerModelEngine) return window.LearnerModelEngine;
    if (typeof require === "function") {
      try { return require("./learner-model-engine.js"); } catch (e) { return null; }
    }
    return null;
  }

  function inferResourceDimension(resource) {
    if (!resource) return "expression";
    if (resource.targetType === "microtask_skill" || resource.suggestedPracticeType === "listening" || String(resource.targetId || "").startsWith("listening:")) return "listening";
    if (resource.targetType === "word") return "vocabulary";
    if (resource.targetType === "grammar_pattern") return "grammar";
    if (resource.targetType === "phoneme") return "pronunciation";
    if (resource.suggestedPracticeType === "speaking" || resource.targetType === "scenario_skill") return "speaking";
    return "expression";
  }

  function explainPracticeResource(resource, focus) {
    if (focus && focus.reasonCodes && focus.reasonCodes.indexOf("active_weakness") !== -1) {
      return "针对当前薄弱点安排这组练习";
    }
    if (focus && focus.reasonCodes && focus.reasonCodes.indexOf("recent_error_evidence") !== -1) {
      return "根据最近错误记录安排巩固练习";
    }
    if (resource.reason === "due_review") return "根据到期复习安排这组练习";
    if (resource.reason === "cross_lesson_recall") return "用于把旧表达迁移到新场景";
    return "根据当前学习路径安排练习";
  }

  function getAdaptivePracticePlan(learningState, options = {}) {
    const state = learningState || window.LearningState?.getLearningState?.() || {};
    const learnerModel = options.learnerModelSnapshot ||
      getLearnerModelEngine()?.createLearnerModelSnapshot?.(state, { now: options.now }) ||
      { recommendedFocus: [] };
    const focusByDimension = {};
    (learnerModel.recommendedFocus || []).forEach((focus) => { focusByDimension[focus.dimension] = focus; });
    const pool = getPracticeResourcePool(state, options);
    const resources = (pool.resources || []).map((resource) => {
      const dimension = inferResourceDimension(resource);
      const focus = focusByDimension[dimension] || null;
      return {
        ...resource,
        learnerFocusDimension: dimension,
        learnerRiskLevel: focus ? focus.riskLevel : "low",
        diagnosticReason: focus ? focus.reasonCodes.slice() : [resource.reason],
        recommendationExplanation: explainPracticeResource(resource, focus),
        sourceModelVersion: "learning_intelligence_core_v1",
        safety: {
          planningOnly: true,
          writesFormalResult: false,
          createsNewScoreAccount: false
        }
      };
    }).sort((a, b) => {
      const focusA = focusByDimension[a.learnerFocusDimension]?.priority || 0;
      const focusB = focusByDimension[b.learnerFocusDimension]?.priority || 0;
      return (focusB + b.priority) - (focusA + a.priority);
    });
    return {
      modelVersion: "learning_intelligence_core_v1",
      generatedAt: (options.now instanceof Date ? options.now : new Date()).toISOString(),
      learnerFocus: (learnerModel.recommendedFocus || []).map((item) => ({ ...item })),
      resources,
      summary: {
        ...pool.summary,
        learnerFocusCount: (learnerModel.recommendedFocus || []).length,
        highRiskResourceCount: resources.filter((item) => item.learnerRiskLevel === "high").length
      },
      safety: {
        readOnlyPlan: true,
        writesFormalResult: false,
        mutatesLearningState: false
      }
    };
  }

  window.PracticeEngine = {
    startPractice, getCurrentStep, submitStep, advance, complete, getRecommendations, getTopRecommendation,
    getPracticeResourcePool, getAdaptivePracticePlan, createPracticeResource, DEFAULT_PRACTICE_RESOURCE_BUDGET,
    PRACTICE_RESOURCE_SOURCE_TYPES, PRACTICE_RESOURCE_TYPES, PRACTICE_RESOURCE_TARGET_TYPES,
    PRACTICE_TYPES, PRACTICE_RESOURCE_REASONS
  };
})();
