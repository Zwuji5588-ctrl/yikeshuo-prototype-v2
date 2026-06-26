(function () {
  const defaultLessonId = "pre-a1-001";
  const lessonSteps = {
    "pre-a1-001": [
      { id: "warmup", title: "热身引入", body: "你可能已经听过 Hello。\n今天不只是认识它，而是把它变成一句真正能开口用的话。", action: "准备好了" },
      { id: "goal_scene", title: "本课目标 + 场景输入", body: "学完这节课，你可以用英语打招呼，并介绍自己是谁。\nA: Hello.\nB: Hello, I'm Zhang.", action: "开始学" },
      { id: "chunk_breakdown", title: "核心表达 + 表达块拆解", body: "Hello = 打招呼\nI'm... = 介绍自己\n合在一起：\nHello, I'm Zhang.", action: "明白了" },
      { id: "shadowing", title: "跟读成句", body: "跟着读：\nHello, I'm Zhang.", action: "完成跟读", inputType: "record" },
      { id: "substitution", title: "替换练习", body: "换个名字试试：\nHello, I'm Li.", action: "完成替换", inputType: "name" },
      { id: "scene_output", title: "主动回忆 + 场景输出", body: "有人向你打招呼：\nHello.\n你怎么回应？", action: "提交回答", inputType: "text" },
      { id: "settlement", title: "反馈强化 + 完成结算", body: "✓ 你已经可以用英语完成第一次自我介绍\n你完成了：\nHello\nI'm...\n本课表达已加入复习计划。", action: "完成课程" }
    ],
    "pre-a1-002": [
      { id: "warmup", title: "Warm up", body: "听到别人说 \"I'm Zhang\"，你可以怎么回应？\n选一个你觉得最合适的回应。", action: "准备好了" },
      { id: "goal_scene", title: "Goal", body: "A: Hello, I'm Zhang.\nB: Nice to meet you.\n目标：听到别人介绍自己后，用英语礼貌回应。", action: "开始学" },
      { id: "chunk_breakdown", title: "Chunks", body: "核心表达：Nice to meet you.\n中文：很高兴认识你\nNice / 友好、礼貌\nmeet you / 认识你\n完整句：Nice to meet you.", action: "明白了" },
      { id: "shadowing", title: "Repeat", body: "1. Nice\n2. meet you\n3. Nice to meet you.\n先分开跟读，再合成一句。", action: "完成跟读", inputType: "record" },
      { id: "substitution", title: "Practice", body: "A: Hello, I'm Zhang.\nB: Nice to meet you.\n听到别人介绍自己后，可以这样礼貌回应。", action: "完成练习" },
      { id: "scene_output", title: "Output", body: "A: Hello, I'm Zhang.\nB: ________\n请回应对方的介绍。", action: "提交回答", inputType: "text" },
      { id: "settlement", title: "Result", body: "反馈强化 + 完成结算", action: "完成课程" }
    ],
    "pre-a1-003": [
      { id: "warmup", title: "Warm up", body: "你想说“我喜欢咖啡”，应该怎么说？\n选一个你觉得最合适的表达。", action: "准备好了" },
      { id: "goal_scene", title: "Goal", body: "A: What do you like?\nB: I like coffee.\n目标：学会用 I like... 表达自己喜欢的东西。", action: "开始学" },
      { id: "chunk_breakdown", title: "Chunks", body: "核心表达：I like coffee.\n中文：我喜欢咖啡。\nI / 我\nlike / 喜欢\ncoffee / 咖啡\n完整句：I like coffee.", action: "明白了" },
      { id: "shadowing", title: "Repeat", body: "1. I\n2. like\n3. coffee\n4. I like coffee.\n先分开跟读，再合成一句。", action: "完成跟读", inputType: "record" },
      { id: "substitution", title: "Practice", body: "I like tea.\nI like music.\nI like English.\n用 I like... 说说你喜欢的东西。", action: "完成练习" },
      { id: "scene_output", title: "Output", body: "A: What do you like?\nB: ________\n请用 I like... 回答。", action: "提交回答", inputType: "text" },
      { id: "settlement", title: "Result", body: "反馈强化 + 完成结算", action: "完成课程" }
    ],
    "pre-a1-004": [
      { id: "warmup", title: "Warm up", body: "你想说“我想要咖啡”，应该怎么说？\n选一个你觉得最合适的表达。", action: "准备好了" },
      { id: "goal_scene", title: "Goal", body: "A: What do you want?\nB: I want coffee.\n目标：学会表达自己想要的东西。", action: "开始学" },
      { id: "chunk_breakdown", title: "Chunks", body: "核心表达：I want coffee.\n中文：我想要咖啡。\nI / 我\nwant / 想要\ncoffee / 咖啡\n完整句：I want coffee.", action: "明白了" },
      { id: "shadowing", title: "Repeat", body: "1. I\n2. want\n3. coffee\n4. I want coffee.\n先分开跟读，再合成一句。", action: "完成跟读", inputType: "record" },
      { id: "substitution", title: "Practice", body: "I want tea.\nI want water.\nI want milk.\n用 I want... 说说你想要的东西。", action: "完成练习" },
      { id: "scene_output", title: "Output", body: "A: What do you want?\nB: ________\n请用 I want... 回答。", action: "提交回答", inputType: "text" },
      { id: "settlement", title: "Result", body: "反馈强化 + 完成结算", action: "完成课程" }
    ],
    "pre-a1-005": [
      { id: "warmup", title: "Warm up", body: "别人把东西递给你，你想说“谢谢你”，应该怎么说？\n选一个你觉得最合适的表达。", action: "准备好了" },
      { id: "goal_scene", title: "Goal", body: "A: Here you are.\nB: Thank you.\n目标：学会表达感谢。", action: "开始学" },
      { id: "chunk_breakdown", title: "Chunks", body: "核心表达：Thank you.\n中文：谢谢你\nThank / 感谢\nyou / 你\n完整句：Thank you.", action: "明白了" },
      { id: "shadowing", title: "Repeat", body: "1. Thank\n2. you\n3. Thank you.\n先分开跟读，再合成一句。", action: "完成跟读", inputType: "record" },
      { id: "substitution", title: "Practice", body: "Thank you.\nThanks.\nThank you very much.\n用不同方式表达感谢。", action: "完成练习" },
      { id: "scene_output", title: "Output", body: "A: Here you are.\nB: ________\n请用 Thank you 回答。", action: "提交回答", inputType: "text" },
      { id: "settlement", title: "Result", body: "反馈强化 + 完成结算", action: "完成课程" }
    ]
  };

  function getStepList(id) {
    return lessonSteps[id] || lessonSteps[defaultLessonId];
  }

  let state = null;

  function freshState(id) {
    const lesson = window.MvpLearningData?.getLesson(id);
    return {
      lessonId: id,
      lesson,
      stepIndex: 0,
      selectedName: "Zhang",
      stepResults: {},
      skippedSteps: [],
      usedHintsCount: 0,
      sceneAttemptCount: 0,
      lastAssessment: null,
      result: null
    };
  }

  function startLesson(id) {
    state = freshState(id || defaultLessonId);
    return getCurrentStep();
  }

  function ensureState() {
    if (!state) startLesson(defaultLessonId);
    return state;
  }

  function getCurrentStep() {
    const current = ensureState();
    if (current.lesson?.placeholder) {
      return {
        id: "placeholder",
        title: current.lesson.title,
        body: "下一课已被阶段引擎推荐，但 MVP 阶段只占位，不展开完整课程。",
        action: "回到首页",
        index: 0,
        total: 1,
        lesson: current.lesson,
        placeholder: true
      };
    }

    const steps = getStepList(current.lessonId);
    const step = steps[current.stepIndex] || steps[steps.length - 1];
    return {
      ...step,
      index: current.stepIndex,
      total: steps.length,
      lesson: current.lesson,
      assessment: current.lastAssessment,
      selectedName: current.selectedName
    };
  }

  function submitStep(stepId, payload = {}) {
    const current = ensureState();
    const steps = getStepList(current.lessonId);
    const step = steps.find((item) => item.id === stepId) || getCurrentStep();
    const result = { passed: true, canAdvance: true };

    if (payload.usedHint) current.usedHintsCount += 1;

    if (step.id === "shadowing") {
      if (payload.skipped) {
        current.skippedSteps.push(step.id);
        current.stepResults[step.id] = { status: "skipped" };
      } else {
        const mockText = payload.mockRecognizedText || payload.userInputText || (current.lessonId === "pre-a1-002" ? "Nice to meet you." : current.lessonId === "pre-a1-003" ? "I like coffee." : current.lessonId === "pre-a1-004" ? "I want coffee." : current.lessonId === "pre-a1-005" ? "Thank you." : "Hello, I'm Zhang.");
        let ok;
        if (current.lessonId === "pre-a1-002") {
          ok = /nice/i.test(mockText) && /meet/i.test(mockText);
        } else if (current.lessonId === "pre-a1-003") {
          ok = /\blike\b/i.test(mockText);
        } else if (current.lessonId === "pre-a1-004") {
          ok = /\bwant\b/i.test(mockText);
        } else if (current.lessonId === "pre-a1-005") {
          ok = /\bthank\b/i.test(mockText) && /\byou\b/i.test(mockText);
        } else {
          ok = /hello/i.test(mockText) && /\b(i\s*'?m|i\s+am)\b/i.test(mockText);
        }
        current.stepResults[step.id] = { status: ok ? "passed" : "partial", mockRecognizedText: mockText };
      }
      return { ...result, stepResult: current.stepResults[step.id] };
    }

    if (step.id === "substitution") {
      if (payload.skipped) {
        current.skippedSteps.push(step.id);
        current.stepResults[step.id] = { status: "skipped" };
      } else {
        current.selectedName = payload.name || "Li";
        current.stepResults[step.id] = { status: "passed", name: current.selectedName };
      }
      return { ...result, stepResult: current.stepResults[step.id] };
    }

    if (step.id === "scene_output") {
      current.sceneAttemptCount += 1;
      const coreChunkIds = current.lesson?.coreChunkIds || ["chunk_hello", "chunk_im"];
      const expectedExpression = current.lesson?.coreExpression || "Hello, I'm Zhang.";
      const assessment = window.AssessmentEngine.evaluate({
        expectedChunks: coreChunkIds,
        expectedExpression,
        userInputText: payload.userInputText,
        stepId: "scene_output",
        lessonId: current.lessonId
      });
      current.lastAssessment = assessment;
      current.stepResults[step.id] = {
        status: assessment.recallPassed ? "passed" : "partial",
        userInputText: payload.userInputText || "",
        assessment
      };
      return {
        ...result,
        passed: assessment.recallPassed,
        canRetry: !assessment.recallPassed && current.sceneAttemptCount < 3,
        assessment,
        stepResult: current.stepResults[step.id]
      };
    }

    current.stepResults[step.id] = { status: "passed" };
    return { ...result, stepResult: current.stepResults[step.id] };
  }

  function advance() {
    const current = ensureState();
    if (!current.lesson?.placeholder) {
      const steps = getStepList(current.lessonId);
      current.stepIndex = Math.min(current.stepIndex + 1, steps.length - 1);
    }
    return getCurrentStep();
  }

  function complete() {
    const current = ensureState();
    const completedAt = new Date().toISOString();
    if (current.lesson?.placeholder) {
      current.result = {
        lessonId: current.lessonId,
        cefrLevel: current.lesson?.cefrLevel || "Pre-A1",
        completionStatus: "placeholder",
        coreChunkIds: [],
        weakChunks: [],
        skippedSteps: [],
        usedHintsCount: 0,
        needsReview: false,
        needsRescuePack: false,
        nextRecommendationSignal: null,
        // 标准化字段
        status: "placeholder",
        completedAt,
        assessmentResult: null,
        statePatch: {
          completedLessonId: null,
          lessonResult: { lessonId: current.lessonId, status: "placeholder", score: 0, mastery: 0, completedAt },
          weakChunks: [],
          pendingRescuePack: null
        }
      };
      return current.result;
    }

    const coreChunkIds = current.lesson?.coreChunkIds || ["chunk_hello", "chunk_im"];
    const nextLessonId = current.lesson?.nextLessonId || "pre-a1-002";
    const rescuePackId = current.lessonId === "pre-a1-002" ? "rescue_pack_pre_a1_002_nice_to_meet_you" : current.lessonId === "pre-a1-003" ? "rescue_pack_pre_a1_003_i_like" : current.lessonId === "pre-a1-004" ? "rescue_pack_pre_a1_004_i_want" : current.lessonId === "pre-a1-005" ? "rescue_pack_pre_a1_005_thank_you" : "rescue_pack_pre_a1_001_im";
    const rescueChunkId = current.lessonId === "pre-a1-002" ? "chunk_nice_to_meet_you" : current.lessonId === "pre-a1-003" ? "chunk_i_like" : current.lessonId === "pre-a1-004" ? "chunk_i_want" : current.lessonId === "pre-a1-005" ? "chunk_thank_you" : "chunk_im";

    const scene = current.stepResults.scene_output;
    const assessment = scene?.assessment || current.lastAssessment;
    let status = "failed";
    if (assessment?.recallPassed) {
      status = current.skippedSteps.includes("substitution") || current.usedHintsCount >= 2 ? "partial" : "passed";
      if (status === "passed" && current.stepResults.shadowing?.status === "passed" && current.stepResults.substitution?.status === "passed" && current.usedHintsCount === 0) {
        status = "mastered";
      }
    } else if (assessment && assessment.coreChunkCoverage > 0) {
      status = "partial";
    }

    const weakChunks = assessment?.weakChunks || (status === "failed" ? coreChunkIds : []);
    const needsRescuePack = status === "partial" && weakChunks.includes(rescueChunkId);
    // 结构化评测字段（与 completionStatus / nextRecommendationSignal 共存，不破坏老代码）
    // status 取值：mastered / passed / partial / failed；由 AssessmentEngine 统一构造
    const structured = window.AssessmentEngine?.buildStructuredFields?.(
      current.lessonId,
      status,
      weakChunks,
      assessment?.feedbackText
    ) || {};
    const score = structured.score ?? 0;
    const mastery = structured.mastery ?? 0;
    const isPass = status === "mastered" || status === "passed";
    const finalTargetLessonId = structured.targetLessonId ?? (status === "failed" ? current.lessonId : nextLessonId);
    const finalTargetPracticeId = structured.targetPracticeId ?? (needsRescuePack ? rescuePackId : null);

    // statePatch：只描述该如何更新 learningState，不直接写状态
    // passed/mastered → 完成 lesson + 清弱点；partial/failed → 不完成 lesson + 建议强化
    const statePatch = {
      completedLessonId: isPass ? current.lessonId : null,
      lessonResult: {
        lessonId: current.lessonId,
        status,
        score,
        mastery,
        completedAt
      },
      weakChunks: isPass ? [] : [...weakChunks],
      pendingRescuePack: isPass ? null : (finalTargetPracticeId || rescuePackId)
    };

    current.result = {
      lessonId: current.lessonId,
      cefrLevel: current.lesson?.cefrLevel || "Pre-A1",
      completionStatus: status,
      coreChunkIds,
      weakChunks,
      skippedSteps: [...new Set(current.skippedSteps)],
      usedHintsCount: current.usedHintsCount,
      needsReview: status !== "failed",
      needsRescuePack,
      assessment,
      // ── 新增结构化字段（老代码读 completionStatus / nextRecommendationSignal 仍可用）──
      status,
      score,
      mastery,
      feedback: structured.feedback || null,
      nextAction: structured.nextAction || (status === "failed" ? "go_rescue_pack" : "go_next_lesson"),
      targetLessonId: finalTargetLessonId,
      targetPracticeId: finalTargetPracticeId,
      // ── 标准化字段：完成时间 / 原始评测结果 / 状态补丁 ──
      completedAt,
      assessmentResult: assessment || null,
      statePatch,
      nextRecommendationSignal: needsRescuePack ? {
        type: "rescue_pack",
        reason: `${rescueChunkId}_missing`,
        targetPracticeId: rescuePackId,
        targetChunkIds: [rescueChunkId],
        priority: "high",
        blockedBy: { type: "practice_required", practiceId: rescuePackId }
      } : {
        type: status === "failed" ? "retry_lesson" : "new_content",
        reason: status === "failed" ? "active_output_failed" : "core_passed",
        targetLessonId: status === "failed" ? current.lessonId : nextLessonId,
        targetChunkIds: status === "failed" ? coreChunkIds : [],
        priority: status === "failed" ? "high" : "medium",
        blockedBy: null
      }
    };
    return current.result;
  }

  function getResult() {
    return ensureState().result;
  }

  window.CourseEngine = { startLesson, getCurrentStep, submitStep, advance, complete, getResult };
})();
