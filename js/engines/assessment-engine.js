(function () {
  const data = () => window.MvpLearningData || { names: ["Zhang", "Li", "Wang"] };
  const normalize = (value) => String(value || "").trim().toLowerCase();
  const hasHello = (text) => /\bhello\b/i.test(text);
  const hasIm = (text) => /\b(i\s*'?m|i\s+am)\b/i.test(text);
  const hasName = (text) => data().names.some((name) => normalize(text).includes(name.toLowerCase()));
  const hasNice = (text) => /\bnice\b/i.test(text);
  const hasMeet = (text) => /\bmeet\b/i.test(text);
  const hasILike = (text) => /\bi\b/i.test(text) && /\blike\b/i.test(text);
  const hasLike = (text) => /\blike\b/i.test(text);
  const hasIWant = (text) => /\bi\b/i.test(text) && /\bwant\b/i.test(text);
  const hasWant = (text) => /\bwant\b/i.test(text);
  const hasCoffee = (text) => /\bcoffee\b/i.test(text);
  const hasThank = (text) => /\bthank\b/i.test(text);
  const hasYou = (text) => /\byou\b/i.test(text);

  function evaluateRaw(input = {}) {
    const text = String(input.userInputText || "").trim();
    const skipped = Boolean(input.skipped);
    const lessonId = input.lessonId || (input.expectedChunks?.includes("chunk_nice_to_meet_you") ? "pre-a1-002" : input.expectedChunks?.includes("chunk_i_like") ? "pre-a1-003" : input.expectedChunks?.includes("chunk_i_want") ? "pre-a1-004" : input.expectedChunks?.includes("chunk_thank_you") ? "pre-a1-005" : "pre-a1-001");

    if (lessonId === "pre-a1-005") {
      if (!text || skipped) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0,
          recallPassed: false,
          weakChunks: ["chunk_thank_you"],
          feedbackText: "没关系，先从 Thank you 这句话开始。",
          needsPronunciationReview: false
        };
      }

      const thank = hasThank(text);
      const you = hasYou(text);

      if (thank && you) {
        return {
          semanticGoalCompleted: true,
          coreChunkCoverage: 1,
          recallPassed: true,
          weakChunks: [],
          feedbackText: "你已经可以用 Thank you. 表达感谢。",
          needsPronunciationReview: false
        };
      }

      if (thank) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0.5,
          recallPassed: false,
          weakChunks: ["chunk_thank_you"],
          feedbackText: "Thank 说出来了，再加上 you 就完整了。",
          needsPronunciationReview: false
        };
      }

      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0,
        recallPassed: false,
        weakChunks: ["chunk_thank_you"],
        feedbackText: "没关系，先从 Thank you 这句话开始。",
        needsPronunciationReview: false
      };
    }

    if (lessonId === "pre-a1-004") {
      if (!text || skipped) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0,
          recallPassed: false,
          weakChunks: ["chunk_i_want"],
          feedbackText: "没关系，先从 I want... 开始。",
          needsPronunciationReview: false
        };
      }

      const iWant = hasIWant(text);
      const want = hasWant(text);

      if (iWant) {
        return {
          semanticGoalCompleted: true,
          coreChunkCoverage: 1,
          recallPassed: true,
          weakChunks: [],
          feedbackText: "你已经可以用 I want... 表达自己想要的东西。",
          needsPronunciationReview: false
        };
      }

      if (want) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0.5,
          recallPassed: false,
          weakChunks: ["chunk_i_want"],
          feedbackText: "want 说出来了，再加上 I 就完整了。",
          needsPronunciationReview: false
        };
      }

      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0,
        recallPassed: false,
        weakChunks: ["chunk_i_want"],
        feedbackText: "没关系，先从 I want... 开始。",
        needsPronunciationReview: false
      };
    }

    if (lessonId === "pre-a1-003") {
      if (!text || skipped) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0,
          recallPassed: false,
          weakChunks: ["chunk_i_like"],
          feedbackText: "没关系，先从 I like... 开始。",
          needsPronunciationReview: false
        };
      }

      const iLike = hasILike(text);
      const like = hasLike(text);
      const coffee = hasCoffee(text);

      if (iLike) {
        return {
          semanticGoalCompleted: true,
          coreChunkCoverage: 1,
          recallPassed: true,
          weakChunks: [],
          feedbackText: "你已经可以用 I like... 表达自己喜欢的东西。",
          needsPronunciationReview: false
        };
      }

      if (like) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0.5,
          recallPassed: false,
          weakChunks: ["chunk_i_like"],
          feedbackText: "like 说出来了，再加上 I 就完整了。",
          needsPronunciationReview: false
        };
      }

      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0,
        recallPassed: false,
        weakChunks: ["chunk_i_like"],
        feedbackText: "没关系，先从 I like... 开始。",
        needsPronunciationReview: false
      };
    }

    if (lessonId === "pre-a1-002") {
      if (!text || skipped) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0,
          recallPassed: false,
          weakChunks: ["chunk_nice_to_meet_you"],
          feedbackText: "没关系，先从 Nice to meet you 这句话开始。",
          needsPronunciationReview: false
        };
      }

      const nice = hasNice(text);
      const meet = hasMeet(text);

      if (nice && meet) {
        return {
          semanticGoalCompleted: true,
          coreChunkCoverage: 1,
          recallPassed: true,
          weakChunks: [],
          feedbackText: "你已经可以在别人介绍自己后，用英语礼貌回应。",
          needsPronunciationReview: false
        };
      }

      if (nice) {
        return {
          semanticGoalCompleted: false,
          coreChunkCoverage: 0.5,
          recallPassed: false,
          weakChunks: ["chunk_nice_to_meet_you"],
          feedbackText: "Nice 说出来了，再加上 meet you 就完整了。",
          needsPronunciationReview: false
        };
      }

      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0,
        recallPassed: false,
        weakChunks: ["chunk_nice_to_meet_you"],
        feedbackText: "没关系，先从 Nice to meet you 这句话开始。",
        needsPronunciationReview: false
      };
    }

    if (!text || skipped) {
      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0,
        recallPassed: false,
        weakChunks: ["chunk_hello", "chunk_im"],
        feedbackText: "没关系，先从 Hello 开始。",
        needsPronunciationReview: false
      };
    }

    const hello = hasHello(text);
    const im = hasIm(text);
    const name = hasName(text);

    if (hello && im && name) {
      return {
        semanticGoalCompleted: true,
        coreChunkCoverage: 1,
        recallPassed: true,
        weakChunks: [],
        feedbackText: "你已经可以用英语完成第一次自我介绍。",
        needsPronunciationReview: false
      };
    }

    if (hello) {
      return {
        semanticGoalCompleted: false,
        coreChunkCoverage: 0.5,
        recallPassed: false,
        weakChunks: ["chunk_im"],
        feedbackText: "Hello 说出来了，再加上 I'm... 就能介绍自己。",
        needsPronunciationReview: false
      };
    }

    return {
      semanticGoalCompleted: false,
      coreChunkCoverage: 0,
      recallPassed: false,
      weakChunks: ["chunk_hello", "chunk_im"],
      feedbackText: "没关系，先从 Hello 开始。",
      needsPronunciationReview: false
    };
  }

  // ── 结构化评测结果：统一字段 score / mastery / feedback / nextAction / targetLessonId / targetPracticeId ──
  // 与现有字段（recallPassed / coreChunkCoverage / weakChunks / feedbackText）共存，不破坏老代码。
  // 评分规则（MVP 规则分，非真实语音评分）：
  //   mastered: 90-100 / 0.95
  //   passed:   75-89  / 0.80
  //   partial:  40-74  / 0.50
  //   failed:   0-39   / 0.20
  const LESSON_META = {
    "pre-a1-001": { nextLessonId: "pre-a1-002", rescuePackId: "rescue_pack_pre_a1_001_im", rescueChunkId: "chunk_im", coreExpression: "Hello, I'm Zhang." },
    "pre-a1-002": { nextLessonId: "pre-a1-003", rescuePackId: "rescue_pack_pre_a1_002_nice_to_meet_you", rescueChunkId: "chunk_nice_to_meet_you", coreExpression: "Nice to meet you." },
    "pre-a1-003": { nextLessonId: "pre-a1-004", rescuePackId: "rescue_pack_pre_a1_003_i_like", rescueChunkId: "chunk_i_like", coreExpression: "I like coffee." },
    "pre-a1-004": { nextLessonId: "pre-a1-005", rescuePackId: "rescue_pack_pre_a1_004_i_want", rescueChunkId: "chunk_i_want", coreExpression: "I want coffee." },
    "pre-a1-005": { nextLessonId: "pre-a1-006", rescuePackId: "rescue_pack_pre_a1_005_thank_you", rescueChunkId: "chunk_thank_you", coreExpression: "Thank you." }
  };

  const SCORE_TABLE = {
    mastered: { score: 95, mastery: 0.95 },
    passed: { score: 80, mastery: 0.80 },
    partial: { score: 55, mastery: 0.50 },
    failed: { score: 20, mastery: 0.20 }
  };

  // 根据 status 构造结构化反馈文案
  function buildFeedback(lessonId, status, rawFeedbackText) {
    const meta = LESSON_META[lessonId] || LESSON_META["pre-a1-001"];
    const expr = meta.coreExpression;
    if (status === "mastered" || status === "passed") {
      return {
        title: "表达得很好",
        message: rawFeedbackText || `你已经可以用 ${expr} 完成这次表达。`,
        hint: "继续保持完整表达。"
      };
    }
    if (status === "partial") {
      return {
        title: "还差一点",
        message: rawFeedbackText || `核心表达还不够完整。`,
        hint: `重点练 ${expr}`
      };
    }
    return {
      title: "先练关键表达",
      message: rawFeedbackText || "这次还没有说出核心表达。",
      hint: "先跟着练一遍。"
    };
  }

  // 统一构造结构化字段（供 AssessmentEngine.evaluate 和 CourseEngine.complete 共用）
  // status 取值：mastered / passed / partial / failed
  function buildStructuredFields(lessonId, status, weakChunks = [], rawFeedbackText = "") {
    const meta = LESSON_META[lessonId] || LESSON_META["pre-a1-001"];
    const scoreRow = SCORE_TABLE[status] || SCORE_TABLE.failed;
    const isPass = status === "mastered" || status === "passed";
    return {
      status,
      score: scoreRow.score,
      mastery: scoreRow.mastery,
      weakChunks: Array.isArray(weakChunks) ? [...weakChunks] : [],
      feedback: buildFeedback(lessonId, status, rawFeedbackText),
      nextAction: isPass ? "go_next_lesson" : "go_rescue_pack",
      targetLessonId: isPass ? meta.nextLessonId : null,
      targetPracticeId: isPass ? null : meta.rescuePackId
    };
  }

  // 把 evaluateRaw 的输出增强为带结构化字段的结果
  // 评估层 status 只会是 passed/partial/failed（mastered 由 CourseEngine 结合提示/跳过判定后注入）
  function enrichResult(raw, lessonId) {
    const status = raw.recallPassed ? "passed" : (raw.coreChunkCoverage > 0 ? "partial" : "failed");
    const structured = buildStructuredFields(lessonId, status, raw.weakChunks, raw.feedbackText);
    return { ...raw, ...structured };
  }

  function evaluate(input = {}) {
    const raw = evaluateRaw(input);
    const lessonId = input.lessonId || (input.expectedChunks?.includes("chunk_nice_to_meet_you") ? "pre-a1-002" : input.expectedChunks?.includes("chunk_i_like") ? "pre-a1-003" : input.expectedChunks?.includes("chunk_i_want") ? "pre-a1-004" : input.expectedChunks?.includes("chunk_thank_you") ? "pre-a1-005" : "pre-a1-001");
    return enrichResult(raw, lessonId);
  }

  window.AssessmentEngine = { evaluate, evaluateRaw, buildStructuredFields, buildFeedback, LESSON_META };
})();
