(function () {
  const data = () => window.MvpLearningData || { names: ["Zhang", "Li", "Wang"] };
  const normalize = (value) => String(value || "").trim().toLowerCase();
  const hasHello = (text) => /\bhello\b/i.test(text);
  const hasIm = (text) => /\b(i\s*'?m|i\s+am)\b/i.test(text);
  const hasName = (text) => data().names.some((name) => normalize(text).includes(name.toLowerCase()));

  function evaluate(input = {}) {
    const text = String(input.userInputText || "").trim();
    const skipped = Boolean(input.skipped);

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
