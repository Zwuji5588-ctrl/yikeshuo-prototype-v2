(function () {
  const storeKey = "yks_mvp_stage";
  const defaultState = () => ({ currentStage: "Pre-A1", lessonResults: {}, practiceResults: {}, lastRecommendation: null });
  const read = () => ({ ...defaultState(), ...(window.STORE?.getJSON?.(storeKey) || {}) });
  const write = (state) => window.STORE?.setJSON?.(storeKey, state);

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

  // Page consumers use LearningState as the current source of truth.
  function recommendFromLearningState(learningState) {
    const state = learningState || window.LearningState?.getLearningState?.() || {};
    const recommendation = getNextRecommendation(state);
    if (recommendation.type !== "review_needed") return recommendation;
    const practice = window.PracticeEngine?.getTopRecommendation?.(state);
    if (!practice || practice.type === "default") return recommendation;
    return {
      ...recommendation,
      type: "practice",
      practiceId: practice.taskId || practice.targetId || practice.id,
      taskId: practice.taskId || practice.targetId || practice.id,
      task: practice,
      practiceType: practice.type
    };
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

  // ── 阶段推进 MVP：基于 LearningState 的阶段/单元/进度/推荐 ──
  // 这些方法是 learningState 的纯函数，不读写 yks_mvp_stage 老存储，不影响老推荐流程。
  // Pre-A1 阶段课程（pre-a1-006 是 placeholder，不计入完成度）
  function getCourseContentDomain() {
    if (typeof window !== "undefined" && window.CourseContentDomain) return window.CourseContentDomain;
    if (typeof require === "function") {
      try {
        return require("../domain/course-content/course-content-domain.js");
      } catch (e) {
        try {
          if (typeof process !== "undefined" && process.cwd) {
            return require(process.cwd() + "/js/domain/course-content/course-content-domain.js");
          }
        } catch (e2) {}
      }
    }
    return null;
  }
  function getStageLessons(stageId) {
    const domain = getCourseContentDomain();
    if (domain && typeof domain.getLessonsByStage === "function") {
      const domainLessons = domain.getLessonsByStage(stageId || "Pre-A1");
      if (Array.isArray(domainLessons) && domainLessons.length > 0) {
        return domainLessons.map((lesson) => ({
          id: lesson.id || lesson.lessonId,
          title: lesson.title,
          order: lesson.order
        })).filter((lesson) => !!lesson.id);
      }
    }
    return [];
  }
  const STAGE_LESSONS = getStageLessons("Pre-A1");
  const STAGE_TOTAL = STAGE_LESSONS.length;
  const ADVANCE_MASTERY_THRESHOLD = 0.75;

  // ── 阶段挑战统一常量（不散落魔法数字）──
  const CHALLENGE_READINESS_THRESHOLD = 850;   // 非挑战维度总分门槛（满分 950）
  const NON_CHALLENGE_MAX = 950;                // 非挑战维度满分（500+180+150+120）
  const MIN_COURSE_RATIO = 0.75;                // 课程掌握维度最低比例（500 * 0.75 = 375）
  const MIN_VOCAB_RATIO = 0.60;                 // 词汇掌握维度最低比例（180 * 0.60 = 108）
  const MIN_GRAMMAR_RATIO = 0.60;               // 语法掌握维度最低比例（150 * 0.60 = 90）
  const CHALLENGE_PASS_SCORE = 75;              // 挑战通过总分线（满分 100）
  const CHALLENGE_VOCAB_MIN = 0.60;             // 挑战词汇最低正确率
  const CHALLENGE_GRAMMAR_MIN = 0.60;           // 挑战语法最低正确率
  const CHALLENGE_COMPREHENSION_MIN = 0.60;     // 挑战理解类最低正确率
  const NEXT_STAGE_ID = "A1";                   // Pre-A1 之后的下一阶段

  // 兼容旧 learningState：无 mastery 字段时按 status 兜底估算
  function masteryFromResult(result) {
    if (!result) return 0;
    if (typeof result.mastery === "number") return result.mastery;
    const status = result.completionStatus || result.status || "failed";
    if (status === "mastered") return 0.95;
    if (status === "passed") return 0.80;
    if (status === "partial") return 0.50;
    return 0.20;
  }

  function getStageProgress(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const results = ls.lessonResults || {};
    let completedLessonCount = 0;
    let masterySum = 0;
    let masteryCount = 0;
    for (const lesson of STAGE_LESSONS) {
      const isCompleted = completed.includes(lesson.id);
      const result = results[lesson.id];
      // completedLessons 里有的才算完成；lessonResults 有但未进 completedLessons 不算
      if (isCompleted) {
        completedLessonCount += 1;
        masterySum += masteryFromResult(result);
        masteryCount += 1;
      }
    }
    const progress = STAGE_TOTAL > 0 ? completedLessonCount / STAGE_TOTAL : 0;
    const averageMastery = masteryCount > 0 ? masterySum / masteryCount : 0;
    return {
      completedLessonCount,
      totalLessonCount: STAGE_TOTAL,
      progress,
      averageMastery
    };
  }

  function canAdvanceStage(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];
    const weaknesses = Array.isArray(ls.weaknesses) ? ls.weaknesses : [];
    const activeWeaknesses = weaknesses.filter((w) => w && w.status === "active");
    const progress = getStageProgress(ls);
    const reasons = [];
    const allLessonsCompleted = STAGE_LESSONS.every((lesson) => completed.includes(lesson.id));
    if (!allLessonsCompleted) reasons.push("还有课程未完成");
    if (pendingRescuePacks.length > 0) reasons.push("还有强化任务需要完成");
    if (weakChunks.length > 0) reasons.push("还有薄弱表达需要复习");
    if (progress.averageMastery < ADVANCE_MASTERY_THRESHOLD) reasons.push("平均掌握度还不够");
    if (activeWeaknesses.length > 0) reasons.push("还有薄弱点需要处理");
    return { canAdvance: reasons.length === 0, reasons };
  }

  function getNextRecommendation(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];

    // 优先级 1：pendingRescuePacks 不为空 → 先完成强化
    if (pendingRescuePacks.length > 0) {
      return {
        type: "review_needed",
        lessonId: null,
        title: "继续强化",
        reason: "先完成强化，再继续新课",
        actionLabel: "去强化"
      };
    }

    // 优先级 2：weakChunks 不为空 → 先做轻复习
    if (weakChunks.length > 0) {
      return {
        type: "review_needed",
        lessonId: null,
        title: "轻复习",
        reason: "先做轻复习，巩固薄弱表达",
        actionLabel: "去复习"
      };
    }

    // 优先级 3：还有未完成课程 → 下一节未完成课
    const nextLesson = STAGE_LESSONS.find((lesson) => !completed.includes(lesson.id));
    if (nextLesson) {
      return {
        type: "next_lesson",
        lessonId: nextLesson.id,
        title: nextLesson.title,
        reason: "继续当前阶段的下一课",
        actionLabel: "开始学习"
      };
    }

    // 5 节课都完成：根据 canAdvance 决定
    const advance = canAdvanceStage(ls);
    if (advance.canAdvance) {
      return {
        type: "stage_complete",
        stageId: "pre-a1",
        nextStageId: "a1",
        lessonId: null,
        title: "Pre-A1 阶段完成",
        reason: "你已经完成当前阶段，可以查看下一阶段。",
        actionLabel: "查看下一阶段"
      };
    }
    return {
      type: "review_needed",
      lessonId: null,
      title: "完成复习",
      reason: "完成复习后再进入下一阶段",
      actionLabel: "去复习"
    };
  }

  // 下一阶段占位：Pre-A1 之后是 A1 起步阶段（locked_placeholder，不新增真实课程）
  function getNextStagePlaceholder(currentStageId) {
    if (currentStageId === "pre-a1") {
      return {
        stageId: "a1",
        stageName: "A1 起步阶段",
        unitId: "daily-basics",
        unitName: "日常基础表达",
        status: "locked_placeholder",
        reason: "下一阶段内容即将开放"
      };
    }
    return null;
  }

  // 结构化阶段升级结果：返回 canAdvance / nextStage / blockingReasons / 文案
  function getStageAdvanceResult(learningState) {
    const ls = learningState || {};
    const completed = Array.isArray(ls.completedLessons) ? ls.completedLessons : [];
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const weakChunks = Array.isArray(ls.weakChunks) ? ls.weakChunks : [];
    const weaknesses = Array.isArray(ls.weaknesses) ? ls.weaknesses : [];
    const activeWeaknesses = weaknesses.filter((w) => w && w.status === "active");
    const progress = getStageProgress(ls);
    const allLessonsCompleted = STAGE_LESSONS.every((lesson) => completed.includes(lesson.id));

    const currentStage = {
      stageId: "pre-a1",
      stageName: "Pre-A1 入门阶段",
      unitId: "basic-expressions",
      unitName: "基础表达"
    };
    const nextStage = getNextStagePlaceholder("pre-a1");

    const blockingReasons = [];
    if (!allLessonsCompleted) {
      blockingReasons.push({
        type: "incomplete_lessons",
        message: "还有课程未完成",
        count: STAGE_TOTAL - progress.completedLessonCount
      });
    }
    if (progress.averageMastery < ADVANCE_MASTERY_THRESHOLD) {
      blockingReasons.push({
        type: "low_mastery",
        message: "平均掌握度还需要提高",
        current: progress.averageMastery,
        required: ADVANCE_MASTERY_THRESHOLD
      });
    }
    if (pendingRescuePacks.length > 0) {
      blockingReasons.push({
        type: "pending_rescue",
        message: "还有强化任务未完成",
        count: pendingRescuePacks.length
      });
    }
    if (weakChunks.length > 0) {
      blockingReasons.push({
        type: "weak_chunks",
        message: "还有薄弱表达需要复习",
        count: weakChunks.length
      });
    }
    if (activeWeaknesses.length > 0) {
      blockingReasons.push({
        type: "active_weaknesses",
        message: "还有薄弱点需要处理",
        count: activeWeaknesses.length
      });
    }

    const canAdvance = blockingReasons.length === 0;
    if (canAdvance) {
      return {
        canAdvance: true,
        currentStage,
        nextStage,
        completedLessonCount: progress.completedLessonCount,
        totalLessonCount: progress.totalLessonCount,
        progress: progress.progress,
        averageMastery: progress.averageMastery,
        resultType: "stage_complete",
        title: "Pre-A1 阶段完成",
        message: "你已经完成 Pre-A1 入门阶段，可以进入下一阶段。",
        actionLabel: "查看下一阶段"
      };
    }

    const hasReviewIssues = pendingRescuePacks.length > 0 || weakChunks.length > 0 || activeWeaknesses.length > 0;
    return {
      canAdvance: false,
      currentStage,
      nextStage,
      completedLessonCount: progress.completedLessonCount,
      totalLessonCount: progress.totalLessonCount,
      progress: progress.progress,
      averageMastery: progress.averageMastery,
      resultType: hasReviewIssues ? "review_needed" : "in_progress",
      blockingReasons,
      title: "继续完成当前阶段",
      message: "完成剩余课程并清理薄弱点后，可以进入下一阶段。",
      actionLabel: "继续学习"
    };
  }

  // 重载：无参数时返回老接口的字符串（兼容 app.js / 老调用方）；
  // 传 learningState 时返回结构化阶段信息。
  // stageId / stageName 从 learningState.currentCefrStage 推导（唯一事实来源）
  function getCurrentStage(learningState) {
    if (!learningState) {
      return read().currentStage || "Pre-A1";
    }
    const cefrStage = learningState.currentCefrStage || "Pre-A1";
    const progress = getStageProgress(learningState);
    const advance = canAdvanceStage(learningState);
    const nextRec = getNextRecommendation(learningState);
    var stageId = "pre-a1";
    var stageName = "Pre-A1 入门阶段";
    if (cefrStage === "A1") {
      stageId = "a1";
      stageName = "A1 阶段";
    } else if (cefrStage === "A2") {
      stageId = "a2";
      stageName = "A2 阶段";
    }
    return {
      stageId: stageId,
      stageName: stageName,
      currentCefrStage: cefrStage,
      unitId: "basic-expressions",
      unitName: "基础表达",
      completedLessonCount: progress.completedLessonCount,
      totalLessonCount: progress.totalLessonCount,
      progress: progress.progress,
      averageMastery: progress.averageMastery,
      canAdvance: advance.canAdvance,
      nextLessonId: nextRec.lessonId || null,
      recommendationReason: nextRec.reason || null
    };
  }

  // ════════════════════════════════════════════════════════════
  // ── 阶段状态推导与挑战逻辑（A1 Stage Progression v1）──
  // ════════════════════════════════════════════════════════════

  // 弱点阻断级分类：blocking / reinforcing / resolved
  // 规则：
  //   - pronunciation 类型 → 永远 reinforcing（单个音标/随机发音 mock 不阻断）
  //   - vocabulary / grammar / expression / listening 且 severity=high|critical → blocking
  //   - challenge 来源的弱点 → blocking（挑战明确失败的核心能力）
  //   - status !== "active" → resolved
  function classifyWeaknessBlocking(weakness) {
    if (!weakness || typeof weakness !== "object") return "resolved";
    if (weakness.status && weakness.status !== "active") return "resolved";
    const type = weakness.type || "";
    const severity = weakness.severity || "low";
    const source = weakness.source || "";

    // 挑战来源的弱点一律阻断
    if (source === "stage_challenge" || source === "challenge_failed") return "blocking";

    // 发音类型：high/critical 严重度进入 blocking_weakness 使 recommended=false，但不阻止挑战
    if (type === "pronunciation") {
      return (severity === "high" || severity === "critical") ? "blocking" : "reinforcing";
    }

    // 高/危急严重度的核心能力弱点阻断
    const isHighSeverity = severity === "high" || severity === "critical";
    if (isHighSeverity) {
      if (type === "vocabulary" || type === "grammar" || type === "listening") return "blocking";
      if (type === "expression" && (!source || !source.includes("mock"))) return "blocking";
    }

    return "reinforcing";
  }

  // 获取所有阻断级弱点
  function getBlockingWeaknesses(learningState) {
    const ls = learningState || {};
    const weaknesses = Array.isArray(ls.weaknesses) ? ls.weaknesses : [];
    return weaknesses.filter((w) => classifyWeaknessBlocking(w) === "blocking");
  }

  // 获取到期复习任务（lightReviews / completedRescuePacks 中 nextReviewAt <= now）
  function getDueReviews(learningState, now) {
    const ls = learningState || {};
    const currentTime = now || new Date().toISOString();
    const due = [];
    const lightReviews = Array.isArray(ls.lightReviews) ? ls.lightReviews : [];
    const completedRescuePacks = Array.isArray(ls.completedRescuePacks) ? ls.completedRescuePacks : [];
    for (const review of lightReviews) {
      if (review && review.status === "completed" && review.nextReviewAt && review.nextReviewAt <= currentTime) {
        due.push({ type: "light_review", id: review.id, chunkId: review.chunkId, nextReviewAt: review.nextReviewAt });
      }
    }
    for (const rescue of completedRescuePacks) {
      if (rescue && rescue.status === "completed" && rescue.nextReviewAt && rescue.nextReviewAt <= currentTime) {
        due.push({ type: "rescue_pack", id: rescue.id, lessonId: rescue.lessonId, nextReviewAt: rescue.nextReviewAt });
      }
    }
    return due;
  }

  // 计算非挑战维度总分
  function computeNonChallengeScore(abilityGrowth) {
    const ag = abilityGrowth || {};
    const dims = ag.dimensions || {};
    const course = dims.course?.score || 0;
    const vocab = dims.vocabulary?.score || 0;
    const grammar = dims.grammar?.score || 0;
    const reinforcement = dims.reinforcement?.score || 0;
    return {
      total: course + vocab + grammar + reinforcement,
      course, vocab, grammar, reinforcement,
      maxScore: NON_CHALLENGE_MAX
    };
  }

  // ── Stage Readiness Policy v2：能力成长值与阶段推进解耦 ──
  // challengeEligible：是否允许参加挑战（硬条件只看课程完成、未晋级、状态正常）
  // challengeRecommended：系统是否认为现在适合挑战（参考能力成长值、弱点等，只影响建议不阻止）
  // 850 保留为"准备充分"参考信号，不再作为准入门槛。

  // 两层判断：返回 eligible / recommended / advisoryReasons / blockingReasons / abilityReference
  function getStageChallengeReadiness(learningState, abilityGrowth) {
    const ls = learningState || {};
    const ag = abilityGrowth || {};
    const blockingReasons = [];
    const advisoryReasons = [];

    // ── 0. 无效状态保护：learningState 损坏 ──
    if (!learningState || typeof learningState !== "object") {
      blockingReasons.push({
        type: "invalid_stage_state",
        message: "学习状态数据无效或缺失",
        received: learningState === null ? "null" : typeof learningState
      });
      return buildReadinessResult(ls, ag, blockingReasons, advisoryReasons);
    }

    // 0.1 completedLessons 缺失或损坏
    if (!Array.isArray(ls.completedLessons)) {
      blockingReasons.push({
        type: "invalid_stage_state",
        message: "已完成课程数据缺失或损坏",
        received: typeof ls.completedLessons
      });
    }

    // 0.2 lessonResults 损坏
    const lessonResults = ls.lessonResults;
    if (lessonResults !== undefined && lessonResults !== null && typeof lessonResults !== "object") {
      blockingReasons.push({
        type: "invalid_stage_state",
        message: "课程结果数据损坏",
        received: typeof lessonResults
      });
    }

    const progress = blockingReasons.length === 0 ? getStageProgress(ls) : { completedLessonCount: 0, totalLessonCount: 0, progress: 0, averageMastery: 0 };
    const score = computeNonChallengeScore(ag);
    const blockingWeaknesses = getBlockingWeaknesses(ls);
    const pendingRescuePacks = Array.isArray(ls.pendingRescuePacks) ? ls.pendingRescuePacks : [];
    const dueReviews = getDueReviews(ls);

    // ── A. challengeEligible 硬条件：只有结构性原因才能阻止挑战 ──
    // 0. 无效阶段状态保护：currentStage 缺失/未知、课程目录缺失、课程总数为 0
    const knownStages = ["Pre-A1", "A1", "A2", "B1", "B2"];
    const currentStageValue = ls.currentCefrStage;
    if (!currentStageValue || !knownStages.includes(currentStageValue)) {
      blockingReasons.push({
        type: "invalid_stage_state",
        message: "当前阶段状态无效或缺失",
        current: currentStageValue || null
      });
    }

    // 0.1 课程目录缺失或课程总数为 0 时不得误判为"全部完成"
    if (!STAGE_LESSONS || STAGE_LESSONS.length === 0) {
      blockingReasons.push({
        type: "invalid_stage_state",
        message: "阶段课程目录缺失，无法判断完成状态"
      });
    }

    // 1. 当前阶段课程已经全部完成
    if (progress.completedLessonCount < progress.totalLessonCount) {
      blockingReasons.push({
        type: "incomplete_lessons",
        message: "课程尚未全部完成",
        current: progress.completedLessonCount,
        required: progress.totalLessonCount
      });
    }

    // 2. 当前阶段尚未正式晋级（已晋级不应再挑战）
    if (ls.stageAdvancedAt) {
      blockingReasons.push({
        type: "already_advanced",
        message: "当前阶段已晋级，无需再次挑战",
        stage: ls.currentCefrStage || NEXT_STAGE_ID
      });
    }

    // 3. 挑战进行中允许继续（不阻止）
    // 4. 挑战失败后允许重新参加（不阻止）
    // 以上均为允许挑战，不加入 blockingReasons

    const eligible = blockingReasons.length === 0;

    // ── B. challengeRecommended：系统建议是否现在适合挑战 ──
    // 以下条件只进入 advisoryReasons，不影响 eligible

    // 1. 能力成长值参考信号（850 只是参考，不作为门槛）
    if (score.total < CHALLENGE_READINESS_THRESHOLD) {
      advisoryReasons.push({
        type: "score_below_reference",
        message: "能力成长值低于准备充分参考线，可以先巩固再挑战",
        current: score.total,
        reference: CHALLENGE_READINESS_THRESHOLD,
        maxPossible: NON_CHALLENGE_MAX
      });
    }

    // 2. 核心能力维度检查
    if (score.course / 500 < MIN_COURSE_RATIO) {
      advisoryReasons.push({
        type: "low_course_dimension",
        message: "课程掌握维度偏低",
        current: score.course,
        max: 500,
        ratio: score.course / 500,
        reference: MIN_COURSE_RATIO
      });
    }

    if (score.vocab / 180 < MIN_VOCAB_RATIO) {
      advisoryReasons.push({
        type: "low_vocabulary_dimension",
        message: "词汇掌握维度偏低",
        current: score.vocab,
        max: 180,
        ratio: score.vocab / 180,
        reference: MIN_VOCAB_RATIO
      });
    }

    if (score.grammar / 150 < MIN_GRAMMAR_RATIO) {
      advisoryReasons.push({
        type: "low_grammar_dimension",
        message: "语法掌握维度偏低",
        current: score.grammar,
        max: 150,
        ratio: score.grammar / 150,
        reference: MIN_GRAMMAR_RATIO
      });
    }

    // 3. 阻断级弱点（含 vocabulary/grammar/expression/listening high|critical）
    if (blockingWeaknesses.length > 0) {
      advisoryReasons.push({
        type: "blocking_weakness",
        message: "存在关键弱点，强烈建议先巩固",
        count: blockingWeaknesses.length,
        weaknesses: blockingWeaknesses.map((w) => ({ type: w.type, id: w.id, label: w.label, severity: w.severity }))
      });
    }

    // 4. 非阻断级活跃弱点（单独不导致 recommended=false）
    const allActiveWeaknesses = (Array.isArray(ls.weaknesses) ? ls.weaknesses : [])
      .filter((w) => w && w.status === "active" && classifyWeaknessBlocking(w) !== "blocking");
    for (const w of allActiveWeaknesses) {
      advisoryReasons.push({
        type: "advisory_weakness",
        weaknessType: w.type,
        severity: w.severity || "low",
        label: w.label || "",
        message: "存在" + (w.label || w.type) + "弱点，建议巩固后挑战"
      });
    }

    // 5. 未完成强化任务
    if (pendingRescuePacks.length > 0) {
      advisoryReasons.push({
        type: "pending_reinforcement",
        message: "有未完成的强化任务",
        count: pendingRescuePacks.length
      });
    }

    // 6. 到期复习任务
    if (dueReviews.length > 0) {
      advisoryReasons.push({
        type: "due_review",
        message: "有到期的复习任务",
        count: dueReviews.length
      });
    }

    // ── C. recommended：基于明确语义的命名条件 ──
    // 1. hasCriticalWeakness：存在阻断级弱点（vocabulary/grammar/expression/listening high|critical）
    const hasCriticalWeakness = advisoryReasons.some((r) => r.type === "blocking_weakness");

    // 2. lowCoreDimensionCount：核心能力维度（课程/词汇/语法）低于参考线的数量
    const coreDimensionTypes = ["low_course_dimension", "low_vocabulary_dimension", "low_grammar_dimension"];
    const lowCoreDimensionCount = advisoryReasons.filter((r) => coreDimensionTypes.includes(r.type)).length;

    // 3. hasInsufficientCoreCoverage：两个或以上核心维度不足
    const hasInsufficientCoreCoverage = lowCoreDimensionCount >= 2;

    // 4. hasOnlyScoreReferenceAdvisory：只有 score_below_reference 一项建议
    const hasOnlyScoreReferenceAdvisory = advisoryReasons.length === 1
      && advisoryReasons[0].type === "score_below_reference";

    // recommended 规则：
    // - eligible=false → recommended=false
    // - hasCriticalWeakness → recommended=false（存在关键弱点）
    // - hasInsufficientCoreCoverage → recommended=false（2+核心维度不足）
    // - 仅 score_below_reference → recommended=true（850 不是门槛）
    // - 普通 weakness/到期复习/未完成强化 单独 → recommended=true
    const recommended = eligible
      && !hasCriticalWeakness
      && !hasInsufficientCoreCoverage;

    return buildReadinessResult(ls, ag, blockingReasons, advisoryReasons, score, recommended);
  }

  function buildReadinessResult(ls, ag, blockingReasons, advisoryReasons, score, recommended) {
    const s = score || computeNonChallengeScore(ag);
    return {
      eligible: blockingReasons.length === 0,
      recommended: recommended !== undefined ? recommended : false,
      currentStage: (ls && ls.currentCefrStage) || "Pre-A1",
      nextStage: NEXT_STAGE_ID,
      advisoryReasons,
      blockingReasons,
      abilityReference: {
        score: s.total,
        max: NON_CHALLENGE_MAX,
        reference: CHALLENGE_READINESS_THRESHOLD
      },
      canEnter: blockingReasons.length === 0,
      nonChallengeScore: s.total,
      threshold: CHALLENGE_READINESS_THRESHOLD,
      maxPossible: NON_CHALLENGE_MAX
    };
  }

  // 兼容旧调用方：canEnterStageChallenge 保留，语义改为 eligible
  function canEnterStageChallenge(learningState, abilityGrowth) {
    return getStageChallengeReadiness(learningState, abilityGrowth);
  }

  // 获取阶段阻断原因（只有结构性原因）
  function getStageBlockingReasons(learningState, abilityGrowth) {
    return getStageChallengeReadiness(learningState, abilityGrowth).blockingReasons;
  }

  // 推导当前阶段状态（Stage Readiness Policy v2）
  // 可推导状态：learning / challenge_ready
  // 持久化事实：challenge_in_progress / challenge_failed / challenge_passed / advanced
  // 注：courses_completed 和 reinforcing 不再作为独立状态出现
  //   - 课程完成即可挑战（eligible），无论能力成长值高低
  //   - 低分/弱点只影响 recommended（建议），不改变状态
  function deriveStageStatus(learningState, abilityGrowth) {
    const ls = learningState || {};
    const ag = abilityGrowth || {};

    // 1. advanced：已切换到下一阶段
    if (ls.stageAdvancedAt) return "advanced";

    // 2. challenge_in_progress：有进行中挑战快照
    if (ls.challengeInProgress && typeof ls.challengeInProgress === "object") {
      return "challenge_in_progress";
    }

    // 3. challenge_passed：挑战通过但尚未执行阶段切换（瞬时状态）
    if (ls.challengePassedAt && !ls.stageAdvancedAt) {
      return "challenge_passed";
    }

    // 4. challenge_failed：最近一次挑战失败且无后续通过
    const attempts = Array.isArray(ls.challengeAttempts) ? ls.challengeAttempts : [];
    const lastAttempt = attempts.length > 0 ? attempts[attempts.length - 1] : null;
    if (lastAttempt && !lastAttempt.passed) {
      // 如果有通过记录且通过时间在失败之后，不算 failed
      if (!ls.challengePassedAt || lastAttempt.completedAt > ls.challengePassedAt) {
        return "challenge_failed";
      }
    }

    // 5. 课程未全部完成 → learning
    const progress = getStageProgress(ls);
    if (progress.completedLessonCount < progress.totalLessonCount) {
      return "learning";
    }

    // 6. 课程已完成即可挑战（eligible = true）
    //    能力成长值和弱点不再阻止挑战，只影响 recommended（advisoryReasons）
    return "challenge_ready";
  }

  // 应用阶段挑战结果：持久化挑战结果到 LearningState
  function applyStageChallengeResult(learningState, result) {
    const ls = learningState || {};
    if (!result || typeof result !== "object") return null;

    const now = new Date().toISOString();
    const attempts = Array.isArray(ls.challengeAttempts) ? ls.challengeAttempts : [];
    const attemptNumber = attempts.length + 1;
    const passed = !!result.passed;

    const record = {
      attemptId: result.attemptId || `challenge-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
      stage: result.stage || "Pre-A1",
      attemptNumber,
      startedAt: result.startedAt || now,
      completedAt: result.completedAt || now,
      score: typeof result.score === "number" ? result.score : 0,
      passed,
      dimensionScores: result.dimensionScores && typeof result.dimensionScores === "object" ? { ...result.dimensionScores } : {},
      weakDimensions: Array.isArray(result.weakDimensions) ? [...result.weakDimensions] : [],
      weakItems: Array.isArray(result.weakItems) ? result.weakItems.map((w) => ({ ...w })) : [],
      totalQuestions: typeof result.totalQuestions === "number" ? result.totalQuestions : 0,
      correctCount: typeof result.correctCount === "number" ? result.correctCount : 0
    };

    // 返回结构化结果，调用方（LearningState.recordChallengeAttempt）负责持久化
    return {
      record,
      shouldAdvance: passed,
      nextStage: passed ? NEXT_STAGE_ID : null
    };
  }

  // 阶段切换：A1 → A2
  // 幂等：已切换则不重复
  function advanceToNextStage(learningState) {
    const ls = learningState || {};
    // 已切换过
    if (ls.stageAdvancedAt) {
      return {
        advanced: false,
        reason: "already_advanced",
        stage: ls.currentCefrStage || NEXT_STAGE_ID,
        advancedAt: ls.stageAdvancedAt
      };
    }
    // 必须先通过挑战
    if (!ls.challengePassedAt) {
      return {
        advanced: false,
        reason: "challenge_not_passed",
        stage: ls.currentCefrStage || "Pre-A1"
      };
    }
    const now = new Date().toISOString();
    return {
      advanced: true,
      stage: NEXT_STAGE_ID,
      advancedAt: now,
      previousStage: ls.currentCefrStage || "Pre-A1"
    };
  }

  // 检查是否有真实 A1 课程内容（当前原型无 A1 课程）
  function hasNextStageContent() {
    // 当前原型只有 Pre-A1 5 节课，无真实 A1 课程
    // 返回 false 保持诚实边界，不伪造 A1 课程
    return false;
  }

  // 获取阶段状态摘要（供首页/我的页使用）
  function getStageStatusSummary(learningState, abilityGrowth) {
    const ls = learningState || {};
    const ag = abilityGrowth || {};
    const status = deriveStageStatus(ls, ag);
    const progress = getStageProgress(ls);
    const readiness = getStageChallengeReadiness(ls, ag);
    const score = computeNonChallengeScore(ag);
    const blockingWeaknesses = getBlockingWeaknesses(ls);
    const dueReviews = getDueReviews(ls);

    // 根据状态生成首页主动作
    let primaryAction = null;
    let primaryActionLabel = "";
    let primaryActionTarget = null;
    let secondaryAction = null;
    let statusMessage = "";

    switch (status) {
      case "learning":
        primaryActionLabel = "继续下一课";
        primaryAction = "continue_lesson";
        primaryActionTarget = getNextRecommendation(ls).lessonId || null;
        statusMessage = "Pre-A1 · 第 " + (progress.completedLessonCount + 1) + " 课";
        break;
      case "challenge_ready":
        primaryActionLabel = "开始 Pre-A1 阶段挑战";
        primaryAction = "start_challenge";
        if (readiness.recommended) {
          statusMessage = "Pre-A1 阶段挑战已准备好";
        } else {
          statusMessage = "你可以现在开始挑战，也可以先完成推荐练习";
          secondaryAction = { label: "查看练习建议", action: "view_practice_advice" };
        }
        break;
      case "challenge_in_progress":
        primaryActionLabel = "继续阶段挑战";
        primaryAction = "continue_challenge";
        primaryActionTarget = ls.challengeInProgress?.attemptId || null;
        statusMessage = "已完成 " + (ls.challengeInProgress?.completedQuestions || 0) + " / " + (ls.challengeInProgress?.totalQuestions || 0);
        break;
      case "challenge_failed":
        primaryActionLabel = "重新挑战";
        primaryAction = "restart_challenge";
        secondaryAction = { label: "查看练习建议", action: "view_practice_advice" };
        const weakDims = ls.challengeWeakDimensions || [];
        statusMessage = weakDims.length > 0 ? "上次挑战未通过，建议先强化：" + weakDims.join("、") : "上次挑战未通过，你可以重新挑战或先强化";
        break;
      case "challenge_passed":
        primaryActionLabel = "进入 A1";
        primaryAction = "advance_to_a1";
        statusMessage = "挑战已通过，准备进入 A1";
        break;
      case "advanced":
        if (hasNextStageContent()) {
          primaryActionLabel = "开始 A1 第一课";
          primaryAction = "start_a1";
          statusMessage = "A1 已解锁";
        } else {
          primaryActionLabel = "查看 Pre-A1 成长总结";
          primaryAction = "view_pre_a1_summary";
          statusMessage = "A1 已解锁，A1 正式课程内容尚未接入当前原型";
        }
        break;
    }

    return {
      status,
      currentStage: ls.currentCefrStage || "Pre-A1",
      nextStage: NEXT_STAGE_ID,
      hasNextStageContent: hasNextStageContent(),
      primaryAction,
      primaryActionLabel,
      primaryActionTarget,
      secondaryAction,
      statusMessage,
      stageProgress: progress,
      nonChallengeScore: score.total,
      nonChallengeMax: NON_CHALLENGE_MAX,
      challengeThreshold: CHALLENGE_READINESS_THRESHOLD,
      challengeEligible: readiness.eligible,
      challengeRecommended: readiness.recommended,
      advisoryReasons: readiness.advisoryReasons,
      canEnterChallenge: readiness.eligible,
      blockingReasons: readiness.blockingReasons,
      blockingWeaknessCount: blockingWeaknesses.length,
      dueReviewCount: dueReviews.length,
      lastChallengeAttempt: ls.challengeAttempts?.[ls.challengeAttempts.length - 1] || null,
      challengePassedAt: ls.challengePassedAt || null,
      stageAdvancedAt: ls.stageAdvancedAt || null
    };
  }

  window.StageEngine = {
    recommendNext,
    recommendFromLearningState,
    handleCourseResult,
    handlePracticeResult,
    getCurrentStage,
    getStageProgress,
    canAdvanceStage,
    getNextRecommendation,
    getNextStagePlaceholder,
    getStageAdvanceResult,
    // ── 阶段状态推导与挑战逻辑（Stage Readiness Policy v2）──
    deriveStageStatus,
    getStageLessons,
    getStageChallengeReadiness,
    canEnterStageChallenge,
    getStageBlockingReasons,
    applyStageChallengeResult,
    advanceToNextStage,
    getStageStatusSummary,
    classifyWeaknessBlocking,
    getBlockingWeaknesses,
    getDueReviews,
    computeNonChallengeScore,
    hasNextStageContent,
    // 常量导出（供验证脚本使用）
    CHALLENGE_READINESS_THRESHOLD,
    NON_CHALLENGE_MAX,
    MIN_COURSE_RATIO,
    MIN_VOCAB_RATIO,
    MIN_GRAMMAR_RATIO,
    CHALLENGE_PASS_SCORE,
    CHALLENGE_VOCAB_MIN,
    CHALLENGE_GRAMMAR_MIN,
    CHALLENGE_COMPREHENSION_MIN,
    NEXT_STAGE_ID,
    STAGE_LESSONS
  };
})();
