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

  function evaluate(input = {}) {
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

  window.AssessmentEngine = { evaluate };
})();
