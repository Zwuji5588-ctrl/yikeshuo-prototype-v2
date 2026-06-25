(function () {
  const lessonId = "pre-a1-001";
  const stepList = [
    { id: "warmup", title: "热身引入", body: "你可能已经听过 Hello。\n今天不只是认识它，而是把它变成一句真正能开口用的话。", action: "准备好了" },
    { id: "goal_scene", title: "本课目标 + 场景输入", body: "学完这节课，你可以用英语打招呼，并介绍自己是谁。\nA: Hello.\nB: Hello, I'm Zhang.", action: "开始学" },
    { id: "chunk_breakdown", title: "核心表达 + 表达块拆解", body: "Hello = 打招呼\nI'm... = 介绍自己\n合在一起：\nHello, I'm Zhang.", action: "明白了" },
    { id: "shadowing", title: "跟读成句", body: "跟着读：\nHello, I'm Zhang.", action: "完成跟读", inputType: "record" },
    { id: "substitution", title: "替换练习", body: "换个名字试试：\nHello, I'm Li.", action: "完成替换", inputType: "name" },
    { id: "scene_output", title: "主动回忆 + 场景输出", body: "有人向你打招呼：\nHello.\n你怎么回应？", action: "提交回答", inputType: "text" },
    { id: "settlement", title: "反馈强化 + 完成结算", body: "✓ 你已经可以用英语完成第一次自我介绍\n你完成了：\nHello\nI'm...\n本课表达已加入复习计划。", action: "完成课程" }
  ];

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
    state = freshState(id || lessonId);
    return getCurrentStep();
  }

  function ensureState() {
    if (!state) startLesson(lessonId);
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

    const step = stepList[current.stepIndex] || stepList[stepList.length - 1];
    return {
      ...step,
      index: current.stepIndex,
      total: stepList.length,
      lesson: current.lesson,
      assessment: current.lastAssessment,
      selectedName: current.selectedName
    };
  }

  function submitStep(stepId, payload = {}) {
    const current = ensureState();
    const step = stepList.find((item) => item.id === stepId) || getCurrentStep();
    const result = { passed: true, canAdvance: true };

    if (payload.usedHint) current.usedHintsCount += 1;

    if (step.id === "shadowing") {
      if (payload.skipped) {
        current.skippedSteps.push(step.id);
        current.stepResults[step.id] = { status: "skipped" };
      } else {
        const mockText = payload.mockRecognizedText || payload.userInputText || "Hello, I'm Zhang.";
        const ok = /hello/i.test(mockText) && /\b(i\s*'?m|i\s+am)\b/i.test(mockText);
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
      const assessment = window.AssessmentEngine.evaluate({
        expectedChunks: ["chunk_hello", "chunk_im"],
        expectedExpression: "Hello, I'm Zhang.",
        userInputText: payload.userInputText,
        stepId: "scene_output"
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
    if (!current.lesson?.placeholder) current.stepIndex = Math.min(current.stepIndex + 1, stepList.length - 1);
    return getCurrentStep();
  }

  function complete() {
    const current = ensureState();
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
        nextRecommendationSignal: null
      };
      return current.result;
    }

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

    const weakChunks = assessment?.weakChunks || (status === "failed" ? ["chunk_hello", "chunk_im"] : []);
    const needsRescuePack = status === "partial" && weakChunks.includes("chunk_im");
    current.result = {
      lessonId: current.lessonId,
      cefrLevel: current.lesson?.cefrLevel || "Pre-A1",
      completionStatus: status,
      coreChunkIds: ["chunk_hello", "chunk_im"],
      weakChunks,
      skippedSteps: [...new Set(current.skippedSteps)],
      usedHintsCount: current.usedHintsCount,
      needsReview: status !== "failed",
      needsRescuePack,
      assessment,
      nextRecommendationSignal: needsRescuePack ? {
        type: "rescue_pack",
        reason: "chunk_im_missing",
        targetPracticeId: "rescue_pack_pre_a1_001_im",
        targetChunkIds: ["chunk_im"],
        priority: "high",
        blockedBy: { type: "practice_required", practiceId: "rescue_pack_pre_a1_001_im" }
      } : {
        type: status === "failed" ? "retry_lesson" : "new_content",
        reason: status === "failed" ? "active_output_failed" : "core_passed",
        targetLessonId: status === "failed" ? "pre-a1-001" : "pre-a1-002",
        targetChunkIds: status === "failed" ? ["chunk_hello", "chunk_im"] : [],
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
